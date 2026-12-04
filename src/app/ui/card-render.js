import { getCardImageClasses, renderCardImageSlot, getSlotHeight } from '../image-modes.js';

/**
 * Escape a string for safe inclusion in HTML text content and attribute values.
 * @param {string} s
 * @returns {string}
 */
export function escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Count the total number of images rendered on a paginated card page
 * (both extracted slot/overlay images and inline <img> tags).
 * @param {{ html?: string, image?: object | null } | null | undefined} page
 * @returns {number}
 */
export function countCardImages(page) {
    const hasSlotImg = Boolean(page && page.image);
    const inlineImgCount = ((page?.html || '').match(/<img\b/gi) || []).length;
    return (hasSlotImg ? 1 : 0) + inlineImgCount;
}

/**
 * Locate the paginated card page containing the image at `targetImgIndex`.
 * Falls back to `pages[0] || null` if no exact match is found.
 * @param {Array<{ html?: string, image?: object | null }>} pages
 * @param {number} targetImgIndex
 * @returns {{ html?: string, image?: object | null } | null}
 */
export function findPageByImageIndex(pages, targetImgIndex) {
    if (!Array.isArray(pages) || pages.length === 0) return null;

    let imgCursor = 0;
    for (const page of pages) {
        const count = countCardImages(page);
        if (count > 0 && targetImgIndex >= imgCursor && targetImgIndex < imgCursor + count) {
            return page;
        }
        imgCursor += count;
    }

    return pages[0] || null;
}

/**
 * Render the `.mc__card` HTML markup for a single paginated page.
 * @param {{ html?: string, image?: object | null, cover?: boolean }} page
 * @param {{ fmt: string, familyClass: string, layoutClass: string, watermark?: string }} ctx
 * @returns {string}
 */
export function renderCardMarkup(page, { fmt, familyClass, layoutClass, watermark }) {
    const imgClasses = getCardImageClasses(page.image, page.cover);
    const imgSlot = renderCardImageSlot(page.image, escHtml);
    const slotH = page.image ? getSlotHeight(fmt, page.image.mode) : 0;
    const styleAttr = slotH > 0 ? ` style="--mc-img-slot-h:${slotH}px"` : '';
    const bodyHtml = page.html ? `<div class="mc__card-body">${page.html}</div>` : '';
    const cls = `mc__card mc__card--${fmt} ${familyClass} ${layoutClass}${imgClasses ? ' ' + imgClasses : ''}`;
    const wmHtml = watermark ? `<div class="mc__card-watermark">${escHtml(watermark)}</div>` : '';
    return `<div class="${cls}"${styleAttr}>${imgSlot}${bodyHtml}${wmHtml}</div>`;
}
