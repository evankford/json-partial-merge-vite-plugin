# JSON Partial System Specification

## Overview

This build system implements a custom JSON partial/include system for Shopify theme section schemas. It allows reusable JSON configuration blocks to be imported and transformed dynamically during the webpack build process.

**Two Main Features**:

1. **Partials**: Import reusable setting blocks with `{"type": "partial", "with": "name"}`
2. **Directory Merge**: Combine multiple config files with `{"type": "merge", "directory": "path"}`

**Status**: This system is **deprecated** and will be replaced with JSONC-to-JSON conversion in the future. Avoid adding new complex partial dependencies.

---

## Quick Reference

### Partial Import

```json
{ "type": "partial", "with": "partialName" }
```

### Partial with ID Prefix

```json
{ "type": "partial", "with": "partialName", "prepend": "prefix" }
```

### Partial with ID Replacement

```json
{ "type": "partial", "with": "partialName", "replace": { "old_id": "new_id" } }
```

### Partial with Exclusions

```json
{ "type": "partial", "with": "partialName", "except": ["id1", "id2"] }
```

### Directory Merge

```json
{ "type": "merge", "directory": ".", "except": ["settings_data.json"] }
```

---

## Core Concept

Instead of duplicating common settings across multiple section schemas, you can:

1. Define reusable settings arrays in `src/partials/*.json`
2. Import them using a special `{"type": "partial", "with": "..."}` syntax
3. The build process expands these references inline during compilation

---

## File Locations

- **Partial definitions**: `src/partials/*.json`
- **Partial consumers**: `src/sections/*/schema.json`, `src/config/*.json`
- **Processing code**: `webpack.config.js` (functions: `replaceJsonObject`, `deepReplaceJsonPartials`)

---

## Partial File Format

All partial files **must** be JSON arrays containing Shopify setting objects:

```json
[
  {
    "type": "header",
    "content": "Visibility"
  },
  {
    "type": "checkbox",
    "id": "visible_large",
    "label": "Large Screens",
    "default": true
  }
]
```

**Critical**: Partials cannot be objects - only arrays. The system will throw an error otherwise.

---

## Basic Usage

### Simple Import

In your section schema, import a partial using:

```json
{
  "settings": [
    {
      "type": "text",
      "id": "heading",
      "label": "Heading"
    },
    {
      "type": "partial",
      "with": "responsiveVisibility"
    }
  ]
}
```

This expands to inline the contents of `src/partials/responsiveVisibility.json`.

### Nested Partials

Partials can reference other partials:

```json
[
  {
    "type": "partial",
    "with": "textAlignment"
  },
  {
    "type": "partial",
    "with": "responsiveVisibility"
  }
]
```

The system recursively expands all nested references.

---

## Advanced Features

### Directory Merging

Merge multiple JSON files from a directory into a single array:

