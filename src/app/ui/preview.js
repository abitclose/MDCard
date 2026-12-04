import LAYOUTS from '../templates.js';
import { applyCardVars } from '../settings.js';
import { paginateCards } from '../paginator.js';
import { resolveMarkdown } from '../image-upload.js';
import { dom } from '../dom.js';
import { store, readDomSettings } from '../store.js';
import { showToast } from '../toast.js';
import { t } from '../i18n.js';
import { updatePreviewCardCount, syncPreviewBar } from './preview-bar.js';
import { syncUiFromFrontmatter } from './frontmatter-sync.js';
import {
    scanMarkdownImages,
    getStyleOptionKey,
    replaceImageStyleInMarkdown,
} from '../image-syntax-editor.js';
import { escHtml, countCardImages, renderCardMarkup } from './card-render.js';
import { openImageStyleDialog } from './image-style-dialog.js';
import { notifyMarkdownChanged } from './toolbar.js';
import { syncEditorToolbar } from './editor-toolbar.js';
import { resolveActiveCardIndex } from '../cursor-card-map.js';
import { applyPreviewGridScale, initPreviewGridObserver } from './preview-layout.js';

export { escHtml };

let previewActionsBound = false;
let cursorSyncBound = false;
let lastActiveCardIndex = -1;

function ensurePreviewActionsBound() {
    if (previewActionsBound || !dom.cards) return;
    previewActionsBound = true;

    dom.cards.addEventListener('click', (e) => {
        const btn = e.target.closest('.mc__card-img-btn');
        if (!btn) return;
        e.stopPropagation();

        const imgIndex = Number(btn.dataset.imgIndex);
        if (Number.isNaN(imgIndex)) return;

        const tokens = scanMarkdownImages(dom.markdown.value);
        const token = tokens[imgIndex];
        if (!token) return;

        const wrapper = btn.closest('.mc__card-wrapper');
        wrapper?.classList.add('mc__card-wrapper--menu-open');

        openImageStyleDialog({
            rawMarkdown: dom.markdown.value,
            imgIndex,
            initialMode: token.effectiveMode,
            initialVariant: token.effectiveVariant,
            onApply(mode, variant) {
                const res = replaceImageStyleInMarkdown(dom.markdown.value, imgIndex, mode, variant);
                if (!res) return;
                dom.markdown.value = res.markdown;
                notifyMarkdownChanged();
                syncEditorToolbar();
            },
            onClose() {
                wrapper?.classList.remove('mc__card-wrapper--menu-open');
            },
        });
    });
}

function scrollCardIntoStageView(wrapper) {
    const stage = dom.cards ? dom.cards.closest('.mc__preview-stage') : null;
    if (!stage || !wrapper) return;

    const stageRect = stage.getBoundingClientRect();
    const cardRect = wrapper.getBoundingClientRect();
    const margin = 24;

    const isAbove = cardRect.top < stageRect.top + margin;
    const isBelow = cardRect.bottom > stageRect.bottom - margin;
    if (!isAbove && !isBelow) return;

    let targetTop;
    if (cardRect.height >= stageRect.height - margin * 2 || isAbove) {
        targetTop = stage.scrollTop + (cardRect.top - stageRect.top) - margin;
    } else {
        targetTop = stage.scrollTop + (cardRect.bottom - stageRect.bottom) + margin;
    }

    stage.scrollTo({
        top: Math.max(0, Math.round(targetTop)),
        behavior: 'smooth',
    });
}

export function syncActiveCardHighlight({ scroll = true } = {}) {
    if (!dom.cards || !dom.markdown || !Array.isArray(store.pages) || store.pages.length === 0) {
        lastActiveCardIndex = -1;
        return;
    }

    const activeIdx = resolveActiveCardIndex(
        dom.markdown.value,
        dom.markdown.selectionStart,
        store.pages
    );
    const wrappers = dom.cards.querySelectorAll('.mc__card-wrapper');
    wrappers.forEach((w, i) => {
        w.classList.toggle('mc__card-wrapper--active', i === activeIdx);
    });

    const changed = activeIdx !== lastActiveCardIndex;
    lastActiveCardIndex = activeIdx;

    if (scroll && changed && activeIdx >= 0 && wrappers[activeIdx]) {
        scrollCardIntoStageView(wrappers[activeIdx]);
    }
}

