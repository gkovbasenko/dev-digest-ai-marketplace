# sdd-engineering

Spec-Driven Development Engineering — плагін, що переносить цикл SDD з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest) у перевикористовуваний Claude Code plugin.

## Як усе працює разом

```
spec-creator                     (агент, opus)
  │  пише specs/SPEC-<дата>-<slug>.md з EARS acceptance criteria (AC-N + Verify:)
  │  делегує фан-аут пошуків -> researcher / web-researcher (research-tools)
  ▼
implementation-planner           (агент, opus)
  │  бере approved spec, верифікує проти коду, питає multi-agent vs single-agent
  │  пише docs/plans/<slug>.plan.md, тегує кожен task конкретними skills
  ▼
/run-plan <path-to-plan>         (команда — оркестратор)
  │  1. Implement    — implementer x N (agent: implementer, sonnet)
  │  2. Integration gate — typecheck + test по кожному зачепленому модулю
  │  3. Review        — architecture-reviewer (плагін architecture-review)
  │                      + /code-review (офіційний skill з claude-plugins-official)
  │  4. Fix loop       — ≤2 ітерації, тільки Critical/Warning
  │  5. Final gate     — plan-verifier: PASS/PARTIAL/FAIL по кожному AC-N
  ▼
/workflow-retro [--latest | slug]  (команда)
     парсить session-транскрипт (scripts/workflow-retro/parse_run.py),
     пише docs/retros/<дата>-<slug>.md,
     ПРОПОНУЄ (не пише сама) нові записи в INSIGHTS.md — тільки після підтвердження.
```

Три осі рев'ю в `/run-plan` — різні, жодна не замінює іншу:
- **architecture-reviewer** — межі/dependency direction/coupling.
- **`/code-review`** — коректність (баги).
- **plan-verifier** — покриття вимог (фінальний гейт, реально запускає тести).

## Залежності цього плагіна

- `research-tools` — агенти `researcher` / `web-researcher`, яких викликає `spec-creator`.
- `architecture-review` — агент `architecture-reviewer`, якого спавнить `/run-plan` на етапі review.
- `engineering-skills` — 14 спільних skills (архітектура, security, стек-практики, engineering-insights), які завантажують `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`.
- `code-review@claude-plugins-official` — офіційний Anthropic-плагін, crossmarketplace-залежність (дозволена через `allowCrossMarketplaceDependenciesOn` у кореневому `marketplace.json`).

## Безпека: write-path guard

`hooks/hooks.json` реєструє `PreToolUse` на `Write|Edit` → `scripts/guard-write-path.mjs`. Це технічний бекстоп для write-меж `spec-creator` (→ `specs/`) і `implementation-planner` (→ `docs/plans/`): deny-list критичних шляхів (`.git/`, `~/.ssh`, `.env*`, `.claude/settings*`) + repo-jail (блокує вихід за межі кореня проєкту). Протестовано `scripts/guard-write-path.test.mjs` (`node --test scripts/guard-write-path.test.mjs`).

## Встановлення

```shell
/plugin marketplace add gkovbasenko/dev-digest-ai-marketplace
/plugin install sdd-engineering@dev-digest-ai-marketplace
```

Джерело оригінальної реалізації: [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest), директорія `.claude/`.
