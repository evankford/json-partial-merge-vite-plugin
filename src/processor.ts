import type { JsonValue, ProcessorSettings, PluginOptions } from './types.js';
import { JsonProcessingError } from './types.js';
import { isPartialDirective, isMergeDirective, isPlainObject } from './utils.js';
import { loadPartial, applyPartialTransforms } from './partial.js';
import { processMergeDirective } from './merge.js';

/**
 * Process a single JSON value recursively
 * This is the core function that handles all JSON transformations.
 * 
 * @param value - JSON value to process
 * @param sourcePath - Path to the source file (for error messages and relative path resolution)
 * @param settings - Processing settings including partialsDir and visited partials
 * @returns Processed JSON value with all directives expanded
 * @throws {JsonProcessingError} For invalid directives or circular references
 * 
 * @example
 * ```ts
 * // Simple partial expansion
 * const input = {
 *   settings: [
 *     { type: 'text', id: 'title' },
 *     { type: 'partial', with: 'responsiveVisibility' }
 *   ]
 * };
 * 
 * const result = processJsonValue(input, '/path/to/file.json', {
 *   partialsDir: 'src/partials',
 *   visitedPartials: new Set()
 * });
 * // Result has the partial expanded inline
 * ```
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
      .map((item) => processJsonValue(item, sourcePath, settings))
      .flat(5) // Flatten nested arrays from partials (up to 5 levels)
      .filter((item) => item !== null && item !== undefined);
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

      return transformed
        .map((item) =>
          processJsonValue(item, sourcePath, {
            ...settings,
            visitedPartials: newVisited,
          })
        )
        .flat(5) // Flatten nested arrays from partials within partials
        .filter((item) => item !== null && item !== undefined);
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
        (v, p, s) => processJsonValue(v, p, { ...settings, ...s }),
        settings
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
 * Parses JSON, processes all directives, and returns stringified result.
 * 
 * @param content - JSON string to process
 * @param sourcePath - Path to the source file
 * @param options - Plugin options
 * @returns Processed JSON string (formatted with 2-space indentation)
 * @throws {JsonProcessingError} For JSON parse errors or processing errors
 * 
 * @example
 * ```ts
 * const input = `{
 *   "settings": [
 *     { "type": "partial", "with": "buttonSettings" }
 *   ]
 * }`;
 * 
 * const output = deepReplaceJsonPartials(
 *   input,
 *   '/path/to/section.json',
 *   { partialsDir: 'src/partials' }
 * );
 * // Returns JSON string with partial expanded
 * ```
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
