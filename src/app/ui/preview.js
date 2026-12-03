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

export function refresh() {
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

    dom.cards.innerHTML = store.pages.map((page, i) => {
        const imgClasses = getCardImageClasses(page.image, page.cover);
        const imgSlot = renderCardImageSlot(page.image, escHtml);
        const slotH = page.image ? getSlotHeight(fmt, page.image.mode) : 0;
        const styleAttr = slotH > 0 ? ` style="--mc-img-slot-h:${slotH}px"` : '';
        const bodyHtml = page.html ? `<div class="mc__card-body">${page.html}</div>` : '';
        const cls = `mc__card mc__card--${fmt} ${familyClass} ${layoutClass}${imgClasses ? ' ' + imgClasses : ''}`;

        return `
        <div class="mc__card-wrapper">
            <span class="mc__card-badge">${i + 1}/${total}</span>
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
