import type { PartialOptions, MergeOptions, JsonValue } from './types.js';
import * as path from 'node:path';

/**
 * Type guard for partial directive
 * @param obj - Object to check
 * @returns True if object is a partial directive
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
 * @param obj - Object to check
 * @returns True if object is a merge directive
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
 * @param id - Original ID
 * @param replace - Replacement mapping
 * @returns Replaced ID or original if no mapping found
 * @example
 * ```ts
 * applyIdReplace('button_text', { button_text: 'cta_text' }) // 'cta_text'
 * applyIdReplace('other_id', { button_text: 'cta_text' }) // 'other_id'
 * ```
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
 * @param id - Original ID
 * @param prepend - Prefix to add
 * @returns Prefixed ID or original if no prefix
 * @example
 * ```ts
 * applyIdPrepend('heading', 'hero') // 'hero_heading'
 * applyIdPrepend('heading', undefined) // 'heading'
 * ```
 */
export function applyIdPrepend(id: string, prepend?: string): string {
  if (!prepend) return id;
  return `${prepend}_${id}`;
}

/**
 * Check if ID should be excluded
 * @param id - ID to check
 * @param except - Array of IDs to exclude
 * @returns True if ID should be excluded
 * @example
 * ```ts
 * shouldExclude('background_image', ['background_image', 'anchor_id']) // true
 * shouldExclude('heading', ['background_image', 'anchor_id']) // false
 * ```
 */
export function shouldExclude(id: string, except?: string[]): boolean {
  if (!except) return false;
  return except.includes(id);
}

/**
 * Resolve relative path from base file
 * @param basePath - Path to the base file
 * @param relativePath - Relative path to resolve
 * @returns Absolute path
 * @example
 * ```ts
 * resolveRelativePath('/project/src/config/settings.json', '.') 
 * // '/project/src/config'
 * 
 * resolveRelativePath('/project/src/config/settings.json', '../partials')
 * // '/project/src/partials'
 * ```
 */
export function resolveRelativePath(
  basePath: string,
  relativePath: string
): string {
  const baseDir = path.dirname(basePath);
  return path.resolve(baseDir, relativePath);
}

/**
 * Check if a value is a plain object
 * @param value - Value to check
 * @returns True if value is a plain object (not array or null)
 */
export function isPlainObject(
  value: unknown
): value is Record<string, JsonValue> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
