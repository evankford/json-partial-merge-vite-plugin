import * as fs from 'node:fs';
import * as path from 'node:path';
import type { JsonValue, PartialOptions } from './types.js';
import { JsonProcessingError } from './types.js';
import {
  applyIdReplace,
  applyIdPrepend,
  shouldExclude,
  isPlainObject,
} from './utils.js';

// Cache for loaded partials to avoid redundant I/O
const partialCache = new Map<string, JsonValue[]>();

/**
 * Load a partial file from disk
 * @param name - Partial name (without .json extension)
 * @param partialsDir - Directory containing partials
 * @returns Parsed partial as JSON array
 * @throws {JsonProcessingError} If partial not found, invalid JSON, or not an array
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
 * @param id - Original ID
 * @param options - Partial options with transformations
 * @returns Transformed ID
 */
function transformId(id: string, options: PartialOptions): string {
  let transformed = applyIdReplace(id, options.replace);
  transformed = applyIdPrepend(transformed, options.prepend);
  return transformed;
}

/**
 * Transform a single object's ID field if present
 * @param obj - Object to transform
 * @param options - Partial options
 * @returns Transformed object or null if should be excluded
 */
function transformObjectId(
  obj: JsonValue,
  options: PartialOptions
): JsonValue | null {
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
 * @param partial - Loaded partial array
 * @param options - Partial options with transformations
 * @returns Transformed array with exclusions filtered out
 * @example
 * ```ts
 * const partial = [
 *   { type: 'text', id: 'heading' },
 *   { type: 'text', id: 'subheading' }
 * ];
 * 
 * applyPartialTransforms(partial, {
 *   type: 'partial',
 *   with: 'test',
 *   prepend: 'hero',
 *   except: ['subheading']
 * });
 * // Result: [{ type: 'text', id: 'hero_heading' }]
 * // 'subheading' excluded, 'heading' prepended with 'hero_'
 * ```
 */
export function applyPartialTransforms(
  partial: JsonValue[],
  options: PartialOptions
): JsonValue[] {
  return partial
    .map((item) => transformObjectId(item, options))
    .filter((item) => item !== null);
}
