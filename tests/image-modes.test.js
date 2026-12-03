import { describe, it, expect } from 'vitest';
import {
  DEFAULT_IMAGE_MODE,
  IMAGE_MODES,
  getImageMode,
  resolveVariant,
  resolveImageSpec,
  getSlotHeight,
  splitSectionByCardImage,
  getCardImageClasses,
  renderCardImageSlot,
} from '../src/app/image-modes.js';
import { FORMATS } from '../src/app/config.js';

describe('image-modes', () => {
  describe('IMAGE_MODES registry & getImageMode', () => {
    it('should define 5 initial modes with inline as default', () => {
      expect(DEFAULT_IMAGE_MODE).toBe('inline');
      expect(IMAGE_MODES.map(m => m.id)).toEqual(['inline', 'top', 'bg', 'polaroid', 'sticker']);
    });

    it('should return mode definition for registered IDs', () => {
      expect(getImageMode('top')).toMatchObject({
        id: 'top',
        layer: 'slot',
        heightRatio: 0.44,
        variants: ['bleed', 'inset'],
        defaultVariant: 'bleed',
        showCaption: false,
      });
      expect(getImageMode('polaroid')).toMatchObject({
        id: 'polaroid',
        layer: 'slot',
        heightRatio: 0.48,
        variants: ['tilt', 'straight'],
        defaultVariant: 'tilt',
        showCaption: true,
      });
    });

    it('should fall back to inline for unknown or invalid IDs', () => {
      expect(getImageMode('unknown').id).toBe('inline');
      expect(getImageMode('').id).toBe('inline');
      expect(getImageMode(undefined).id).toBe('inline');
      expect(getImageMode(null).id).toBe('inline');
    });
  });

  describe('resolveVariant', () => {
    it('should return matching variant when valid', () => {
      const top = getImageMode('top');
      expect(resolveVariant(top, 'inset')).toBe('inset');
      expect(resolveVariant(top, 'bleed')).toBe('bleed');
    });

    it('should fall back to defaultVariant when invalid or empty', () => {
      const bg = getImageMode('bg');
      expect(resolveVariant(bg, 'nonexistent')).toBe('dark');
      expect(resolveVariant(bg, '')).toBe('dark');
      expect(resolveVariant(bg, undefined)).toBe('dark');
    });

    it('should return empty string for modes with no variants', () => {
      const inline = getImageMode('inline');
      expect(resolveVariant(inline, 'anything')).toBe('');
    });
  });

  describe('resolveImageSpec', () => {
    it('should parse #mode tag and strip it from caption', () => {
      expect(resolveImageSpec('#top Morning Coffee', 'inline', '')).toEqual({
        mode: 'top',
        variant: 'bleed',
        caption: 'Morning Coffee',
      });
      expect(resolveImageSpec('Tokyo Night #bg', 'inline', '')).toEqual({
        mode: 'bg',
        variant: 'dark',
        caption: 'Tokyo Night',
      });
    });

    it('should parse #mode-variant tag and clean extra whitespace', () => {
      expect(resolveImageSpec('  Sunset   #polaroid-straight   Beach  ', 'inline', '')).toEqual({
        mode: 'polaroid',
        variant: 'straight',
        caption: 'Sunset Beach',
      });
      expect(resolveImageSpec('#bg-blur', 'inline', '')).toEqual({
        mode: 'bg',
        variant: 'blur',
        caption: '',
      });
    });

    it('should ignore non-whitelisted tags and preserve them in caption', () => {
      expect(resolveImageSpec('#travel #photography Sunset', 'top', 'inset')).toEqual({
        mode: 'top',
        variant: 'inset',
        caption: '#travel #photography Sunset',
      });
      expect(resolveImageSpec('#bg-injected Caption', 'inline', '')).toEqual({
        mode: 'inline',
        variant: '',
        caption: '#bg-injected Caption',
      });
      expect(resolveImageSpec('#inline-bad Caption', 'top', 'bleed')).toEqual({
        mode: 'top',
        variant: 'bleed',
        caption: '#inline-bad Caption',
      });
    });

    it('should preserve normal #tags while stripping only the matched whitelist tag', () => {
      expect(resolveImageSpec('#diary #bg-gradient Kyoto Rain', 'inline', '')).toEqual({
        mode: 'bg',
        variant: 'gradient',
        caption: '#diary Kyoto Rain',
      });
    });

    it('should normalize invalid globalMode and globalVariant safely', () => {
      expect(resolveImageSpec('Plain alt', 'invalid-mode', 'bad-var')).toEqual({
        mode: 'inline',
        variant: '',
        caption: 'Plain alt',
      });
      expect(resolveImageSpec(null, 'top', 'invalid-var')).toEqual({
        mode: 'top',
        variant: 'bleed',
        caption: '',
      });
    });
  });

  describe('getSlotHeight', () => {
    it('should calculate rounded slot height for slot-layer modes', () => {
      expect(getSlotHeight('portrait', 'top')).toBe(Math.round(FORMATS.portrait.ph * 0.44));
      expect(getSlotHeight('story', 'polaroid')).toBe(Math.round(FORMATS.story.ph * 0.48));
      expect(getSlotHeight('square', 'top')).toBe(Math.round(FORMATS.square.ph * 0.44));
      expect(getSlotHeight('wide', 'polaroid')).toBe(Math.round(FORMATS.wide.ph * 0.48));
    });

    it('should return 0 for inline, overlay modes, and unknown formats', () => {
      expect(getSlotHeight('portrait', 'inline')).toBe(0);
      expect(getSlotHeight('portrait', 'bg')).toBe(0);
      expect(getSlotHeight('portrait', 'sticker')).toBe(0);
      expect(getSlotHeight('unknown-fmt', 'top')).toBe(0);
    });
  });

  describe('splitSectionByCardImage', () => {
    it('should return empty array for empty or whitespace HTML', () => {
      expect(splitSectionByCardImage('')).toEqual([]);
      expect(splitSectionByCardImage('   \n  ')).toEqual([]);
    });

    it('should keep images inline when globalMode is inline', () => {
      const html = '<p><img src="img:1" alt="Photo"></p><p>Hello</p>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0].image).toBeNull();
      expect(chunks[0].html).toContain('<img src="img:1"');
    });

    it('should extract both .md-img-wrap and <p><img></p> forms', () => {
      const wrapHtml = '<div class="md-img-wrap"><img src="img:a" alt="First"></div><p>Body A</p>';
      const wrapChunks = splitSectionByCardImage(wrapHtml, 'top', 'bleed');
      expect(wrapChunks).toHaveLength(1);
      expect(wrapChunks[0].image).toEqual({
        src: 'img:a',
        alt: 'First',
        caption: 'First',
        mode: 'top',
        variant: 'bleed',
      });
      expect(wrapChunks[0].html).toBe('<p>Body A</p>');

      const pHtml = '<p><img src="img:b" alt="Second"></p><p>Body B</p>';
      const pChunks = splitSectionByCardImage(pHtml, 'polaroid', 'tilt');
      expect(pChunks).toHaveLength(1);
      expect(pChunks[0].image).toMatchObject({ src: 'img:b', mode: 'polaroid', variant: 'tilt' });
      expect(pChunks[0].html).toBe('<p>Body B</p>');
    });

    it('should not extract markdown image syntax inside code blocks', () => {
      const html = '<pre><code>![#top Fake](img:fake)</code></pre><p>Real text</p>';
      const chunks = splitSectionByCardImage(html, 'top', 'bleed');
      expect(chunks).toHaveLength(1);
      expect(chunks[0].image).toBeNull();
      expect(chunks[0].html).toContain('![#top Fake](img:fake)');
    });

    it('should not extract inline images mixed with text in a paragraph', () => {
      const html = '<p>Before <img src="img:inline" alt="icon"> after</p>';
      const chunks = splitSectionByCardImage(html, 'top', 'bleed');
      expect(chunks).toHaveLength(1);
      expect(chunks[0].image).toBeNull();
      expect(chunks[0].html).toContain('img:inline');
    });

    it('should auto-split into multiple cards when encountering a second image', () => {
      const html =
        '<p><img src="img:1" alt="One"></p><h1>Card 1</h1>' +
        '<div class="md-img-wrap"><img src="img:2" alt="Two"></div><p>Card 2</p>';
      const chunks = splitSectionByCardImage(html, 'top', 'inset');
      expect(chunks).toHaveLength(2);
      expect(chunks[0].image.src).toBe('img:1');
      expect(chunks[0].html).toBe('<h1>Card 1</h1>');
      expect(chunks[1].image.src).toBe('img:2');
      expect(chunks[1].html).toBe('<p>Card 2</p>');
    });

    it('should support pure image cards with empty html', () => {
      const html = '<p><img src="img:1" alt="Solo 1"></p><p><img src="img:2" alt="Solo 2"></p>';
      const chunks = splitSectionByCardImage(html, 'bg', 'dark');
      expect(chunks).toHaveLength(2);
      expect(chunks[0]).toEqual({
        html: '',
        image: { src: 'img:1', alt: 'Solo 1', caption: 'Solo 1', mode: 'bg', variant: 'dark' },
      });
      expect(chunks[1]).toEqual({
        html: '',
        image: { src: 'img:2', alt: 'Solo 2', caption: 'Solo 2', mode: 'bg', variant: 'dark' },
      });
    });

    it('should support per-card mode override via #tag in alt', () => {
      const html1 = '<p><img src="img:1" alt="#top-inset Hero"></p><p>Caption</p>';
      const chunks1 = splitSectionByCardImage(html1, 'inline', '');
      expect(chunks1).toHaveLength(1);
      expect(chunks1[0].image).toEqual({
        src: 'img:1',
        alt: '#top-inset Hero',
        caption: 'Hero',
        mode: 'top',
        variant: 'inset',
      });

      const html2 = '<p><img src="img:2" alt="#inline Stay"></p><p>Text</p>';
      const chunks2 = splitSectionByCardImage(html2, 'top', 'bleed');
      expect(chunks2).toHaveLength(1);
      expect(chunks2[0].image).toBeNull();
      expect(chunks2[0].html).toContain('img:2');
    });
  });

  describe('getCardImageClasses', () => {
    it('should return empty string for null or inline image', () => {
      expect(getCardImageClasses(null)).toBe('');
      expect(getCardImageClasses(undefined)).toBe('');
      expect(getCardImageClasses({ mode: 'inline', variant: '' })).toBe('');
    });

    it('should return semantic mode and variant classes', () => {
      expect(getCardImageClasses({ mode: 'top', variant: 'inset' })).toBe(
        'mc__card--has-image mc__card--img-top mc__card--img-top-inset'
      );
      expect(getCardImageClasses({ mode: 'sticker', variant: 'br' })).toBe(
        'mc__card--has-image mc__card--img-sticker mc__card--img-sticker-br'
      );
      expect(getCardImageClasses({ mode: 'bg', variant: '' })).toBe(
        'mc__card--has-image mc__card--img-bg'
      );
    });
  });

  describe('renderCardImageSlot', () => {
    const escHtml = s =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    it('should return empty string for null, inline, or unknown mode', () => {
      expect(renderCardImageSlot(null, escHtml)).toBe('');
      expect(renderCardImageSlot({ src: 'img:1', mode: 'inline' }, escHtml)).toBe('');
      expect(renderCardImageSlot({ src: 'img:1', mode: 'unknown' }, escHtml)).toBe('');
    });

    it('should render expected markup for bg, top, polaroid, and sticker', () => {
      expect(renderCardImageSlot({ src: 'img:1', caption: 'Bg', mode: 'bg' }, escHtml)).toBe(
        '<div class="mc__card-img-bg"><img src="img:1" alt="Bg" /><div class="mc__card-img-scrim"></div></div>'
      );
      expect(renderCardImageSlot({ src: 'img:2', caption: 'Top', mode: 'top' }, escHtml)).toBe(
        '<div class="mc__card-img-slot"><img src="img:2" alt="Top" /></div>'
      );
      expect(
        renderCardImageSlot({ src: 'img:3', caption: 'Memo', mode: 'polaroid' }, escHtml)
      ).toBe(
        '<div class="mc__card-img-polaroid"><div class="mc__card-img-frame"><img src="img:3" alt="Memo" /></div><div class="mc__card-img-caption">Memo</div></div>'
      );
      expect(
        renderCardImageSlot({ src: 'img:3', caption: '', mode: 'polaroid' }, escHtml)
      ).toBe(
        '<div class="mc__card-img-polaroid"><div class="mc__card-img-frame"><img src="img:3" alt="" /></div></div>'
      );
      expect(
        renderCardImageSlot({ src: 'img:4', caption: 'Tag', mode: 'sticker' }, escHtml)
      ).toBe('<div class="mc__card-img-sticker"><img src="img:4" alt="Tag" /></div>');
    });

    it('should escape XSS payloads in src, alt, and caption', () => {
      const html = renderCardImageSlot(
        {
          src: 'x" onerror="alert(1)',
          caption: '<script>alert("xss")</script>',
          mode: 'polaroid',
        },
        escHtml
      );
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('" onerror="');
      expect(html).toContain('&quot; onerror=&quot;alert(1)');
      expect(html).toContain('&lt;script&gt;alert("xss")&lt;/script&gt;');
    });
  });
});
