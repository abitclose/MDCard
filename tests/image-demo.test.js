import { describe, it, expect, vi, afterEach } from 'vitest';
import { DEFAULTS } from '../src/app/config.js';
import { importImages, resolveMarkdown } from '../src/app/image-upload.js';
import { paginateCards } from '../src/app/paginator.js';
import {
    getDemoCardSpecs,
    getDemoImages,
    getDemoMarkdown,
    getDemoThumbnailMap,
    isKnownDemoMarkdown,
    loadImageModeDemo,
} from '../src/app/image-demo.js';
import {
    getAllImageStyleGroups,
    getImageStyleCategories,
    getStyleOptionKey,
} from '../src/app/image-syntax-editor.js';
import { generateTitle } from '../src/app/draft.js';

const MOCK_DICT = {
    'demoCards.card1Title': 'Dusk Horizon',
    'demoCards.card1Body': 'Background gradient overlay keeps text legible.',
    'demoCards.card2Title': 'Editorial Top Cover',
    'demoCards.card2Body': 'Full-bleed header image with structured body below.',
    'demoCards.card3Caption': 'Sunset by the orange sea',
    'demoCards.card3Body': 'Polaroid frame with tilted border and handwritten note.',
    'demoCards.card4Title': 'Corner Sticker',
    'demoCards.card4Body': 'Transparent seal anchored at bottom right.',
    'demoCards.card5Title': 'Dark Scrim',
    'demoCards.card5Body': 'Even dark veil over full background.',
    'demoCards.card6Title': 'Soft Blur',
    'demoCards.card6Body': 'Blurred background with clear typography.',
    'demoCards.card7Title': 'Inset Top Header',
    'demoCards.card7Body': 'Rounded top banner with inner margins.',
    'demoCards.card8Title': 'Inline Flow',
    'demoCards.card8Body': 'Uncropped inline image flowing with text.',
    'demoCards.card9Caption': 'Evening tide',
    'demoCards.card9Body': 'Level Polaroid frame without tilt.',
    'demoCards.card10Title': 'Bottom Full-Bleed',
    'demoCards.card10Body': 'Headline on top, full-bleed banner below.',
    'demoCards.card11Title': 'Bottom Inset',
    'demoCards.card11Body': 'Headline on top, rounded banner below.',
    'demoCards.card12Title': 'Arch Frame',
    'demoCards.card12Body': 'Centered editorial arch silhouette.',
    'demoCards.card13Title': 'Circle Frame',
    'demoCards.card13Body': 'Centered circular portrait frame.',
    'demoCards.card14Title': 'Floating Content Card',
    'demoCards.card14Body': 'Full-bleed background paired with a centered adaptive floating card.',
    'demoCards.card15Title': 'Light Frosted Veil',
    'demoCards.card15Body': 'Soft white veil over full background with dark editorial typography.',
    'demoCards.card16Title': 'Window Frame',
    'demoCards.card16Body': 'Minimal desktop window title bar frame for screenshots and reviews.',
    'demoCards.card17Title': 'Top-Right Sticker',
    'demoCards.card17Body': 'Transparent seal anchored at the top right corner.',
    'demoCards.card18Title': 'Washi Tape Photo',
    'demoCards.card18Body': 'Tilted white-bordered photo sticker pinned with washi tape.',
    'demoCards.card19Title': 'Split Left',
    'demoCards.card19Body': 'Full-height left image column paired with editorial text on the right.',
    'demoCards.card20Title': 'Split Right',
    'demoCards.card20Body': 'Editorial text on the left paired with a full-height right image column.',
    'demoCards.card21Title': 'Film Frame',
    'demoCards.card21Body': 'Retro 35mm black film frame with sprocket perforations.',
    'demoCards.card22Title': 'Stamp Frame',
    'demoCards.card22Body': 'Vintage perforated white postage stamp silhouette frame.',
    'demoCards.card23Title': 'Phone Frame',
    'demoCards.card23Body': 'Minimal portrait smartphone bezel frame for mobile screenshots.',
    'demoCards.confirmLoad': 'Replace current content with image mode demo?',
    'demoCards.loaded': 'Image mode demo loaded.',
};

function mockT(key) {
    return MOCK_DICT[key] || key;
}

