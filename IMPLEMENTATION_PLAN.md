# Implementation Plan: Vite Plugin for JSON Partial Merge System

## Project Overview

**Goal**: Create a production-ready Vite plugin that implements the JSON partial/merge system described in AGENTS.md.

**Tech Stack**:
- TypeScript (strict mode)
- Vite (peer dependency)
- Vitest (testing framework)
- ESM + CJS dual package export

**Features**:
- Configurable partial directory paths
- Full test coverage (80%+ target)
- Ready for npm publishing
- Strict TypeScript types with generics

---

## Phase 1: Project Setup & Infrastructure

### 1.1 Initialize Package

Create `package.json` with:
```json
{
  "name": "vite-plugin-json-partial-merge",
  "version": "0.1.0",
  "type": "module",
  "description": "Vite plugin for JSON partial/merge system - ideal for Shopify theme development",
  "keywords": ["vite", "plugin", "json", "shopify", "theme", "partial", "merge"],
  "license": "MIT",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "require": "./dist/index.cjs",
      "types": "./dist/index.d.ts"
    }
  },
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "typecheck": "tsc --noEmit",
    "prepublishOnly": "npm run typecheck && npm run test && npm run build"
  },
  "peerDependencies": {
    "vite": "^4.0.0 || ^5.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@vitest/coverage-v8": "^1.0.0",
    "tsup": "^8.0.0",
    "typescript": "^5.3.0",
    "vite": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

### 1.2 TypeScript Configuration

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "lib": ["ES2020"],
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### 1.3 Vitest Configuration

Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['tests/**', 'dist/**', '*.config.ts'],
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,
    },
  },
});
```

### 1.4 Build Configuration

Create `tsup.config.ts`:
```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
});
```

### 1.5 Project Structure

```
/
├── src/
│   ├── index.ts                 # Main plugin export
│   ├── types.ts                 # TypeScript type definitions
│   ├── processor.ts             # Core JSON processing logic
│   ├── merge.ts                 # Directory merge handler
│   ├── partial.ts               # Partial expansion handler
│   └── utils.ts                 # Helper utilities
├── tests/
│   ├── fixtures/                # Test JSON files
│   │   ├── partials/
│   │   │   ├── responsiveVisibility.json
│   │   │   ├── buttonSettings.json
│   │   │   └── sectionSettings.json
│   │   ├── configs/
│   │   │   ├── 0_theme_info.json
│   │   │   ├── 1_colors.json
│   │   │   └── settings_schema.json
│   │   └── sections/
│   │       └── hero.json
│   ├── processor.test.ts
│   ├── merge.test.ts
│   ├── partial.test.ts
│   └── integration.test.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── tsup.config.ts
├── README.md
├── LICENSE
├── AGENTS.md
└── .gitignore
```

---

## Phase 2: Core Type Definitions

### 2.1 Create `src/types.ts`

Define all TypeScript interfaces and types:

```typescript
/**
 * Recursive type for JSON values
 */
export type JsonValue = 
  | string 
  | number 
  | boolean 
  | null 
  | JsonValue[] 
  | { [key: string]: JsonValue };

/**
 * Partial directive configuration
 */
export interface PartialOptions {
  type: "partial";
  with: string;
  replace?: Record<string, string>;
  prepend?: string;
  except?: string[];
}

/**
 * Directory merge directive configuration
 */
export interface MergeOptions {
  type: "merge";
  directory: string;
  except?: string[];
}

/**
 * Union type for special directives
 */
export type SpecialDirective = PartialOptions | MergeOptions;

/**
 * Internal processing settings passed recursively
 */
export interface ProcessorSettings {
  replace?: Record<string, string>;
  prepend?: string;
  except?: string[];
  partialsDir: string;
  visitedPartials?: Set<string>;
}

/**
 * User-facing plugin configuration
 */
export interface PluginOptions {
  /**
   * Directory containing partial JSON files
   * @default 'src/partials'
   */
  partialsDir?: string;
  
  /**
   * File patterns to include for processing
   * @default '**\/*.json'
   */
  include?: string | string[];
  
  /**
   * File patterns to exclude from processing
   */
  exclude?: string | string[];
}

/**
 * Error thrown during JSON processing
 */
export class JsonProcessingError extends Error {
  constructor(
    message: string,
    public filePath?: string,
    public directive?: SpecialDirective
  ) {
    super(message);
    this.name = 'JsonProcessingError';
  }
}
```

---

## Phase 3: Core Processing Logic

### 3.1 Create `src/utils.ts`

Utility functions and type guards:

