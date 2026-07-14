# Changelog

Формат за [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), версіонування — [SemVer](https://semver.org/).

## [1.0.0] - 2026-07-14

### Changed
- Перший стабільний реліз. Версія піднята з `0.2.0` до `1.0.0`, щоб `^1.0.0`-constraints у залежних плагінів (`architecture-review`, `sdd-engineering`) резолвились через git-теги (`engineering-paved-path--v1.0.0`) на local-folder marketplace (Claude Code ≥ 2.1.196).

## [0.2.0] - 2026-07-14

### Changed
- Перейменовано з `engineering-skills` на `engineering-paved-path`.
- `engineering-insights` узагальнено: прибрано жорсткий список модулів DevDigest, worked example замінено на нейтральний.

## [0.1.0] - 2026-07-14

### Added
- Перенесено з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest), `.claude/skills/`: 15 spec/code-skills, спільних для `sdd-engineering` і `architecture-review`.
