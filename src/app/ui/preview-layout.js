import { FORMATS, normalizeFormat } from '../config.js';
import { dom } from '../dom.js';
import { store } from '../store.js';

export const PREVIEW_COLS_KEY = 'mdcard-preview-cols';
export const DEFAULT_PREVIEW_COLS = 1;

let observerBound = false;

export function normalizePreviewCols(val) {
    const n = Number(val);
    return n === 1 || n === 2 || n === 3 ? n : DEFAULT_PREVIEW_COLS;
}

export function getPreviewCols() {
    try {
        const raw = localStorage.getItem(PREVIEW_COLS_KEY);
        return normalizePreviewCols(raw);
    } catch {
        return DEFAULT_PREVIEW_COLS;
    }
}

export function setPreviewCols(cols) {
    const safe = normalizePreviewCols(cols);
    try {
        localStorage.setItem(PREVIEW_COLS_KEY, String(safe));
    } catch {}
    return safe;
}

export function getEffectivePreviewCols(cols = getPreviewCols()) {
    if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(max-width: 768px)').matches
    ) {
        return 1;
    }
    return normalizePreviewCols(cols);
}

export function computePreviewScale({ stageInnerWidth, cardWidth, cols, gap = 20 }) {
    const safeCols = normalizePreviewCols(cols);
    if (!stageInnerWidth || stageInnerWidth <= 0 || !cardWidth || cardWidth <= 0) {
        return 1;
    }
    const colWidth = (stageInnerWidth - gap * (safeCols - 1)) / safeCols;
    if (colWidth <= 0) {
        return 0.35;
    }
    return Math.max(0.35, Math.min(1, colWidth / cardWidth));
}

export function applyPreviewGridScale() {
    if (!dom.cards) return;

    const cols = getEffectivePreviewCols();
    dom.cards.dataset.cols = String(cols);

    const stage = dom.cards.closest('.mc__preview-stage');
    let innerW = 0;
    if (stage) {
        const cs = getComputedStyle(stage);
        const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        innerW = stage.clientWidth - padX;
    }

    const cardsCs = getComputedStyle(dom.cards);
    const gap =
        parseFloat(cardsCs.columnGap) ||
        parseFloat(cardsCs.gap) ||
        (cols === 3 ? 16 : cols === 2 ? 22 : 28);

    const { pw, ph } = FORMATS[normalizeFormat(store.format)];
    const scale = computePreviewScale({ stageInnerWidth: innerW, cardWidth: pw, cols, gap });

    dom.cards.querySelectorAll('.mc__card-scale').forEach((scaleBox) => {
        scaleBox.style.width = `${Math.round(pw * scale)}px`;
        scaleBox.style.height = `${Math.round(ph * scale)}px`;

        const cardEl = scaleBox.querySelector('.mc__card');
        if (cardEl) {
            cardEl.style.transform = scale < 1 ? `scale(${scale})` : '';
            cardEl.style.transformOrigin = 'top left';
        }
    });
}

export function initPreviewGridObserver() {
    if (observerBound) return;
    observerBound = true;

    const stage = dom.cards ? dom.cards.closest('.mc__preview-stage') : null;
    if (stage && typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => applyPreviewGridScale());
        ro.observe(stage);
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('resize', applyPreviewGridScale);
    }
}