```typescript
import type { PartialOptions, MergeOptions, JsonValue } from './types.js';
import * as path from 'node:path';

/**
 * Type guard for partial directive
 */
export function isPartialDirective(obj: unknown): obj is PartialOptions {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'type' in obj &&
    obj.type === 'partial' &&
    'with' in obj &&
    typeof obj.with === 'string'
  );
}

/**
 * Type guard for merge directive
 */
export function isMergeDirective(obj: unknown): obj is MergeOptions {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'type' in obj &&
    obj.type === 'merge' &&
    'directory' in obj &&
    typeof obj.directory === 'string'
  );
}

/**
 * Apply ID replacement to a value
 */
export function applyIdReplace(
  id: string,
  replace?: Record<string, string>
): string {
  if (!replace) return id;
  return replace[id] ?? id;
}

/**
 * Apply ID prefix to a value
 */
export function applyIdPrepend(id: string, prepend?: string): string {
  if (!prepend) return id;
  return `${prepend}_${id}`;
}

/**
 * Check if ID should be excluded
 */
export function shouldExclude(id: string, except?: string[]): boolean {
  if (!except) return false;
  return except.includes(id);
}

/**
 * Resolve relative path from base file
 */
export function resolveRelativePath(basePath: string, relativePath: string): string {
  const baseDir = path.dirname(basePath);
  return path.resolve(baseDir, relativePath);
}

/**
 * Check if a value is a plain object
 */
export function isPlainObject(value: unknown): value is Record<string, JsonValue> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
```

### 3.2 Create `src/partial.ts`

Partial loading and transformation logic:

```typescript
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { JsonValue, PartialOptions, ProcessorSettings } from './types.js';
import { JsonProcessingError } from './types.js';
import { applyIdReplace, applyIdPrepend, shouldExclude, isPlainObject } from './utils.js';

// Cache for loaded partials to avoid redundant I/O
const partialCache = new Map<string, JsonValue[]>();

/**
 * Load a partial file from disk
 */
export function loadPartial(name: string, partialsDir: string): JsonValue[] {
  const cacheKey = `${partialsDir}:${name}`;
  
  if (partialCache.has(cacheKey)) {
    return partialCache.get(cacheKey)!;
  }
  
  const partialPath = path.join(partialsDir, `${name}.json`);
  
  if (!fs.existsSync(partialPath)) {
    throw new JsonProcessingError(
      `Could not load partial: ${name}.json not found in ${partialsDir}`,
      partialPath
    );
  }
  
  try {
    const content = fs.readFileSync(partialPath, 'utf-8');
    const parsed = JSON.parse(content) as JsonValue;
    
    if (!Array.isArray(parsed)) {
      throw new JsonProcessingError(
        `All partials must be arrays! Found object in ${name}.json`,
        partialPath
      );
    }
    
    partialCache.set(cacheKey, parsed);
    return parsed;
  } catch (error) {
    if (error instanceof JsonProcessingError) {
      throw error;
    }
    throw new JsonProcessingError(
      `Failed to parse partial ${name}.json: ${(error as Error).message}`,
      partialPath
    );
  }
}

/**
 * Clear the partial cache (useful for testing)
 */
export function clearPartialCache(): void {
  partialCache.clear();
}

/**
 * Transform an ID field according to options
 * Processing order: replace → prepend
 */
function transformId(id: string, options: PartialOptions): string {
  let transformed = applyIdReplace(id, options.replace);
  transformed = applyIdPrepend(transformed, options.prepend);
  return transformed;
}

/**
 * Transform a single object's ID field if present
 */
function transformObjectId(obj: JsonValue, options: PartialOptions): JsonValue {
  if (!isPlainObject(obj)) {
    return obj;
  }
  
  if ('id' in obj && typeof obj.id === 'string') {
    const transformedId = transformId(obj.id, options);
    
    // Check if transformed ID should be excluded
    if (shouldExclude(transformedId, options.except)) {
      return null; // Will be filtered out
    }
    
    return { ...obj, id: transformedId };
  }
  
  return obj;
}

/**
 * Apply transformations to a loaded partial
 * Processing order: replace → prepend → filter
 */
export function applyPartialTransforms(
  partial: JsonValue[],
  options: PartialOptions
): JsonValue[] {
  return partial
    .map(item => transformObjectId(item, options))
    .filter(item => item !== null);
}
```

### 3.3 Create `src/merge.ts`

Directory merge handler:

```typescript
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { MergeOptions, JsonValue, ProcessorSettings } from './types.js';
import { JsonProcessingError } from './types.js';
import { resolveRelativePath } from './utils.js';

/**
 * Process a merge directive
 * @param directive The merge directive
 * @param sourcePath Path to the file containing the directive
 * @param processor Function to recursively process each merged file
 */
export function processMergeDirective(
  directive: MergeOptions,
  sourcePath: string,
  processor: (value: JsonValue, filePath: string, settings: ProcessorSettings) => JsonValue
): JsonValue[] {
  const dirPath = resolveRelativePath(sourcePath, directive.directory);
  
  if (!fs.existsSync(dirPath)) {
    throw new JsonProcessingError(
      `Could not read directory: ${directive.directory} (resolved to ${dirPath})`,
      sourcePath,
      directive
    );
  }
  
  if (!fs.statSync(dirPath).isDirectory()) {
    throw new JsonProcessingError(
      `Path is not a directory: ${directive.directory}`,
      sourcePath,
      directive
    );
  }
  
  // Read all JSON files from directory
  const allFiles = fs.readdirSync(dirPath);
  const jsonFiles = allFiles
    .filter(f => f.endsWith('.json'))
    .filter(f => !directive.except?.includes(f))
    .sort(); // Alphabetical ordering
  
  if (jsonFiles.length === 0) {
    console.warn(`Warning: No JSON files found in ${dirPath}`);
    return [];
  }
  
  // Process each file through the main processor
  const results: JsonValue[] = [];
  
  for (const file of jsonFiles) {
    const filePath = path.join(dirPath, file);
    
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(content) as JsonValue;
      
      // Recursively process this file (may contain partials/merges)
      const processed = processor(parsed, filePath, {
        partialsDir: '', // Will be set by processor
      } as ProcessorSettings);
      
      results.push(processed);
    } catch (error) {
      throw new JsonProcessingError(
        `Failed to process ${file} during merge: ${(error as Error).message}`,
        filePath,
        directive
      );
    }
  }
  
  return results;
}
```

### 3.4 Create `src/processor.ts`

Main recursive JSON processor:

```typescript
import type { JsonValue, ProcessorSettings, PluginOptions } from './types.js';
import { JsonProcessingError } from './types.js';
import { isPartialDirective, isMergeDirective, isPlainObject } from './utils.js';
import { loadPartial, applyPartialTransforms } from './partial.js';
import { processMergeDirective } from './merge.js';

/**
 * Process a single JSON value recursively
 */
export function processJsonValue(
  value: JsonValue,
  sourcePath: string,
  settings: ProcessorSettings
): JsonValue {
  // Handle primitives - return as-is
  if (value === null || typeof value !== 'object') {
    return value;
  }
  
  // Handle arrays - process each element
  if (Array.isArray(value)) {
    return value
      .map(item => processJsonValue(item, sourcePath, settings))
      .flat(5) // Flatten nested arrays from partials (up to 5 levels)
      .filter(item => item !== null && item !== undefined);
  }
  
  // Handle objects - check for special directives
  if (isPlainObject(value)) {
    // Handle partial directive
    if (isPartialDirective(value)) {
      if (!value.with) {
        throw new JsonProcessingError(
          'Partials must have a "with" property',
          sourcePath,
          value
        );
      }
      
      // Detect circular references
      const visitedPartials = settings.visitedPartials || new Set<string>();
      if (visitedPartials.has(value.with)) {
        throw new JsonProcessingError(
          `Circular partial reference detected: ${value.with}`,
          sourcePath,
          value
        );
      }
      
      // Load and transform the partial
      const partial = loadPartial(value.with, settings.partialsDir);
      const transformed = applyPartialTransforms(partial, value);
      
      // Recursively process the partial (may contain nested partials)
      const newVisited = new Set(visitedPartials);
      newVisited.add(value.with);
      
      return transformed.map(item =>
        processJsonValue(item, sourcePath, {
          ...settings,
          visitedPartials: newVisited,
        })
      );
    }
    
    // Handle merge directive
    if (isMergeDirective(value)) {
      if (!value.directory) {
        throw new JsonProcessingError(
          'Merge directives must have a "directory" property',
          sourcePath,
          value
        );
      }
      
      return processMergeDirective(
        value,
        sourcePath,
        (v, p, s) => processJsonValue(v, p, { ...settings, ...s })
      );
    }
    
    // Regular object - recursively process all properties
    const result: Record<string, JsonValue> = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = processJsonValue(val, sourcePath, settings);
    }
    return result;
  }
  
  return value;
}

/**
 * Entry point: process JSON string content
 */
export function deepReplaceJsonPartials(
  content: string,
  sourcePath: string,
  options: PluginOptions = {}
): string {
  const partialsDir = options.partialsDir || 'src/partials';
  
  try {
    const parsed = JSON.parse(content) as JsonValue;
    
    const processed = processJsonValue(parsed, sourcePath, {
      partialsDir,
      visitedPartials: new Set(),
    });
    
    return JSON.stringify(processed, null, 2);
  } catch (error) {
    if (error instanceof JsonProcessingError) {
      throw error;
    }
    if (error instanceof SyntaxError) {
      throw new JsonProcessingError(
        `Invalid JSON in ${sourcePath}: ${error.message}`,
        sourcePath
      );
    }
    throw error;
  }
}
```