```json
{
  "type": "merge",
  "directory": "../config",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

**Purpose**: Consolidate all theme configuration files (`src/config/*.json`) into Shopify's `settings_schema.json`.

**Benefits of Explicit Merge**:

- **Self-documenting**: The merge intent is visible in the JSON itself, not hidden in webpack config
- **Version control**: Changes to what gets merged are tracked in git
- **Consistency**: Uses the same directive system as partials
- **Portability**: Works with any build tool, not just webpack
- **Clarity**: Agents and developers can see exactly what's being merged

**How it works**:

1. Reads all `.json` files from the specified directory
2. Processes each file through the partial system (expanding any nested partials)
3. Merges them into a single array
4. Excludes files listed in the `except` array

**Example Structure**:

```
src/config/
  settings_schema.json   → {"type": "merge", "directory": ".", "except": [...]}
  0_theme_info.json      → {"name": "theme_info", ...}
  1_colors.json          → {"name": "Colors", "settings": [...]}
  2_buttons.json         → {"name": "Buttons", "settings": [...]}
  settings_data.json     → Excluded (copied separately)
```

**Output** (`dist/config/settings_schema.json`):

```json
[
  {"name": "theme_info", ...},
  {"name": "Colors", "settings": [...]},
  {"name": "Buttons", "settings": [...]}
]
```

**Parameters**:

- `type`: Must be `"merge"`
- `directory`: Relative path from current file to target directory (`.` for same directory)
- `except`: Array of filenames to exclude (optional)

**Use case**: This is specifically used to build Shopify's theme settings schema from modular config files. Each config file represents one section of the theme settings panel.

**Current vs. Proposed**:

- **Current**: Webpack plugin with glob pattern `./src/config/!(settings_)**.json`
- **Proposed**: Explicit merge directive in `src/config/settings_schema.json`

The explicit approach makes the build process more transparent and easier to maintain.

---

### ID Prepending

Add a prefix to all `id` fields in the imported partial:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "prepend": "policy"
}
```

**Before** (in partial):

```json
[{ "type": "text", "id": "heading", "label": "Heading" }]
```

**After** (in output):

```json
[{ "type": "text", "id": "policy_heading", "label": "Heading" }]
```

**Use case**: Avoid ID conflicts when importing the same partial multiple times.

---

### ID Replacement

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

**Before**:

```json
[
  { "type": "text", "id": "button_text" },
  { "type": "url", "id": "button_url" }
]
```

**After**:

```json
[
  { "type": "text", "id": "cta_text" },
  { "type": "url", "id": "cta_url" }
]
```

---

### Excluding Settings

Omit specific settings from the partial:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "except": ["background_image", "background_opacity", "anchor_id"]
}
```

All settings with those IDs will be filtered out.

**Note**: Works with both original IDs and prepended IDs.

---

### Combining Options

You can use multiple options together:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "prepend": "policy",
  "except": ["background_image", "background_style"],
  "replace": {
    "padding_top": "custom_padding_top"
  }
}
```

**Processing order**:

1. Load partial from `src/partials/sectionSettings.json`
2. Apply ID replacements
3. Apply prepend to all IDs
4. Filter out excluded IDs

---

## Implementation Details

### Processing Flow

1. **Entry point**: `deepReplaceJsonPartials(content)` - Parses JSON string
2. **Main processor**: `replaceJsonObject(obj, key, settings)` - Recursively processes objects/arrays
3. **Directive detection**:
   - When `type === "partial"`, loads file from `src/partials/`
   - When `type === "merge"`, reads directory and merges all JSON files
4. **Transformation**: Applies `prepend`, `replace`, `except` options
5. **Recursion**: Processes nested partials up to 5 levels deep (via `.flat(5)`)

### Key Functions

#### `replaceJsonObject(o, objectKey, recursiveSettings)`

Main recursive function that:

- Returns primitives unchanged
- Processes arrays via `replaceArrayEntries()`
- Applies ID transformations (`prepend`, `replace`)
- Loads and expands partials when `type === "partial"`
- Merges directories when `type === "merge"` (proposed enhancement)
- Recursively processes object properties

#### `replaceArrayEntries(o, recursiveSettings)`

- Maps each array element through `replaceJsonObject()`
- Flattens results (handles nested partials)
- Filters excluded IDs

#### `deepReplaceJsonPartials(content)`

- Entry point for string content
- Parses JSON, processes, stringifies back

#### `processMergeDirective(o, basePath)` (Proposed)

New function to handle directory merging:

```javascript
function processMergeDirective(o, basePath) {
  const dirPath = path.resolve(basePath, o.directory);
  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith(".json"))
    .filter((f) => !o.except?.includes(f));

  return files.map((file) => {
    const content = fs.readFileSync(path.join(dirPath, file), "utf-8");
    const parsed = JSON.parse(content);
    return replaceJsonObject(parsed, file.replace(".json", ""));
  });
}
```

---

## Usage in Build Process

### Section Schemas

In `webpack.config.js`, the `getSections()` function processes section JSON files:

```javascript
if (filePath.indexOf("json") >= 0) {
  const replacedContent = deepReplaceJsonPartials(content);
  return "{% schema %}" + replacedContent + "{% endschema %}\n";
}
```

### Config Files - Current Implementation

The `MergeJsonPlugin` currently handles merging config files:

```javascript
new MergeJsonPlugin({
  mergeFn: (prev, current) => {
    const replacedCurrent = replaceJsonObject(current, "config");
    if (prev[0]) {
      prev.push(replacedCurrent);
      return prev;
    }
    return [prev, replacedCurrent];
  },
  groups: [
    {
      pattern: "./src/config/!(settings_)**.json",
      to: "./config/settings_schema.json",
    },
  ],
});
```

### Config Files - Proposed Implementation

To make merging explicit via the partial system, create a merge manifest file:

**`src/config/settings_schema.json`** (new file):

```json
{
  "type": "merge",
  "directory": ".",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

This would replace the webpack plugin configuration and make the merge process explicit in the JSON structure itself.

**Implementation Notes**:

- The `replaceJsonObject()` function would need to detect `type === "merge"`
- Use Node.js `fs` module to read directory contents
- Filter files based on the `except` array
- Process each file through `replaceJsonObject()` to expand nested partials
- Return merged array of all processed files
- Requires passing file context/basePath through the recursion chain

### Config Files

The `MergeJsonPlugin` processes config files:

```javascript
mergeFn: (prev, current) => {
  const replacedCurrent = replaceJsonObject(current, "config");
  // ... merge logic
};
```

---

## Common Partials

- **`responsiveVisibility.json`**: Show/hide on different screen sizes
- **`mediaEffect.json`**: Parallax/fixed background effects
- **`blockCommonSettings.json`**: Text alignment + responsive visibility
- **`buttonSize.json`**: Button size options
- **`buttonStyle.json`**: Button style options
- **`colorScheme.json`**: Color scheme selector
- **`sliderSettings.json`**: Slider/carousel configuration

---

## Error Handling

### Partial must have "with"

```
Error: Partials must have a with
```

Fix: Ensure `"with"` property is present and points to valid partial name.

### Partial must be array

```
Error: All partials must be arrays!
```

Fix: Ensure partial file exports an array `[...]`, not an object `{...}`.

### Could not load partial

```
Error: Could not load partial
```

Fix: Check that `src/partials/{name}.json` exists and has valid JSON syntax.

### Could not read directory

```
Error: Could not read directory
```

Fix: Ensure `directory` path in merge directive is correct and accessible.

---

## Migration Path (Future)

This system will be replaced with:

- **JSONC files**: Native JSON with comments support
- **Simple conversion**: Strip comments during build, no custom syntax
- **No special directives**: Copy-paste settings directly instead of partials

**Intermediate Step - Explicit Merge**:
Implementing `{"type": "merge"}` is a stepping stone toward JSONC:

1. Makes build process transparent and declarative
2. Reduces webpack-specific configuration
3. Makes it easier to swap out build tools (webpack → Vite)
4. Once JSONC is implemented, merge directives can be replaced with simple arrays

**For agents**:

- Minimize new partial usage. Prefer inline configuration when feasible.
- Use explicit merge directive for config files instead of webpack glob patterns.
- When JSONC migration happens, both partials and merge directives will be eliminated.

---

## Examples

### Example 1: Directory Merge

**Input** (`src/config/settings_schema.json`):

```json
{
  "type": "merge",
  "directory": ".",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

**Directory contents** (`src/config/`):

- `0_theme_info.json` → `{"name": "theme_info", "theme_name": "Dawnify"}`
- `1_colors.json` → `{"name": "Colors", "settings": [...]}`
- `2_buttons.json` → `{"name": "Buttons", "settings": [...]}`
- `settings_data.json` → (excluded)

**Output** (`dist/config/settings_schema.json`):

```json
[
  {"name": "theme_info", "theme_name": "Dawnify"},
  {"name": "Colors", "settings": [...]},
  {"name": "Buttons", "settings": [...]}
]
```

**Use case**: Building Shopify's theme settings schema from modular config files.

---

### Example 2: Simple Import

**Input** (`src/sections/hero/hero.json`):

```json
{
  "settings": [
    { "type": "text", "id": "title" },
    { "type": "partial", "with": "responsiveVisibility" }
  ]
}
```

**Output** (compiled):

```json
{
  "settings": [
    { "type": "text", "id": "title" },
    { "type": "header", "content": "Visibility" },
    {
      "type": "checkbox",
      "id": "visible_large",
      "label": "Large Screens",
      "default": true
    },
    {
      "type": "checkbox",
      "id": "visible_medium",
      "label": "Medium Screens",
      "default": true
    },
    {
      "type": "checkbox",
      "id": "visible_small",
      "label": "Small Screens",
      "default": true
    }
  ]
}
```

### Example 3: Prepend & Except

**Input**:

```json
{
  "type": "partial",
  "with": "sectionSettings",
  "prepend": "hero",
  "except": ["background_image", "anchor_id"]
}
```

**Result**: All IDs prefixed with `hero_`, excluding `background_image` and `anchor_id` settings.

---

## TypeScript Definitions

```typescript
/**
 * Partial reference in JSON schema
 */
