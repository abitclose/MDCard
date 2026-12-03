import LAYOUTS from '../templates.js';
import { applyCardVars } from '../settings.js';
import { paginateCards } from '../paginator.js';
import { getCardImageClasses, renderCardImageSlot, getSlotHeight } from '../image-modes.js';
import { resolveMarkdown } from '../image-upload.js';
import { dom } from '../dom.js';
import { store, readDomSettings } from '../store.js';
import { showToast } from '../toast.js';
import { t } from '../i18n.js';
import { updatePreviewCardCount } from './preview-bar.js';
import {
    scanMarkdownImages,
    getStyleOptionKey,
    replaceImageStyleInMarkdown,
} from '../image-syntax-editor.js';
import { openImageStylePopover } from './image-style-popover.js';
import { notifyMarkdownChanged } from './toolbar.js';
import { syncEditorToolbar } from './editor-toolbar.js';

let previewActionsBound = false;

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

        openImageStylePopover({
            anchorEl: btn,
            activeKey: getStyleOptionKey(token.effectiveMode, token.effectiveVariant),
            onSelect(mode, variant) {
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

export function refresh() {
    ensurePreviewActionsBound();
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
        const imgClasses = getCardImageClasses(page.image, page.cover);
        const imgSlot = renderCardImageSlot(page.image, escHtml);
        const slotH = page.image ? getSlotHeight(fmt, page.image.mode) : 0;
        const styleAttr = slotH > 0 ? ` style="--mc-img-slot-h:${slotH}px"` : '';
        const bodyHtml = page.html ? `<div class="mc__card-body">${page.html}</div>` : '';
        const cls = `mc__card mc__card--${fmt} ${familyClass} ${layoutClass}${imgClasses ? ' ' + imgClasses : ''}`;

        const hasSlotImg = Boolean(page.image);
        const inlineImgCount = ((page.html || '').match(/<img\b/gi) || []).length;
        const cardImgCount = (hasSlotImg ? 1 : 0) + inlineImgCount;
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

        return `
        <div class="mc__card-wrapper">
            <span class="mc__card-badge">${i + 1}/${total}</span>${cardActionsHtml}
            <div class="${cls}"${styleAttr}>
                ${imgSlot}
                ${bodyHtml}
                ${store.opts.watermark ? `<div class="mc__card-watermark">${escHtml(store.opts.watermark)}</div>` : ''}
            </div>
        </div>
    `;
    }).join('');

    dom.cards.querySelectorAll('.mc__card').forEach(el => applyCardVars(el, store.opts));

    dom.exportPng.disabled = false;
    dom.status.textContent = '';
    updatePreviewCardCount(total);
}

export function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
