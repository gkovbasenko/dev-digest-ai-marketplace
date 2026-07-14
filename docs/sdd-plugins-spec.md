# Специфікація: плагіни marketplace для SDD Engineering

> Джерело: `.claude/` директорія репозиторію [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest) (агенти, команди, skills, hooks, скрипти). Ця версія замінює попередню чернетку — тепер на основі реального контенту, не здогадок.

## 0. Що саме є у джерелі (мапа `.claude/`)

```
.claude/
├── agents/            10 агентів (spec-creator, implementation-planner, implementer,
│                       researcher, web-researcher, test-writer, architecture-reviewer,
│                       architecture-reviewer-lite, plan-verifier, doc-writer)
├── commands/           run-plan.md, workflow-retro.md   ← "Run Plan" skill і "Retro" workflow
├── hooks/               guard-write-path.mjs (+ .test.mjs)
├── scripts/workflow-retro/parse_run.py    ← допоміжний скрипт для /workflow-retro
├── skills/              15 skills (перелік нижче)
└── settings.json        wiring hooks (PreToolUse: git push, Write|Edit)
```

**Ключове відкриття:** "Retro" технічно реалізовано як **команда** (`commands/workflow-retro.md`), так само як "Run Plan" (`commands/run-plan.md`) — обидва мають frontmatter `description` + `argument-hint`, це формат командних skills (плоский `.md`-файл), а не окремий "workflow"-компонент. У Claude Code plugin-системі це відповідає `commands/` (плоскі skill-файли).

---

## 1. Огляд плагінів (4 штуки)

| Плагін (kebab-case) | Тип | Склад |
|---|---|---|
| `sdd-engineering` | Основний | 4 агенти + команда `run-plan` + команда `workflow-retro` + hook-guard + скрипт retro-парсера |
| `research-tools` | Reusable / dependency | агент `researcher` (+ ймовірно `web-researcher`, див. §3) |
| `architecture-review` | Reusable / dependency | агент `architecture-reviewer` (+ ймовірно lite-варіант, див. §4) |
| `engineering-skills` (робоча назва) | Reusable / dependency | усі 15 spec/code-skills, спільні для `sdd-engineering` і `architecture-review` |

`sdd-engineering` і `architecture-review` обидва декларують `engineering-skills` у своєму `dependencies` (`plugin.json`) — це і є той самий "reusable"-механізм, про який ви питали. `research-tools` жодних skills не використовує (в оригіналі `researcher`/`web-researcher` взагалі не мають `Skill` у переліку `tools`), тож залежності від `engineering-skills` йому не треба.

---

## 2. Плагін `sdd-engineering`

```
plugins/sdd-engineering/
├── .claude-plugin/
│   └── plugin.json                 # dependencies: research-tools, architecture-review, engineering-skills
├── agents/
│   ├── spec-creator.md
│   ├── implementation-planner.md
│   ├── implementer.md
│   └── plan-verifier.md
├── commands/
│   ├── run-plan.md                 # "Run Plan"
│   └── workflow-retro.md           # "Retro"
├── hooks/
│   └── hooks.json                  # PreToolUse Write|Edit → guard-write-path.mjs
├── scripts/
│   ├── guard-write-path.mjs
│   ├── guard-write-path.test.mjs
│   └── workflow-retro/
│       └── parse_run.py
├── README.md
└── CHANGELOG.md
```

### Агенти (грунтовано на оригіналі)

| Агент | Модель | Роль |
|---|---|---|
| **spec-creator** | opus | Інтерактивно пише **одну** SDD-специфікацію `specs/SPEC-<дата>-<slug>.md` з acceptance criteria у форматі **EARS** (`AC-N` + `Verify:`). Аналізує код і дизайни, шукає прогалини (edge cases, UX, cross-module), питає користувача через `AskUserQuestion`. Пише **лише** під `specs/`; фан-аут пошуків делегує `researcher`/`web-researcher` через `Task`. |
| **implementation-planner** | opus | Бере вже готові вимоги (spec або тікет) і перетворює на **Implementation Plan** → `docs/plans/<slug>.plan.md`. Верифікує вимоги проти коду, питає multi-agent vs single-agent режим виконання, тегує кожен task конкретними skills. Не пише код і не редагує специфікацію. |
| **implementer** | sonnet | Виконує **один** скоупнутий task з плану: завантажує потрібний skill-набір за модулем (backend/UI/…), сам себе верифікує (typecheck + тести), рев'ю лише власного diff. |
| **plan-verifier** | sonnet | Незалежний read-only грейдер: перевіряє кожен `AC-N`/requirement PASS/PARTIAL/FAIL, **запускає** verify-команди й читає exit code (не довіряє заявам про "готово"). Фокус — покриття вимог, не якість коду. |

