import * as fs from 'node:fs';
import * as path from 'node:path';
import type { MergeOptions, JsonValue, ProcessorSettings } from './types.js';
import { JsonProcessingError } from './types.js';
import { resolveRelativePath } from './utils.js';

/**
 * Process a merge directive
 * Reads all JSON files from a directory, processes each through the main processor,
 * and returns a merged array.
 * 
 * @param directive - The merge directive configuration
 * @param sourcePath - Path to the file containing the directive
 * @param processor - Function to recursively process each merged file
 * @param settings - Current processor settings to pass to merged files
 * @returns Array of processed JSON values from all files
 * @throws {JsonProcessingError} If directory not found or files cannot be processed
 * 
 * @example
 * ```ts
 * // In src/config/settings_schema.json:
 * // { "type": "merge", "directory": ".", "except": ["settings_data.json"] }
 * 
 * const result = processMergeDirective(
 *   { type: 'merge', directory: '.', except: ['settings_data.json'] },
 *   '/project/src/config/settings_schema.json',
 *   processJsonValue,
 *   { partialsDir: 'src/partials' }
 * );
 * // Merges: 0_theme_info.json, 1_colors.json, 2_buttons.json
 * // Excludes: settings_data.json, settings_schema.json (self)
 * ```
 */
export function processMergeDirective(
  directive: MergeOptions,
  sourcePath: string,
  processor: (
    value: JsonValue,
    filePath: string,
    settings: ProcessorSettings
  ) => JsonValue,
  settings: ProcessorSettings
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
    .filter((f) => f.endsWith('.json'))
    .filter((f) => !directive.except?.includes(f))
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
      const processed = processor(parsed, filePath, settings);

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
