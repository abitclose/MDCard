import { describe, it, expect } from 'vitest';
import { DEFAULTS, DEFAULT_FORMAT } from '../src/app/config.js';
import LAYOUTS, { DEFAULT_LAYOUT } from '../src/app/templates.js';
import PALETTES, {
    DEFAULT_PALETTE_IDX,
    findPaletteIndex,
    getPaletteId,
} from '../src/app/palettes.js';
import {
    FRONTMATTER_DEFAULTS,
    formatToRatio,
    ratioToFormat,
    normalizeTemplateId,
    stripFrontmatter,
    parseFrontmatter,
    upsertFrontmatter,
} from '../src/app/frontmatter.js';
import { generateTitle } from '../src/app/draft.js';
import { paginateCards } from '../src/app/paginator.js';
import { getDemoMarkdown, isKnownDemoMarkdown } from '../src/app/image-demo.js';

describe('palettes semantic ids and lookup helpers', () => {
    const expectedIds = [
        'monochrome',
        'night-read',
        'bamboo',
        'ink-wash',
        'amber',
        'newsprint',
        'rice-paper',
        'new-bamboo',
        'clear-sky',
        'cherry-pink',
    ];

    it('assigns stable semantic English ids to all 10 palettes', () => {
        expect(PALETTES.map(p => p.id)).toEqual(expectedIds);
        expect(DEFAULT_PALETTE_IDX).toBe(5);
    });

    it('resolves palette ids and falls back to default for out-of-range indexes', () => {
        expectedIds.forEach((id, idx) => {
            expect(getPaletteId(idx)).toBe(id);
        });
        expect(getPaletteId(-1)).toBe('newsprint');
        expect(getPaletteId(99)).toBe('newsprint');
        expect(getPaletteId(undefined)).toBe('newsprint');
    });

    it('finds palette index by numeric string, number, or case-insensitive semantic id', () => {
        expectedIds.forEach((id, idx) => {
            expect(findPaletteIndex(idx)).toBe(idx);
            expect(findPaletteIndex(String(idx))).toBe(idx);
            expect(findPaletteIndex(id)).toBe(idx);
            expect(findPaletteIndex(`  ${id.toUpperCase()}  `)).toBe(idx);
        });

        expect(findPaletteIndex(null)).toBe(-1);
        expect(findPaletteIndex(undefined)).toBe(-1);
        expect(findPaletteIndex('')).toBe(-1);
        expect(findPaletteIndex('   ')).toBe(-1);
        expect(findPaletteIndex('10')).toBe(-1);
        expect(findPaletteIndex('-1')).toBe(-1);
        expect(findPaletteIndex('neon')).toBe(-1);
    });
});

describe('frontmatter helpers', () => {
    it('exports expected FRONTMATTER_DEFAULTS', () => {
        expect(FRONTMATTER_DEFAULTS).toEqual({
            format: DEFAULT_FORMAT,
            template: DEFAULT_LAYOUT,
            theme: DEFAULT_PALETTE_IDX,
        });
    });

    it('converts between format keys and ratios', () => {
        expect(formatToRatio('portrait')).toBe('3:4');
        expect(formatToRatio('story')).toBe('9:16');
        expect(formatToRatio('unknown')).toBe('3:4');

        expect(ratioToFormat('3:4')).toBe('portrait');
        expect(ratioToFormat('portrait')).toBe('portrait');
        expect(ratioToFormat('PORTRAIT')).toBe('portrait');
        expect(ratioToFormat('9:16')).toBe('story');
        expect(ratioToFormat('story')).toBe('story');
        expect(ratioToFormat('  Story  ')).toBe('story');
        expect(ratioToFormat('16:9')).toBeNull();
        expect(ratioToFormat('')).toBeNull();
        expect(ratioToFormat(null)).toBeNull();
    });

    it('normalizes all registered template ids case-insensitively', () => {
        for (const layout of LAYOUTS) {
            expect(normalizeTemplateId(layout.id)).toBe(layout.id);
            expect(normalizeTemplateId(`  ${layout.id.toUpperCase()}  `)).toBe(layout.id);
        }
        expect(normalizeTemplateId('nope')).toBeNull();
        expect(normalizeTemplateId('')).toBeNull();
        expect(normalizeTemplateId(null)).toBeNull();
    });
});

