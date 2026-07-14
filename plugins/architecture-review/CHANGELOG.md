# Changelog

Формат за [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), версіонування — [SemVer](https://semver.org/).

## [1.0.0] - 2026-07-14

### Changed
- Перший стабільний реліз. Версія піднята з `0.2.0` до `1.0.0`; залежність `engineering-paved-path` піднята до `^1.0.0`, щоб резолвитись через git-тег `architecture-review--v1.0.0` на local-folder marketplace (Claude Code ≥ 2.1.196).

## [0.2.0] - 2026-07-14

### Changed
- `architecture-reviewer` узагальнено: прибрано hardcoded посилання на DevDigest-шляхи (`reviewer-core/CLAUDE.md`, DI-контейнер, `api.ts`, `vendor/ui`, contract mirror). Тепер агент шукає repository-local rule-каталог і документацію меж цільового репозиторію; недокументовані спостереження звітує як `Suggestion`, не `Critical`.
- Залежність перейменована на `engineering-paved-path` (з `engineering-skills`), переведена на об'єктну форму з semver-range.
- Skill-виклики namespaced під `engineering-paved-path:`.

## [0.1.0] - 2026-07-14

### Added
- Перенесено з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest): агент `architecture-reviewer` (read-only, dependency direction / module boundaries / coupling / layering).
