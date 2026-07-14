# evals

Scaffold for smoke evals of this plugin's skills and agents. No automated
harness exists yet — the checklist below was verified manually (structural
audit of the agent/skill definitions plus a small number of live spot-checks
in a running session) rather than via a repeatable eval runner. Treat it as
the current source of truth on coverage, and as the spec for what an
automated version should assert.

## Verified coverage (manual pass, 2026-07-15)

- **`spec-creator` asks clarifying questions and writes a spec without
  implementation details** — PASS. `agents/spec-creator.md` workflow step 3
  ("Clarify") requires `AskUserQuestion` before finalizing; the spec template
  has no "how to build it" section — that's deliberately deferred to
  `implementation-planner`.
- **`implementation-planner` reads a finished spec instead of re-inventing
  requirements** — PASS. `agents/implementation-planner.md`: "If your input
  is an approved `SPEC-*`... treat the requirements as settled — do not
  re-derive scope or re-litigate."
- **`run-plan` hands tasks to `implementer`** — PASS. `skills/run-plan/SKILL.md`
  stage 1 parses the plan's `Tasks` and spawns one `sdd-engineering:implementer`
  per task (parallel waves or sequential, per the plan's execution mode).
- **Review gate calls the generalized `architecture-reviewer` from the
  dependency plugin** — PASS. `skills/run-plan/SKILL.md` stage 3 spawns
  `architecture-review:architecture-reviewer`, declared as a dependency in
  `.claude-plugin/plugin.json`; its own description is repo-agnostic
  ("this repository's own documented boundaries"), not hardcoded to any
  fixed project.
- **`plan-verifier` grades implementation against acceptance criteria** —
  PASS. `agents/plan-verifier.md`: "that spec's `AC-N` acceptance
  criteria... are the authoritative checklist — grade each `AC-N`."
- **`workflow-retro` never runs automatically, only on explicit invocation** —
  PASS, confirmed both statically and live. `skills/workflow-retro/SKILL.md`
  sets `disable-model-invocation: true`; live-checked in a session with this
  plugin installed, `sdd-engineering:run-plan` and
  `sdd-engineering:workflow-retro` do not appear in the model's own
  available-skill list at all (unlike the always-offered
  `engineering-paved-path:*` skills) — the harness removes them from
  model-invocable candidates entirely, not just by convention.
- **Preloaded skills are namespaced `engineering-paved-path:*` with no
  missing-skill warnings** — PASS, confirmed live. Every skill name tagged
  across the four agents matches an actually-installed skill in the
  `engineering-paved-path` dependency; spot-invoking
  `Skill(engineering-paved-path:mermaid-diagram)` resolved cleanly to
  `plugins/engineering-paved-path/skills/mermaid-diagram` with no error.
- **SDD workflow does not activate on an unrelated request** — PASS. The
  four SDD agents are `Task`/`Agent`-invoked subagent types, never
  auto-triggered background skills — they only spawn when the orchestrating
  model deliberately calls them. Their descriptions are narrowly scoped
  ("Use before planning/implementation when the WHAT needs to be pinned
  down", "Use when the WHAT is known and the HOW must be worked out"),
  reducing false-positive triggering.

## Known gap

This checklist is not re-runnable — it depended on reading the agent/skill
markdown by hand and a couple of ad hoc live checks in one session. It does
not yet catch a future regression (e.g. someone editing
`disable-model-invocation` out of `workflow-retro`, or a skill rename that
breaks the `engineering-paved-path:` routing table) without a human repeating
this pass.

## Adding an eval

Once a harness exists for this repository's eval format, turn each bullet
above into a case under `evals/<case-name>/` with the scenario input and
expected outcome, so the check can be re-run instead of re-derived by hand.
Particularly worth automating first: the `disable-model-invocation` check
(grep the frontmatter) and the skill-namespace cross-reference (diff the
routing tables in the four agent files against the skill list actually
shipped by `engineering-paved-path`).