describe('parseFrontmatter & stripFrontmatter', () => {
    it('parses standard frontmatter with ratios, format names, templates, numeric and semantic themes', () => {
        const md = [
            '---',
            'format: 9:16',
            'template: swiss-poster',
            'theme: bamboo',
            '---',
            '',
            '# Hello World',
        ].join('\n');

        const res = parseFrontmatter(md);
        expect(res.hasFrontmatter).toBe(true);
        expect(res.format).toBe('story');
        expect(res.template).toBe('swiss-poster');
        expect(res.theme).toBe(2);
        expect(res.body).toBe('\n# Hello World');
        expect(md.slice(res.bodyStart)).toBe(res.body);
    });

    it('supports quoted values, format aliases, all 6 templates, and numeric theme indices 0..9', () => {
        for (const layout of LAYOUTS) {
            for (let idx = 0; idx < PALETTES.length; idx++) {
                const md = [
                    '---',
                    `format: "${idx % 2 === 0 ? 'portrait' : 'story'}"`,
                    `template: '${layout.id}'`,
                    `theme: ${idx}`,
                    '---',
                    'Body',
                ].join('\n');

                const res = parseFrontmatter(md);
                expect(res.hasFrontmatter).toBe(true);
                expect(res.format).toBe(idx % 2 === 0 ? 'portrait' : 'story');
                expect(res.template).toBe(layout.id);
                expect(res.theme).toBe(idx);
                expect(res.body).toBe('Body');
            }
        }
    });

    it('Layer 1: plain Markdown without Frontmatter returns hasFrontmatter=false and defaults', () => {
        const md = '# Plain Title\n\nParagraph text.';
        const res = parseFrontmatter(md);

        expect(res.hasFrontmatter).toBe(false);
        expect(res.format).toBe(DEFAULT_FORMAT);
        expect(res.template).toBe(DEFAULT_LAYOUT);
        expect(res.theme).toBe(DEFAULT_PALETTE_IDX);
        expect(res.rawFields).toEqual({});
        expect(res.body).toBe(md);
        expect(res.bodyStart).toBe(0);
    });

    it('Layer 2: partial Frontmatter fills missing fields with defaults', () => {
        const md = '---\nformat: 9:16\n---\n\n# Partial';
        const res = parseFrontmatter(md);

        expect(res.hasFrontmatter).toBe(true);
        expect(res.format).toBe('story');
        expect(res.template).toBe(DEFAULT_LAYOUT);
        expect(res.theme).toBe(DEFAULT_PALETTE_IDX);
        expect(res.body).toBe('\n# Partial');
    });

    it('Layer 3: invalid values fall back to defaults without breaking valid sibling fields', () => {
        const md = [
            '---',
            'format: 16:9',
            'template: swiss-card',
            'theme: neon',
            '---',
            '# Sibling Test',
        ].join('\n');

        const res = parseFrontmatter(md);
        expect(res.hasFrontmatter).toBe(true);
        expect(res.format).toBe(DEFAULT_FORMAT);
        expect(res.template).toBe('swiss-card');
        expect(res.theme).toBe(DEFAULT_PALETTE_IDX);

        const mdAllInvalid = [
            '---',
            'format: 16:9',
            'template: nope',
            'theme: neon',
            '---',
            '# All Invalid',
        ].join('\n');
        const resInvalid = parseFrontmatter(mdAllInvalid);
        expect(resInvalid.hasFrontmatter).toBe(true);
        expect(resInvalid.format).toBe(DEFAULT_FORMAT);
        expect(resInvalid.template).toBe(DEFAULT_LAYOUT);
        expect(resInvalid.theme).toBe(DEFAULT_PALETTE_IDX);
    });

    it('Layer 4: unclosed --- at top does not swallow body (prevents white screen)', () => {
        const md = '---\nformat: 9:16\ntemplate: swiss-minimal\n\n# Important Body';
        const res = parseFrontmatter(md);

        expect(res.hasFrontmatter).toBe(false);
        expect(res.body).toBe(md);
        expect(res.bodyStart).toBe(0);
    });

    it('does not mistake body --- horizontal rules or non-YAML blocks for Frontmatter', () => {
        const hrDoc = '# Heading\n\n---\n\nformat: 9:16\n\n---\n\nFooter';
        expect(stripFrontmatter(hrDoc).hasFrontmatter).toBe(false);
        expect(stripFrontmatter(hrDoc).body).toBe(hrDoc);

        const nonYamlFence = '---\nThis is regular prose, not YAML.\n---\n\n# Heading';
        expect(stripFrontmatter(nonYamlFence).hasFrontmatter).toBe(false);
        expect(stripFrontmatter(nonYamlFence).body).toBe(nonYamlFence);
    });

    it('handles CRLF line endings with exact bodyStart offset', () => {
        const md = '---\r\nformat: 9:16\r\ntemplate: editorial-prose\r\ntheme: amber\r\n---\r\n\r\n# CRLF Title';
        const res = parseFrontmatter(md);

        expect(res.hasFrontmatter).toBe(true);
        expect(res.format).toBe('story');
        expect(res.template).toBe('editorial-prose');
        expect(res.theme).toBe(4);
        expect(res.body).toBe('\r\n# CRLF Title');
        expect(md.slice(res.bodyStart)).toBe('\r\n# CRLF Title');
    });
});