function ensureCursorSyncBound() {
    if (cursorSyncBound || !dom.markdown) return;
    cursorSyncBound = true;

    const onCursorMove = () => syncActiveCardHighlight({ scroll: true });
    dom.markdown.addEventListener('keyup', onCursorMove);
    dom.markdown.addEventListener('mouseup', onCursorMove);
    dom.markdown.addEventListener('click', onCursorMove);
    dom.markdown.addEventListener('focus', onCursorMove);
    document.addEventListener('selectionchange', () => {
        if (document.activeElement === dom.markdown) {
            syncActiveCardHighlight({ scroll: true });
        }
    });
}

export function refresh() {
    ensurePreviewActionsBound();
    ensureCursorSyncBound();
    initPreviewGridObserver();
    const fmSync = syncUiFromFrontmatter({ resetIfMissing: false });
    if (fmSync.changed) {
        syncPreviewBar();
        if (dom.paletteGrid) {
            dom.paletteGrid.querySelectorAll('.mc__theme-item').forEach((el) => {
                el.classList.toggle('mc__theme-item--active', Number(el.dataset.idx) === store.paletteIdx);
            });
        }
        if (dom.templateGrid) {
            dom.templateGrid.querySelectorAll('.mc__template-item').forEach((el) => {
                el.classList.toggle('mc__template-item--active', el.dataset.id === store.layoutId);
            });
        }
    }
    readDomSettings();
    const md = resolveMarkdown(dom.markdown.value);
    const fmt = dom.format.value;
    const layout = LAYOUTS.find(l => l.id === store.layoutId);
    const familyClass = layout ? 'mc--' + layout.family : '';
    const layoutClass = layout ? layout.cssClass : '';

    store.pages = paginateCards(md, fmt, store.opts, () => {
        showToast(t('toast.imageTooLarge'));
    }, layoutClass);

    if (store.pages.length === 0) {
        lastActiveCardIndex = -1;
        dom.cards.innerHTML = '';
        dom.empty.style.display = '';
        dom.exportPng.disabled = true;
        dom.status.textContent = '';
        updatePreviewCardCount(0);
        return;
    }

    dom.empty.style.display = 'none';
    const total = store.pages.length;
    const scannedImages = scanMarkdownImages(dom.markdown.value);
    let imgCursor = 0;

    dom.cards.innerHTML = store.pages.map((page, i) => {
        const cardImgCount = countCardImages(page);
        let cardActionsHtml = '';

        if (cardImgCount > 0 && imgCursor < scannedImages.length) {
            const primaryToken = scannedImages[imgCursor];
            imgCursor += cardImgCount;
            const activeKey = getStyleOptionKey(
                primaryToken.effectiveMode,
                primaryToken.effectiveVariant
            );
            cardActionsHtml = `
            <div class="mc__card-actions">
                <button type="button" class="mc__card-action-btn mc__card-img-btn" data-img-index="${primaryToken.index}" data-style-key="${activeKey}" title="${escHtml(t('imageStylePicker.switchStyle'))}">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    <span class="mc__card-action-label">${escHtml(t(`imageStylePicker.options.${activeKey}`))}</span>
                </button>
            </div>`;
        }

        const cardHtml = renderCardMarkup(page, {
            fmt,
            familyClass,
            layoutClass,
            watermark: store.opts.watermark,
        });

        return `
        <div class="mc__card-wrapper">
            <span class="mc__card-badge">${i + 1}/${total}</span>${cardActionsHtml}
            <div class="mc__card-scale">${cardHtml}</div>
        </div>
    `;
    }).join('');

    dom.cards.querySelectorAll('.mc__card').forEach(el => applyCardVars(el, store.opts));

    dom.exportPng.disabled = false;
    dom.status.textContent = '';
    updatePreviewCardCount(total);
    applyPreviewGridScale();
    syncActiveCardHighlight({ scroll: document.activeElement === dom.markdown });
}
