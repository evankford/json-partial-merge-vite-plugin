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
 * @example
 * ```json
 * {
 *   "type": "partial",
 *   "with": "responsiveVisibility",
 *   "prepend": "hero",
 *   "except": ["background_image"]
 * }
 * ```
 */
export interface PartialOptions {
  /** Directive type identifier */
  type: 'partial';
  /** Partial file name (without .json extension) */
  with: string;
  /** ID replacement mapping (old ID -> new ID) */
  replace?: Record<string, string>;
  /** Prefix to add to all IDs */
  prepend?: string;
  /** IDs to exclude from the partial */
  except?: string[];
}

/**
 * Directory merge directive configuration
 * @example
 * ```json
 * {
 *   "type": "merge",
 *   "directory": ".",
 *   "except": ["settings_data.json"]
 * }
 * ```
 */
export interface MergeOptions {
  /** Directive type identifier */
  type: 'merge';
  /** Relative path to directory containing JSON files */
  directory: string;
  /** Filenames to exclude from merge */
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
  /** ID replacement mapping */
  replace?: Record<string, string>;
  /** ID prefix */
  prepend?: string;
  /** IDs to exclude */
  except?: string[];
  /** Directory containing partial files */
  partialsDir: string;
  /** Set of visited partials (for circular reference detection) */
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
    
    // Maintain proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, JsonProcessingError);
    }
  }
}