### Команда `run-plan` ("Run Plan")

Оркестратор, що виконує вже написаний план: **Implement (N implementer-ів паралельно/послідовно) → Integration gate (typecheck+test) → Review (architecture-reviewer + `/code-review`) → Fix loop (≤2 ітерації) → Final gate (plan-verifier) → Звіт**.

⚠️ **Важливий нюанс — 2 зовнішні залежності всередині цієї команди:**
1. Спавнить агента **`architecture-reviewer`** — це агент з **іншого** нашого плагіна (`architecture-review`). Тому `sdd-engineering` має декларувати залежність від `architecture-review`.
2. Викликає **`/code-review`** skill — це skill з **офіційного** Anthropic-плагіна `code-review` (marketplace `claude-plugins-official`), не з нашого репозиторію. Це crossmarketplace-залежність — Claude Code підтримує це через `allowCrossMarketplaceDependenciesOn` у `marketplace.json`, але треба свідомо вирішити, чи тягнемо цю зовнішню залежність, чи замінюємо власним еквівалентом (див. відкрите питання №3).

### Команда `workflow-retro` ("Retro")

Ретроспектива multi-agent запуску (типово — після `/run-plan`): парсить session-транскрипт (`scripts/workflow-retro/parse_run.py --latest` або конкретний файл), рахує метрики (roster, waves, тривалість, token usage оркестратора — **не** subagent-ів, це принципова межа, задокументована в самому файлі), звіряє з `git diff --stat`, пише звіт у `docs/retros/<дата>-<slug>.md` і **пропонує** (не пише сама) нові записи в `INSIGHTS.md` через `engineering-insights` skill, після явного підтвердження користувача.

Потребує бандлити `parse_run.py` всередині плагіна (`scripts/workflow-retro/parse_run.py`, викликається як `python3 "${CLAUDE_PLUGIN_ROOT}/scripts/workflow-retro/parse_run.py"`).

### Hook `guard-write-path`

`PreToolUse` на `Write|Edit` — технічний бекстоп для write-меж `spec-creator` (→ `specs/`) і `implementation-planner` (→ `docs/plans/`), бо промпт-обмеження саме по собі можна обійти prompt-injection-ом. Два шари: deny-list критичних шляхів (`.git/`, `~/.ssh`, `.env*`, `.claude/settings*`) + repo-jail (блокує будь-який шлях поза коренем репо). При переносі в плагін — замінити `$CLAUDE_PROJECT_DIR/.claude/hooks/...` на `${CLAUDE_PLUGIN_ROOT}/scripts/guard-write-path.mjs`.

### README.md і CHANGELOG.md

`README.md` описує ланцюжок: **spec-creator → (researcher/web-researcher) → implementation-planner → `/run-plan` (implementer ×N → integration gate → architecture-reviewer + `/code-review` → fix loop → plan-verifier) → `/workflow-retro`**, і три різні "осі" рев'ю (architecture-reviewer = межі, `/code-review` = коректність, plan-verifier = покриття вимог — жодна не замінює іншу).

`CHANGELOG.md` — semver-історія релізів плагіна, синхронізована з `version` у `plugin.json`.

---

## 3. Плагін `research-tools`

```
plugins/research-tools/
├── .claude-plugin/
│   └── plugin.json
├── agents/
│   ├── researcher.md
│   └── web-researcher.md        # див. відкрите питання нижче
└── README.md
```

- **researcher** (sonnet, `Read, Grep, Glob, Bash`) — read-only пошук **у коді репозиторію**: файли, конфіги, патерни, git-історія. Без мережі.
- **web-researcher** (sonnet, `WebSearch, WebFetch`) — read-only пошук **в інтернеті**, з посиланнями. Без файлової системи.

**Чому в оригіналі вони навмисно розділені (важливий security-нюанс, варто зберегти):** один агент з одночасним доступом до файлів **і** до вебу утворює "летальну трійцю" (private data + untrusted content + канал для ексфільтрації) — промпт-ін'єкція зі сторінки могла б прочитати секрет і "злити" його через сконструйований URL. Розділення на два агенти структурно прибирає цей шлях: жоден не має обох повноважень одночасно.