describe('image-demo', () => {
    afterEach(() => {
        importImages([]);
    });

    describe('getDemoImages', () => {
        it('returns 4 valid pure-ASCII base64 SVG data URLs with ids 1..4', () => {
            const entries = getDemoImages();
            expect(entries).toHaveLength(4);

            entries.forEach(([id, dataUrl], index) => {
                expect(id).toBe(index + 1);
                expect(typeof dataUrl).toBe('string');
                expect(dataUrl.startsWith('data:image/svg+xml;base64,')).toBe(true);
                expect(dataUrl.includes('#')).toBe(false);

                const base64 = dataUrl.slice('data:image/svg+xml;base64,'.length);
                const decoded = atob(base64);
                expect(decoded).toContain('<svg');
                expect(decoded).toContain('xmlns="http://www.w3.org/2000/svg"');
                expect(decoded).toContain('</svg>');

                // Verify strictly ASCII characters only
                for (let i = 0; i < decoded.length; i++) {
                    expect(decoded.charCodeAt(i)).toBeLessThanOrEqual(127);
                }
            });

            // Sticker (id 4) should have a transparent background (no background rect)
            const stickerBase64 = entries[3][1].slice('data:image/svg+xml;base64,'.length);
            const stickerSvg = atob(stickerBase64);
            expect(stickerSvg).not.toContain('<rect');
        });
    });

    describe('integration with importImages + resolveMarkdown + paginateCards', () => {
        it('produces 23 cards covering all 23 image modes, variants, captions and resolved data URLs', () => {
            importImages(getDemoImages());
            const rawMd = getDemoMarkdown(mockT);
            expect(rawMd).toContain('![#bg-gradient](img:1)\n\n# Dusk Horizon');
            expect(generateTitle(rawMd)).toBe('Dusk Horizon');

            const resolvedMd = resolveMarkdown(rawMd);
            const settings = { ...DEFAULTS };

            const cards = paginateCards(resolvedMd, 'portrait', settings);
            expect(cards).toHaveLength(23);

            const expected = [
                { mode: 'bg', variant: 'gradient', cover: false },
                { mode: 'bg', variant: 'dark', cover: false },
                { mode: 'bg', variant: 'blur', cover: false },
                { mode: 'bg', variant: 'card', cover: false },
                { mode: 'bg', variant: 'light', cover: false },
                { mode: 'top', variant: 'bleed', cover: false },
                { mode: 'top', variant: 'inset', cover: false },
                { mode: 'bottom', variant: 'bleed', cover: false },
                { mode: 'bottom', variant: 'inset', cover: false },
                { mode: 'inline', variant: '', cover: false },
                { mode: 'polaroid', variant: 'tilt', cover: false },
                { mode: 'polaroid', variant: 'straight', cover: false },
                { mode: 'frame', variant: 'arch', cover: false },
                { mode: 'frame', variant: 'circle', cover: false },
                { mode: 'frame', variant: 'window', cover: false },
                { mode: 'sticker', variant: 'br', cover: false },
                { mode: 'sticker', variant: 'tr', cover: false },
                { mode: 'sticker', variant: 'tape', cover: false },
                { mode: 'split', variant: 'left', cover: false },
                { mode: 'split', variant: 'right', cover: false },
                { mode: 'frame', variant: 'film', cover: false },
                { mode: 'frame', variant: 'stamp', cover: false },
                { mode: 'frame', variant: 'phone', cover: false },
            ];

            cards.forEach((card, idx) => {
                if (expected[idx].mode === 'inline') {
                    expect(card.image).toBeNull();
                    expect(card.html).toContain('data:image/svg+xml;base64,');
                    expect(card.html).not.toContain('img:');
                } else {
                    expect(card.image).not.toBeNull();
                    expect(card.image.mode).toBe(expected[idx].mode);
                    expect(card.image.variant).toBe(expected[idx].variant);
                    expect(card.cover).toBe(expected[idx].cover);
                    expect(card.image.src.startsWith('data:image/svg+xml;base64,')).toBe(true);
                    expect(card.image.src.startsWith('img:')).toBe(false);
                }
            });

            expect(cards[0].html).not.toContain('<blockquote>');
            expect(cards[10].image.caption).toBe(MOCK_DICT['demoCards.card3Caption']);
            expect(cards[11].image.caption).toBe(MOCK_DICT['demoCards.card9Caption']);

            expect(generateTitle('![](img:1)\n\n> ## Subtitle Cover\n>\n> Notes')).toBe(
                'Subtitle Cover'
            );
        });

        it('produces the same 23 cards with production mdRenderer.image wrapper and no phantom <p></p>', () => {
            const prevRenderer = marked.defaults.renderer;
            const prevBreaks = marked.defaults.breaks;
            const prevGfm = marked.defaults.gfm;

            try {
                marked.setOptions({ breaks: true, gfm: true });
                const mdRenderer = new marked.Renderer();
                mdRenderer.image = function ({ href, text }) {
                    const alt = text || '';
                    const src = href || '';
                    return `<div class="md-img-wrap"><img src="${src}" alt="${alt}" /></div>`;
                };
                marked.setOptions({ renderer: mdRenderer });

                importImages(getDemoImages());
                const rawMd = getDemoMarkdown(mockT);
                const resolvedMd = resolveMarkdown(rawMd);
                const settings = { ...DEFAULTS };

                const cards = paginateCards(resolvedMd, 'portrait', settings);
                expect(cards).toHaveLength(23);

                const expected = [
                    { mode: 'bg', variant: 'gradient', cover: false },
                    { mode: 'bg', variant: 'dark', cover: false },
                    { mode: 'bg', variant: 'blur', cover: false },
                    { mode: 'bg', variant: 'card', cover: false },
                    { mode: 'bg', variant: 'light', cover: false },
                    { mode: 'top', variant: 'bleed', cover: false },
                    { mode: 'top', variant: 'inset', cover: false },
                    { mode: 'bottom', variant: 'bleed', cover: false },
                    { mode: 'bottom', variant: 'inset', cover: false },
                    { mode: 'inline', variant: '', cover: false },
                    { mode: 'polaroid', variant: 'tilt', cover: false },
                    { mode: 'polaroid', variant: 'straight', cover: false },
                    { mode: 'frame', variant: 'arch', cover: false },
                    { mode: 'frame', variant: 'circle', cover: false },
                    { mode: 'frame', variant: 'window', cover: false },
                    { mode: 'sticker', variant: 'br', cover: false },
                    { mode: 'sticker', variant: 'tr', cover: false },
                    { mode: 'sticker', variant: 'tape', cover: false },
                    { mode: 'split', variant: 'left', cover: false },
                    { mode: 'split', variant: 'right', cover: false },
                    { mode: 'frame', variant: 'film', cover: false },
                    { mode: 'frame', variant: 'stamp', cover: false },
                    { mode: 'frame', variant: 'phone', cover: false },
                ];

                cards.forEach((card, idx) => {
                    if (expected[idx].mode === 'inline') {
                        expect(card.image).toBeNull();
                        expect(card.html).toContain('data:image/svg+xml;base64,');
                    } else {
                        expect(card.image).not.toBeNull();
                        expect(card.image.mode).toBe(expected[idx].mode);
                        expect(card.image.variant).toBe(expected[idx].variant);
                        expect(card.cover).toBe(expected[idx].cover);
                        expect(card.image.src.startsWith('data:image/svg+xml;base64,')).toBe(true);
                    }
                    expect(card.html).not.toContain('<p></p>');
                });

                expect(cards[0].html).not.toContain('<blockquote>');
                expect(cards[0].html).toContain(MOCK_DICT['demoCards.card1Title']);
                expect(cards[10].image.caption).toBe(MOCK_DICT['demoCards.card3Caption']);
                expect(cards[11].image.caption).toBe(MOCK_DICT['demoCards.card9Caption']);
            } finally {
                marked.setOptions({
                    renderer: prevRenderer,
                    breaks: prevBreaks,
                    gfm: prevGfm,
                });
            }
        });
    });

    describe('loadImageModeDemo', () => {
        function createDeps(initialValue = '') {
            return {
                textarea: { value: initialValue },
                t: mockT,
                importImages: vi.fn(),
                clearCurrentId: vi.fn(),
                refresh: vi.fn(),
                showToast: vi.fn(),
                confirmFn: vi.fn(() => true),
            };
        }

        it('loads directly without confirmation when editor is empty', () => {
            const deps = createDeps('   ');
            const result = loadImageModeDemo(deps);

            expect(result).toBe(true);
            expect(deps.confirmFn).not.toHaveBeenCalled();
            expect(deps.clearCurrentId).toHaveBeenCalledTimes(1);
            expect(deps.importImages).toHaveBeenCalledTimes(1);
            expect(deps.importImages).toHaveBeenCalledWith(getDemoImages());
            expect(deps.textarea.value).toBe(getDemoMarkdown(mockT));
            expect(deps.refresh).toHaveBeenCalledTimes(1);
            expect(deps.showToast).toHaveBeenCalledWith(MOCK_DICT['demoCards.loaded']);
        });

        it('loads directly without confirmation when editor holds a demo from another locale', () => {
            const zhMockMd = getDemoMarkdown(key =>
                key === 'demoCards.card1Title' ? '落日余晖' : MOCK_DICT[key] || key
            );
            expect(isKnownDemoMarkdown(zhMockMd)).toBe(true);
            expect(isKnownDemoMarkdown('# Custom content')).toBe(false);

            const deps = createDeps(zhMockMd);
            const result = loadImageModeDemo(deps);

            expect(result).toBe(true);
            expect(deps.confirmFn).not.toHaveBeenCalled();
            expect(deps.clearCurrentId).toHaveBeenCalledTimes(1);
            expect(deps.importImages).toHaveBeenCalledTimes(1);
            expect(deps.textarea.value).toBe(getDemoMarkdown(mockT));
            expect(deps.refresh).toHaveBeenCalledTimes(1);
            expect(deps.showToast).toHaveBeenCalledWith(MOCK_DICT['demoCards.loaded']);
        });

        it('loads directly without confirmation when editor already contains the demo markdown', () => {
            const deps = createDeps(getDemoMarkdown(mockT));
            const result = loadImageModeDemo(deps);

            expect(result).toBe(true);
            expect(deps.confirmFn).not.toHaveBeenCalled();
            expect(deps.clearCurrentId).toHaveBeenCalledTimes(1);
            expect(deps.importImages).toHaveBeenCalledTimes(1);
        });

        it('cancels loading and preserves content when user has custom text and confirmFn returns false', () => {
            const customText = '# My Custom Draft\n\nDo not overwrite me.';
            const deps = createDeps(customText);
            deps.confirmFn = vi.fn(() => false);

            const result = loadImageModeDemo(deps);

            expect(result).toBe(false);
            expect(deps.confirmFn).toHaveBeenCalledWith(MOCK_DICT['demoCards.confirmLoad']);
            expect(deps.textarea.value).toBe(customText);
            expect(deps.clearCurrentId).not.toHaveBeenCalled();
            expect(deps.importImages).not.toHaveBeenCalled();
            expect(deps.refresh).not.toHaveBeenCalled();
            expect(deps.showToast).not.toHaveBeenCalled();
        });

        it('loads demo when user has custom text and confirmFn returns true', () => {
            const customText = '# My Custom Draft\n\nOkay to replace.';
            const deps = createDeps(customText);
            deps.confirmFn = vi.fn(() => true);

            const result = loadImageModeDemo(deps);

            expect(result).toBe(true);
            expect(deps.confirmFn).toHaveBeenCalledWith(MOCK_DICT['demoCards.confirmLoad']);
            expect(deps.clearCurrentId).toHaveBeenCalledTimes(1);
            expect(deps.importImages).toHaveBeenCalledWith(getDemoImages());
            expect(deps.textarea.value).toBe(getDemoMarkdown(mockT));
            expect(deps.refresh).toHaveBeenCalledTimes(1);
            expect(deps.showToast).toHaveBeenCalledWith(MOCK_DICT['demoCards.loaded']);
        });
    });

    describe('SSOT demo specs and thumbnail map', () => {
        it('returns 23 specs covering all 23 style option keys', () => {
            const specs = getDemoCardSpecs(mockT);
            expect(specs).toHaveLength(23);

            const expectedKeys = getAllImageStyleGroups()
                .flatMap((group) => group.options)
                .map((opt) => getStyleOptionKey(opt.mode, opt.variant));
            const specKeys = specs.map((s) => s.key);

            expect(new Set(specKeys)).toEqual(new Set(expectedKeys));
            specs.forEach((spec) => {
                expect(spec.key).toBe(getStyleOptionKey(spec.mode, spec.variant));
                expect(spec.imageSrc.startsWith('data:image/svg+xml;base64,')).toBe(true);
            });
        });

        it('keeps getDemoMarkdown in 1:1 SSOT parity with getDemoCardSpecs', () => {
            const specs = getDemoCardSpecs(mockT);
            const expectedMd = specs.map((s) => s.markdown).join('\n\n===\n\n');
            expect(getDemoMarkdown(mockT)).toBe(expectedMd);
        });

        it('builds getDemoThumbnailMap with valid page objects for all 23 styles', () => {
            const specs = getDemoCardSpecs(mockT);
            const thumbMap = getDemoThumbnailMap(mockT);

            expect(thumbMap.size).toBe(23);

            const categoryKeys = getImageStyleCategories().flatMap((c) =>
                c.options.map((o) => o.key)
            );
            expect(categoryKeys).toHaveLength(23);
            for (const key of categoryKeys) {
                expect(thumbMap.has(key)).toBe(true);
            }

            specs.forEach((spec) => {
                const page = thumbMap.get(spec.key);
                expect(page).toBeDefined();
                expect(page.cover).toBe(false);
                expect(typeof page.html).toBe('string');

                if (spec.key === 'inline') {
                    expect(page.image).toBeNull();
                    expect(page.html).toContain('md-img-wrap');
                    expect(page.html).toContain('data:image/svg+xml;base64,');
                } else {
                    expect(page.image).not.toBeNull();
                    expect(page.image.mode).toBe(spec.mode);
                    expect(page.image.variant).toBe(spec.variant);
                    expect(page.image.src.startsWith('data:image/svg+xml;base64,')).toBe(true);
                }
            });
        });
    });
});
