#!/usr/bin/env bash
# Bumps a plugin's version, updates its CHANGELOG.md, and validates it.
# Does NOT commit, tag, or push — that stays a manual, explicit step.
set -euo pipefail

usage() {
  echo "Usage: $0 <plugin-name> <new-version> <changelog-summary>" >&2
  echo "Example: $0 react-tools 2.4.0 \"Add support for React 19 Server Components\"" >&2
  exit 1
}

[ $# -ge 3 ] || usage

PLUGIN_NAME="$1"
NEW_VERSION="$2"
SUMMARY="$3"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGIN_DIR="$REPO_ROOT/plugins/$PLUGIN_NAME"
PLUGIN_JSON="$PLUGIN_DIR/.claude-plugin/plugin.json"
CHANGELOG="$PLUGIN_DIR/CHANGELOG.md"

command -v jq >/dev/null 2>&1 || { echo "Error: jq is required." >&2; exit 1; }
command -v claude >/dev/null 2>&1 || { echo "Error: claude CLI is required (claude plugin validate)." >&2; exit 1; }

[ -f "$PLUGIN_JSON" ] || { echo "Error: not found: $PLUGIN_JSON" >&2; exit 1; }

CURRENT_VERSION="$(jq -r '.version // empty' "$PLUGIN_JSON")"
if [ -z "$CURRENT_VERSION" ]; then
  echo "Note: $PLUGIN_JSON has no 'version' field yet; setting it to $NEW_VERSION." >&2
else
  HIGHEST="$(printf '%s\n%s\n' "$CURRENT_VERSION" "$NEW_VERSION" | sort -V | tail -1)"
  if [ "$HIGHEST" != "$NEW_VERSION" ] || [ "$CURRENT_VERSION" = "$NEW_VERSION" ]; then
    echo "Error: new version ($NEW_VERSION) must be greater than the current version ($CURRENT_VERSION)." >&2
    exit 1
  fi
fi

echo "==> Validating plugin before release..."
claude plugin validate "$PLUGIN_DIR" --strict

echo "==> Bumping version: ${CURRENT_VERSION:-<none>} -> $NEW_VERSION"
TMP_JSON="$(mktemp)"
jq --arg v "$NEW_VERSION" '.version = $v' "$PLUGIN_JSON" > "$TMP_JSON" && mv "$TMP_JSON" "$PLUGIN_JSON"

echo "==> Updating CHANGELOG.md"
DATE="$(date +%Y-%m-%d)"
EXISTING_BODY=""
if [ -f "$CHANGELOG" ]; then
  EXISTING_BODY="$(tail -n +2 "$CHANGELOG")"
fi
TMP_CHANGELOG="$(mktemp)"
{
  echo "# Changelog"
  echo
  echo "## [$NEW_VERSION] - $DATE"
  echo
  echo "- $SUMMARY"
  echo
  printf '%s\n' "$EXISTING_BODY"
} > "$TMP_CHANGELOG"
mv "$TMP_CHANGELOG" "$CHANGELOG"

echo "==> Re-validating after changes..."
claude plugin validate "$PLUGIN_DIR" --strict

echo "==> Staging changes (not committing)"
git -C "$REPO_ROOT" add "$PLUGIN_JSON" "$CHANGELOG"

cat <<EOF

Staged: $PLUGIN_JSON, $CHANGELOG
Review with: git diff --cached

When ready, commit, tag, and push yourself, e.g.:
  git commit -m "release($PLUGIN_NAME): v$NEW_VERSION"
  git tag ${PLUGIN_NAME}-v${NEW_VERSION}
  git push && git push --tags
EOF
