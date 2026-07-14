# Changelog

Формат за [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), версіонування — [SemVer](https://semver.org/).

## [1.0.0] - 2026-07-14

### Changed
- Перший стабільний реліз. Версія піднята з `0.1.0` до `1.0.0`, щоб `^1.0.0`-constraint у `sdd-engineering` резолвився через git-тег `research-tools--v1.0.0` на local-folder marketplace (Claude Code ≥ 2.1.196). Контент плагіна не змінювався.

## [0.1.0] - 2026-07-14

### Added
- Перенесено з [gkovbasenko/dev-digest](https://github.com/gkovbasenko/dev-digest): агенти `researcher` (read-only пошук по коду) і `web-researcher` (read-only пошук в інтернеті), навмисно розділені з міркувань безпеки.
