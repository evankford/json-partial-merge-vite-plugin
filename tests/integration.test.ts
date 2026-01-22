import { describe, it, expect, beforeEach } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { deepReplaceJsonPartials } from '../src/processor.js';
import { clearPartialCache } from '../src/partial.js';
import jsonPartialMerge from '../src/index.js';

const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const PARTIALS_DIR = path.join(FIXTURES_DIR, 'partials');
const CONFIGS_DIR = path.join(FIXTURES_DIR, 'configs');
const SECTIONS_DIR = path.join(FIXTURES_DIR, 'sections');

describe('Integration Tests', () => {
  beforeEach(() => {
    clearPartialCache();
  });

  describe('Spec Examples', () => {
    it('Example 1: Directory merge', () => {
      // From AGENTS.md Example 1
      const input = fs.readFileSync(
        path.join(CONFIGS_DIR, 'settings_schema.json'),
        'utf-8'
      );

      const result = deepReplaceJsonPartials(input, path.join(CONFIGS_DIR, 'settings_schema.json'), {
        partialsDir: PARTIALS_DIR,
      });

      const parsed = JSON.parse(result);

      // Should have merged 3 files (0_theme_info, 1_colors, 2_buttons)
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(3);

      console.log(parsed);

      // Verify order (alphabetical by filename)
      expect(parsed[0]).toHaveProperty('name', 'theme_info');
      expect(parsed[1]).toHaveProperty('name', 'Colors');
      expect(parsed[2]).toHaveProperty('name', 'Buttons');
    });

    it('Example 2: Simple partial import', () => {
      // From AGENTS.md Example 2
      const input = fs.readFileSync(
        path.join(SECTIONS_DIR, 'hero.json'),
        'utf-8'
      );

      const result = deepReplaceJsonPartials(input, path.join(SECTIONS_DIR, 'hero.json'), {
        partialsDir: PARTIALS_DIR,
      });

      const parsed = JSON.parse(result);

      expect(parsed).toHaveProperty('name', 'Hero Section');
      expect(parsed).toHaveProperty('settings');
      expect(Array.isArray(parsed.settings)).toBe(true);

      // Should have title + 4 visibility checkboxes (header + 3 checkboxes)
      expect(parsed.settings.length).toBeGreaterThanOrEqual(5);

      // Check first setting (title)
      expect(parsed.settings[0]).toMatchObject({
        type: 'text',
        id: 'title',
      });

      // Check that visibility items were expanded
      const visibilityHeader = parsed.settings.find(
        (s: any) => s.type === 'header' && s.content === 'Visibility'
      );
      expect(visibilityHeader).toBeDefined();

      const visibleLarge = parsed.settings.find(
        (s: any) => s.id === 'visible_large'
      );
      expect(visibleLarge).toBeDefined();
    });

    it('Example 3: Partial with prepend and except', () => {
      const input = JSON.stringify({
        settings: [
          {
            type: 'partial',
            with: 'sectionSettings',
            prepend: 'hero',
            except: ['hero_background_image'],
          },
        ],
      });

      const result = deepReplaceJsonPartials(input, '/test.json', {
        partialsDir: PARTIALS_DIR,
      });

      const parsed = JSON.parse(result);
      const settings = parsed.settings;

      // Should have heading (prepended) and visibility items (NOT prepended - they're from nested partial)
      // but NOT background_image (excluded)
      const ids = settings
        .filter((s: any) => s.id)
        .map((s: any) => s.id);

      expect(ids).toContain('hero_heading');
      expect(ids).not.toContain('hero_background_image');

      // Visibility items from nested partial are NOT prepended (only direct items are prepended)
      expect(ids).toContain('visible_large');
      expect(ids).toContain('visible_medium');
      expect(ids).toContain('visible_small');
    });

    it('Example 4: Nested partials expansion', () => {
      const input = JSON.stringify({
        settings: [
          {
            type: 'partial',
            with: 'sectionSettings',
          },
        ],
      });

      const result = deepReplaceJsonPartials(input, '/test.json', {
        partialsDir: PARTIALS_DIR,
      });

      const parsed = JSON.parse(result);
      const settings = parsed.settings;

      // sectionSettings contains: heading, background_image, and nested responsiveVisibility
      // So we should have: 2 direct items + 4 from responsiveVisibility = 6 total
      expect(settings.length).toBe(6);

      // Check items are in correct order
      expect(settings[0].id).toBe('heading');
      expect(settings[1].id).toBe('background_image');
      expect(settings[2].type).toBe('header'); // From responsiveVisibility
      expect(settings[3].id).toBe('visible_large');
    });
  });

  describe('Complex Scenarios', () => {
    it('Merge with files containing partials', () => {
      // Create a temporary config file with a partial
      const configWithPartial = {
        name: 'Advanced',
        settings: [
          {
            type: 'header',
            content: 'Advanced Settings',
          },
          {
            type: 'partial',
            with: 'buttonSettings',
          },
        ],
      };

      // Save it
      const tempPath = path.join(CONFIGS_DIR, '3_temp_advanced.json');
      fs.writeFileSync(tempPath, JSON.stringify(configWithPartial, null, 2));

      try {
        const input = JSON.stringify({
          type: 'merge',
          directory: '.',
          except: ['settings_data.json', 'settings_schema.json'],
        });

        const result = deepReplaceJsonPartials(
          input,
          path.join(CONFIGS_DIR, 'settings_schema.json'),
          { partialsDir: PARTIALS_DIR }
        );

        const parsed = JSON.parse(result);

        // Should have 4 files now (including our temp file)
        expect(parsed).toHaveLength(4);

        // Find our temp file (should be last after 0_, 1_, 2_)
        const advancedConfig = parsed[3];
        expect(advancedConfig.name).toBe('Advanced');

        // Partial should be expanded
        const buttonTextField = advancedConfig.settings.find(
          (s: any) => s.id === 'button_text'
        );
        expect(buttonTextField).toBeDefined();
      } finally {
        // Clean up
        if (fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }
      }
    });

    it('Multiple transformations: replace, prepend, except', () => {
      const input = JSON.stringify({
        settings: [
          {
            type: 'partial',
            with: 'buttonSettings',
            replace: {
              button_text: 'cta_text',
              button_url: 'cta_link',
            },
            prepend: 'primary',
            except: ['primary_cta_link'],
          },
        ],
      });

      const result = deepReplaceJsonPartials(input, '/test.json', {
        partialsDir: PARTIALS_DIR,
      });

      const parsed = JSON.parse(result);
      const settings = parsed.settings;

      // Should have only button_text (replaced and prepended)
      // button_url is replaced, prepended, then excluded
      expect(settings).toHaveLength(1);
      expect(settings[0].id).toBe('primary_cta_text');
    });
  });

  describe('Vite Plugin Integration', () => {
    it('Plugin should transform JSON files', () => {
      const plugin = jsonPartialMerge({
        partialsDir: PARTIALS_DIR,
      });

      expect(plugin).toHaveProperty('name', 'vite-plugin-json-partial-merge');
      expect(plugin).toHaveProperty('transform');
      expect(plugin).toHaveProperty('enforce', 'pre');

      // Test transform hook
      const code = JSON.stringify({
        settings: [
          { type: 'partial', with: 'buttonSettings' },
        ],
      });

      const result = plugin.transform?.call(
        { error: () => {} } as any,
        code,
        '/test/file.json'
      );

      expect(result).toBeTruthy();
      if (result && typeof result === 'object') {
        const parsed = JSON.parse(result.code);
        expect(parsed.settings).toHaveLength(2);
        expect(parsed.settings[0].id).toBe('button_text');
      }
    });

    it('Plugin should respect include/exclude options', () => {
      const plugin = jsonPartialMerge({
        partialsDir: PARTIALS_DIR,
        include: '**/*.config.json', // Only .config.json files
      });

      const code = JSON.stringify({ test: 'value' });

      // Should process .config.json files
      const result1 = plugin.transform?.call(
        { error: () => {} } as any,
        code,
        '/project/src/app.config.json'
      );
      expect(result1).toBeTruthy();

      // Should not process other JSON files
      const result2 = plugin.transform?.call(
        { error: () => {} } as any,
        code,
        '/project/src/data.json'
      );
      expect(result2).toBeNull();
    });

    it('Plugin should not process non-JSON files', () => {
      const plugin = jsonPartialMerge({
        partialsDir: PARTIALS_DIR,
      });

      const result = plugin.transform?.call(
        { error: () => {} } as any,
        'const x = 1;',
        '/test/file.ts'
      );

      expect(result).toBeNull();
    });
  });

  describe('Full Shopify Theme Config Scenario', () => {
    it('End-to-end: Build complete theme settings schema', () => {
      // This simulates the full Shopify theme build process
      const settingsSchema = fs.readFileSync(
        path.join(CONFIGS_DIR, 'settings_schema.json'),
        'utf-8'
      );

      const result = deepReplaceJsonPartials(
        settingsSchema,
        path.join(CONFIGS_DIR, 'settings_schema.json'),
        { partialsDir: PARTIALS_DIR }
      );

      const parsed = JSON.parse(result);

      // Verify it's a valid Shopify settings schema
      expect(Array.isArray(parsed)).toBe(true);

      // Each item should have a "name" property
      parsed.forEach((item: any) => {
        expect(item).toHaveProperty('name');
      });

      // Verify specific sections exist
      const themeInfo = parsed.find((item: any) => item.name === 'theme_info');
      const colors = parsed.find((item: any) => item.name === 'Colors');
      const buttons = parsed.find((item: any) => item.name === 'Buttons');

      expect(themeInfo).toBeDefined();
      expect(colors).toBeDefined();
      expect(buttons).toBeDefined();

      // Verify structure
      expect(colors).toHaveProperty('settings');
      expect(Array.isArray(colors.settings)).toBe(true);
      expect(colors.settings.length).toBeGreaterThan(0);
    });
  });
});
