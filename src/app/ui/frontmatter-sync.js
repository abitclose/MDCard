import { parseFrontmatter, stripFrontmatter, upsertFrontmatter } from '../frontmatter.js';
import PALETTES from '../palettes.js';
import LAYOUTS from '../templates.js';
import { DEFAULTS } from '../config.js';
import { store, writeDomSettings } from '../store.js';
import { dom } from '../dom.js';
import { persistFormat } from '../storage.js';

const LAYOUT_FIELDS = ['pad', 'my', 'bw', 'br', 'h1', 'h2', 'h3', 'bodyFs', 'lh'];

let isSyncing = false;
let autoSaveCallback = null;

/**
 * Register a debounced auto-save callback invoked whenever Frontmatter is written back.
 * Decouples UI controls from toolbar.js to avoid circular dependencies.
 * @param {Function | null} fn
 */
export function registerFrontmatterAutoSave(fn) {
    autoSaveCallback = typeof fn === 'function' ? fn : null;
}

/**
 * Apply a palette by index onto store.opts and store.paletteIdx (SSOT).
 * @param {number} idx
 */
export function applyPaletteToStore(idx) {
    const p = PALETTES[idx];
    if (!p) return;
    store.opts.bg = p.bg;
    store.opts.headC = p.head;
    store.opts.bodyC = p.body;
    store.paletteIdx = idx;
}

/**
 * Apply a layout template by id onto store.layoutId and layout-specific store.opts fields (SSOT).
 * Preserves user color customizations.
 * @param {string} id
 */
export function applyLayoutToStore(id) {
    store.layoutId = id;
    const layout = LAYOUTS.find((l) => l.id === id);
    for (const key of LAYOUT_FIELDS) {
        store.opts[key] = DEFAULTS[key];
    }
    if (layout && layout.defaults) {
        Object.assign(store.opts, layout.defaults);
    }
}

/**
 * Synchronize UI store & DOM controls from Markdown YAML Frontmatter.
 * Uses incremental diff so unchanged dimensions never overwrite custom slider/color values.
 * @param {{ resetIfMissing?: boolean }} [options]
 * @returns {{ changed: boolean, formatChanged: boolean, layoutChanged: boolean, paletteChanged: boolean }}
 */
export function syncUiFromFrontmatter({ resetIfMissing = false } = {}) {
    const noChange = {
        changed: false,
        formatChanged: false,
        layoutChanged: false,
        paletteChanged: false,
    };

    if (isSyncing || !dom.markdown) return noChange;

    const parsed = parseFrontmatter(dom.markdown.value);
    if (!parsed.hasFrontmatter && !resetIfMissing) return noChange;

    const nextFormat = parsed.format;
    const nextLayoutId = parsed.template;
    const nextPaletteIdx = parsed.theme;

    const formatChanged = nextFormat !== store.format;
    const layoutChanged = nextLayoutId !== store.layoutId;
    const paletteChanged = nextPaletteIdx !== store.paletteIdx;
    const changed = formatChanged || layoutChanged || paletteChanged;

    if (!changed) return noChange;

    isSyncing = true;
    try {
        if (layoutChanged) {
            applyLayoutToStore(nextLayoutId);
        }
        if (paletteChanged) {
            applyPaletteToStore(nextPaletteIdx);
        }
        if (formatChanged) {
            store.format = nextFormat;
            persistFormat(store.format);
        }
        writeDomSettings();
    } finally {
        isSyncing = false;
    }

    return {
        changed: true,
        formatChanged,
        layoutChanged,
        paletteChanged,
    };
}

/**
 * Write current UI state (format, layoutId, paletteIdx) back into Markdown YAML Frontmatter.
 * Skips empty documents, preserves cursor selection across delta, and triggers registered auto-save.
 * @returns {boolean} True if textarea content changed
 */
export function syncFrontmatterFromUi({ triggerSave = true } = {}) {
    if (isSyncing || !dom.markdown) return false;

    const raw = dom.markdown.value;
    if (!stripFrontmatter(raw).body.trim()) return false;

    isSyncing = true;
    try {
        const wasFocused = document.activeElement === dom.markdown;
        const selStart = dom.markdown.selectionStart || 0;
        const selEnd = dom.markdown.selectionEnd || 0;

        const { markdown, delta } = upsertFrontmatter(raw, {
            format: store.format,
            template: store.layoutId,
            theme: store.paletteIdx,
        });

        if (markdown === raw) return false;

        dom.markdown.value = markdown;

        if (wasFocused) {
            const nextStart = Math.max(0, Math.min(markdown.length, selStart + delta));
            const nextEnd = Math.max(0, Math.min(markdown.length, selEnd + delta));
            dom.markdown.setSelectionRange(nextStart, nextEnd);
        }
    } finally {
        isSyncing = false;
    }

    if (triggerSave && autoSaveCallback) {
        autoSaveCallback();
    }

    return true;
}
