import { FORMATS } from './config.js';

export const DEFAULT_IMAGE_MODE = 'inline';

/**
 * Registry of image style UI categories (SSOT).
 * @type {Array<{ id: string, order: number }>}
 */
export const IMAGE_CATEGORIES = [
    { id: 'layout', order: 10 },
    { id: 'bg', order: 20 },
    { id: 'frame', order: 30 },
    { id: 'decor', order: 40 },
];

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
 * Registry of supported card image modes (SSOT).
 * @type {Array<{
 *   id: string,
 *   category: string,
 *   layer: 'inline'|'slot'|'overlay',
 *   heightRatio: number,
 *   variants: string[],
 *   defaultVariant: string,
 *   showCaption: boolean,
 *   renderSlot: ((image: { src: string, alt?: string, caption?: string, variant?: string }, helpers: { esc: (s: string) => string, escAttr: (s: string) => string }) => string) | null,
 * }>}
 */
export const IMAGE_MODES = [
    {
        id: 'inline',
        category: 'layout',
        layer: 'inline',
        heightRatio: 0,
        variants: [],
        defaultVariant: '',
        showCaption: false,
        renderSlot: null,
    },
    {
        id: 'top',
        category: 'layout',
        layer: 'slot',
        heightRatio: 0.44,
        variants: ['bleed', 'inset'],
        defaultVariant: 'bleed',
        showCaption: false,
        renderSlot: ({ src, alt, caption }, { escAttr }) =>
            `<div class="mc__card-img-slot"><img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /></div>`,
    },
    {
        id: 'bottom',
        category: 'layout',
        layer: 'slot',
        heightRatio: 0.44,
        variants: ['bleed', 'inset'],
        defaultVariant: 'bleed',
        showCaption: false,
        renderSlot: ({ src, alt, caption }, { escAttr }) =>
            `<div class="mc__card-img-slot"><img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /></div>`,
    },
    {
        id: 'split',
        category: 'layout',
        layer: 'slot',
        heightRatio: 0,
        widthRatio: 0.38,
        variants: ['left', 'right'],
        defaultVariant: 'left',
        showCaption: false,
        renderSlot: ({ src, alt, caption }, { escAttr }) =>
            `<div class="mc__card-img-split-slot"><img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /></div>`,
    },
    {
        id: 'bg',
        category: 'bg',
        layer: 'overlay',
        heightRatio: 0,
        variants: ['dark', 'blur', 'gradient', 'card', 'light'],
        defaultVariant: 'dark',
        showCaption: false,
        renderSlot: ({ src, alt, caption }, { escAttr }) =>
            `<div class="mc__card-img-bg"><img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /><div class="mc__card-img-scrim"></div></div>`,
    },
    {
        id: 'polaroid',
        category: 'frame',
        layer: 'slot',
        heightRatio: 0.48,
        variants: ['tilt', 'straight'],
        defaultVariant: 'tilt',
        showCaption: true,
        renderSlot: ({ src, alt, caption }, { esc, escAttr }) => {
            const captionHtml = caption
                ? `<div class="mc__card-img-caption">${esc(caption)}</div>`
                : '';
            return `<div class="mc__card-img-polaroid"><div class="mc__card-img-frame"><img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /></div>${captionHtml}</div>`;
        },
    },
    {
        id: 'frame',
        category: 'frame',
        layer: 'slot',
        heightRatio: 0.48,
        variants: ['arch', 'circle', 'window', 'film', 'stamp', 'phone'],
        defaultVariant: 'arch',
        showCaption: false,
        renderSlot: ({ src, alt, caption, variant }, { escAttr }) => {
            const imgTag = `<img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" />`;
            if (variant === 'window') {
                return `<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-window-bar" aria-hidden="true"><span></span><span></span><span></span></div>${imgTag}</div></div>`;
            }
            if (variant === 'film') {
                return `<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-film-track" aria-hidden="true"></div>${imgTag}<div class="mc__card-img-film-track" aria-hidden="true"></div></div></div>`;
            }
            if (variant === 'phone') {
                return `<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape"><div class="mc__card-img-phone-notch" aria-hidden="true"></div>${imgTag}</div></div>`;
            }
            return `<div class="mc__card-img-frame-wrap"><div class="mc__card-img-frame-shape">${imgTag}</div></div>`;
        },
    },
    {
        id: 'sticker',
        category: 'decor',
        layer: 'overlay',
        heightRatio: 0,
        variants: ['br', 'tr', 'tape'],
        defaultVariant: 'br',
        showCaption: false,
        renderSlot: ({ src, alt, caption, variant }, { escAttr }) => {
            const tapeHtml =
                variant === 'tape' ? '<span class="mc__card-img-tape" aria-hidden="true"></span>' : '';
            return `<div class="mc__card-img-sticker">${tapeHtml}<img src="${escAttr(src)}" alt="${escAttr(caption || alt)}" /></div>`;
        },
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
 * Locate the first whitelisted `#mode` or `#mode-variant` tag in alt text.
 * @param {string} alt
 * @returns {{ match: RegExpExecArray, fullTag: string, modeObj: typeof IMAGE_MODES[number], variantId: string, rawAlt: string } | null}
 */
function findExplicitImageTag(alt) {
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

        return { match, fullTag, modeObj, variantId, rawAlt };
    }

    return null;
}

/**
 * Check whether alt text explicitly contains a whitelisted `#mode` or `#mode-variant` tag.
 * @param {string} alt
 * @returns {boolean}
 */
function hasExplicitImageTag(alt) {
    return findExplicitImageTag(alt) !== null;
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
    const found = findExplicitImageTag(rawAlt);

    if (found) {
        const { match, fullTag, modeObj, variantId } = found;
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
 * Return the horizontal width ratio reserved by a side-split slot-layer image mode.
 * @param {string} modeId - Image mode ID
 * @returns {number}
 */
export function getSlotWidthRatio(modeId) {
    const mode = getImageMode(modeId);
    return mode.layer === 'slot' && typeof mode.widthRatio === 'number' && mode.widthRatio > 0
        ? mode.widthRatio
        : 0;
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
 * Check whether a DOM node is a `<blockquote>` element.
 * @param {Node} node
 * @returns {boolean}
 */
function isBlockquoteNode(node) {
    return node.nodeType === Node.ELEMENT_NODE && /** @type {HTMLElement} */ (node).tagName === 'BLOCKQUOTE';
}

/**
 * Check whether a DOM node is an empty `<p>` element with no element children
 * and only whitespace text (e.g. phantom `<p></p>` produced when HTML5 auto-closes
 * `<p>` around block-level `<div class="md-img-wrap">`).
 * @param {Node} node
 * @returns {boolean}
 */
function isEmptyParagraph(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;
    const el = /** @type {HTMLElement} */ (node);
    if (el.tagName !== 'P') return false;
    return el.children.length === 0 && !el.textContent.trim();
}

/**
 * Check whether a top-level DOM node can be safely ignored during card chunk splitting
 * (whitespace-only text nodes or empty `<p></p>` elements).
 * @param {Node} node
 * @returns {boolean}
 */
function isIgnorableNode(node) {
    return (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) || isEmptyParagraph(node);
}

/**
 * Check whether the given nodes + image form a cover card candidate.
 * @param {Node[]} nodes
 * @param {{ src: string, alt: string, caption: string, mode: string, variant: string } | null} image
 * @param {string} globalMode
 * @param {string} globalVariant
 * @returns {boolean}
 */
function isCoverCandidate(nodes, image, globalMode, globalVariant) {
    const meaningful = nodes.filter(n => !isIgnorableNode(n));
    if (image !== null) {
        return meaningful.length >= 1 && meaningful.every(isBlockquoteNode);
    }

    const imgNodes = [];
    const bqNodes = [];
    for (const n of meaningful) {
        if (extractStandaloneImage(n)) {
            imgNodes.push(n);
        } else if (isBlockquoteNode(n)) {
            bqNodes.push(n);
        } else {
            return false;
        }
    }

    if (bqNodes.length === 0 || imgNodes.length > 1) return false;
    if (imgNodes.length === 1) {
        const imgEl = extractStandaloneImage(imgNodes[0]);
        const rawAlt = imgEl ? imgEl.getAttribute('alt') || '' : '';
        if (hasExplicitImageTag(rawAlt) && resolveImageSpec(rawAlt, globalMode, globalVariant).mode === 'inline') {
            return false;
        }
        return true;
    }

    const inner = bqNodes.map(n => /** @type {HTMLElement} */ (n).innerHTML).join('');
    return inner.trim().length > 0;
}

/**
 * Finalize a logical card chunk, applying `>` cover detection, `<blockquote>` unwrapping,
 * and automatic `bg-gradient` upgrade for untagged cover images.
 * @param {Node[]} nodes
 * @param {{ src: string, alt: string, caption: string, mode: string, variant: string } | null} image
 * @param {string} globalMode
 * @param {string} globalVariant
 * @returns {{ html: string, image: { src: string, alt: string, caption: string, mode: string, variant: string } | null, cover?: boolean } | null}
 */
function finalizeChunk(nodes, image, globalMode, globalVariant) {
    const meaningful = nodes.filter(n => !isIgnorableNode(n));

    if (image !== null) {
        if (meaningful.length >= 1 && meaningful.every(isBlockquoteNode)) {
            const inner = meaningful.map(n => /** @type {HTMLElement} */ (n).innerHTML).join('');
            const finalImage = hasExplicitImageTag(image.alt)
                ? image
                : { ...image, mode: 'bg', variant: 'gradient' };
            return {
                html: inner.trim() ? inner : '',
                image: finalImage,
                cover: true,
            };
        }

        return {
            html: serializeNodes(nodes),
            image,
        };
    }

    const imgNodes = [];
    const bqNodes = [];
    const otherNodes = [];
    for (const n of meaningful) {
        if (extractStandaloneImage(n)) {
            imgNodes.push(n);
        } else if (isBlockquoteNode(n)) {
            bqNodes.push(n);
        } else {
            otherNodes.push(n);
        }
    }

    if (otherNodes.length === 0 && bqNodes.length >= 1 && imgNodes.length === 1) {
        const imgEl = extractStandaloneImage(imgNodes[0]);
        const rawAlt = imgEl ? imgEl.getAttribute('alt') || '' : '';
        const explicitInline =
            hasExplicitImageTag(rawAlt) &&
            resolveImageSpec(rawAlt, globalMode, globalVariant).mode === 'inline';

        if (!explicitInline && imgEl) {
            const inner = bqNodes.map(n => /** @type {HTMLElement} */ (n).innerHTML).join('');
            const upgradedImage = {
                src: imgEl.getAttribute('src') || '',
                alt: rawAlt,
                caption: rawAlt.trim(),
                mode: 'bg',
                variant: 'gradient',
            };
            return {
                html: inner.trim() ? inner : '',
                image: upgradedImage,
                cover: true,
            };
        }
    }

    if (otherNodes.length === 0 && bqNodes.length >= 1 && imgNodes.length === 0) {
        const inner = bqNodes.map(n => /** @type {HTMLElement} */ (n).innerHTML).join('');
        if (!inner.trim()) return null;
        return {
            html: inner,
            image: null,
            cover: true,
        };
    }

    if (meaningful.length === 0) {
        return null;
    }

    return {
        html: serializeNodes(nodes),
        image: null,
    };
}

/**
 * Split rendered section HTML into logical card chunks enforcing one-image-per-card
 * for non-inline image modes and `>` cover card detection.
 * @param {string} html
 * @param {string} [globalMode=DEFAULT_IMAGE_MODE]
 * @param {string} [globalVariant='']
 * @returns {Array<{ html: string, image: { src: string, alt: string, caption: string, mode: string, variant: string } | null, cover?: boolean }>}
 */
export function splitSectionByCardImage(html, globalMode = DEFAULT_IMAGE_MODE, globalVariant = '') {
    if (!html || !html.trim()) return [];

    const container = document.createElement('div');
    container.innerHTML = html;

    const chunks = [];
    let currentNodes = [];
    let currentImage = null;

    for (const node of Array.from(container.childNodes)) {
        if (isIgnorableNode(node)) {
            continue;
        }

        const img = extractStandaloneImage(node);
        if (img) {
            const rawAlt = img.getAttribute('alt') || '';
            const spec = resolveImageSpec(rawAlt, globalMode, globalVariant);
            const explicitInline = hasExplicitImageTag(rawAlt) && spec.mode === 'inline';
            const hasPriorStandaloneImg = currentNodes.some(n => extractStandaloneImage(n) !== null);
            const alreadyHasImage = currentImage !== null || hasPriorStandaloneImg;

            if (alreadyHasImage) {
                const priorIsCover = isCoverCandidate(
                    currentNodes,
                    currentImage,
                    globalMode,
                    globalVariant
                );
                const shouldFlush = spec.mode !== 'inline' || (priorIsCover && !explicitInline);

                if (shouldFlush) {
                    const finalized = finalizeChunk(
                        currentNodes,
                        currentImage,
                        globalMode,
                        globalVariant
                    );
                    if (finalized) {
                        chunks.push(finalized);
                    }
                    currentNodes = [];
                    currentImage = null;
                }
            }

            if (spec.mode === 'inline') {
                currentNodes.push(node);
                continue;
            }

            currentImage = {
                src: img.getAttribute('src') || '',
                alt: rawAlt,
                caption: spec.caption,
                mode: spec.mode,
                variant: spec.variant,
            };
            continue;
        }

        currentNodes.push(node);
    }

    if (currentNodes.length > 0 || currentImage) {
        const finalized = finalizeChunk(currentNodes, currentImage, globalMode, globalVariant);
        if (finalized) {
            chunks.push(finalized);
        }
    }

    return chunks;
}

/**
 * Build semantic CSS classes for a card carrying an extracted image or cover flag.
 * @param {{ mode: string, variant?: string } | null | undefined} image
 * @param {boolean} [isCover=false]
 * @returns {string}
 */
export function getCardImageClasses(image, isCover = false) {
    const classes = [];
    if (isCover) {
        classes.push('mc__card--cover');
    }
    if (image && image.mode !== 'inline') {
        classes.push('mc__card--has-image', `mc__card--img-${image.mode}`);
        if (image.variant) {
            classes.push(`mc__card--img-${image.mode}-${image.variant}`);
        }
    }
    return classes.join(' ');
}

/**
 * Render the image slot HTML for a card based on its mode.
 * @param {{ src: string, alt?: string, caption?: string, mode: string, variant?: string } | null | undefined} image
 * @param {(str: string) => string} [escHtml]
 * @returns {string}
 */
export function renderCardImageSlot(image, escHtml) {
    if (!image || image.mode === 'inline') return '';
    const modeObj = getImageMode(image.mode);
    if (modeObj.id === 'inline' || typeof modeObj.renderSlot !== 'function') return '';
    const esc = typeof escHtml === 'function' ? escHtml : escapeAttr;
    return modeObj.renderSlot(image, { esc, escAttr: escapeAttr });
}
