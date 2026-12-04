import { describe, it, expect, beforeEach } from 'vitest';
import {
    PREVIEW_COLS_KEY,
    DEFAULT_PREVIEW_COLS,
    normalizePreviewCols,
    getPreviewCols,
    setPreviewCols,
    computePreviewScale,
} from '../src/app/ui/preview-layout.js';

describe('preview-layout', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    describe('normalizePreviewCols', () => {
        it('uses 1 as the default column count', () => {
            expect(DEFAULT_PREVIEW_COLS).toBe(1);
        });

        it('preserves valid column values 1, 2, and 3 as numbers or strings', () => {
            expect(normalizePreviewCols(1)).toBe(1);
            expect(normalizePreviewCols(2)).toBe(2);
            expect(normalizePreviewCols(3)).toBe(3);
            expect(normalizePreviewCols('1')).toBe(1);
            expect(normalizePreviewCols('2')).toBe(2);
            expect(normalizePreviewCols('3')).toBe(3);
        });

        it('falls back to 1 for invalid values', () => {
            expect(normalizePreviewCols(0)).toBe(1);
            expect(normalizePreviewCols(4)).toBe(1);
            expect(normalizePreviewCols(-2)).toBe(1);
            expect(normalizePreviewCols(1.5)).toBe(1);
            expect(normalizePreviewCols(null)).toBe(1);
            expect(normalizePreviewCols(undefined)).toBe(1);
            expect(normalizePreviewCols('')).toBe(1);
            expect(normalizePreviewCols('abc')).toBe(1);
            expect(normalizePreviewCols(Number.NaN)).toBe(1);
        });
    });

    describe('getPreviewCols / setPreviewCols', () => {
        it('returns default 1 when nothing is stored', () => {
            expect(getPreviewCols()).toBe(1);
        });

        it('persists valid column count to localStorage and reads it back', () => {
            expect(setPreviewCols(2)).toBe(2);
            expect(localStorage.getItem(PREVIEW_COLS_KEY)).toBe('2');
            expect(getPreviewCols()).toBe(2);

            expect(setPreviewCols('3')).toBe(3);
            expect(localStorage.getItem(PREVIEW_COLS_KEY)).toBe('3');
            expect(getPreviewCols()).toBe(3);
        });

        it('normalizes invalid values on write and read', () => {
            expect(setPreviewCols(9)).toBe(1);
            expect(localStorage.getItem(PREVIEW_COLS_KEY)).toBe('1');
            expect(getPreviewCols()).toBe(1);

            localStorage.setItem(PREVIEW_COLS_KEY, 'invalid');
            expect(getPreviewCols()).toBe(1);
        });
    });

    describe('computePreviewScale', () => {
        it('strictly caps 1-column scale at 1 even on a wide stage', () => {
            expect(
                computePreviewScale({ stageInnerWidth: 1000, cardWidth: 300, cols: 1 })
            ).toBe(1);
        });

        it('fits 2-column at 1 when wide and shrinks proportionally when narrower', () => {
            expect(
                computePreviewScale({ stageInnerWidth: 700, cardWidth: 300, cols: 2, gap: 20 })
            ).toBe(1);
            expect(
                computePreviewScale({ stageInnerWidth: 500, cardWidth: 300, cols: 2, gap: 20 })
            ).toBeCloseTo(0.8, 5);
        });

        it('shrinks 3-column proportionally on a 1440px-like stage', () => {
            const expected = (640 - 16 * 2) / 3 / 300;
            expect(
                computePreviewScale({ stageInnerWidth: 640, cardWidth: 300, cols: 3, gap: 16 })
            ).toBeCloseTo(expected, 5);
        });

        it('enforces a minimum floor of 0.35 for extremely narrow widths', () => {
            expect(
                computePreviewScale({ stageInnerWidth: 100, cardWidth: 300, cols: 3, gap: 16 })
            ).toBe(0.35);
            expect(
                computePreviewScale({ stageInnerWidth: 20, cardWidth: 300, cols: 3, gap: 20 })
            ).toBe(0.35);
        });

        it('returns 1 for invalid or zero stage or card width', () => {
            expect(
                computePreviewScale({ stageInnerWidth: 0, cardWidth: 300, cols: 2 })
            ).toBe(1);
            expect(
                computePreviewScale({ stageInnerWidth: -100, cardWidth: 300, cols: 2 })
            ).toBe(1);
            expect(
                computePreviewScale({ stageInnerWidth: 600, cardWidth: 0, cols: 2 })
            ).toBe(1);
            expect(
                computePreviewScale({ stageInnerWidth: Number.NaN, cardWidth: 300, cols: 2 })
            ).toBe(1);
        });
    });
});
