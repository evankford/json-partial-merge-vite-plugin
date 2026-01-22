# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2024-01-22

### Added
- Initial release of vite-plugin-json-partial-merge
- Partial import system with `{"type": "partial", "with": "name"}` syntax
- ID transformation options: `prepend`, `replace`, `except`
- Directory merge system with `{"type": "merge", "directory": "path"}` syntax
- Nested partial support (up to 5 levels deep)
- Circular reference detection
- Full TypeScript support with strict typing
- Comprehensive test suite (48 tests, 92.79% coverage)
- Plugin configuration options: `partialsDir`, `include`, `exclude`
- Error handling with clear, actionable error messages
- Complete documentation with examples and best practices

### Features
- Vite plugin for processing JSON files during build
- Reusable JSON configuration blocks (partials)
- Automatic ID conflict resolution with prepending
- Selective inclusion/exclusion of settings
- Multiple file merging for modular configurations
- Source file path tracking for better error messages
- Caching system for improved performance

### Documentation
- Comprehensive README with quick start guide
- API reference with TypeScript types
- Use cases and best practices
- Migration guide from webpack
- Error handling documentation
- MIT license

[0.1.0]: https://github.com/evanford/vite-plugin-json-partial-merge/releases/tag/v0.1.0
