import { describe, it, expect } from 'vitest';
import {
  DEFAULT_IMAGE_MODE,
  IMAGE_CATEGORIES,
  IMAGE_MODES,
  getImageMode,
  resolveVariant,
  resolveImageSpec,
  getSlotHeight,
  getSlotWidthRatio,
  splitSectionByCardImage,
  getCardImageClasses,
  renderCardImageSlot,
} from '../src/app/image-modes.js';
import { FORMATS } from '../src/app/config.js';

describe('image-modes', () => {
  describe('IMAGE_MODES registry & getImageMode', () => {
    it('should define 8 registered modes with inline as default', () => {
      expect(DEFAULT_IMAGE_MODE).toBe('inline');
      expect(IMAGE_MODES.map(m => m.id)).toEqual([
        'inline',
        'top',
        'bottom',
        'split',
        'bg',
        'polaroid',
        'frame',
        'sticker',
      ]);
    });

    it('should assign a valid IMAGE_CATEGORIES id and renderSlot contract to every mode', () => {
      const validCategories = new Set(IMAGE_CATEGORIES.map(c => c.id));
      expect(IMAGE_CATEGORIES.map(c => c.id)).toEqual(['layout', 'bg', 'frame', 'decor']);

      for (const mode of IMAGE_MODES) {
        expect(validCategories.has(mode.category)).toBe(true);
        if (mode.id === 'inline') {
          expect(mode.renderSlot).toBeNull();
        } else {
          expect(typeof mode.renderSlot).toBe('function');
        }
      }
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

    it('should parse and resolve new social image style variants (#bg-card, #bg-light, #frame-window, #sticker-tr, #sticker-tape)', () => {
      expect(resolveImageSpec('#bg-card Floating Note', 'inline', '')).toEqual({
        mode: 'bg',
        variant: 'card',
        caption: 'Floating Note',
      });
      expect(resolveImageSpec('#bg-light Frosted', 'inline', '')).toEqual({
        mode: 'bg',
        variant: 'light',
        caption: 'Frosted',
      });
      expect(resolveImageSpec('#frame-window App Review', 'inline', '')).toEqual({
        mode: 'frame',
        variant: 'window',
        caption: 'App Review',
      });
      expect(resolveImageSpec('#sticker-tr Stamp', 'inline', '')).toEqual({
        mode: 'sticker',
        variant: 'tr',
        caption: 'Stamp',
      });
      expect(resolveImageSpec('#sticker-tape Memory', 'inline', '')).toEqual({
        mode: 'sticker',
        variant: 'tape',
        caption: 'Memory',
      });
    });

    it('should parse and resolve split and extended frame variants (#split-left, #split-right, #frame-film, #frame-stamp, #frame-phone)', () => {
      expect(resolveImageSpec('#split-left Editorial', 'inline', '')).toEqual({
        mode: 'split',
        variant: 'left',
        caption: 'Editorial',
      });
      expect(resolveImageSpec('#split-right Feature', 'inline', '')).toEqual({
        mode: 'split',
        variant: 'right',
        caption: 'Feature',
      });
      expect(resolveImageSpec('#split Default Left', 'inline', '')).toEqual({
        mode: 'split',
        variant: 'left',
        caption: 'Default Left',
      });
      expect(resolveImageSpec('#frame-film 35mm', 'inline', '')).toEqual({
        mode: 'frame',
        variant: 'film',
        caption: '35mm',
      });
      expect(resolveImageSpec('#frame-stamp Postcard', 'inline', '')).toEqual({
        mode: 'frame',
        variant: 'stamp',
        caption: 'Postcard',
      });
      expect(resolveImageSpec('#frame-phone App Shot', 'inline', '')).toEqual({
        mode: 'frame',
        variant: 'phone',
        caption: 'App Shot',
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
    });

    it('should return 0 for inline, overlay modes, and unsupported formats', () => {
      expect(getSlotHeight('portrait', 'inline')).toBe(0);
      expect(getSlotHeight('portrait', 'bg')).toBe(0);
      expect(getSlotHeight('portrait', 'sticker')).toBe(0);
      expect(getSlotHeight('portrait', 'split')).toBe(0);
      expect(getSlotHeight('square', 'top')).toBe(0);
      expect(getSlotHeight('wide', 'polaroid')).toBe(0);
      expect(getSlotHeight('unknown-fmt', 'top')).toBe(0);
    });
  });

  describe('getSlotWidthRatio', () => {
    it('should return 0.38 for split mode and 0 for all other modes', () => {
      expect(getSlotWidthRatio('split')).toBe(0.38);
      expect(getSlotWidthRatio('top')).toBe(0);
      expect(getSlotWidthRatio('bottom')).toBe(0);
      expect(getSlotWidthRatio('inline')).toBe(0);
      expect(getSlotWidthRatio('bg')).toBe(0);
      expect(getSlotWidthRatio('polaroid')).toBe(0);
      expect(getSlotWidthRatio('frame')).toBe(0);
      expect(getSlotWidthRatio('sticker')).toBe(0);
      expect(getSlotWidthRatio('unknown')).toBe(0);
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

    it('should ignore phantom empty <p></p> siblings from mdRenderer.image wrapper in untagged cover card', () => {
      const html =
        '<p><div class="md-img-wrap"><img src="img:1" alt=""></div></p>\n' +
        '<blockquote><h1>Title</h1><p>Subtitle</p></blockquote>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toEqual({
        html: '<h1>Title</h1><p>Subtitle</p>',
        image: {
          src: 'img:1',
          alt: '',
          caption: '',
          mode: 'bg',
          variant: 'gradient',
        },
        cover: true,
      });
      expect(chunks[0].html).not.toContain('<blockquote>');
      expect(chunks[0].html).not.toContain('<p></p>');
    });

    it('should ignore phantom empty <p></p> siblings for explicit tagged images like #top-bleed', () => {
      const html =
        '<p><div class="md-img-wrap"><img src="img:2" alt="#top-bleed"></div></p>' +
        '<h2>Heading</h2><p>Body</p>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toEqual({
        html: '<h2>Heading</h2><p>Body</p>',
        image: {
          src: 'img:2',
          alt: '#top-bleed',
          caption: '',
          mode: 'top',
          variant: 'bleed',
        },
      });
      expect(chunks[0].html).not.toContain('<p></p>');
    });

    it('should ignore phantom empty <p></p> siblings for explicit tagged image + blockquote cover', () => {
      const html =
        '<p><div class="md-img-wrap"><img src="img:1" alt="#bg-blur"></div></p>' +
        '<blockquote><h1>Title</h1></blockquote>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toEqual({
        html: '<h1>Title</h1>',
        image: {
          src: 'img:1',
          alt: '#bg-blur',
          caption: '',
          mode: 'bg',
          variant: 'blur',
        },
        cover: true,
      });
      expect(chunks[0].html).not.toContain('<blockquote>');
      expect(chunks[0].html).not.toContain('<p></p>');
    });

    it('should preserve non-empty paragraphs containing void elements such as <p><br></p>', () => {
      const html = '<p><br></p><p>Body</p>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0].image).toBeNull();
      expect(chunks[0].html).toBe('<p><br></p><p>Body</p>');
    });
  });

  describe('cover syntax (>)', () => {
    it('should upgrade untagged standalone image + blockquote to bg/gradient cover in inline mode and unwrap blockquote', () => {
      const htmlBefore = '<p><img src="img:1" alt="Sunset"></p><blockquote><h1>Cover Title</h1><p>Subtitle</p></blockquote>';
      const chunksBefore = splitSectionByCardImage(htmlBefore, 'inline', '');
      expect(chunksBefore).toHaveLength(1);
      expect(chunksBefore[0]).toEqual({
        html: '<h1>Cover Title</h1><p>Subtitle</p>',
        image: {
          src: 'img:1',
          alt: 'Sunset',
          caption: 'Sunset',
          mode: 'bg',
          variant: 'gradient',
        },
        cover: true,
      });
      expect(chunksBefore[0].html).not.toContain('<blockquote>');

      const htmlAfter = '<blockquote><h1>Cover After</h1></blockquote><p><img src="img:2" alt=""></p>';
      const chunksAfter = splitSectionByCardImage(htmlAfter, 'inline', '');
      expect(chunksAfter).toHaveLength(1);
      expect(chunksAfter[0].cover).toBe(true);
      expect(chunksAfter[0].image).toMatchObject({ src: 'img:2', mode: 'bg', variant: 'gradient' });
      expect(chunksAfter[0].html).toBe('<h1>Cover After</h1>');
    });

    it('should detect pure text blockquote cover without image and unwrap blockquote', () => {
      const html = '<blockquote><h1>Magazine Issue 04</h1><p>Autumn Notes</p></blockquote>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toEqual({
        html: '<h1>Magazine Issue 04</h1><p>Autumn Notes</p>',
        image: null,
        cover: true,
      });
    });

    it('should merge adjacent blockquotes when blank line omits > into a single cover', () => {
      const html = '<blockquote><h1>Main Title</h1></blockquote>\n<blockquote><p>Second Quote Block</p></blockquote>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0]).toEqual({
        html: '<h1>Main Title</h1><p>Second Quote Block</p>',
        image: null,
        cover: true,
      });
    });

    it('should respect explicit #mode-variant tags on cover images while upgrading untagged global modes', () => {
      const blurHtml = '<p><img src="img:1" alt="#bg-blur Misty"></p><blockquote><h1>Blur Cover</h1></blockquote>';
      const blurChunks = splitSectionByCardImage(blurHtml, 'inline', '');
      expect(blurChunks).toHaveLength(1);
      expect(blurChunks[0]).toEqual({
        html: '<h1>Blur Cover</h1>',
        image: {
          src: 'img:1',
          alt: '#bg-blur Misty',
          caption: 'Misty',
          mode: 'bg',
          variant: 'blur',
        },
        cover: true,
      });

      const polaroidHtml = '<p><img src="img:2" alt="#polaroid-straight Trip"></p><blockquote><h1>Polaroid Cover</h1></blockquote>';
      const polaroidChunks = splitSectionByCardImage(polaroidHtml, 'inline', '');
      expect(polaroidChunks).toHaveLength(1);
      expect(polaroidChunks[0].cover).toBe(true);
      expect(polaroidChunks[0].image).toMatchObject({
        src: 'img:2',
        caption: 'Trip',
        mode: 'polaroid',
        variant: 'straight',
      });

      const globalTopUntagged = '<p><img src="img:3" alt=""></p><blockquote><h1>Auto Upgrade</h1></blockquote>';
      const topChunks = splitSectionByCardImage(globalTopUntagged, 'top', 'inset');
      expect(topChunks).toHaveLength(1);
      expect(topChunks[0].cover).toBe(true);
      expect(topChunks[0].image).toMatchObject({
        src: 'img:3',
        mode: 'bg',
        variant: 'gradient',
      });

      const explicitInline = '<p><img src="img:4" alt="#inline Keep"></p><blockquote><p>Not upgraded</p></blockquote>';
      const inlineChunks = splitSectionByCardImage(explicitInline, 'top', 'bleed');
      expect(inlineChunks).toHaveLength(1);
      expect(inlineChunks[0].image).toBeNull();
      expect(inlineChunks[0].cover).toBeUndefined();
      expect(inlineChunks[0].html).toContain('<blockquote>');
    });

    it('should split cover card and subsequent image card even without === separator', () => {
      const html =
        '<p><img src="img:1" alt=""></p><blockquote><h1>Cover</h1></blockquote>' +
        '<p><img src="img:2" alt="#top-bleed"></p><h2>Section Two</h2>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(2);
      expect(chunks[0]).toEqual({
        html: '<h1>Cover</h1>',
        image: {
          src: 'img:1',
          alt: '',
          caption: '',
          mode: 'bg',
          variant: 'gradient',
        },
        cover: true,
      });
      expect(chunks[1]).toEqual({
        html: '<h2>Section Two</h2>',
        image: {
          src: 'img:2',
          alt: '#top-bleed',
          caption: '',
          mode: 'top',
          variant: 'bleed',
        },
      });
    });

    it('should not treat normal mixed headings/paragraphs + blockquote as a cover card', () => {
      const html = '<h1>Article Heading</h1><p>Intro paragraph</p><blockquote><p>Regular quote</p></blockquote>';
      const chunks = splitSectionByCardImage(html, 'inline', '');
      expect(chunks).toHaveLength(1);
      expect(chunks[0].cover).toBeUndefined();
      expect(chunks[0].html).toContain('<blockquote><p>Regular quote</p></blockquote>');
    });

    it('should safely ignore empty blockquote without image', () => {
      expect(splitSectionByCardImage('<blockquote>\n</blockquote>', 'inline', '')).toEqual([]);
      expect(splitSectionByCardImage('<blockquote>   </blockquote>', 'inline', '')).toEqual([]);
    });
  });

  describe('getCardImageClasses', () => {
    it('should return empty string for null or inline image when not cover', () => {
      expect(getCardImageClasses(null)).toBe('');
      expect(getCardImageClasses(undefined)).toBe('');
      expect(getCardImageClasses({ mode: 'inline', variant: '' })).toBe('');
      expect(getCardImageClasses(null, false)).toBe('');
    });

    it('should return semantic mode, variant, and optional cover classes', () => {
      expect(getCardImageClasses({ mode: 'top', variant: 'inset' })).toBe(
        'mc__card--has-image mc__card--img-top mc__card--img-top-inset'
      );
      expect(getCardImageClasses({ mode: 'sticker', variant: 'br' })).toBe(
        'mc__card--has-image mc__card--img-sticker mc__card--img-sticker-br'
      );
      expect(getCardImageClasses({ mode: 'bg', variant: '' })).toBe(
        'mc__card--has-image mc__card--img-bg'
      );
      expect(getCardImageClasses(null, true)).toBe('mc__card--cover');
      expect(getCardImageClasses({ mode: 'inline', variant: '' }, true)).toBe('mc__card--cover');
      expect(getCardImageClasses({ mode: 'bg', variant: 'gradient' }, true)).toBe(
        'mc__card--cover mc__card--has-image mc__card--img-bg mc__card--img-bg-gradient'
      );
      expect(getCardImageClasses({ mode: 'bg', variant: 'card' })).toBe(
        'mc__card--has-image mc__card--img-bg mc__card--img-bg-card'
      );
      expect(getCardImageClasses({ mode: 'bg', variant: 'light' })).toBe(
        'mc__card--has-image mc__card--img-bg mc__card--img-bg-light'
      );
      expect(getCardImageClasses({ mode: 'frame', variant: 'window' })).toBe(
        'mc__card--has-image mc__card--img-frame mc__card--img-frame-window'
      );
      expect(getCardImageClasses({ mode: 'sticker', variant: 'tr' })).toBe(
        'mc__card--has-image mc__card--img-sticker mc__card--img-sticker-tr'
      );
      expect(getCardImageClasses({ mode: 'sticker', variant: 'tape' })).toBe(
        'mc__card--has-image mc__card--img-sticker mc__card--img-sticker-tape'
      );
      expect(getCardImageClasses({ mode: 'split', variant: 'left' })).toBe(
        'mc__card--has-image mc__card--img-split mc__card--img-split-left'
      );
      expect(getCardImageClasses({ mode: 'split', variant: 'right' })).toBe(
        'mc__card--has-image mc__card--img-split mc__card--img-split-right'
      );
      expect(getCardImageClasses({ mode: 'frame', variant: 'film' })).toBe(
        'mc__card--has-image mc__card--img-frame mc__card--img-frame-film'
      );
      expect(getCardImageClasses({ mode: 'frame', variant: 'stamp' })).toBe(
        'mc__card--has-image mc__card--img-frame mc__card--img-frame-stamp'
      );
      expect(getCardImageClasses({ mode: 'frame', variant: 'phone' })).toBe(
        'mc__card--has-image mc__card--img-frame mc__card--img-frame-phone'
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

    it('should render variant-specific markup for frame-window and sticker-tape only', () => {
      const windowHtml = renderCardImageSlot(
        { src: 'img:2', caption: 'Screenshot', mode: 'frame', variant: 'window' },
        escHtml
      );
      expect(windowHtml).toBe(
        '<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-window-bar" aria-hidden="true"><span></span><span></span><span></span></div><img src="img:2" alt="Screenshot" /></div></div>'
      );

      const archHtml = renderCardImageSlot(
        { src: 'img:2', caption: 'Arch', mode: 'frame', variant: 'arch' },
        escHtml
      );
      expect(archHtml).not.toContain('mc__card-img-window-bar');
      expect(archHtml).toBe(
        '<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><img src="img:2" alt="Arch" /></div></div>'
      );

      const tapeHtml = renderCardImageSlot(
        { src: 'img:3', caption: 'Photo', mode: 'sticker', variant: 'tape' },
        escHtml
      );
      expect(tapeHtml).toBe(
        '<div class="mc__card-img-sticker"><span class="mc__card-img-tape" aria-hidden="true"></span><img src="img:3" alt="Photo" /></div>'
      );

      const brHtml = renderCardImageSlot(
        { src: 'img:4', caption: 'Stamp', mode: 'sticker', variant: 'br' },
        escHtml
      );
      expect(brHtml).not.toContain('mc__card-img-tape');
      expect(brHtml).toBe('<div class="mc__card-img-sticker"><img src="img:4" alt="Stamp" /></div>');
    });

    it('should render expected markup for split-left, frame-film, frame-stamp, and frame-phone', () => {
      const splitHtml = renderCardImageSlot(
        { src: 'img:1', caption: 'Split', mode: 'split', variant: 'left' },
        escHtml
      );
      expect(splitHtml).toBe('<div class="mc__card-img-split-slot"><img src="img:1" alt="Split" /></div>');

      const filmHtml = renderCardImageSlot(
        { src: 'img:3', caption: 'Film', mode: 'frame', variant: 'film' },
        escHtml
      );
      expect(filmHtml).toBe(
        '<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-film-track" aria-hidden="true"></div><img src="img:3" alt="Film" /><div class="mc__card-img-film-track" aria-hidden="true"></div></div></div>'
      );

      const stampHtml = renderCardImageSlot(
        { src: 'img:2', caption: 'Stamp', mode: 'frame', variant: 'stamp' },
        escHtml
      );
      expect(stampHtml).toBe(
        '<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><img src="img:2" alt="Stamp" /></div></div>'
      );

      const phoneHtml = renderCardImageSlot(
        { src: 'img:1', caption: 'Phone', mode: 'frame', variant: 'phone' },
        escHtml
      );
      expect(phoneHtml).toBe(
        '<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-phone-notch" aria-hidden="true"></div><img src="img:1" alt="Phone" /></div></div>'
      );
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
