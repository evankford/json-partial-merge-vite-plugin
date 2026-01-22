# vite-plugin-json-partial-merge

A Vite plugin for JSON partial/merge system - ideal for Shopify theme development. This plugin allows you to create reusable JSON configuration blocks and merge multiple JSON files during the build process.

[![npm version](https://img.shields.io/npm/v/vite-plugin-json-partial-merge.svg)](https://www.npmjs.com/package/vite-plugin-json-partial-merge)
[![Test Coverage](https://img.shields.io/badge/coverage-92.79%25-brightgreen.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## Features

- **Partial Imports**: Import reusable JSON configuration blocks
- **ID Transformations**: Prepend prefixes or replace IDs to avoid conflicts
- **Selective Inclusion**: Exclude specific settings using the `except` option
- **Directory Merging**: Combine multiple JSON files into a single array
- **Nested Partials**: Partials can reference other partials (up to 5 levels deep)
- **Type-Safe**: Full TypeScript support with strict type checking
- **Well-Tested**: 92.79% code coverage with comprehensive test suite

## Installation

```bash
npm install -D vite-plugin-json-partial-merge
```

```bash
pnpm add -D vite-plugin-json-partial-merge
```

```bash
yarn add -D vite-plugin-json-partial-merge
```

## Quick Start

### 1. Configure Vite

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import jsonPartialMerge from 'vite-plugin-json-partial-merge';

export default defineConfig({
  plugins: [
    jsonPartialMerge({
      partialsDir: 'src/partials', // Default: 'src/partials'
    }),
  ],
});
```

### 2. Create a Partial

Create a reusable JSON partial in `src/partials/buttonSettings.json`:

```json
[
  {
    "type": "text",
    "id": "button_text",
    "label": "Button Text",
    "default": "Click me"
  },
  {
    "type": "url",
    "id": "button_url",
    "label": "Button URL",
    "default": "#"
  }
]
```

### 3. Use the Partial

Reference the partial in your JSON file:

```json
{
  "name": "Hero Section",
  "settings": [
    {
      "type": "text",
      "id": "title",
      "label": "Title"
    },
    {
      "type": "partial",
      "with": "buttonSettings"
    }
  ]
}
```

### 4. Build

During the Vite build, the partial will be expanded inline:

```json
{
  "name": "Hero Section",
  "settings": [
    {
      "type": "text",
      "id": "title",
      "label": "Title"
    },
    {
      "type": "text",
      "id": "button_text",
      "label": "Button Text",
      "default": "Click me"
    },
    {
      "type": "url",
      "id": "button_url",
      "label": "Button URL",
      "default": "#"
    }
  ]
}
```

## Plugin Options

### `partialsDir`

Directory containing partial JSON files.

- **Type**: `string`
- **Default**: `'src/partials'`

```typescript
jsonPartialMerge({
  partialsDir: 'config/partials',
});
```

### `include`

File patterns to include for processing.

- **Type**: `string | string[]`
- **Default**: `'**/*.json'` (all JSON files)

```typescript
jsonPartialMerge({
  include: ['src/**/*.json', 'config/**/*.json'],
});
```

### `exclude`

File patterns to exclude from processing.

- **Type**: `string | string[]`
- **Default**: `undefined`

```typescript
jsonPartialMerge({
  exclude: ['node_modules/**', 'dist/**'],
});
```

## Directive Syntax

### Partial Import

Import a reusable partial:

```json
{
  "type": "partial",
  "with": "partialName"
}
```

### Partial with ID Prefix

Add a prefix to all IDs to avoid conflicts:

```json
{
  "type": "partial",
  "with": "buttonSettings",
  "prepend": "hero"
}
```

**Result**: `button_text` → `hero_button_text`

### Partial with ID Replacement

Map specific IDs to new values:

```json
{
  "type": "partial",
  "with": "buttonSettings",
  "replace": {
    "button_text": "cta_text",
    "button_url": "cta_url"
  }
}
```

**Result**: `button_text` → `cta_text`, `button_url` → `cta_url`

### Partial with Exclusions

Omit specific settings from the partial:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "except": ["background_image", "anchor_id"]
}
```

### Combining Options

You can use multiple options together:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "prepend": "hero",
  "except": ["hero_background_image"],
  "replace": {
    "padding_top": "custom_padding_top"
  }
}
```

**Processing order**: `replace` → `prepend` → `filter`

### Directory Merge

Merge multiple JSON files from a directory:

```json
{
  "type": "merge",
  "directory": ".",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

**Use case**: Consolidate modular configuration files into a single array (e.g., Shopify theme settings).

## Use Cases

### Shopify Theme Development

This plugin was designed for Shopify theme development, where you often need to:

1. Share common settings across multiple sections
2. Build a consolidated `settings_schema.json` from modular config files
3. Avoid ID conflicts when reusing settings

#### Example: Building Theme Settings

**Directory structure**:
```
src/config/
  settings_schema.json → {"type": "merge", "directory": ".", "except": [...]}
  0_theme_info.json    → {"name": "theme_info", ...}
  1_colors.json        → {"name": "Colors", "settings": [...]}
  2_buttons.json       → {"name": "Buttons", "settings": [...]}
  settings_data.json   → (excluded from merge)
```

**Build output** (`dist/config/settings_schema.json`):
```json
[
  {"name": "theme_info", ...},
  {"name": "Colors", "settings": [...]},
  {"name": "Buttons", "settings": [...]}
]
```

## Best Practices

1. **Keep partials focused**: One concern per partial (e.g., visibility, buttons, colors)
2. **Use descriptive names**: `buttonSettings` instead of `buttons`
3. **Avoid deep nesting**: Max 2-3 levels of partial-in-partial
4. **Minimize `replace`**: Prefer `prepend` or inline settings for clarity
5. **Test builds**: Ensure partials expand correctly with `npm run build`
6. **Alphabetical ordering**: Name config files with numeric prefixes (`0_`, `1_`, `2_`) to control merge order

## Error Handling

### Partial must have "with"

**Error**: `Partials must have a "with" property`

**Fix**: Ensure the `"with"` property is present and points to a valid partial name.

```json
{
  "type": "partial",
  "with": "partialName"  // ← Required
}
```

### Partial must be array

**Error**: `All partials must be arrays!`

**Fix**: Ensure partial files export an array `[...]`, not an object `{...}`.

```json
// ✓ Correct
[
  {"type": "text", "id": "heading"}
]

// ✗ Incorrect
{
  "setting": {"type": "text", "id": "heading"}
}
```

### Could not load partial

**Error**: `Could not load partial: partialName.json not found`

**Fix**: Check that `src/partials/partialName.json` exists and has valid JSON syntax.

### Circular reference

**Error**: `Circular partial reference detected: partialName`

**Fix**: Check for circular partial references (A includes B, B includes A).

### Could not read directory

**Error**: `Could not read directory: directoryPath`

**Fix**: Ensure the `directory` path in merge directive is correct and accessible.

## TypeScript

The plugin is written in TypeScript and provides full type definitions out of the box.

```typescript
import jsonPartialMerge, { 
  type PluginOptions,
  type PartialOptions,
  type MergeOptions,
} from 'vite-plugin-json-partial-merge';

const options: PluginOptions = {
  partialsDir: 'src/partials',
  include: '**/*.json',
};
```

## API Reference

### `jsonPartialMerge(options?: PluginOptions): Plugin`

Creates a Vite plugin instance.

**Parameters**:
- `options` (optional): Plugin configuration

**Returns**: Vite plugin object

### Types

#### `PluginOptions`

```typescript
interface PluginOptions {
  partialsDir?: string;           // Default: 'src/partials'
  include?: string | string[];     // Default: '**/*.json'
  exclude?: string | string[];     // Default: undefined
}
```

#### `PartialOptions`

```typescript
interface PartialOptions {
  type: 'partial';
  with: string;                   // Partial file name (without .json)
  replace?: Record<string, string>; // ID remapping
  prepend?: string;               // ID prefix
  except?: string[];              // IDs to exclude
}
```

#### `MergeOptions`

```typescript
interface MergeOptions {
  type: 'merge';
  directory: string;              // Relative path to directory
  except?: string[];              // Filenames to exclude
}
```

## Migration from Webpack

If you're migrating from the webpack implementation:

1. Replace `MergeJsonPlugin` with explicit `{"type": "merge"}` directives in your JSON files
2. Update your build config from webpack to Vite
3. Change `partialsDir` path if needed (webpack used relative paths)
4. The processing logic is identical - no changes needed to partial files

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT © Evan Ford

## Related

- [Vite](https://vitejs.dev/) - Next generation frontend tooling
- [Shopify Theme Development](https://shopify.dev/docs/themes)

---

**Note**: This system is deprecated and will be replaced with JSONC-to-JSON conversion in the future. Avoid adding new complex partial dependencies.
