# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- TypeScript declarations generated from the registry schema and checked by `npm test` (#1).
- Test that each vendor is spelled one way across the registry (#12).
- Test that every signing agent's vendor publishes a key directory in the registry (#13).
- Tests check that crawlers.json keeps its generated formatting and that last_reviewed is not in the future (#14).
- `crawlers.json`: 29 AI crawlers and agents (reviewed 2026-11-23) with user-agent tokens, purpose,
  phase, ad eligibility, and vendor-published IP range files, reverse-DNS suffixes and Web Bot Auth
  key directories.
- JSON Schema (`schema/crawlers.schema.json`, 2020-12).
- Dependency-free checks (`npm test`) for the invariants the CrawlClick API keeps.
- The sync script that exports the registry from the CrawlClick API.

[Unreleased]: https://github.com/crawlclick/crawler-registry/commits/main
