# architecture-review

Read-only агент **architecture-reviewer** (sonnet, `Read, Grep, Glob, Bash, Skill`): рецензує dependency direction, межі модулів, coupling і layering проти Clean/Hexagonal/DDD. Звітує лише high-signal знахідки — з severity (Critical/Warning/Suggestion), точним `file:line` і verbatim-цитатою порушеного правила. Ніколи не редагує код.

Не займається: логічними/correctness-багами (це `/code-review`) і покриттям вимог (це `sdd-engineering:plan-verifier`) — три окремі осі рев'ю, кожна свого плагіна/skill-у.

## Залежності

- `engineering-paved-path` (`^0.2.0`) — завантажує `engineering-paved-path:architecture-patterns`, `engineering-paved-path:typescript-expert`, `engineering-paved-path:security` завжди, плюс стек-специфічні skills залежно від того, яку сторону (server/client) рецензує.

Використовується як залежність плагіна `sdd-engineering` (`/run-plan` спавнить його на етапі review), але встановлюється і самостійно.

Джерело: [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest), `.claude/agents/architecture-reviewer.md`.