interface PartialOptions {
  type: "partial";
  with: string; // Partial file name (without .json)
  replace?: Record<string, string>; // ID remapping
  prepend?: string; // ID prefix
  except?: string[]; // IDs to exclude
}

/**
 * Directory merge directive
 */
interface MergeOptions {
  type: "merge";
  directory: string; // Relative path to directory
  except?: string[]; // Filenames to exclude
}

/**
 * Processing options passed recursively
 */
interface ObjectEntrySettings {
  replace?: Record<string, string>;
  prepend?: string;
  except?: string[];
}

/**
 * Union type for special directives
 */
type SpecialDirective = PartialOptions | MergeOptions;
```

---

## Best Practices

1. **Keep partials focused**: One concern per partial (visibility, buttons, colors)
2. **Use descriptive names**: `buttonSettings` not `buttons`
3. **Document IDs**: List all IDs in partial file comments (once JSONC is supported)
4. **Avoid deep nesting**: Max 2-3 levels of partial-in-partial
5. **Minimize `replace`**: Confusing for future maintainers - prefer `prepend` or inline
6. **Test builds**: Ensure partials expand correctly with `pnpm build`
7. **Use explicit merge**: For config files, prefer `{"type": "merge"}` over implicit webpack patterns
8. **Alphabetical ordering**: Name config files with numeric prefixes (`0_`, `1_`, `2_`) to control merge order

---

## Migration Guide

### Implementing Explicit Config Merge

To migrate from webpack's implicit merge to explicit merge directive:

**Step 1**: Create a merge manifest file

Create `src/config/settings_schema.json`:

```json
{
  "type": "merge",
  "directory": ".",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

**Step 2**: Update webpack config

Remove the `MergeJsonPlugin` configuration and replace with simple copy:

```javascript
// Before
new MergeJsonPlugin({
  mergeFn: (prev, current) => {
    const replacedCurrent = replaceJsonObject(current, "config");
    if (prev[0]) {
      prev.push(replacedCurrent);
      return prev;
    }
    return [prev, replacedCurrent];
  },
  groups: [
    {
      pattern: "./src/config/!(settings_)**.json",
      to: "./config/settings_schema.json",
    },
  ],
});

// After
new CopyPlugin({
  patterns: [
    {
      from: path.resolve("./src/config/settings_schema.json"),
      to: path.resolve(outputDirectory, "config/settings_schema.json"),
      transform(content, path) {
        return deepReplaceJsonPartials(content);
      },
    },
  ],
});
```

**Step 3**: Update `replaceJsonObject()` function

Add merge directive handling:

```javascript
function replaceJsonObject(
  o,
  objectKey = "unknown",
  recursiveSettings = {},
  filePath = "",
) {
  // ... existing code ...

  // After partial handling, add merge handling:
  if (o.type === "merge") {
    if (!o.directory) {
      throw new Error("Merge directives must have a directory");
    }

    const fs = require("fs");
    const basePath = path.dirname(filePath);
    const dirPath = path.resolve(basePath, o.directory);

    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith(".json"))
      .filter((f) => !o.except?.includes(f))
      .sort(); // Alphabetical order

    return files.map((file) => {
      const content = fs.readFileSync(path.join(dirPath, file), "utf-8");
      const parsed = JSON.parse(content);
      return replaceJsonObject(
        parsed,
        file.replace(".json", ""),
        {},
        path.join(dirPath, file),
      );
    });
  }

  // ... rest of existing code ...
}
```

**Step 4**: Test the build

```bash
pnpm build
cat dist/config/settings_schema.json
```

Verify the output matches the previous build.

---

## Debugging

### View expanded output

Build the project and check `dist/sections/*.liquid` or `dist/config/settings_schema.json` to see fully expanded schemas.

### Enable logging

Uncomment debug code in `webpack.config.js` (lines 136-148) to log transformation steps.

### Common issues

- **IDs don't match**: Check if `prepend` is applied unexpectedly
- **Settings missing**: Check `except` array
- **Partial not found**: Verify file exists in `src/partials/`
- **Infinite recursion**: Check for circular partial references (A includes B, B includes A)
