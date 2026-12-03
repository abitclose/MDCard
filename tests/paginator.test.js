import { describe, it, expect } from 'vitest';
import { DEFAULTS } from '../src/app/config.js';

function createMockSettings(overrides = {}) {
  return { ...DEFAULTS, ...overrides };
}

describe('paginator', () => {
  describe('paginateMarkdown - empty / whitespace', () => {
    it('should return empty array for empty string', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('', 'portrait', createMockSettings());
      expect(result).toEqual([]);
    });

    it('should return empty array for whitespace-only', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('   \n  \t\n  ', 'portrait', createMockSettings());
      expect(result).toEqual([]);
    });
  });

  describe('paginateMarkdown - single page content', () => {
    it('should return one page for a short heading', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('# Hello', 'portrait', createMockSettings());
      expect(result).toHaveLength(1);
      expect(result[0]).toContain('Hello');
    });

    it('should return one page for short paragraph', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('A short paragraph.', 'portrait', createMockSettings());
      expect(result).toHaveLength(1);
      expect(result[0]).toContain('short paragraph');
    });
  });

  describe('paginateMarkdown - `===` section separator', () => {
    it('should split into two pages with === separator', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const content = '# Page 1\n\nSome content\n\n===\n\n# Page 2\n\nMore content';
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(2);
    });

    it('should handle trailing ===', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('# Test\n\n===\n\n', 'portrait', createMockSettings());
      expect(result.length).toBe(1);
    });
  });

  describe('paginateMarkdown - long content', () => {
    it('should handle large input without crashing', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const paragraphs = Array.from({ length: 200 }, (_, i) => `Paragraph ${i + 1}: Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation.`);
      const content = '# Long Article\n\n' + paragraphs.join('\n\n');
      expect(() => {
        const result = paginateMarkdown(content, 'portrait', createMockSettings());
        expect(result.length).toBeGreaterThanOrEqual(1);
        expect(typeof result[0]).toBe('string');
      }).not.toThrow();
    });
  });

  describe('paginateMarkdown - unsplittable elements', () => {
    it('should not split headings (H1-H6)', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('# Not Splittable Heading', 'portrait', createMockSettings());
      expect(result.length).toBe(1);
    });

    it('should not split HR elements', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const result = paginateMarkdown('Text above\n\n---\n\nText below', 'portrait', createMockSettings());
      expect(result.length).toBe(1);
    });
  });

  describe('paginateMarkdown - list pagination', () => {
    it('should handle a long ordered list', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const items = Array.from({ length: 60 }, (_, i) => `${i + 1}. Item ${i + 1} with some descriptive text to make it longer`);
      const content = '# Checklist\n\n' + items.join('\n');
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(1);
      const allHTML = result.join('');
      expect(allHTML).toContain('Item 1');
      expect(allHTML).toContain('Item 60');
    });

    it('should handle a long unordered list', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const items = Array.from({ length: 60 }, (_, i) => `- Bullet ${i + 1} with some descriptive text to make it longer`);
      const content = '# Bullets\n\n' + items.join('\n');
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('paginateMarkdown - table pagination', () => {
    it('should handle a table that may need pagination', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const header = '| Col A | Col B | Col C |\n|-------|-------|-------|\n';
      const rows = Array.from({ length: 40 }, (_, i) => `| Row ${i + 1} | Value ${i + 1} | Data ${i + 1} |`).join('\n');
      const content = '# Table Test\n\n' + header + rows;
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('paginateMarkdown - code block pagination', () => {
    it('should handle a long code block', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const lines = Array.from({ length: 100 }, (_, i) => `line_${i + 1} = "some code here for testing"`);
      const content = '# Code\n\n```\n' + lines.join('\n') + '\n```';
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('paginateMarkdown - blockquote pagination', () => {
    it('should handle a long blockquote with multiple paragraphs', async () => {
      const { paginateMarkdown } = await import('../src/app/paginator.js');
      const quotes = Array.from({ length: 30 }, (_, i) => `> Quote paragraph ${i + 1}: some text here to fill the blockquote block.`);
      const content = '# Quotes\n\n' + quotes.join('\n>\n');
      const result = paginateMarkdown(content, 'portrait', createMockSettings());
      expect(result.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('paginateMarkdown - all formats', () => {
    const formats = ['portrait', 'story'];

    for (const fmt of formats) {
      it(`should produce valid output for ${fmt} format`, async () => {
        const { paginateMarkdown } = await import('../src/app/paginator.js');
        const result = paginateMarkdown('# Test\n\nHello world', fmt, createMockSettings());
        expect(result.length).toBeGreaterThanOrEqual(1);
        expect(typeof result[0]).toBe('string');
        expect(result[0].length).toBeGreaterThan(0);
      });
    }

    it('should safely fall back to portrait for removed or invalid formats', async () => {
      const { paginateCards } = await import('../src/app/paginator.js');
      const cards = paginateCards('# Test\n\nFallback check', 'wide', createMockSettings());
      expect(cards).toHaveLength(1);
      expect(cards[0].html).toContain('Fallback check');
    });
  });

  describe('paginateCards - card image modes', () => {
    it('should keep default inline mode compatible with image: null', async () => {
      const { paginateCards, paginateMarkdown } = await import('../src/app/paginator.js');
      const md = '![Photo](img:1)\n\nHello inline';
      const settings = createMockSettings();
      const cards = paginateCards(md, 'portrait', settings);
      expect(cards).toHaveLength(1);
      expect(cards[0].image).toBeNull();
      expect(cards[0].html).toContain('img:1');
      expect(paginateMarkdown(md, 'portrait', settings)).toEqual(cards.map(c => c.html));
    });

    it('should auto-split cards on multiple images driven by per-card #tag syntax', async () => {
      const { paginateCards } = await import('../src/app/paginator.js');
      const md = '![#top-inset First](img:1)\n\nText one\n\n![#top-inset Second](img:2)\n\nText two';
      const settings = createMockSettings();
      const cards = paginateCards(md, 'portrait', settings);
      expect(cards).toHaveLength(2);
      expect(cards[0].image).toMatchObject({ src: 'img:1', mode: 'top', variant: 'inset', caption: 'First' });
      expect(cards[0].html).toContain('Text one');
      expect(cards[1].image).toMatchObject({ src: 'img:2', mode: 'top', variant: 'inset', caption: 'Second' });
      expect(cards[1].html).toContain('Text two');
    });

    it('should support pure image card without body text via #tag syntax', async () => {
      const { paginateCards } = await import('../src/app/paginator.js');
      const md = '![#bg-blur Cover](img:solo)';
      const settings = createMockSettings();
      const cards = paginateCards(md, 'portrait', settings);
      expect(cards).toHaveLength(1);
      expect(cards[0].html).toBe('');
      expect(cards[0].image).toMatchObject({ src: 'img:solo', mode: 'bg', variant: 'blur', caption: 'Cover' });
    });

    it('should deduct slot height and enforce MIN_CONTENT_HEIGHT floor', async () => {
      const { availableHeight } = await import('../src/app/settings.js');
      const { getSlotHeight } = await import('../src/app/image-modes.js');
      const baseH = availableHeight('portrait', createMockSettings());
      const topSlot = getSlotHeight('portrait', 'top');
      const withSlotH = availableHeight('portrait', createMockSettings(), topSlot);
      expect(withSlotH).toBe(baseH - topSlot);

      const extreme = createMockSettings({ pad: 96, my: 60, bw: 16 });
      expect(availableHeight('portrait', extreme, getSlotHeight('portrait', 'polaroid'))).toBe(60);
    });

    it('should attach image only to the first page when a chunk overflows to multiple pages', async () => {
      const { paginateCards } = await import('../src/app/paginator.js');
      const originalDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        get() {
          // Simulate each <p> taking 80px height so multiple paragraphs overflow a card
          const pCount = this.querySelectorAll ? this.querySelectorAll('p').length : 0;
          return pCount * 80;
        },
      });

      try {
        const md = '![#top-bleed Hero](img:hero)\n\nParagraph 1\n\nParagraph 2\n\nParagraph 3\n\nParagraph 4';
        const cards = paginateCards(md, 'portrait', createMockSettings());
        expect(cards.length).toBeGreaterThan(1);
        expect(cards[0].image).toMatchObject({
          src: 'img:hero',
          mode: 'top',
          variant: 'bleed',
          caption: 'Hero',
        });
        for (let i = 1; i < cards.length; i++) {
          expect(cards[i].image).toBeNull();
        }
      } finally {
        if (originalDesc) {
          Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalDesc);
        } else {
          delete HTMLElement.prototype.scrollHeight;
        }
      }
    });

    it('should set cover: true on blockquote cover cards and cover: false on overflow continuation pages', async () => {
      const { paginateCards } = await import('../src/app/paginator.js');

      const singleMd = '> # Cover Heading\n>\n> Short subtitle\n\n===\n\n# Normal Page\n\nBody text';
      const singleCards = paginateCards(singleMd, 'portrait', createMockSettings());
      expect(singleCards).toHaveLength(2);
      expect(singleCards[0].cover).toBe(true);
      expect(singleCards[0].html).not.toContain('<blockquote>');
      expect(singleCards[0].html).toContain('Cover Heading');
      expect(singleCards[1].cover).toBe(false);

      const originalDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        get() {
          const pCount = this.querySelectorAll ? this.querySelectorAll('p').length : 0;
          return pCount * 100;
        },
      });

      try {
        const overflowCoverMd =
          '![](img:cover)\n\n> # Long Cover\n>\n> Line 1\n>\n> Line 2\n>\n> Line 3\n>\n> Line 4\n>\n> Line 5';
        const overflowCards = paginateCards(
          overflowCoverMd,
          'portrait',
          createMockSettings(),
        );
        expect(overflowCards.length).toBeGreaterThan(1);
        expect(overflowCards[0].cover).toBe(true);
        expect(overflowCards[0].image).toMatchObject({
          src: 'img:cover',
          mode: 'bg',
          variant: 'gradient',
        });
        for (let i = 1; i < overflowCards.length; i++) {
          expect(overflowCards[i].cover).toBe(false);
          expect(overflowCards[i].image).toBeNull();
        }
      } finally {
        if (originalDesc) {
          Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalDesc);
        } else {
          delete HTMLElement.prototype.scrollHeight;
        }
      }
    });
  });
});
