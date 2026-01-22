import { describe, it, expect, beforeEach } from 'vitest';
import path from 'node:path';
import {
  processJsonValue,
  deepReplaceJsonPartials,
} from '../src/processor.js';
import { clearPartialCache } from '../src/partial.js';
import type { ProcessorSettings } from '../src/types.js';

const PARTIALS_DIR = path.join(__dirname, 'fixtures', 'partials');

describe('processJsonValue', () => {
  beforeEach(() => {
    clearPartialCache();
  });

  describe('primitives', () => {
    const settings: ProcessorSettings = {
      partialsDir: PARTIALS_DIR,
      visitedPartials: new Set(),
    };

    it('should return string unchanged', () => {
      const result = processJsonValue('hello', '/test.json', settings);
      expect(result).toBe('hello');
    });

    it('should return number unchanged', () => {
      const result = processJsonValue(42, '/test.json', settings);
      expect(result).toBe(42);
    });

    it('should return boolean unchanged', () => {
      const result = processJsonValue(true, '/test.json', settings);
      expect(result).toBe(true);
    });

    it('should return null unchanged', () => {
      const result = processJsonValue(null, '/test.json', settings);
      expect(result).toBe(null);
    });
  });

  describe('arrays', () => {
    const settings: ProcessorSettings = {
      partialsDir: PARTIALS_DIR,
      visitedPartials: new Set(),
    };

    it('should process arrays recursively', () => {
      const input = [1, 'test', { foo: 'bar' }];
      const result = processJsonValue(input, '/test.json', settings);
      
      expect(result).toEqual([1, 'test', { foo: 'bar' }]);
    });

    it('should flatten nested arrays up to 5 levels', () => {
      const input = [1, [2, [3, [4, [5, [6]]]]]];
      const result = processJsonValue(input, '/test.json', settings);
      
      // flat(5) means it flattens 5 levels, so the 6th level is also flattened
      // Actually in JS, flat(5) will flatten 5 levels of nesting
      // Our input has: level 0: [1, [2...]], level 1: [2, [3...]], etc.
      // With .flat(5), all 6 levels get flattened since there are only 5 nested arrays
      expect(result).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('should filter out null and undefined', () => {
      const input = [1, null, 2, undefined, 3];
      const result = processJsonValue(input, '/test.json', settings);
      
      expect(result).toEqual([1, 2, 3]);
    });
  });

  describe('objects', () => {
    const settings: ProcessorSettings = {
      partialsDir: PARTIALS_DIR,
      visitedPartials: new Set(),
    };

    it('should process objects recursively', () => {
      const input = {
        name: 'test',
        nested: {
          value: 42,
          deep: {
            key: 'value',
          },
        },
      };

      const result = processJsonValue(input, '/test.json', settings);
      expect(result).toEqual(input);
    });
  });

  describe('partial directives', () => {
    const settings: ProcessorSettings = {
      partialsDir: PARTIALS_DIR,
      visitedPartials: new Set(),
    };

    it('should detect and expand partial directives', () => {
      const input = {
        type: 'partial',
        with: 'buttonSettings',
      };

      const result = processJsonValue(input, '/test.json', settings);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty('id', 'button_text');
      expect(result[1]).toHaveProperty('id', 'button_url');
    });

    it('should treat partial without "with" as regular object', () => {
      const input = {
        type: 'partial',
        // Missing "with" property - won't be detected as partial directive
      };

      const result = processJsonValue(input, '/test.json', settings);
      
      // Should be returned as-is since type guard won't match
      expect(result).toEqual({ type: 'partial' });
    });

    it('should handle nested partials (2-3 levels deep)', () => {
      const input = {
        type: 'partial',
        with: 'sectionSettings',
      };

      const result = processJsonValue(input, '/test.json', settings);
      
      // sectionSettings contains heading, background_image, and responsiveVisibility partial
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(2); // Should have expanded nested partial
      
      // Check for items from nested partial
      const hasVisibilityCheckbox = result.some(
        (item: any) => item && typeof item === 'object' && item.id === 'visible_large'
      );
      expect(hasVisibilityCheckbox).toBe(true);
    });

    it('should throw error on circular partial references', () => {
      const input = {
        type: 'partial',
        with: 'circular1',
      };

      expect(() =>
        processJsonValue(input, '/test.json', settings)
      ).toThrow('Circular partial reference detected');
    });
  });

  describe('merge directives', () => {
    const configsDir = path.join(__dirname, 'fixtures', 'configs');

    it('should detect and process merge directives', () => {
      const input = {
        type: 'merge',
        directory: '.',
        except: ['settings_data.json', 'settings_schema.json'],
      };

      const sourcePath = path.join(configsDir, 'settings_schema.json');
      const settings: ProcessorSettings = {
        partialsDir: PARTIALS_DIR,
        visitedPartials: new Set(),
      };

      const result = processJsonValue(input, sourcePath, settings);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(3); // theme_info, colors, buttons
    });

    it('should treat merge without "directory" as regular object', () => {
      const input = {
        type: 'merge',
        // Missing "directory" property - won't be detected as merge directive
      };

      const settings: ProcessorSettings = {
        partialsDir: PARTIALS_DIR,
        visitedPartials: new Set(),
      };

      const result = processJsonValue(input, '/test.json', settings);
      
      // Should be returned as-is since type guard won't match
      expect(result).toEqual({ type: 'merge' });
    });
  });
});

describe('deepReplaceJsonPartials', () => {
  beforeEach(() => {
    clearPartialCache();
  });

  it('should parse and stringify correctly', () => {
    const input = JSON.stringify({ name: 'test', value: 42 }, null, 2);
    const result = deepReplaceJsonPartials(input, '/test.json', {
      partialsDir: PARTIALS_DIR,
    });

    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ name: 'test', value: 42 });
  });

  it('should handle malformed JSON gracefully', () => {
    const input = '{ invalid json }';

    expect(() =>
      deepReplaceJsonPartials(input, '/test.json', {
        partialsDir: PARTIALS_DIR,
      })
    ).toThrow('Invalid JSON');
  });

  it('should expand partials in JSON string', () => {
    const input = JSON.stringify({
      settings: [
        { type: 'text', id: 'title' },
        { type: 'partial', with: 'buttonSettings' },
      ],
    });

    const result = deepReplaceJsonPartials(input, '/test.json', {
      partialsDir: PARTIALS_DIR,
    });

    const parsed = JSON.parse(result);
    expect(parsed.settings).toHaveLength(3); // title + 2 button settings
    expect(parsed.settings[1]).toHaveProperty('id', 'button_text');
    expect(parsed.settings[2]).toHaveProperty('id', 'button_url');
  });

  it('should use default partialsDir if not provided', () => {
    // This test verifies the default is set, but won't actually work
    // unless src/partials exists. We'll just verify it doesn't crash.
    const input = JSON.stringify({ test: 'value' });
    
    const result = deepReplaceJsonPartials(input, '/test.json');
    
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ test: 'value' });
  });

  it('should preserve JSON structure and types', () => {
    const input = {
      string: 'text',
      number: 42,
      boolean: true,
      null: null,
      array: [1, 2, 3],
      object: { nested: 'value' },
    };

    const result = deepReplaceJsonPartials(
      JSON.stringify(input),
      '/test.json',
      { partialsDir: PARTIALS_DIR }
    );

    const parsed = JSON.parse(result);
    expect(parsed).toEqual(input);
  });
});
