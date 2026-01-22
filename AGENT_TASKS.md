# Agent Implementation Tasks

This document provides a step-by-step implementation plan optimized for agent execution.

## Task 1: Initialize Project Structure

**Dependencies**: None

**Actions**:
1. Create `package.json` with all dependencies and scripts
2. Create `tsconfig.json` with strict TypeScript configuration
3. Create `vitest.config.ts` for test configuration
4. Create `tsup.config.ts` for build configuration
5. Create `.gitignore` file
6. Create directory structure: `src/`, `tests/fixtures/partials/`, `tests/fixtures/configs/`, `tests/fixtures/sections/`
7. Run `npm install` (or appropriate package manager)

**Validation**:
- All config files exist and are valid
- `npm install` completes successfully
- TypeScript can find type definitions

---

## Task 2: Create Type Definitions

**Dependencies**: Task 1

**File**: `src/types.ts`

**Actions**:
1. Define `JsonValue` recursive type
2. Define `PartialOptions` interface
3. Define `MergeOptions` interface
4. Define `SpecialDirective` union type
5. Define `ProcessorSettings` interface
6. Define `PluginOptions` interface
7. Define `JsonProcessingError` class
8. Add comprehensive JSDoc comments to all exports

**Validation**:
- File compiles without TypeScript errors
- All types are exported
- Run `npm run typecheck`

---

## Task 3: Create Utility Functions

**Dependencies**: Task 2

**File**: `src/utils.ts`

**Actions**:
1. Implement `isPartialDirective()` type guard
2. Implement `isMergeDirective()` type guard
3. Implement `applyIdReplace()` function
4. Implement `applyIdPrepend()` function
5. Implement `shouldExclude()` function
6. Implement `resolveRelativePath()` function
7. Implement `isPlainObject()` type guard
8. Add JSDoc comments with examples

**Validation**:
- File compiles without TypeScript errors
- All functions are exported
- Type guards properly narrow types
- Run `npm run typecheck`

---

## Task 4: Create Partial Handler

**Dependencies**: Task 2, Task 3

**File**: `src/partial.ts`

**Actions**:
1. Create `partialCache` Map for caching loaded partials
2. Implement `loadPartial()` function:
   - Check cache first
   - Read file from disk
   - Validate it's an array (throw error if object)
   - Cache the result
   - Handle file not found errors
   - Handle JSON parse errors
3. Implement `clearPartialCache()` function (for testing)
4. Implement `transformId()` helper (private)
5. Implement `transformObjectId()` helper (private)
6. Implement `applyPartialTransforms()` function:
   - Map over array elements
   - Transform IDs (replace → prepend)
   - Filter excluded IDs
   - Return filtered array
7. Add comprehensive error handling with `JsonProcessingError`
8. Add JSDoc comments

**Validation**:
- File compiles without TypeScript errors
- All public functions are exported
- Error messages are clear and actionable
- Run `npm run typecheck`

---

## Task 5: Create Merge Handler

**Dependencies**: Task 2, Task 3

**File**: `src/merge.ts`

**Actions**:
1. Implement `processMergeDirective()` function:
   - Resolve directory path relative to source file
   - Check directory exists and is a directory
   - Read all `.json` files from directory
   - Filter based on `except` list
   - Sort files alphabetically
   - Process each file through processor callback
   - Return merged array
2. Add error handling for:
   - Directory not found
   - Path is not a directory
   - File read errors
   - JSON parse errors
3. Add JSDoc comments with examples

**Validation**:
- File compiles without TypeScript errors
- Function is exported
- Error messages include file paths
- Run `npm run typecheck`

---

## Task 6: Create Main Processor

**Dependencies**: Task 2, Task 3, Task 4, Task 5

**File**: `src/processor.ts`

**Actions**:
1. Implement `processJsonValue()` function:
   - Handle primitives (return as-is)
   - Handle arrays (map + flatten up to 5 levels)
   - Handle objects:
     - Detect partial directive → call `loadPartial()` + `applyPartialTransforms()`
     - Detect merge directive → call `processMergeDirective()`
     - Regular object → recursively process all properties
   - Track visited partials to detect circular references
   - Throw clear errors for invalid directives
