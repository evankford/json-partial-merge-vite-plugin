import { describe, it, expect, beforeEach } from 'vitest';
import path from 'node:path';
import {
  loadPartial,
  clearPartialCache,
  applyPartialTransforms,
} from '../src/partial.js';
import type { PartialOptions } from '../src/types.js';

const FIXTURES_DIR = path.join(__dirname, 'fixtures', 'partials');

describe('loadPartial', () => {
  beforeEach(() => {
    clearPartialCache();
  });

  it('should load partial successfully', () => {
    const result = loadPartial('responsiveVisibility', FIXTURES_DIR);
    
    expect(result).toBeInstanceOf(Array);
    expect(result).toHaveLength(4);
    expect(result[0]).toEqual({
      type: 'header',
      content: 'Visibility',
    });
  });

  it('should throw error if partial does not exist', () => {
    expect(() => loadPartial('nonexistent', FIXTURES_DIR)).toThrow(
      'Could not load partial: nonexistent.json not found'
    );
  });

  it('should cache partial to avoid redundant I/O', () => {
    const result1 = loadPartial('responsiveVisibility', FIXTURES_DIR);
    const result2 = loadPartial('responsiveVisibility', FIXTURES_DIR);
    
    // Should return the same reference (cached)
    expect(result1).toBe(result2);
  });

  it('should clear cache', () => {
    const result1 = loadPartial('responsiveVisibility', FIXTURES_DIR);
    clearPartialCache();
    const result2 = loadPartial('responsiveVisibility', FIXTURES_DIR);
    
    // Should be different references after cache clear
    expect(result1).not.toBe(result2);
    // But same content
    expect(result1).toEqual(result2);
  });
});

describe('applyPartialTransforms', () => {
  beforeEach(() => {
    clearPartialCache();
  });

  it('should apply ID replacement correctly', () => {
    const partial = [
      { type: 'text', id: 'button_text', label: 'Text' },
      { type: 'url', id: 'button_url', label: 'URL' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      replace: {
        button_text: 'cta_text',
        button_url: 'cta_url',
      },
    };

    const result = applyPartialTransforms(partial, options);

    expect(result).toEqual([
      { type: 'text', id: 'cta_text', label: 'Text' },
      { type: 'url', id: 'cta_url', label: 'URL' },
    ]);
  });

  it('should apply ID prepending correctly', () => {
    const partial = [
      { type: 'text', id: 'heading', label: 'Heading' },
      { type: 'text', id: 'subheading', label: 'Subheading' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      prepend: 'hero',
    };

    const result = applyPartialTransforms(partial, options);

    expect(result).toEqual([
      { type: 'text', id: 'hero_heading', label: 'Heading' },
      { type: 'text', id: 'hero_subheading', label: 'Subheading' },
    ]);
  });

  it('should filter excluded IDs', () => {
    const partial = [
      { type: 'text', id: 'heading', label: 'Heading' },
      { type: 'text', id: 'background_image', label: 'Background' },
      { type: 'text', id: 'anchor_id', label: 'Anchor' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      except: ['background_image', 'anchor_id'],
    };

    const result = applyPartialTransforms(partial, options);

    expect(result).toEqual([
      { type: 'text', id: 'heading', label: 'Heading' },
    ]);
  });

  it('should combine replace + prepend correctly', () => {
    const partial = [
      { type: 'text', id: 'button_text', label: 'Text' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      replace: { button_text: 'cta_text' },
      prepend: 'hero',
    };

    const result = applyPartialTransforms(partial, options);

    // Processing order: replace first, then prepend
    expect(result).toEqual([
      { type: 'text', id: 'hero_cta_text', label: 'Text' },
    ]);
  });

  it('should combine prepend + except correctly', () => {
    const partial = [
      { type: 'text', id: 'heading', label: 'Heading' },
      { type: 'text', id: 'background_image', label: 'Background' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      prepend: 'hero',
      except: ['hero_background_image'],
    };

    const result = applyPartialTransforms(partial, options);

    // Exclusion happens after prepending
    expect(result).toEqual([
      { type: 'text', id: 'hero_heading', label: 'Heading' },
    ]);
  });

  it('should combine replace + prepend + except correctly', () => {
    const partial = [
      { type: 'text', id: 'button_text', label: 'Text' },
      { type: 'url', id: 'button_url', label: 'URL' },
      { type: 'text', id: 'background_image', label: 'Background' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      replace: { button_text: 'cta_text' },
      prepend: 'hero',
      except: ['hero_background_image'],
    };

    const result = applyPartialTransforms(partial, options);

    // Order: replace → prepend → filter
    expect(result).toEqual([
      { type: 'text', id: 'hero_cta_text', label: 'Text' },
      { type: 'url', id: 'hero_button_url', label: 'URL' },
    ]);
  });

  it('should preserve objects without id field', () => {
    const partial = [
      { type: 'header', content: 'Section Header' },
      { type: 'text', id: 'heading', label: 'Heading' },
    ];

    const options: PartialOptions = {
      type: 'partial',
      with: 'test',
      prepend: 'hero',
    };

    const result = applyPartialTransforms(partial, options);

    expect(result).toEqual([
      { type: 'header', content: 'Section Header' }, // No id, unchanged
      { type: 'text', id: 'hero_heading', label: 'Heading' },
    ]);
  });
});
