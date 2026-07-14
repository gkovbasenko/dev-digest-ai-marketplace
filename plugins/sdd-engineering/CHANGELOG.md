# Changelog

Формат за [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), версіонування — [SemVer](https://semver.org/).

## [1.0.0] - 2026-07-14

Перший стабільний реліз ("Крок 4: Збираємо sdd-engineering plugin") — формалізує extraction як repo-agnostic плагін, а не проєкт-специфічну копію.

### Fixed
- **Критично (виявлено й виправлено перед публікацією тегу):** `dependencies` у `plugin.json` більше не декларує `code-review@claude-plugins-official`. Ця незадоволена cross-marketplace залежність (плагін не встановлений у `installed_plugins.json`) заважала завантаженню **всього** плагіна `sdd-engineering` — жоден з його агентів (`spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`) чи skills (`run-plan`, `workflow-retro`) не реєструвався, навіть коли плагін явно підключений через `--plugin-dir`/marketplace-install. `/code-review`, який викликає `run-plan`, — вбудований skill Claude Code CLI, не marketplace-плагін, і не потребує окремої декларації залежності.

### Changed
- **Структура:** `commands/run-plan.md` і `commands/workflow-retro.md` конвертовано в `skills/run-plan/SKILL.md` і `skills/workflow-retro/SKILL.md` (той самий `/name`-виклик, тепер namespaced: `/sdd-engineering:run-plan`, `/sdd-engineering:workflow-retro`; обидва з `disable-model-invocation: true` — лише явний виклик, ніколи авто-завантаження моделлю). `scripts/workflow-retro/parse_run.py` перенесено в `skills/workflow-retro/scripts/parse_run.py`; хардкод-шляхи `.claude/scripts/...` замінено на `${CLAUDE_SKILL_DIR}/scripts/parse_run.py`.
- **Прибрано DevDigest-специфіку** з `spec-creator`, `implementation-planner`, `implementer`:
  - Фіксовану таблицю модулів (`server/client/reviewer-core/e2e`, `@devdigest/*`) замінено на спільний крок "Discover the project's shape" — агенти самі шукають ознаки моно-репо/single-module/workspace-tool або питають користувача, а не вгадують назви модулів DevDigest.
  - "Standing constraints" і "Boundary rules (per module)" секції (DI-контейнер, `api.ts`, `vendor/ui`, contract mirror — усе DevDigest-специфічне) замінено на generic вказівку: читати `CLAUDE.md`/`ARCHITECTURE.md` цільового модуля цільового репозиторію.
  - Skill-routing таблиці перекласифіковано з фіксованих назв модулів на domain shape (backend/API, frontend/UI, pure-engine, test-only, shared-contracts); стек-специфічні skills (Fastify/Drizzle/Next/React) тепер явно позначені як опціональні — застосовуються лише якщо цільовий модуль реально на цьому стеку.
- **Verification command resolution:** hardcoded `pnpm typecheck`/`npm run typecheck` таблиці по модулях DevDigest замінено на єдиний протокол (канонічно описаний в `implementer.md`, використовується `plan-verifier` і `run-plan`): `Verify:` з плану → safety-gate (без shell-метасимволів, без виходу за межі репо) → discovery в `package.json`/`Makefile`/`pyproject.toml` цільового модуля → якщо нічого не знайдено, явний статус **unverified**, а не мовчазний skip чи вигадана команда. `run-plan`'s security allowlist (план — untrusted data) генералізовано за тим самим принципом замість фіксованого списку DevDigest-команд.
- Версія піднята з `0.2.0` до `1.0.0`; `dependencies` на `research-tools`/`architecture-review`/`engineering-paved-path` піднято до `^1.0.0` (усі три плагіни синхронно випущені як `1.0.0` в цьому ж кроці, з git-тегами `{plugin}--v1.0.0` для резолву на local-folder marketplace — потребує Claude Code ≥ 2.1.196, див. `COMPATIBILITY.md`).

### Added
- `evals/README.md` — скаффолд smoke-eval покриття; станом на 2026-07-15 доповнено результатами ручної перевірки 8 ключових гарантій воркфлоу (spec-creator питає перед записом, planner не вигадує вимоги, run-plan делегує implementer'ам, review gate кличе architecture-reviewer, plan-verifier звіряє з AC, workflow-retro не auto-invoked, namespace `engineering-paved-path:*` без missing-skill, no-op на нерелевантному запиті) — усі пройшли; без вигаданих eval-файлів, автоматизований harness — ще TODO.
- `COMPATIBILITY.md` — мінімальна версія Claude Code (≥ 2.1.196) з обґрунтуванням, інструкція `claude plugin tag --push` для maintainer'а, нота про secrets (`userConfig.sensitive`, не hardcode), задокументований відомий ліміт write-path guard (не покриває `Bash`).
- README: таблиця "Де саме воркфлоу пише файли" (specs/plans/retros/insights) — явно, а не лише виведено з коду агентів.

### Audit (no changes needed)
- Tool permissions усіх 4 агентів перевірено на принцип найменших прав — уже відповідають задокументованим межам кожного агента.
- Підтверджено: жоден файл плагіна не містить embedded credential.

## [0.2.0] - 2026-07-14

### Changed
- Залежність `engineering-skills` перейменована на `engineering-paved-path` (узгоджено з тим самим перейменуванням у власному плагіні).
- Усі `dependencies` у `plugin.json` переведено з bare strings на об'єктну форму з semver-range (`^0.1.0` / `^0.2.0`), щоб installer показував dependency graph із версіями до підтвердження встановлення.
- Усі посилання на skills та agents з інших плагінів у промптах агентів/команд проставлені з namespace: `engineering-paved-path:<skill>`, `research-tools:researcher` / `research-tools:web-researcher`, `architecture-review:architecture-reviewer`. Власні агенти плагіна також отримали self-scope: `sdd-engineering:implementer`, `sdd-engineering:plan-verifier`, `sdd-engineering:spec-creator`, `sdd-engineering:implementation-planner`.

## [0.1.0] - 2026-07-14

### Added
- Перенесено з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest): агенти `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`.
- Команди `run-plan` та `workflow-retro`.
- Hook `guard-write-path` (write-path guard для `specs/` та `docs/plans/`).
- Скрипт `scripts/workflow-retro/parse_run.py` для парсингу session-транскриптів.
- Залежності: `research-tools`, `architecture-review`, `engineering-skills`, `code-review@claude-plugins-official`.
