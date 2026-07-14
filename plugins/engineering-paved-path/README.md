# engineering-paved-path

Спільні skills, що перевикористовуються плагінами `sdd-engineering` та `architecture-review`. Жоден із них не має власного набору цих skills — обидва декларують `engineering-paved-path` у своєму `dependencies`. Skills з цього плагіна завантажуються з namespace: `engineering-paved-path:<skill-name>`.

## Каталог

Повний оригінальний каталог зі списком "хто що використовує" — див. [`SKILLS_CATALOG.md`](./SKILLS_CATALOG.md) (перенесено з `.claude/skills/README.md` оригінального репозиторію).

Skills у цьому плагіні: `architecture-patterns`, `drizzle-orm-patterns`, `engineering-insights`, `fastify-best-practices`, `mermaid-diagram`, `next-best-practices`, `postgresql-table-design`, `pr-self-review`, `react-best-practices`, `react-testing-library`, `security`, `server-architecture`, `typescript-expert`, `ui-architecture`, `zod`.

> **Примітка:** в оригінальному репозиторії є ще одна директорія skill — `dependency-checker` — яка не задокументована в каталозі й не використовується жодним з перенесених агентів/команд. Свідомо не перенесена в цей перший зріз; додамо після уточнення з оригіналом.

`research-tools` цей плагін як залежність **не** використовує — його агенти (`researcher`, `web-researcher`) не мають `Skill` серед дозволених інструментів.

> **Історія перейменування:** до 0.2.0 плагін називався `engineering-skills`. Marketplace-запис у `.claude-plugin/marketplace.json` містить `renames` для міграції існуючих інсталяцій.

Джерело: [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest), `.claude/skills/`.
