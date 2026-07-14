#!/usr/bin/env bash
# Restores a plugin's directory to the state recorded at a prior release tag
# (<plugin-name>-v<version>, created by release-plugin.sh).
# This creates a new commit that reintroduces old content — it never rewrites
# history and never pushes; that stays a manual, explicit step.
set -euo pipefail

usage() {
  echo "Usage: $0 <plugin-name> <target-version>" >&2
  echo "  target-version must match an existing tag <plugin-name>-v<version>" >&2
  echo "Example: $0 react-tools 2.2.1" >&2
  exit 1
}

[ $# -ge 2 ] || usage

PLUGIN_NAME="$1"
TARGET_VERSION="$2"
TAG="${PLUGIN_NAME}-v${TARGET_VERSION}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGIN_REL_DIR="plugins/$PLUGIN_NAME"

command -v claude >/dev/null 2>&1 || { echo "Error: claude CLI is required (claude plugin validate)." >&2; exit 1; }

cd "$REPO_ROOT"

if ! git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  echo "Error: tag '$TAG' not found." >&2
  echo "Available release tags for '$PLUGIN_NAME':" >&2
  git tag -l "${PLUGIN_NAME}-v*" >&2
  exit 1
fi

[ -d "$PLUGIN_REL_DIR" ] || { echo "Error: $PLUGIN_REL_DIR does not exist in the working tree." >&2; exit 1; }

echo "==> Restoring $PLUGIN_REL_DIR to the state at tag $TAG"
git checkout "$TAG" -- "$PLUGIN_REL_DIR"

echo "==> Validating restored version..."
claude plugin validate "$PLUGIN_REL_DIR" --strict

echo "==> Diff summary (staged by 'git checkout <tag> -- <path>')"
git diff --cached --stat -- "$PLUGIN_REL_DIR" || true

cat <<EOF

Rollback of '$PLUGIN_NAME' to v$TARGET_VERSION is staged (not committed).
Review with: git diff --cached -- $PLUGIN_REL_DIR

When ready, commit and push yourself, e.g.:
  git commit -m "revert($PLUGIN_NAME): roll back to v$TARGET_VERSION"
  git push
EOF
