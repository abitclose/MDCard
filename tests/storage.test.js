import { describe, it, expect, beforeEach } from 'vitest';
import { DEFAULTS, DEFAULT_FORMAT } from '../src/app/config.js';
import { store } from '../src/app/store.js';
import { persistFormat, persist, restore, loadFromHash } from '../src/app/storage.js';

function encodeConfigHash(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `#cfg=${btoa(binary)}`;
}

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    location.hash = '';
    store.opts = { ...DEFAULTS };
    store.paletteIdx = 5;
    store.layoutId = 'editorial-default';
    store.format = DEFAULT_FORMAT;
  });

  describe('persistFormat', () => {
    it('should persist valid formats to mdcard-format', () => {
      persistFormat('story');
      expect(localStorage.getItem('mdcard-format')).toBe('story');

      persistFormat('portrait');
      expect(localStorage.getItem('mdcard-format')).toBe('portrait');
    });

    it('should normalize removed or invalid formats to portrait', () => {
      persistFormat('square');
      expect(localStorage.getItem('mdcard-format')).toBe('portrait');

      persistFormat('wide');
      expect(localStorage.getItem('mdcard-format')).toBe('portrait');
    });
  });

  describe('persist', () => {
    it('should persist opts, palette, layout, and format together', () => {
      store.opts = { ...DEFAULTS, h1: 28, watermark: 'Custom' };
      store.paletteIdx = 2;
      store.layoutId = 'swiss-minimal';
      store.format = 'story';

      persist();

      expect(JSON.parse(localStorage.getItem('mdcard-opts'))).toMatchObject({
        h1: 28,
        watermark: 'Custom',
      });
      expect(localStorage.getItem('mdcard-pal')).toBe('2');
      expect(localStorage.getItem('mdcard-layout')).toBe('swiss-minimal');
      expect(localStorage.getItem('mdcard-format')).toBe('story');
    });
  });

  describe('restore', () => {
    it('should restore mdcard-format even when mdcard-opts is absent and still return false', () => {
      localStorage.setItem('mdcard-format', 'story');

      const restoredOpts = restore();

      expect(restoredOpts).toBe(false);
      expect(store.format).toBe('story');
    });

    it('should fall back removed cached formats (square/wide) to portrait', () => {
      localStorage.setItem('mdcard-format', 'square');
      expect(restore()).toBe(false);
      expect(store.format).toBe('portrait');

      localStorage.setItem('mdcard-format', 'wide');
      expect(restore()).toBe(false);
      expect(store.format).toBe('portrait');
    });

    it('should strip legacy imageMode and imageVariant from cached mdcard-opts', () => {
      localStorage.setItem(
        'mdcard-opts',
        JSON.stringify({
          ...DEFAULTS,
          h1: 24,
          imageMode: 'top',
          imageVariant: 'bleed',
        }),
      );
      localStorage.setItem('mdcard-pal', '3');
      localStorage.setItem('mdcard-layout', 'swiss-card');
      localStorage.setItem('mdcard-format', 'story');

      const restored = restore();

      expect(restored).toBe(true);
      expect(store.opts.h1).toBe(24);
      expect(store.opts).not.toHaveProperty('imageMode');
      expect(store.opts).not.toHaveProperty('imageVariant');
      expect(store.paletteIdx).toBe(3);
      expect(store.layoutId).toBe('swiss-card');
      expect(store.format).toBe('story');
    });
  });

  describe('loadFromHash', () => {
    it('should restore valid format from #cfg= hash and strip legacy image fields', () => {
      location.hash = encodeConfigHash({
        h1: 36,
        paletteIdx: 1,
        layoutId: 'editorial-magazine',
        format: 'story',
        imageMode: 'polaroid',
        imageVariant: 'tilt',
      });

      expect(loadFromHash()).toBe(true);
      expect(store.format).toBe('story');
      expect(store.paletteIdx).toBe(1);
      expect(store.layoutId).toBe('editorial-magazine');
      expect(store.opts.h1).toBe(36);
      expect(store.opts).not.toHaveProperty('imageMode');
      expect(store.opts).not.toHaveProperty('imageVariant');
      expect(store.opts).not.toHaveProperty('format');
      expect(store.opts).not.toHaveProperty('paletteIdx');
      expect(store.opts).not.toHaveProperty('layoutId');
    });

    it('should fall back removed format in #cfg= hash to portrait', () => {
      location.hash = encodeConfigHash({
        h1: 20,
        format: 'wide',
        imageMode: 'bg',
        imageVariant: 'dark',
      });

      expect(loadFromHash()).toBe(true);
      expect(store.format).toBe('portrait');
      expect(store.opts).not.toHaveProperty('imageMode');
      expect(store.opts).not.toHaveProperty('imageVariant');
    });

    it('should return false when hash is absent or malformed', () => {
      location.hash = '';
      expect(loadFromHash()).toBe(false);

      location.hash = '#cfg=!!!invalid-base64!!!';
      expect(loadFromHash()).toBe(false);
    });
  });
});