**Відкрите питання:** ви назвали плагін "Research Tools з агентом Researcher" (однина) — рекомендую все ж включити обидва (`researcher` + `web-researcher`), зберігши цей security-split, бо `spec-creator` в оригіналі делегує саме обом. Якщо хочете лишити тільки `researcher` — скажіть, і я приберу `web-researcher` з першого зрізу.

---

## 4. Плагін `architecture-review`

```
plugins/architecture-review/
├── .claude-plugin/
│   └── plugin.json
├── agents/
│   └── architecture-reviewer.md     # + architecture-reviewer-lite.md? (див. нижче)
└── README.md
```

- **architecture-reviewer** (sonnet, `Read, Grep, Glob, Bash, Skill`) — "строгий" варіант: цитує точний **rule id** з `.claude/skills/server-architecture/rules/forbidden.md` тощо, вимагає verbatim-докази, severity Critical/Warning/Suggestion + явний `Gate: PASS/FAIL`.
- **architecture-reviewer-lite** — розслаблений варіант: без вимоги цитувати точний задокументований rule id, без `Bash`, 5-рівнева severity (`critical/high/medium/low/info`), явний purpose "не review стилю/безпеки/тестів — це для `pr-self-review` і `code-review`".

**Відкрите питання:** ви назвали лише "Architecture Reviewer" — беремо тільки повний (строгий) варіант, чи додаємо й lite як другий агент того ж плагіна (для дешевших/швидших рев'ю)? Також помітив нюанс: `architecture-reviewer-lite.md` у frontmatter посилається на skills `onion-architecture` і `frontend-architecture`, яких **немає** у каталозі `.claude/skills/` (найближчі реальні відповідники — `architecture-patterns` і `ui-architecture`) — це, схоже, застарілі/помилкові назви в оригіналі, які варто виправити під час перенесення, а не копіювати як є.

---

## 5. Плагін `engineering-skills` (спільні skills — reusable dependency)

Повний каталог з `.claude/skills/README.md`, перенесений як є:

| Skill | Хто використовує (з наших 3 функціональних плагінів) |
|---|---|
| `architecture-patterns` | spec-creator, implementation-planner/implementer (server-tag), architecture-reviewer |
| `typescript-expert` | implementation-planner/implementer (усі routes), plan-verifier, architecture-reviewer |
| `security` | spec-creator, implementation-planner/implementer (усі routes), architecture-reviewer |
| `engineering-insights` | implementation-planner/implementer (усі routes), plan-verifier, workflow-retro |
| `mermaid-diagram` | spec-creator, implementation-planner (діаграми) |
| `zod` | implementation-planner/implementer routing, plan-verifier |
| `server-architecture` | spec-creator (server-модуль) |
| `ui-architecture` | spec-creator (client-модуль) |
| `fastify-best-practices` | implementer (backend), architecture-reviewer |
| `drizzle-orm-patterns` | implementer (backend), architecture-reviewer |
| `postgresql-table-design` | implementer (backend) |
| `next-best-practices` | implementer (UI), architecture-reviewer |
| `react-best-practices` | implementer (UI), architecture-reviewer |
| `react-testing-library` | implementer (UI, тести) |
| `pr-self-review` | окремо — викликається git-push hook-ом (не одним із 4 агентів напряму) |

`dependency-checker` — існує як директорія в `.claude/skills/`, але **не** згаданий у `.claude/skills/README.md`-каталозі і не зустрічається в жодному з прочитаних агентів/команд. Потребує уточнення в оригіналі, перш ніж переносити.

`research-tools` не залежить від `engineering-skills` — обидва його агенти не мають `Skill` серед дозволених tools.

---

## 6. Реєстрація в `.claude-plugin/marketplace.json` (ескіз)

```json
{
  "name": "engineering-skills",
  "source": "./plugins/engineering-skills",
  "description": "Shared engineering skills (architecture, stack best-practices, security, insights) reused by sdd-engineering and architecture-review"
},
{
  "name": "research-tools",
  "source": "./plugins/research-tools",
  "description": "Read-only codebase + web research agents"
},
{
  "name": "architecture-review",
  "source": "./plugins/architecture-review",
  "description": "Architecture boundary reviewer agent(s)"
},
{
  "name": "sdd-engineering",
  "source": "./plugins/sdd-engineering",
  "description": "Spec-Driven Development Engineering: spec → plan → run-plan → retro"
}
```

`plugins/sdd-engineering/.claude-plugin/plugin.json` матиме приблизно:

```json
{
  "name": "sdd-engineering",
  "version": "0.1.0",
  "dependencies": [
    "research-tools",
    "architecture-review",
    "engineering-skills"
  ]
}
```

---

## 7. Свідомо відкладено з першого зрізу (не входить зараз)

- Агенти `test-writer` і `doc-writer` з оригіналу — ви їх не називали серед чотирьох; можемо додати пізніше окремим плагіном або в `sdd-engineering`.
- `settings.json`-hook на `Bash(git push*)`, що прогрілює `pr-self-review` skill перед пушем — це проєктна звичка, а не частина SDD-циклу; можна оформити окремим невеликим плагіном пізніше.
- Уся інша частина репозиторію (`client/`, `server/`, `agent-runner/`, `e2e/`, `.devdigest/` тощо) — прикладний код продукту dev-digest, не стосується marketplace.

---

## 8. Рішення (ухвалено) і статус реалізації

1. **research-tools**: обидва — `researcher` + `web-researcher`. ✅ Перенесено.
2. **architecture-review**: тільки повний `architecture-reviewer` (без lite-варіанту). ✅ Перенесено.
3. **`/run-plan` → `/code-review`**: лишили crossmarketplace-залежність. ✅ `allowCrossMarketplaceDependenciesOn: ["claude-plugins-official"]` додано в кореневий `marketplace.json`; `sdd-engineering/plugin.json` декларує `{ "name": "code-review", "marketplace": "claude-plugins-official" }`.
4. Назва спільного skills-плагіна — **`engineering-skills`**. ✅
5. `dependency-checker` skill — **не перенесено** в цьому зрізі (недокументований у джерелі, жоден агент/команда на нього не посилається). Позначено в `plugins/engineering-skills/README.md` як свідомо відкладене.
6. Скріншоти/посилання — джерелом став реальний репозиторій [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest) (клоновано напряму), він повністю покрив потрібний контент; додаткові скріншоти не знадобились.

**Статус:** усі 4 плагіни створено (`plugins/engineering-skills`, `plugins/research-tools`, `plugins/architecture-review`, `plugins/sdd-engineering`), зареєстровано в `.claude-plugin/marketplace.json`, `claude plugin validate` проходить без помилок і попереджень для кожного.

---

## 9. Оновлення 2026-07-14 (Крок 3 — «Проєктуємо dependency graph»)

Історичні розділи 1–8 вище лишені як лог рішень першого зрізу. Наступні зміни їх коригують:

1. **Перейменування:** `engineering-skills` → **`engineering-paved-path`** (директорія, `plugin.json.name`, `marketplace.json`-запис + `renames`-мапа для міграції існуючих інсталяцій).
2. **`engineering-insights`** узагальнено: секція "Where to write" більше не перелічує модулі DevDigest (`server/`, `client/`, `reviewer-core/`, `e2e/`) — замінена на generic-правило "найближчий module-level `INSIGHTS.md`, інакше repo-root". Worked example замінено на нейтральний.
3. **`architecture-reviewer`** узагальнено: прибрано hardcoded посилання на `.claude/skills/server-architecture/rules/forbidden.md`, `reviewer-core/CLAUDE.md` та жорстко закодовані боундарі DevDigest (DI-контейнер, `api.ts`, `vendor/ui`, contract mirror). Тепер агент шукає **repository-local** rule-каталог (`**/rules/*.md`, `ARCHITECTURE.md`, `docs/architecture/**`, per-module `CLAUDE.md`) і цитує лише задокументовані в цільовому репозиторії правила; недокументовані спостереження звітуються як `Suggestion`, не `Critical`.
4. **`dependencies`** у кожному `plugin.json` переведено на об'єктну форму з semver-range (`{ "name": ..., "version": "^X.Y.Z" }`), щоб installer коректно показував dependency graph і дедуплікував спільну інсталяцію `engineering-paved-path`.
5. **Namespace:** усі посилання на skills/agents з інших плагінів у промптах — `engineering-paved-path:<skill>`, `research-tools:researcher`/`research-tools:web-researcher`, `architecture-review:architecture-reviewer`, і власні агенти `sdd-engineering` теж зі scope (`sdd-engineering:implementer`, `sdd-engineering:plan-verifier`, `sdd-engineering:spec-creator`, `sdd-engineering:implementation-planner`).

**Свідомо поза межами цього оновлення:** DevDigest-специфічні module-таблиці всередині `spec-creator.md`/`implementation-planner.md`/`implementer.md` (напр. `@devdigest/api`, конкретні шляхи DI-контейнера) і сама DevDigest-прив'язка `server-architecture`/`ui-architecture` skills. `sdd-engineering` лишається проєкт-специфічним orchestration-плагіном; генералізація цього шару — тема окремого наступного кроку.
