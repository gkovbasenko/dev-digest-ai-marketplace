# Compatibility

## Minimum Claude Code version: **≥ 2.1.196**

This plugin (and its dependencies `engineering-paved-path`, `research-tools`,
`architecture-review`) require Claude Code **2.1.196 or later**. Two
independent, version-gated features this plugin relies on both land exactly
at that version:

1. **Git-tag dependency resolution on a local-folder marketplace.**
   `dependencies` in this plugin's `plugin.json` use semver ranges
   (`^1.0.0`). Claude Code resolves those ranges against git tags named
   `{plugin-name}--v{version}` on the marketplace repository. A marketplace
   added as a local folder path (as opposed to a hosted `github`/`url`
   source) only reads those tags **from v2.1.196 on** — earlier versions fall
   back to installing whatever the folder currently contains, which can
   silently violate the declared range. See [Constrain plugin dependency
   versions](https://code.claude.com/docs/en/plugin-dependencies).
2. **`${CLAUDE_PROJECT_DIR}` substitution inside skill bodies.** Several
   skills/agents in this plugin reference the project root explicitly (e.g.
   validating that a `Verify:` command doesn't escape the repo). This
   substitution is only available in skill content **from v2.1.196**.

Coordinated enable/disable of a plugin and its dependencies (enabling
`sdd-engineering` also enables `engineering-paved-path`, `research-tools`,
and `architecture-review` at the same scope; disabling one is blocked while
another enabled plugin still needs it) requires **≥ 2.1.143** — already
covered by the 2.1.196 floor above.

## Maintainer note: tagging releases

Because dependency resolution is tag-based, **every release of every plugin
in this marketplace must be tagged** after bumping its `version` in
`plugin.json`, or dependents declaring a version-constrained dependency on it
will fail to resolve (`no-matching-tag`) and be disabled. From each plugin's
directory:

```shell
claude plugin tag --push
```

Equivalent to running `git tag {plugin-name}--v{version} && git push --tags`
once `plugin.json` and the marketplace entry agree on the version.

## Secrets

No component in this plugin embeds a credential. If a future skill or agent
needs one (e.g. an API token for an external service), declare it as a
`userConfig` field with `"sensitive": true` in `plugin.json` — Claude Code
prompts the user for it at enable time and stores it in the OS keychain (or
`~/.claude/.credentials.json` where no keychain is available), never in plain
text inside the plugin. Do not hardcode a secret value anywhere in this
plugin's files.

## Known limitation

`hooks/hooks.json`'s `PreToolUse` guard (`scripts/guard-write-path.mjs`)
matches only the `Write` and `Edit` tools. `spec-creator` and
`implementation-planner` also have `Bash`, which the guard does not inspect —
a write performed via a shell redirect (`bash -c "... > file"`) is not
technically blocked by this hook. The write-boundary is currently enforced by
each agent's prompt instructions, not structurally for `Bash`. This is a
carried-over limitation from the original source, not something introduced
in this release; closing it would require parsing arbitrary shell commands
and is left for a future iteration.