---

## Phase 4: Vite Plugin Implementation

### 4.1 Create `src/index.ts`

Main plugin export:

```typescript
import type { Plugin } from 'vite';
import type { PluginOptions } from './types.js';
import { deepReplaceJsonPartials } from './processor.js';
import { createFilter } from '@rollup/pluginutils';

export type { PluginOptions, PartialOptions, MergeOptions } from './types.js';

/**
 * Vite plugin for JSON partial/merge system
 */
export default function jsonPartialMerge(options: PluginOptions = {}): Plugin {
  const filter = createFilter(
    options.include || '**/*.json',
    options.exclude
  );
  
  return {
    name: 'vite-plugin-json-partial-merge',
    
    enforce: 'pre', // Run before other plugins
    
    transform(code: string, id: string) {
      // Only process JSON files that match our filter
      if (!id.endsWith('.json') || !filter(id)) {
        return null;
      }
      
      try {
        const transformed = deepReplaceJsonPartials(code, id, options);
        
        // Return transformed code with source map
        return {
          code: transformed,
          map: null, // Simple implementation - could add source maps
        };
      } catch (error) {
        // Let Vite handle error reporting
        this.error({
          message: (error as Error).message,
          id,
        });
        return null;
      }
    },
  };
}
```

Note: We'll need to add `@rollup/pluginutils` as a dependency for the `createFilter` function.

---

## Phase 5: Comprehensive Test Suite

### 5.1 Create Test Fixtures

**`tests/fixtures/partials/responsiveVisibility.json`**:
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
```

**`tests/fixtures/partials/buttonSettings.json`**:
```json
[
  {
    "type": "text",
    "id": "button_text",
    "label": "Button Text"
  },
  {
    "type": "url",
    "id": "button_url",
    "label": "Button URL"
  }
]
```

**`tests/fixtures/partials/sectionSettings.json`** (with nested partial):
```json
[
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
```

**`tests/fixtures/configs/0_theme_info.json`**:
```json
{
  "name": "theme_info",
  "theme_name": "Test Theme"
}
```

**`tests/fixtures/configs/1_colors.json`**:
```json
{
  "name": "Colors",
  "settings": [
    {
      "type": "color",
      "id": "primary_color",
      "label": "Primary Color"
    }
  ]
}
```

**`tests/fixtures/configs/settings_schema.json`**:
```json
{
  "type": "merge",
  "directory": ".",
  "except": ["settings_data.json", "settings_schema.json"]
}
```

**`tests/fixtures/sections/hero.json`**:
```json
{
  "settings": [
    {
      "type": "text",
      "id": "title",
      "label": "Title"
    },
    {
      "type": "partial",
      "with": "responsiveVisibility"
    }
  ]
}
```

### 5.2 Unit Tests

Create comprehensive test files for each module (detailed test cases to be written during implementation).

### 5.3 Integration Tests

Test the full plugin workflow with realistic scenarios.

---

## Phase 6: Documentation

### 6.1 Create `README.md`

Comprehensive documentation with installation, usage, API reference, and examples.

### 6.2 Create `LICENSE`

MIT license file.

---

## Phase 7: Publishing Preparation

### 7.1 Create `.gitignore`

```
node_modules/
dist/
coverage/
*.log
.DS_Store
```

### 7.2 Create `.npmignore`

```
tests/
src/
*.test.ts
*.config.ts
tsconfig.json
coverage/
.git/
```

---

## Implementation Checklist

- [ ] Phase 1: Project setup (package.json, tsconfig, vitest config)
- [ ] Phase 2: Type definitions (types.ts)
- [ ] Phase 3: Core logic (utils, partial, merge, processor)
- [ ] Phase 4: Vite plugin (index.ts)
- [ ] Phase 5: Test fixtures and test suite
- [ ] Phase 6: Documentation (README, LICENSE)
- [ ] Phase 7: Build and publish preparation
- [ ] Final: Run tests, build, and verify package

---

## Success Criteria

1. ✅ All TypeScript compiles without errors in strict mode
2. ✅ Test coverage ≥ 80% (targeting 90%+)
3. ✅ All test cases pass
4. ✅ Package builds successfully with dual exports (ESM + CJS)
5. ✅ Plugin works correctly in a Vite project
6. ✅ Documentation is complete and accurate
7. ✅ Ready for npm publish
