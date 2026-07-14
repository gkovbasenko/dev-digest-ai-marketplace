# Plugins

Кожен плагін живе у власній піддиректорії тут, наприклад `plugins/my-plugin/`, і містить щонайменше:

```
plugins/my-plugin/
├── .claude-plugin/
│   └── plugin.json
└── skills/
    └── my-skill/
        └── SKILL.md
```

Після додавання нового плагіна зареєструйте його в `../.claude-plugin/marketplace.json` (масив `plugins`), вказавши `name`, `source: "./plugins/my-plugin"` та `description`.
