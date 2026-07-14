# Release / rollback scripts

Tooling for releasing a new version of an existing plugin, and for rolling one back if it breaks something. Requires `jq` and the `claude` CLI on `PATH`.

Both scripts only touch the working tree and the git index — neither commits, tags, nor pushes automatically. That step is always left to you, so a bad release/rollback never leaves the repo in a half-finished, silently-pushed state.

## Release a new version

```shell
scripts/release-plugin.sh <plugin-name> <new-version> "<changelog summary>"
```

What it does:
1. Validates the plugin (`claude plugin validate --strict`) before touching anything.
2. Bumps `version` in `plugins/<name>/.claude-plugin/plugin.json`.
3. Prepends an entry to `plugins/<name>/CHANGELOG.md` (created if missing).
4. Re-validates, then `git add`s both files.

You then review (`git diff --cached`) and, when happy:

```shell
git commit -m "release(<plugin-name>): v<new-version>"
git tag <plugin-name>-v<new-version>
git push && git push --tags
```

The `<plugin-name>-v<version>` tag is what `rollback-plugin.sh` looks for later, so don't skip it.

Note: this script is only for versioning an **already-registered** plugin. Registering a brand-new plugin in `.claude-plugin/marketplace.json` for the first time is still the manual step described in `plugins/README.md`.

## Roll back to a previous version

```shell
scripts/rollback-plugin.sh <plugin-name> <target-version>
```

What it does:
1. Looks up the release tag `<plugin-name>-v<target-version>`; lists available tags for that plugin if it's not found.
2. Restores `plugins/<name>/` to exactly the state recorded at that tag (`git checkout <tag> -- plugins/<name>`) — this stages a new commit's worth of changes, it does **not** rewrite git history.
3. Validates the restored version.

Review (`git diff --cached -- plugins/<name>`) and commit/push yourself:

```shell
git commit -m "revert(<plugin-name>): roll back to v<target-version>"
git push
```

## Why no site-deploy rollback script here

The GitHub Pages site (see `docs/github-pages-ui-spec.md`) doesn't have a deploy pipeline yet — there's nothing to roll back. Once `deploy-site.yml` exists, the plan is to give it a `workflow_dispatch` input for a `ref`, so a bad deploy is fixed by re-running the workflow against a known-good commit — no custom script needed for that.
