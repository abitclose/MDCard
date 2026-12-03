import { FORMATS } from './config.js';
import domtoimage from 'dom-to-image-more';

/**
 * Render a card DOM element to a PNG data URL.
 * @param {HTMLElement} cardEl - The card container element
 * @param {string} fmt - Format key from FORMATS (portrait|story|square|wide)
 * @returns {Promise<string>} Data URL of the rendered image
 */
export async function renderToImage(cardEl, fmt) {
    const cfg = FORMATS[fmt];
    const pw = cardEl && cardEl.offsetWidth > 0 ? cardEl.offsetWidth : cfg.pw;
    const scale = cfg.w / pw;
    const ph = cfg.h / scale;

    let hasBorder = false;
    if (cardEl && typeof getComputedStyle === 'function') {
        try {
            const computed = getComputedStyle(cardEl);
            hasBorder = [
                computed.borderTopWidth,
                computed.borderRightWidth,
                computed.borderBottomWidth,
                computed.borderLeftWidth,
            ].some((w) => (parseFloat(w) || 0) > 0);
        } catch {
            hasBorder = false;
        }
    }

    const options = {
        width: cfg.w,
        height: cfg.h,
        style: {
            width: `${pw}px`,
            height: `${ph}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
        },
        onclone(clone) {
            clone.style.overflow = 'hidden';
            if (!hasBorder) {
                clone.style.border = 'none';
            }
            clone.style.outline = 'none';
            clone.style.boxShadow = 'none';
        },
    };

    return domtoimage.toPng(cardEl, options);
}

/**
 * Convert a base64 data URL to a Blob.
 * @param {string} dataUrl - Data URL (e.g. data:image/png;base64,...)
 * @returns {Blob} Binary blob with the correct MIME type
 */
export function dataUrlToBlob(dataUrl) {
    const [header, data] = dataUrl.split(',');
    const mime = header.match(/:(.*?);/)[1];
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
}

/**
 * Trigger a browser download for a given URL.
 * @param {string} url - Object URL or data URL to download
 * @param {string} filename - Suggested filename for the download
 */
export function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.download = filename;
    a.href = url;
    a.click();
}
