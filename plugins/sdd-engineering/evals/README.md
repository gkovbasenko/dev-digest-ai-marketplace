# evals

Scaffold for smoke evals of this plugin's skills and agents. No runnable evals
exist yet — this directory documents intended coverage as a TODO for the next
iteration, rather than shipping fabricated eval files that were never actually
run.

## Planned coverage

- **Namespaced skill preload** — installing `sdd-engineering` alongside its
  dependencies and confirming `Skill(engineering-paved-path:<name>)` loads for
  every skill tagged by `implementer`'s routing table, with no "missing skill"
  warning.
- **Module-shape discovery** — running `spec-creator`/`implementation-planner`
  against a few representative repo layouts (single-module, monorepo with
  multiple manifests, workspace-tool-declared modules) and confirming they
  name real directories instead of falling back to invented module names.
- **Verification command resolution** — confirming `implementer`/
  `plan-verifier`/`run-plan` correctly (a) prefer an explicit `Verify:`, (b)
  fall back to a discovered `package.json`/`Makefile` script, and (c) report
  **unverified** rather than silently passing when neither exists.
- **`run-plan`'s command safety gate** — confirming a `Verify:` string with
  shell metacharacters or a path escaping the repo is rejected and surfaced
  for approval instead of executed.

## Adding an eval

Once a harness exists for this repository's eval format, add cases here as
`evals/<case-name>/` with the scenario input and expected outcome. Until then,
treat this file as the spec for what "done" looks like.
