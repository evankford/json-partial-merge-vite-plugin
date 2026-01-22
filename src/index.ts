import type { Plugin } from 'vite';
import type { PluginOptions } from './types.js';
import { deepReplaceJsonPartials } from './processor.js';
import { createFilter } from '@rollup/pluginutils';

// Re-export types for convenience
export type {
  PluginOptions,
  PartialOptions,
  MergeOptions,
  JsonValue,
} from './types.js';

/**
 * Vite plugin for JSON partial/merge system
 * 
 * This plugin processes JSON files during the build, expanding partial references
 * and merging directory contents based on special directives.
 * 
 * @param options - Plugin configuration
 * @returns Vite plugin object
 * 
 * @example
 * ```ts
 * // vite.config.ts
 * import { defineConfig } from 'vite';
 * import jsonPartialMerge from 'vite-plugin-json-partial-merge';
 * 
 * export default defineConfig({
 *   plugins: [
 *     jsonPartialMerge({
 *       partialsDir: 'src/partials',
 *       include: '** /*.json', // All JSON files
 *       exclude: 'node_modules/** /*.json' // Exclude node_modules
 *     })
 *   ]
 * });
 * ```
 * 
 * @example
 * ```ts
 * // Minimal configuration (uses defaults)
 * export default defineConfig({
 *   plugins: [jsonPartialMerge()]
 * });
 * ```
 */
export default function jsonPartialMerge(options: PluginOptions = {}): Plugin {
  const filter = createFilter(
    options.include || '**/*.json',
    options.exclude
  );

  return {
    name: 'vite-plugin-json-partial-merge',

    // Run before other plugins to ensure JSON is processed early
    enforce: 'pre',

    /**
     * Transform hook - processes JSON files
     */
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
          map: null, // Could add source maps in future
        };
      } catch (error) {
        // Let Vite handle error reporting with proper formatting
        this.error({
          message: (error as Error).message,
          id,
        });
        return null;
      }
    },
  };
}
