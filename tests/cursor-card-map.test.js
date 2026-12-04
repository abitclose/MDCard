import { describe, it, expect } from 'vitest';
import { DEFAULTS } from '../src/app/config.js';
import { paginateCards } from '../src/app/paginator.js';
import {
  splitMarkdownSectionsWithRanges,
  resolveActiveCardIndex,
} from '../src/app/cursor-card-map.js';

function createMockSettings(overrides = {}) {
  return { ...DEFAULTS, ...overrides };
}

describe('cursor-card-map', () => {
  describe('guards - empty / whitespace / empty pages', () => {
    it('returns -1 for empty markdown, whitespace-only markdown, or empty pages', () => {
      const mockPages = [{ html: '<p>Hello</p>', image: null, cover: false, sectionIndex: 0 }];

      expect(resolveActiveCardIndex('', 0, mockPages)).toBe(-1);
      expect(resolveActiveCardIndex('   \n\t\r\n  ', 2, mockPages)).toBe(-1);
      expect(resolveActiveCardIndex('# Hello', 0, [])).toBe(-1);
      expect(resolveActiveCardIndex('# Hello', 0, null)).toBe(-1);
      expect(resolveActiveCardIndex(null, 0, mockPages)).toBe(-1);
    });

    it('returns empty array from splitMarkdownSectionsWithRanges for empty or separator-only input', () => {
      expect(splitMarkdownSectionsWithRanges('')).toEqual([]);
      expect(splitMarkdownSectionsWithRanges('   \n\n  ')).toEqual([]);
      expect(splitMarkdownSectionsWithRanges('===\n\n===')).toEqual([]);
    });

    it('clamps out-of-range and NaN cursor offsets safely', () => {
      const md = '# One\n\n===\n\n# Two';
      const pages = [
        { html: '<h1>One</h1>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Two</h1>', image: null, cover: false, sectionIndex: 1 },
      ];

      expect(resolveActiveCardIndex(md, -10, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, Number.NaN, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, 9999, pages)).toBe(1);
    });
  });

  describe('multiple === sections (LF and CRLF)', () => {
    it('maps cursor in sections 0, 1, 2 to pages 0, 1, 2 with LF line endings', () => {
      const md = '# Card One\n\nAlpha\n\n===\n\n# Card Two\n\nBeta\n\n===\n\n# Card Three\n\nGamma';
      const sections = splitMarkdownSectionsWithRanges(md);

      expect(sections).toHaveLength(3);
      expect(sections.map((s) => s.text)).toEqual([
        '# Card One\n\nAlpha',
        '# Card Two\n\nBeta',
        '# Card Three\n\nGamma',
      ]);
      expect(sections.map((s) => s.sectionIndex)).toEqual([0, 1, 2]);

      const pages = [
        { html: '<h1>Card One</h1><p>Alpha</p>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Card Two</h1><p>Beta</p>', image: null, cover: false, sectionIndex: 1 },
        { html: '<h1>Card Three</h1><p>Gamma</p>', image: null, cover: false, sectionIndex: 2 },
      ];

      expect(resolveActiveCardIndex(md, md.indexOf('Alpha'), pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('Beta'), pages)).toBe(1);
      expect(resolveActiveCardIndex(md, md.indexOf('Gamma'), pages)).toBe(2);
    });

    it('maps cursor accurately with CRLF line endings', () => {
      const md = '# First\r\n\r\n===\r\n\r\n# Second\r\n\r\n===\r\n\r\n# Third';
      const sections = splitMarkdownSectionsWithRanges(md);

      expect(sections).toHaveLength(3);
      expect(sections.map((s) => s.text)).toEqual(['# First', '# Second', '# Third']);

      const pages = [
        { html: '<h1>First</h1>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Second</h1>', image: null, cover: false, sectionIndex: 1 },
        { html: '<h1>Third</h1>', image: null, cover: false, sectionIndex: 2 },
      ];

      expect(resolveActiveCardIndex(md, md.indexOf('First'), pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('Second'), pages)).toBe(1);
      expect(resolveActiveCardIndex(md, md.indexOf('Third'), pages)).toBe(2);
    });
  });

  describe('boundary snapping (R-3)', () => {
    it('snaps leading blanks to card 0, === separator to previous card, and trailing blanks to last card', () => {
      const md = '\n\n# First Card\n\n===\n\n# Second Card\n\n===\n\n# Third Card\n\n\n';
      const pages = [
        { html: '<h1>First Card</h1>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Second Card</h1>', image: null, cover: false, sectionIndex: 1 },
        { html: '<h1>Third Card</h1>', image: null, cover: false, sectionIndex: 2 },
      ];

      // Leading blank lines -> card 0
      expect(resolveActiveCardIndex(md, 0, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, 1, pages)).toBe(0);

      // Cursor anywhere on first `===` separator line -> card 0 (previous card)
      const firstSep = md.indexOf('===');
      expect(resolveActiveCardIndex(md, firstSep, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, firstSep + 1, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, firstSep + 3, pages)).toBe(0);

      // Cursor anywhere on second `===` separator line -> card 1 (previous card)
      const secondSep = md.indexOf('===', firstSep + 3);
      expect(resolveActiveCardIndex(md, secondSep, pages)).toBe(1);
      expect(resolveActiveCardIndex(md, secondSep + 2, pages)).toBe(1);
      expect(resolveActiveCardIndex(md, secondSep + 3, pages)).toBe(1);

      // Trailing blank lines -> last card
      expect(resolveActiveCardIndex(md, md.length - 1, pages)).toBe(2);
      expect(resolveActiveCardIndex(md, md.length, pages)).toBe(2);
    });

    it('skips consecutive empty === blocks identically to paginator.js', () => {
      const md = '===\n\n# Alpha\n\n===\n\n   \n===\n\n# Beta\n\n===\n\n';
      const expected = md
        .split(/^===$/m)
        .map((t) => t.trim())
        .filter(Boolean);
      const sections = splitMarkdownSectionsWithRanges(md);

      expect(sections.map((s) => s.text)).toEqual(expected);
      expect(sections).toHaveLength(2);
      expect(sections[0].sectionIndex).toBe(0);
      expect(sections[1].sectionIndex).toBe(1);

      const pages = [
        { html: '<h1>Alpha</h1>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Beta</h1>', image: null, cover: false, sectionIndex: 1 },
      ];

      // Leading `===` before Alpha snaps to card 0
      expect(resolveActiveCardIndex(md, 0, pages)).toBe(0);
      // Empty block between consecutive `===` snaps to previous card (0)
      const middleBlankPos = md.indexOf('   ');
      expect(resolveActiveCardIndex(md, middleBlankPos, pages)).toBe(0);
      // Cursor on Beta maps to card 1
      expect(resolveActiveCardIndex(md, md.indexOf('Beta'), pages)).toBe(1);
      // Trailing `===` snaps to last card (1)
      expect(resolveActiveCardIndex(md, md.length, pages)).toBe(1);
    });
  });

  describe('multi-page auto-paginated section', () => {
    it('proportionally maps cursor start, middle, and end across 3 pages of the same section', () => {
      const part1 = 'A'.repeat(120);
      const part2 = 'B'.repeat(120);
      const part3 = 'C'.repeat(120);
      const md = `${part1}\n\n${part2}\n\n${part3}`;

      const pages = [
        { html: `<p>${part1}</p>`, image: null, cover: false, sectionIndex: 0 },
        { html: `<p>${part2}</p>`, image: null, cover: false, sectionIndex: 0 },
        { html: `<p>${part3}</p>`, image: null, cover: false, sectionIndex: 0 },
      ];

      expect(resolveActiveCardIndex(md, 10, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, Math.floor(md.length / 2), pages)).toBe(1);
      expect(resolveActiveCardIndex(md, md.length - 10, pages)).toBe(2);
    });

    it('accounts for image weight when mapping across multi-page section with leading image', () => {
      const md = '# Intro\n\n' + 'Word '.repeat(60);
      const pages = [
        {
          html: '<h1>Intro</h1><p>Short lead</p>',
          image: { src: 'img:1', mode: 'top', variant: 'bleed', caption: '' },
          cover: false,
          sectionIndex: 0,
        },
        {
          html: '<p>' + 'Word '.repeat(40) + '</p>',
          image: null,
          cover: false,
          sectionIndex: 0,
        },
      ];

      expect(resolveActiveCardIndex(md, 2, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.length - 5, pages)).toBe(1);
    });
  });

  describe('multi-image section exact image hit', () => {
    it('matches exact page via findImageAtCursor when cursor is on 1st or 2nd image line', () => {
      const md = '![#top-inset First](img:1)\n\nText one\n\n![#top-inset Second](img:2)\n\nText two';
      const pages = [
        {
          html: '<p>Text one</p>',
          image: { src: 'img:1', alt: '#top-inset First', caption: 'First', mode: 'top', variant: 'inset' },
          cover: false,
          sectionIndex: 0,
        },
        {
          html: '<p>Text two</p>',
          image: { src: 'img:2', alt: '#top-inset Second', caption: 'Second', mode: 'top', variant: 'inset' },
          cover: false,
          sectionIndex: 0,
        },
      ];

      const img1Pos = md.indexOf('img:1');
      const img2Pos = md.indexOf('img:2');

      expect(resolveActiveCardIndex(md, img1Pos, pages)).toBe(0);
      expect(resolveActiveCardIndex(md, img2Pos, pages)).toBe(1);
    });

    it('matches inline images across multiple sections accurately', () => {
      const md = 'Intro\n\n![Inline A](img:a)\n\n===\n\nSecond\n\n![Inline B](img:b)';
      const pages = [
        { html: '<p>Intro</p><p><img src="img:a" alt="Inline A"></p>', image: null, cover: false, sectionIndex: 0 },
        { html: '<p>Second</p><p><img src="img:b" alt="Inline B"></p>', image: null, cover: false, sectionIndex: 1 },
      ];

      expect(resolveActiveCardIndex(md, md.indexOf('img:a'), pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('img:b'), pages)).toBe(1);
    });
  });

  describe('integration with paginateCards', () => {
    it('populates sectionIndex accurately on every card returned by paginateCards', () => {
      const md = [
        '# Section 0',
        '',
        'Intro text',
        '',
        '===',
        '',
        '![#bg-blur Solo Cover](img:solo)',
        '',
        '===',
        '',
        '![#top-inset Img A](img:a)',
        '',
        'Chunk A text',
        '',
        '![#top-inset Img B](img:b)',
        '',
        'Chunk B text',
      ].join('\n');

      const cards = paginateCards(md, 'portrait', createMockSettings());

      expect(cards).toHaveLength(4);
      expect(cards[0].sectionIndex).toBe(0);
      expect(cards[1].sectionIndex).toBe(1);
      expect(cards[1].html).toBe('');
      expect(cards[1].image).toMatchObject({ src: 'img:solo', mode: 'bg', variant: 'blur' });
      expect(cards[2].sectionIndex).toBe(2);
      expect(cards[3].sectionIndex).toBe(2);

      // Verify end-to-end cursor resolution against real paginateCards output
      expect(resolveActiveCardIndex(md, md.indexOf('Intro text'), cards)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('img:solo'), cards)).toBe(1);
      expect(resolveActiveCardIndex(md, md.indexOf('img:a'), cards)).toBe(2);
      expect(resolveActiveCardIndex(md, md.indexOf('img:b'), cards)).toBe(3);
    });

    it('preserves sectionIndex across overflow continuation pages from paginateCards', () => {
      const originalDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        get() {
          const pCount = this.querySelectorAll ? this.querySelectorAll('p').length : 0;
          return pCount * 100;
        },
      });

      try {
        const md = [
          '# Section 0',
          '',
          'Short first section',
          '',
          '===',
          '',
          'Para 1',
          '',
          'Para 2',
          '',
          'Para 3',
          '',
          'Para 4',
          '',
          'Para 5',
          '',
          'Para 6',
        ].join('\n');

        const cards = paginateCards(md, 'portrait', createMockSettings());
        expect(cards.length).toBeGreaterThan(2);
        expect(cards[0].sectionIndex).toBe(0);
        for (let i = 1; i < cards.length; i += 1) {
          expect(cards[i].sectionIndex).toBe(1);
        }

        expect(resolveActiveCardIndex(md, md.indexOf('Short first'), cards)).toBe(0);
        expect(resolveActiveCardIndex(md, md.indexOf('Para 1'), cards)).toBe(1);
        expect(resolveActiveCardIndex(md, md.indexOf('Para 6'), cards)).toBe(cards.length - 1);
      } finally {
        if (originalDesc) {
          Object.defineProperty(HTMLElement.prototype, 'scrollHeight', originalDesc);
        } else {
          delete HTMLElement.prototype.scrollHeight;
        }
      }
    });
  });

  describe('frontmatter offset awareness', () => {
    it('snaps cursor inside Frontmatter to card 0 and maps sections 0/1/2 with exact UTF-16 offsets (LF)', () => {
      const md = [
        '---',
        'format: 9:16',
        'template: swiss-minimal',
        'theme: bamboo',
        '---',
        '',
        '# Section 0',
        '',
        'Alpha',
        '',
        '===',
        '',
        '# Section 1',
        '',
        'Beta',
        '',
        '===',
        '',
        '# Section 2',
        '',
        'Gamma',
      ].join('\n');

      const sections = splitMarkdownSectionsWithRanges(md);
      expect(sections).toHaveLength(3);
      expect(sections.map((s) => s.text)).toEqual([
        '# Section 0\n\nAlpha',
        '# Section 1\n\nBeta',
        '# Section 2\n\nGamma',
      ]);
      expect(md.slice(sections[0].start, sections[0].end)).toBe('# Section 0\n\nAlpha');
      expect(md.slice(sections[1].start, sections[1].end)).toBe('# Section 1\n\nBeta');
      expect(md.slice(sections[2].start, sections[2].end)).toBe('# Section 2\n\nGamma');

      const cards = paginateCards(md, 'story', createMockSettings());
      expect(cards).toHaveLength(3);

      // Cursor anywhere inside Frontmatter snaps to card 0
      expect(resolveActiveCardIndex(md, 0, cards)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('format: 9:16'), cards)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('theme: bamboo'), cards)).toBe(0);

      // Cursor in sections 0, 1, 2 maps to cards 0, 1, 2
      expect(resolveActiveCardIndex(md, md.indexOf('Alpha'), cards)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('Beta'), cards)).toBe(1);
      expect(resolveActiveCardIndex(md, md.indexOf('Gamma'), cards)).toBe(2);
    });

    it('maps sections accurately after Frontmatter with CRLF line endings', () => {
      const md = [
        '---',
        'format: 3:4',
        'template: editorial-default',
        'theme: newsprint',
        '---',
        '',
        '# One',
        '',
        '===',
        '',
        '# Two',
      ].join('\r\n');

      const sections = splitMarkdownSectionsWithRanges(md);
      expect(sections).toHaveLength(2);
      expect(md.slice(sections[0].start, sections[0].end)).toBe('# One');
      expect(md.slice(sections[1].start, sections[1].end)).toBe('# Two');

      const pages = [
        { html: '<h1>One</h1>', image: null, cover: false, sectionIndex: 0 },
        { html: '<h1>Two</h1>', image: null, cover: false, sectionIndex: 1 },
      ];

      expect(resolveActiveCardIndex(md, md.indexOf('format: 3:4'), pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('# One'), pages)).toBe(0);
      expect(resolveActiveCardIndex(md, md.indexOf('# Two'), pages)).toBe(1);
    });

    it('returns empty sections and -1 active card for Frontmatter-only document with no body', () => {
      const md = '---\nformat: 3:4\ntemplate: editorial-default\ntheme: newsprint\n---\n\n';
      const mockPages = [{ html: '<p>Dummy</p>', image: null, cover: false, sectionIndex: 0 }];

      expect(splitMarkdownSectionsWithRanges(md)).toEqual([]);
      expect(resolveActiveCardIndex(md, 10, mockPages)).toBe(-1);
    });
  });
});
