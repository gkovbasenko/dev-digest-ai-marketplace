# sdd-engineering

Spec-Driven Development Engineering — плагін, що переносить цикл SDD з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest) у перевикористовуваний, repo-agnostic Claude Code plugin. Не прив'язаний до фіксованого набору модулів чи стеку: `spec-creator` і `implementation-planner` самі визначають форму репозиторію (single-module / monorepo / workspace-tool) на старті кожного запуску — див. [COMPATIBILITY.md](./COMPATIBILITY.md) щодо вимог до версії Claude Code.

## Як усе працює разом

```
sdd-engineering:spec-creator                     (агент, opus)
  │  визначає форму репозиторію, пише specs/SPEC-<дата>-<slug>.md з EARS acceptance criteria (AC-N + Verify:)
  │  делегує фан-аут пошуків -> research-tools:researcher / research-tools:web-researcher
  ▼
sdd-engineering:implementation-planner           (агент, opus)
  │  бере approved spec, верифікує проти коду, питає multi-agent vs single-agent
  │  пише docs/plans/<slug>.plan.md, тегує кожен task конкретними skills і реальними verify-командами
  ▼
/sdd-engineering:run-plan <path-to-plan>         (skill — оркестратор)
  │  1. Implement    — sdd-engineering:implementer x N (sonnet)
  │  2. Integration gate — resolved verify-команди по кожному зачепленому модулю
  │  3. Review        — architecture-review:architecture-reviewer (плагін architecture-review)
  │                      + /code-review (офіційний skill з claude-plugins-official)
  │  4. Fix loop       — ≤2 ітерації, тільки Critical/Warning
  │  5. Final gate     — sdd-engineering:plan-verifier: PASS/PARTIAL/FAIL по кожному AC-N
  ▼
/sdd-engineering:workflow-retro [--latest | slug]  (skill)
     парсить session-транскрипт (${CLAUDE_SKILL_DIR}/scripts/parse_run.py),
     пише docs/retros/<дата>-<slug>.md,
     ПРОПОНУЄ (не пише сама) нові записи в INSIGHTS.md через engineering-paved-path:engineering-insights — тільки після підтвердження.
```

Три осі рев'ю в `/sdd-engineering:run-plan` — різні, жодна не замінює іншу:
- **architecture-review:architecture-reviewer** — межі/dependency direction/coupling.
- **`/code-review`** — коректність (баги).
- **sdd-engineering:plan-verifier** — покриття вимог (фінальний гейт, реально запускає resolved verify-команди).

`run-plan` і `workflow-retro` — це skills (`skills/run-plan/`, `skills/workflow-retro/`), не команди: інвокуються тим самим `/name`-синтаксисом, але namespaced під плагін і з `disable-model-invocation: true` — тобто запускаються **лише** явним викликом користувача, ніколи автоматично моделлю.

## Де саме воркфлоу пише файли

| Артефакт | Шлях (відносно кореня проєкту) | Хто пише |
|---|---|---|
| Специфікація | `specs/SPEC-<YYYY-MM-DD>-<slug>.md` | `spec-creator` (єдине, що йому дозволено писати) |
| План реалізації | `docs/plans/<slug>.plan.md` | `implementation-planner` (єдине, що йому дозволено писати) |
| Retro-звіт | `docs/retros/<YYYY-MM-DD>-<slug>.md` | `workflow-retro` |
| Insights (після підтвердження) | `<module>/INSIGHTS.md` або кореневий `INSIGHTS.md` | `implementer`, `plan-verifier`, `workflow-retro` — через `engineering-paved-path:engineering-insights` |

Жоден агент не пише поза цим списком; `implementer` — єдиний, хто редагує сам продуктовий код, і лише в межах файлів, названих задачею плану.

## Залежності цього плагіна

- `research-tools` (`^1.0.0`) — агенти `research-tools:researcher` / `research-tools:web-researcher`, яких викликає `spec-creator`/`implementation-planner`.
- `architecture-review` (`^1.0.0`) — агент `architecture-review:architecture-reviewer`, якого спавнить `/sdd-engineering:run-plan` на етапі review.
- `engineering-paved-path` (`^1.0.0`) — спільні skills (архітектура, security, стек-практики, engineering-insights), які завантажують `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier` з namespace `engineering-paved-path:<skill-name>`.
- `code-review@claude-plugins-official` — офіційний Anthropic-плагін, crossmarketplace-залежність (дозволена через `allowCrossMarketplaceDependenciesOn` у кореневому `marketplace.json`).

`architecture-review` і цей плагін декларують ту саму версію `engineering-paved-path` (`^1.0.0`) — installer дедуплікує її в **одну** спільну інсталяцію. Версійні constraints резолвляться через git-теги — див. [COMPATIBILITY.md](./COMPATIBILITY.md).

## Безпека: write-path guard

`hooks/hooks.json` реєструє `PreToolUse` на `Write|Edit` → `scripts/guard-write-path.mjs`. Це технічний бекстоп для write-меж `spec-creator` (→ `specs/`) і `implementation-planner` (→ `docs/plans/`): deny-list критичних шляхів (`.git/`, `~/.ssh`, `.env*`, `.claude/settings*`) + repo-jail (блокує вихід за межі кореня проєкту). Протестовано `scripts/guard-write-path.test.mjs` (`node --test scripts/guard-write-path.test.mjs`). Відома межа цього захисту — у [COMPATIBILITY.md](./COMPATIBILITY.md#known-limitation).

## Встановлення

```shell
/plugin marketplace add gkovbasenko/dev-digest-ai-marketplace
/plugin install sdd-engineering@dev-digest-ai-marketplace
```

Мінімальна версія Claude Code і чому — [COMPATIBILITY.md](./COMPATIBILITY.md).

Джерело оригінальної реалізації: [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest), директорія `.claude/`.
