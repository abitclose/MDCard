import { FORMATS } from './config.js';

export const DEFAULT_IMAGE_MODE = 'inline';

/**
 * Registry of supported card image modes (SSOT).
 * @type {Array<{ id: string, layer: 'inline'|'slot'|'overlay', heightRatio: number, variants: string[], defaultVariant: string, showCaption: boolean }>}
 */
export const IMAGE_MODES = [
    {
        id: 'inline',
        layer: 'inline',
        heightRatio: 0,
        variants: [],
        defaultVariant: '',
        showCaption: false,
    },
    {
        id: 'top',
        layer: 'slot',
        heightRatio: 0.44,
        variants: ['bleed', 'inset'],
        defaultVariant: 'bleed',
        showCaption: false,
    },
    {
        id: 'bg',
        layer: 'overlay',
        heightRatio: 0,
        variants: ['dark', 'blur', 'gradient'],
        defaultVariant: 'dark',
        showCaption: false,
    },
    {
        id: 'polaroid',
        layer: 'slot',
        heightRatio: 0.48,
        variants: ['tilt', 'straight'],
        defaultVariant: 'tilt',
        showCaption: true,
    },
    {
        id: 'sticker',
        layer: 'overlay',
        heightRatio: 0,
        variants: ['br'],
        defaultVariant: 'br',
        showCaption: false,
    },
];

const MODE_MAP = new Map(IMAGE_MODES.map(m => [m.id, m]));

/**
 * Get an image mode definition by ID, falling back to `inline`.
 * @param {string} id
 * @returns {typeof IMAGE_MODES[number]}
 */
export function getImageMode(id) {
    return MODE_MAP.get(id) || IMAGE_MODES[0];
}

/**
 * Resolve a valid variant for the given mode object.
 * @param {typeof IMAGE_MODES[number]} modeObj
 * @param {string} [variant]
 * @returns {string}
 */
export function resolveVariant(modeObj, variant) {
    if (!modeObj || !Array.isArray(modeObj.variants) || modeObj.variants.length === 0) {
        return '';
    }
    if (variant && modeObj.variants.includes(variant)) {
        return variant;
    }
    return modeObj.defaultVariant || '';
}

/**
 * Parse whitelist `#mode` or `#mode-variant` tag from image alt text.
 * Non-whitelisted `#tags` are preserved untouched in the caption.
 * @param {string} alt
 * @param {string} [globalMode=DEFAULT_IMAGE_MODE]
 * @param {string} [globalVariant='']
 * @returns {{ mode: string, variant: string, caption: string }}
 */
