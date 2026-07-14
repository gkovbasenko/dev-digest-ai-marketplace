# dev-digest-ai-marketplace

Claude Code plugin marketplace з кастомними skills та плагінами.

## Встановлення

```shell
/plugin marketplace add gkovbasenko/dev-digest-ai-marketplace
/plugin install <plugin-name>@dev-digest-ai-marketplace
```

Для локального тестування:

```shell
/plugin marketplace add ./dev-digest-ai-marketplace
/plugin install <plugin-name>@dev-digest-ai-marketplace
```

## Структура

- `.claude-plugin/marketplace.json` — реєстр плагінів
- `plugins/` — кожен плагін у власній піддиректорії (див. `plugins/README.md`)

## Плагіни

Чотири окремі плагіни, кожен зі своїм `plugin.json` (`author`, `version`, `dependencies`):

| Плагін | Version | Залежності |
|---|---|---|
| `engineering-paved-path` | `1.0.0` | — |
| `research-tools` | `1.0.0` | — |
| `architecture-review` | `1.0.0` | `engineering-paved-path@^1.0.0` |
| `sdd-engineering` | `1.0.0` | `research-tools@^1.0.0`, `architecture-review@^1.0.0`, `engineering-paved-path@^1.0.0`, `code-review@claude-plugins-official` |

## Версіювання: межа відповідальності

Це реальний, а не лише теоретичний поділ — ігнорувати його означає видати оновлення, яке ніхто не отримає, або зламати залежний плагін без жодного релізного коміту в ньому:

- **Версія плагіна** (`plugin.json`'s `version`) описує поведінку **лише цього плагіна**. Підняти `engineering-paved-path` з `1.0.0` до `1.1.0` — це його власний реліз; `version` у `sdd-engineering/plugin.json` при цьому **не змінюється** і лишається `1.0.0`, доки хтось свідомо не розширить `dependencies`-constraint (`^1.0.0` → `^1.1.0` чи ширше) окремим релізним комітом `sdd-engineering`.
- **Коміт або git-тег marketplace фіксує стан усього каталогу**, а не поведінку одного плагіна. Тег `sdd-engineering--v1.0.0` вказує на коміт, у якому `plugins/sdd-engineering/.claude-plugin/plugin.json` мав `version: "1.0.0"` — той самий коміт цілком може містити незалежні зміни в інших трьох плагінах.
- **`/plugin marketplace update` (refresh каталогу) не оновлює вже встановлені плагіни.** Він лише підтягує новий стан marketplace.json і нові git-теги в локальний список доступного. Щоб конкретний встановлений плагін фактично оновився, потрібен окремий `claude plugin update <name>@dev-digest-ai-marketplace` (або фонове авто-оновлення) — і навіть тоді він рухається лише в межах semver-constraint, який заявляють залежні плагіни (див. таблицю вище).

## Валідація

```shell
claude plugin validate .
claude plugin validate ./plugins/<plugin-name> --strict
```