describe('upsertFrontmatter', () => {
    it('prepends canonical Frontmatter when document has none and returns exact cursor delta', () => {
        const md = '# First Card\n\nHello world';
        const cursorBefore = md.indexOf('Hello');
        const { markdown, delta } = upsertFrontmatter(md, {
            format: 'story',
            template: 'swiss-minimal',
            theme: 2,
        });

        expect(markdown).toBe(
            '---\nformat: 9:16\ntemplate: swiss-minimal\ntheme: bamboo\n---\n\n# First Card\n\nHello world'
        );
        expect(markdown.indexOf('Hello')).toBe(cursorBefore + delta);
    });

    it('updates existing keys in place, fills missing core keys, and preserves custom fields and comments', () => {
        const md = [
            '---',
            '# User metadata comment',
            'title: My Essay',
            'format: 3:4',
            'author: Alice',
            'tags: [design, notes]',
            '---',
            '',
            '# Body Heading',
        ].join('\n');

        const cursorBefore = md.indexOf('Body Heading');
        const { markdown, delta } = upsertFrontmatter(md, {
            format: 'story',
            template: 'editorial-magazine',
            theme: 'clear-sky',
        });

        expect(markdown).toBe(
            [
                '---',
                '# User metadata comment',
                'title: My Essay',
                'format: 9:16',
                'author: Alice',
                'tags: [design, notes]',
                'template: editorial-magazine',
                'theme: clear-sky',
                '---',
                '',
                '# Body Heading',
            ].join('\n')
        );
        expect(markdown.indexOf('Body Heading')).toBe(cursorBefore + delta);
    });

    it('preserves CRLF line endings and computes exact delta', () => {
        const md = '---\r\nformat: 3:4\r\n---\r\n\r\n# CRLF Body';
        const cursorBefore = md.indexOf('CRLF Body');
        const { markdown, delta } = upsertFrontmatter(md, {
            format: 'story',
            template: 'swiss-card',
            theme: 9,
        });

        expect(markdown).toBe(
            '---\r\nformat: 9:16\r\ntemplate: swiss-card\r\ntheme: cherry-pink\r\n---\r\n\r\n# CRLF Body'
        );
        expect(markdown.indexOf('CRLF Body')).toBe(cursorBefore + delta);
    });
});

describe('integration with draft.js, paginator.js, and image-demo.js', () => {
    it('generateTitle skips Frontmatter and extracts body heading or first line', () => {
        const withHeading = [
            '---',
            'format: 9:16',
            'template: editorial-default',
            'theme: newsprint',
            '---',
            '',
            '# Real Draft Title',
            '',
            'Some body text.',
        ].join('\n');

        expect(generateTitle(withHeading)).toBe('Real Draft Title');

        const frontmatterOnly = '---\nformat: 3:4\ntemplate: swiss-card\ntheme: bamboo\n---\n   ';
        expect(generateTitle(frontmatterOnly)).toBeNull();
    });

    it('paginateCards strips Frontmatter so YAML never leaks into rendered cards', () => {
        const md = [
            '---',
            'format: 9:16',
            'template: swiss-poster',
            'theme: bamboo',
            '---',
            '',
            '# Card One',
            '',
            '===',
            '',
            '# Card Two',
        ].join('\n');

        const cards = paginateCards(md, 'story', { ...DEFAULTS });
        expect(cards).toHaveLength(2);
        expect(cards[0].html).toContain('Card One');
        expect(cards[0].html).not.toContain('format:');
        expect(cards[0].html).not.toContain('swiss-poster');
        expect(cards[1].html).toContain('Card Two');

        const fmOnly = '---\nformat: 3:4\n---\n\n';
        expect(paginateCards(fmOnly, 'portrait', { ...DEFAULTS })).toEqual([]);
    });

    it('isKnownDemoMarkdown recognizes demo markdown even when wrapped with Frontmatter', () => {
        const demoMd = getDemoMarkdown(k => k);
        const { markdown: wrapped } = upsertFrontmatter(demoMd, {
            format: 'story',
            template: 'swiss-minimal',
            theme: 2,
        });

        expect(isKnownDemoMarkdown(wrapped)).toBe(true);
    });
});
