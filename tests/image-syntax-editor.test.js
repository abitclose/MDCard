import { describe, it, expect } from 'vitest';
import {
  getStyleOptionKey,
  getAllImageStyleGroups,
  getImageStyleCategories,
  scanMarkdownImages,
  findImageAtCursor,
  replaceImageStyleInMarkdown,
} from '../src/app/image-syntax-editor.js';

describe('image-syntax-editor', () => {
  describe('getStyleOptionKey & getAllImageStyleGroups', () => {
    it('should build stable keys for inline and mode-variant pairs', () => {
      expect(getStyleOptionKey('inline', '')).toBe('inline');
      expect(getStyleOptionKey('inline', 'ignored')).toBe('inline');
      expect(getStyleOptionKey('top', 'bleed')).toBe('top-bleed');
      expect(getStyleOptionKey('bg', 'gradient')).toBe('bg-gradient');
      expect(getStyleOptionKey('sticker', 'br')).toBe('sticker-br');
      expect(getStyleOptionKey('top', '')).toBe('top');
    });

    it('should return 8 groups and 23 style options derived from IMAGE_MODES SSOT', () => {
      const groups = getAllImageStyleGroups();
      expect(groups).toHaveLength(8);
      expect(groups.map((g) => g.modeId)).toEqual([
        'inline',
        'top',
        'bottom',
        'split',
        'bg',
        'polaroid',
        'frame',
        'sticker',
      ]);

      const allOptions = groups.flatMap((g) => g.options);
      expect(allOptions).toHaveLength(23);
      expect(allOptions.map((o) => o.key)).toEqual([
        'inline',
        'top-bleed',
        'top-inset',
        'bottom-bleed',
        'bottom-inset',
        'split-left',
        'split-right',
        'bg-dark',
        'bg-blur',
        'bg-gradient',
        'bg-card',
        'bg-light',
        'polaroid-tilt',
        'polaroid-straight',
        'frame-arch',
        'frame-circle',
        'frame-window',
        'frame-film',
        'frame-stamp',
        'frame-phone',
        'sticker-br',
        'sticker-tr',
        'sticker-tape',
      ]);
    });

    it('should group style options into 4 ordered categories via getImageStyleCategories()', () => {
      const categories = getImageStyleCategories();
      expect(categories.map((c) => c.categoryId)).toEqual(['layout', 'bg', 'frame', 'decor']);
      expect(categories.map((c) => c.options.length)).toEqual([7, 5, 8, 3]);

      for (const cat of categories) {
        expect(cat.options.length).toBeGreaterThan(0);
        for (const opt of cat.options) {
          expect(opt.categoryId).toBe(cat.categoryId);
        }
      }
    });
  });

  describe('scanMarkdownImages', () => {
    it('should skip fenced code blocks (backticks and tildes) and inline backtick code spans', () => {
      const md = [
        'Intro text with inline code `![#top FakeInline](img:fake-inline)` and ``![#bg DoubleTick](img:fake-double)``.',
        '',
        '```markdown',
        '![#top FakeFenceBacktick](img:fake-bt)',
        '===',
        '```',
        '',
        '~~~',
        '![#polaroid FakeFenceTilde](img:fake-tilde)',
        '~~~',
        '',
        '![#top-inset Real Photo](img:1)',
      ].join('\n');

      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      expect(images[0]).toMatchObject({
        index: 0,
        alt: '#top-inset Real Photo',
        src: 'img:1',
        mode: 'top',
        variant: 'inset',
        caption: 'Real Photo',
        explicit: true,
        inCoverSection: false,
        isCoverAuto: false,
        effectiveMode: 'top',
        effectiveVariant: 'inset',
      });
    });

    it('should handle nested longer fences and require matching fence char and length to close', () => {
      const md = [
        '````md',
        '```',
        '![#bg StillInsideFence](img:nope)',
        '~~~',
        '````',
        '![#sticker-br Outside](img:ok)',
      ].join('\n');

      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      expect(images[0].src).toBe('img:ok');
      expect(images[0].effectiveMode).toBe('sticker');
      expect(images[0].effectiveVariant).toBe('br');
    });

    it('should track accurate offsets with CRLF line endings and detect explicit #inline', () => {
      const md = 'Heading\r\n![#inline Caption](img:1)\r\nFooter';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);

      const token = images[0];
      expect(md.slice(token.start, token.end)).toBe('![#inline Caption](img:1)');
      expect(md.slice(token.altStart, token.altEnd)).toBe('#inline Caption');
      expect(md.slice(token.lineStart, token.lineEnd)).toBe('![#inline Caption](img:1)');
      expect(token.mode).toBe('inline');
      expect(token.variant).toBe('');
      expect(token.caption).toBe('Caption');
      expect(token.explicit).toBe(true);
    });

    it('should identify untagged > cover section as auto bg-gradient', () => {
      const md = '![](img:1)\n\n> # Cover Title\n> Subtitle';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      expect(images[0]).toMatchObject({
        mode: 'inline',
        variant: '',
        explicit: false,
        inCoverSection: true,
        isCoverAuto: true,
        effectiveMode: 'bg',
        effectiveVariant: 'gradient',
      });
    });

    it('should respect explicit tag inside > cover section without marking isCoverAuto', () => {
      const md = '![#inline Keep Inline](img:1)\n\n> # Cover Title';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      expect(images[0]).toMatchObject({
        mode: 'inline',
        variant: '',
        caption: 'Keep Inline',
        explicit: true,
        inCoverSection: true,
        isCoverAuto: false,
        effectiveMode: 'inline',
        effectiveVariant: '',
      });
    });

    it('should not treat normal mixed heading + blockquote section as cover', () => {
      const md = '![](img:1)\n\n# Article Title\n\n> Regular quote';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      expect(images[0]).toMatchObject({
        inCoverSection: false,
        isCoverAuto: false,
        effectiveMode: 'inline',
        effectiveVariant: '',
      });
    });

    it('should isolate sections separated by === and ignore === inside fenced code blocks', () => {
      const md = [
        '![](img:cover)',
        '',
        '> # Cover',
        '===',
        '![](img:normal)',
        '',
        'Regular paragraph',
      ].join('\n');

      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(2);
      expect(images[0]).toMatchObject({
        index: 0,
        src: 'img:cover',
        inCoverSection: true,
        isCoverAuto: true,
        effectiveMode: 'bg',
        effectiveVariant: 'gradient',
      });
      expect(images[1]).toMatchObject({
        index: 1,
        src: 'img:normal',
        inCoverSection: false,
        isCoverAuto: false,
        effectiveMode: 'inline',
        effectiveVariant: '',
      });
    });
  });

  describe('findImageAtCursor', () => {
    it('should hit image when cursor is anywhere on the image line (start, alt, src, end) and return null on plain text lines', () => {
      const md = 'First line\n  ![#top-bleed Sunset](img:1)  \nThird line';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(1);
      const token = images[0];

      // Plain text lines
      expect(findImageAtCursor(md, 0)).toBeNull();
      expect(findImageAtCursor(md, 5)).toBeNull();
      expect(findImageAtCursor(md, md.length)).toBeNull();

      // Anywhere on the image line: lineStart, token.start, inside alt, inside src, token.end, lineEnd
      expect(findImageAtCursor(md, token.lineStart)?.index).toBe(0);
      expect(findImageAtCursor(md, token.start)?.index).toBe(0);
      expect(findImageAtCursor(md, token.altStart + 3)?.index).toBe(0);
      expect(findImageAtCursor(md, token.end - 2)?.index).toBe(0);
      expect(findImageAtCursor(md, token.end)?.index).toBe(0);
      expect(findImageAtCursor(md, token.lineEnd)?.index).toBe(0);
    });

    it('should pick the closest image when multiple images share the same line', () => {
      const md = 'Prefix ![First](img:1) middle ![Second](img:2) suffix';
      const images = scanMarkdownImages(md);
      expect(images).toHaveLength(2);

      expect(findImageAtCursor(md, 0)?.index).toBe(0);
      expect(findImageAtCursor(md, images[0].altStart + 1)?.index).toBe(0);
      expect(findImageAtCursor(md, images[1].altStart + 1)?.index).toBe(1);
      expect(findImageAtCursor(md, md.length)?.index).toBe(1);
    });
  });

  describe('replaceImageStyleInMarkdown', () => {
    it('should preserve caption and non-whitelisted #tags when switching modes and strip whitelist tag cleanly on inline', () => {
      const md = '![#top-bleed #日记 Autumn Walk](img:1)\n\nBody text';
      const toPolaroid = replaceImageStyleInMarkdown(md, 0, 'polaroid', 'straight');

      expect(toPolaroid).not.toBeNull();
      expect(toPolaroid.markdown).toBe(
        '![#polaroid-straight #日记 Autumn Walk](img:1)\n\nBody text',
      );
      expect(toPolaroid.mode).toBe('polaroid');
      expect(toPolaroid.variant).toBe('straight');
      expect(toPolaroid.cursorPos).toBe('![#polaroid-straight #日记 Autumn Walk'.length);

      const backToInline = replaceImageStyleInMarkdown(toPolaroid.markdown, 0, 'inline');
      expect(backToInline).not.toBeNull();
      expect(backToInline.markdown).toBe('![#日记 Autumn Walk](img:1)\n\nBody text');
      expect(backToInline.mode).toBe('inline');
      expect(backToInline.variant).toBe('');
      expect(backToInline.cursorPos).toBe('![#日记 Autumn Walk'.length);
    });

    it('should rewrite only the 2nd image by index when multiple cards reuse the same img:1 src', () => {
      const md = [
        '![#top-bleed First](img:1)',
        '===',
        '![Second](img:1)',
        '===',
        '![Third](img:1)',
      ].join('\n');

      const result = replaceImageStyleInMarkdown(md, 1, 'bg', 'blur');
      expect(result).not.toBeNull();
      expect(result.markdown).toBe(
        [
          '![#top-bleed First](img:1)',
          '===',
          '![#bg-blur Second](img:1)',
          '===',
          '![Third](img:1)',
        ].join('\n'),
      );
    });

    it('should write explicit #inline for > cover image downgraded to inline (D-4) and #top-inset when switched to top-inset', () => {
      const coverMd = '![](img:1)\n\n> # Cover Title';

      const downgraded = replaceImageStyleInMarkdown(coverMd, 0, 'inline');
      expect(downgraded).not.toBeNull();
      expect(downgraded.markdown).toBe('![#inline](img:1)\n\n> # Cover Title');
      expect(downgraded.mode).toBe('inline');
      expect(downgraded.variant).toBe('');

      const coverWithCaption = '![Sunset](img:1)\n\n> # Cover Title';
      const downgradedCaption = replaceImageStyleInMarkdown(coverWithCaption, 0, 'inline');
      expect(downgradedCaption.markdown).toBe('![#inline Sunset](img:1)\n\n> # Cover Title');

      const switchedTop = replaceImageStyleInMarkdown(coverMd, 0, 'top', 'inset');
      expect(switchedTop).not.toBeNull();
      expect(switchedTop.markdown).toBe('![#top-inset](img:1)\n\n> # Cover Title');
      expect(switchedTop.mode).toBe('top');
      expect(switchedTop.variant).toBe('inset');
    });

    it('should accept a token object directly and return null for invalid targets', () => {
      const md = '![Hello](img:1)';
      const [token] = scanMarkdownImages(md);
      const updated = replaceImageStyleInMarkdown(md, token, 'sticker', 'br');
      expect(updated.markdown).toBe('![#sticker-br Hello](img:1)');

      expect(replaceImageStyleInMarkdown(md, 5, 'top', 'bleed')).toBeNull();
      expect(replaceImageStyleInMarkdown(md, null, 'top', 'bleed')).toBeNull();
      expect(replaceImageStyleInMarkdown(null, 0, 'top', 'bleed')).toBeNull();
    });
  });
});