2. Implement `deepReplaceJsonPartials()` function:
   - Parse JSON string
   - Call `processJsonValue()` with initial settings
   - Stringify result with 2-space indentation
   - Handle JSON parse errors
3. Add comprehensive error handling
4. Add JSDoc comments

**Validation**:
- File compiles without TypeScript errors
- Both functions are exported
- Circular reference detection works
- Error messages are helpful
- Run `npm run typecheck`

---

## Task 7: Create Vite Plugin

**Dependencies**: Task 2, Task 6

**File**: `src/index.ts`

**Actions**:
1. Add `@rollup/pluginutils` to dependencies in `package.json`
2. Run `npm install` to install new dependency
3. Implement plugin factory function:
   - Accept `PluginOptions` parameter
   - Create file filter with `createFilter()` from `@rollup/pluginutils`
   - Return Vite `Plugin` object with:
     - `name: 'vite-plugin-json-partial-merge'`
     - `enforce: 'pre'`
     - `transform()` hook that:
       - Filters JSON files based on include/exclude
       - Calls `deepReplaceJsonPartials()`
       - Returns transformed code
       - Handles errors via `this.error()`
4. Export all types from `types.ts`
5. Add JSDoc comments with usage examples

**Validation**:
- File compiles without TypeScript errors
- Plugin exports default function
- Types are re-exported
- Run `npm run typecheck`

---

## Task 8: Create Test Fixtures

**Dependencies**: Task 1

**Actions**:
1. Create `tests/fixtures/partials/responsiveVisibility.json` with visibility checkboxes
2. Create `tests/fixtures/partials/buttonSettings.json` with button text/URL fields
3. Create `tests/fixtures/partials/sectionSettings.json` with nested partial reference
4. Create `tests/fixtures/partials/circular1.json` referencing circular2 (for circular ref test)
5. Create `tests/fixtures/partials/circular2.json` referencing circular1 (for circular ref test)
6. Create `tests/fixtures/configs/0_theme_info.json` with theme metadata
7. Create `tests/fixtures/configs/1_colors.json` with color settings
8. Create `tests/fixtures/configs/2_buttons.json` with button settings
9. Create `tests/fixtures/configs/settings_data.json` (excluded from merge)
10. Create `tests/fixtures/configs/settings_schema.json` with merge directive
11. Create `tests/fixtures/sections/hero.json` with partial reference

**Validation**:
- All files are valid JSON
- Fixtures represent realistic use cases
- Both positive and negative test cases covered

---

## Task 9: Create Partial Tests

**Dependencies**: Task 4, Task 8

**File**: `tests/partial.test.ts`

**Test Cases**:
1. ✓ Load partial successfully
2. ✓ Throw error if partial doesn't exist
3. ✓ Throw error if partial is object instead of array
4. ✓ Cache partial to avoid redundant I/O
5. ✓ Apply ID replacement correctly
6. ✓ Apply ID prepending correctly
7. ✓ Filter excluded IDs
8. ✓ Combine replace + prepend correctly
9. ✓ Combine prepend + except correctly
10. ✓ Combine replace + prepend + except correctly
11. ✓ Preserve processing order (replace → prepend → filter)
12. ✓ Clear cache function works

**Validation**:
- All tests pass
- Run `npm run test tests/partial.test.ts`
- Coverage for partial.ts is >80%

---

## Task 10: Create Merge Tests

**Dependencies**: Task 5, Task 8

**File**: `tests/merge.test.ts`

**Test Cases**:
1. ✓ Merge all JSON files from directory
2. ✓ Exclude files in `except` list
3. ✓ Sort files alphabetically
4. ✓ Resolve relative paths correctly (`.`, `..`, `./subdir`)
5. ✓ Throw error if directory doesn't exist
6. ✓ Throw error if path is not a directory
7. ✓ Handle empty directory gracefully
8. ✓ Process nested partials within merged files

**Validation**:
- All tests pass
- Run `npm run test tests/merge.test.ts`
- Coverage for merge.ts is >80%

---

## Task 11: Create Processor Tests

**Dependencies**: Task 6, Task 8

**File**: `tests/processor.test.ts`

