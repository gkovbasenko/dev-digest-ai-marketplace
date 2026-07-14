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

## Валідація

```shell
claude plugin validate .
claude plugin validate ./plugins/<plugin-name> --strict
```