export function resolveImageSpec(alt, globalMode = DEFAULT_IMAGE_MODE, globalVariant = '') {
    const rawAlt = typeof alt === 'string' ? alt : '';
    const tagPattern = /(?:^|\s)(#([a-zA-Z0-9]+)(?:-([a-zA-Z0-9]+))?)(?=$|\s)/g;

    let match;
    while ((match = tagPattern.exec(rawAlt)) !== null) {
        const fullTag = match[1];
        const modeId = match[2].toLowerCase();
        const variantId = match[3] ? match[3].toLowerCase() : '';

        const modeObj = MODE_MAP.get(modeId);
        if (!modeObj) continue;

        if (variantId && !modeObj.variants.includes(variantId)) {
            continue;
        }

        const tagStart = match.index + match[0].indexOf(fullTag);
        const tagEnd = tagStart + fullTag.length;
        const caption = (rawAlt.slice(0, tagStart) + ' ' + rawAlt.slice(tagEnd))
            .replace(/\s+/g, ' ')
            .trim();

        return {
            mode: modeObj.id,
            variant: resolveVariant(modeObj, variantId),
            caption,
        };
    }

    const fallbackMode = getImageMode(globalMode);
    return {
        mode: fallbackMode.id,
        variant: resolveVariant(fallbackMode, globalVariant),
        caption: rawAlt.trim(),
    };
}

/**
 * Calculate the pixel height reserved by a slot-layer image mode.
 * @param {string} fmt - Format key from FORMATS
 * @param {string} modeId - Image mode ID
 * @returns {number}
 */
export function getSlotHeight(fmt, modeId) {
    const mode = getImageMode(modeId);
    const cfg = FORMATS[fmt];
    if (mode.layer === 'slot' && cfg) {
        return Math.round(cfg.ph * mode.heightRatio);
    }
    return 0;
}

/**
 * Extract a standalone `<img>` from a top-level DOM node if it represents
 * either a `.md-img-wrap` or a `<p>` containing only a single `<img>` / `.md-img-wrap`.
 * @param {Node} node
 * @returns {HTMLImageElement|null}
 */
function extractStandaloneImage(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = /** @type {HTMLElement} */ (node);
    if (el.classList && el.classList.contains('md-img-wrap')) {
        return el.querySelector('img');
    }

    if (el.tagName === 'P') {
        const meaningful = Array.from(el.childNodes).filter(
            n => !(n.nodeType === Node.TEXT_NODE && !n.textContent.trim())
        );
        if (meaningful.length === 1 && meaningful[0].nodeType === Node.ELEMENT_NODE) {
            const only = /** @type {HTMLElement} */ (meaningful[0]);
            if (only.tagName === 'IMG') return /** @type {HTMLImageElement} */ (only);
            if (only.classList && only.classList.contains('md-img-wrap')) {
                return only.querySelector('img');
            }
        }
    }

    return null;
}

/**
 * Serialize a list of DOM nodes back into an HTML string.
 * @param {Node[]} nodes
 * @returns {string}
 */
function serializeNodes(nodes) {
    return nodes
        .map(n => (n.nodeType === Node.ELEMENT_NODE ? /** @type {HTMLElement} */ (n).outerHTML : n.textContent))
        .join('');
}

/**
 * Split rendered section HTML into logical card chunks enforcing one-image-per-card
 * for non-inline image modes.
 * @param {string} html
 * @param {string} [globalMode=DEFAULT_IMAGE_MODE]
 * @param {string} [globalVariant='']
 * @returns {Array<{ html: string, image: { src: string, alt: string, caption: string, mode: string, variant: string } | null }>}
 */
export function splitSectionByCardImage(html, globalMode = DEFAULT_IMAGE_MODE, globalVariant = '') {
    if (!html || !html.trim()) return [];

    const container = document.createElement('div');
    container.innerHTML = html;

    const chunks = [];
    let currentNodes = [];
    let currentImage = null;

    for (const node of Array.from(container.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
            continue;
        }

        const img = extractStandaloneImage(node);
        if (img) {
            const rawAlt = img.getAttribute('alt') || '';
            const spec = resolveImageSpec(rawAlt, globalMode, globalVariant);

            if (spec.mode === 'inline') {
                currentNodes.push(node);
                continue;
            }

            const imageObj = {
                src: img.getAttribute('src') || '',
                alt: rawAlt,
                caption: spec.caption,
                mode: spec.mode,
                variant: spec.variant,
            };

            if (currentImage) {
                chunks.push({
                    html: serializeNodes(currentNodes),
                    image: currentImage,
                });
                currentNodes = [];
                currentImage = imageObj;
            } else {
                currentImage = imageObj;
            }
            continue;
        }

        currentNodes.push(node);
    }

    if (currentNodes.length > 0 || currentImage) {
        chunks.push({
            html: serializeNodes(currentNodes),
            image: currentImage,
        });
    }

    return chunks;
}

/**
 * Build semantic CSS classes for a card carrying an extracted image.
 * @param {{ mode: string, variant?: string } | null | undefined} image
 * @returns {string}
 */
export function getCardImageClasses(image) {
    if (!image || image.mode === 'inline') return '';
    let cls = `mc__card--has-image mc__card--img-${image.mode}`;
    if (image.variant) {
        cls += ` mc__card--img-${image.mode}-${image.variant}`;
    }
    return cls;
}

/**
 * Escape a string for safe inclusion inside HTML attribute values.
 * @param {string} str
 * @returns {string}
 */
function escapeAttr(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

/**
 * Render the image slot HTML for a card based on its mode.
 * @param {{ src: string, alt?: string, caption?: string, mode: string, variant?: string } | null | undefined} image
 * @param {(str: string) => string} [escHtml]
 * @returns {string}
 */
export function renderCardImageSlot(image, escHtml) {
    if (!image || image.mode === 'inline') return '';

    const esc = typeof escHtml === 'function' ? escHtml : escapeAttr;
    const safeSrc = escapeAttr(image.src || '');
    const safeAlt = escapeAttr(image.caption || image.alt || '');

    switch (image.mode) {
        case 'bg':
            return `<div class="mc__card-img-bg"><img src="${safeSrc}" alt="${safeAlt}" /><div class="mc__card-img-scrim"></div></div>`;
        case 'top':
            return `<div class="mc__card-img-slot"><img src="${safeSrc}" alt="${safeAlt}" /></div>`;
        case 'polaroid': {
            const captionHtml = image.caption
                ? `<div class="mc__card-img-caption">${esc(image.caption)}</div>`
                : '';
            return `<div class="mc__card-img-polaroid"><div class="mc__card-img-frame"><img src="${safeSrc}" alt="${safeAlt}" /></div>${captionHtml}</div>`;
        }
        case 'sticker':
            return `<div class="mc__card-img-sticker"><img src="${safeSrc}" alt="${safeAlt}" /></div>`;
        default:
            return '';
    }
}