**Test Cases**:
1. ✓ Return primitives unchanged (string, number, boolean, null)
2. ✓ Process arrays recursively
3. ✓ Process objects recursively
4. ✓ Detect and expand partial directives
5. ✓ Detect and process merge directives
6. ✓ Handle nested partials (2-3 levels deep)
7. ✓ Flatten nested arrays up to 5 levels
8. ✓ Throw error on circular partial references
9. ✓ Throw error on missing "with" in partial
10. ✓ Throw error on missing "directory" in merge
11. ✓ Handle malformed JSON gracefully
12. ✓ Preserve JSON structure and types
13. ✓ Entry point parses and stringifies correctly

**Validation**:
- All tests pass
- Run `npm run test tests/processor.test.ts`
- Coverage for processor.ts is >80%

---

## Task 12: Create Integration Tests

**Dependencies**: Task 7, Task 8

**File**: `tests/integration.test.ts`

**Test Cases**:
1. ✓ Simple partial import (from spec example 2)
2. ✓ Directory merge (from spec example 1)
3. ✓ Partial with prepend + except (from spec example 3)
4. ✓ Nested partials expansion
5. ✓ Complex: merge with files containing partials
6. ✓ Vite plugin transform hook integration
7. ✓ Plugin with custom partialsDir option
8. ✓ Plugin with include/exclude filters
9. ✓ End-to-end: full Shopify theme config scenario

**Validation**:
- All tests pass
- Run `npm run test tests/integration.test.ts`
- Output matches expected transformations
- Overall coverage is >80%

---

## Task 13: Create Documentation

**Dependencies**: Task 7

**Files**: `README.md`, `LICENSE`

**README.md Sections**:
1. Project title and description
2. Installation instructions
3. Quick start example
4. Plugin options documentation
5. Directive syntax reference:
   - Partial import
   - Partial with prepend
   - Partial with replace
   - Partial with except
   - Directory merge
6. Full API reference with TypeScript types
7. Use cases (Shopify theme development)
8. Error handling and troubleshooting
9. Migration from webpack
10. Contributing guidelines
11. License

**LICENSE**:
- Create MIT license file

**Validation**:
- README has all sections
- Code examples are accurate
- Links work correctly
- License file exists

---

## Task 14: Build and Verify

**Dependencies**: All previous tasks

**Actions**:
1. Run `npm run typecheck` - ensure no TypeScript errors
2. Run `npm run test` - ensure all tests pass
3. Run `npm run test:coverage` - verify ≥80% coverage
4. Run `npm run build` - build the package
5. Verify `dist/` contains:
   - `index.js` (ESM)
   - `index.cjs` (CommonJS)
   - `index.d.ts` (TypeScript declarations)
   - All source maps
6. Test package locally:
   - Create a test Vite project in `examples/test-project/`
   - Use `npm link` to link local package
   - Create test JSON files with partials
   - Verify plugin works in Vite build
7. Review all error messages are helpful
8. Update version in `package.json` if needed

**Validation**:
- TypeCheck: ✅ No errors
- Tests: ✅ All passing
- Coverage: ✅ ≥80%
- Build: ✅ Successful
- Package structure: ✅ Correct
- Local test: ✅ Works in real Vite project

---

## Task 15: Final Preparations

**Dependencies**: Task 14

**Actions**:
1. Review `package.json` metadata:
   - Description is accurate
   - Keywords are relevant
   - Repository URL is set
   - Author info is correct
2. Review `.npmignore` to exclude dev files
3. Create `CHANGELOG.md` with v0.1.0 entry
4. Verify `prepublishOnly` script works
5. Double-check all files are formatted consistently
6. Run final validation:
   - `npm run typecheck`
   - `npm run test`
   - `npm run build`

**Validation**:
- Package is ready for `npm publish`
- All metadata is correct
- No dev files will be published
- Build artifacts are fresh

---

## Implementation Order

Execute tasks in numerical order (1-15). Each task must be completed and validated before proceeding to the next.

**Critical Dependencies**:
- Tasks 3-7 depend on Task 2 (types)
- Tasks 9-12 depend on corresponding implementation tasks (4-7)
- Task 14 depends on all previous tasks
- Task 15 depends on Task 14

**Estimated Time**: 8-12 hours total

**Success Criteria**:
- All tasks completed ✅
- All tests passing ✅
- Coverage ≥80% ✅
- Build successful ✅
- Package ready for npm publish ✅
