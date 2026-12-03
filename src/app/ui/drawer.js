import PALETTES from '../palettes.js';
import LAYOUTS from '../templates.js';
import { DEFAULTS } from '../config.js';
import { IMAGE_MODES, getImageMode, resolveVariant } from '../image-modes.js';
import { dom } from '../dom.js';
import { store, writeDomSettings } from '../store.js';
import { t } from '../i18n.js';
import { refresh } from './preview.js';
import { syncPreviewBar } from './preview-bar.js';

export function renderPalettes() {
    const dark = PALETTES.slice(0, 5);
    const light = PALETTES.slice(5, 10);

    const swatchHTML = (p, i) => `
        <div class="mc__theme-item ${i === store.paletteIdx ? 'mc__theme-item--active' : ''}"
             data-idx="${i}" tabindex="0">
            <div class="mc__theme-swatch" style="background:${p.bg}">
                <div class="mc__theme-bar" style="background:${p.head}"></div>
                <div class="mc__theme-line" style="background:${p.body}"></div>
                <div class="mc__theme-line" style="background:${p.body}"></div>
            </div>
            <div class="mc__theme-name">${t('palettes.' + i)}</div>
        </div>`;

    dom.paletteGrid.innerHTML =
        `<div class="mc__theme-group-label">${t('theme.dark')}</div>` +
        dark.map((p, i) => swatchHTML(p, i)).join('') +
        `<div class="mc__theme-group-label">${t('theme.light')}</div>` +
        light.map((p, i) => swatchHTML(p, i + 5)).join('');

    dom.paletteGrid.querySelectorAll('.mc__theme-item').forEach(el => {
        el.addEventListener('click', () => pickPalette(+el.dataset.idx));
    });
}

export function renderLayouts() {
    const itemHTML = (l) => `
        <div class="mc__template-item ${l.id === store.layoutId ? 'mc__template-item--active' : ''}"
             data-id="${l.id}">
            <div class="mc__template-item-name">${t('templates.' + l.id + '.name')}</div>
        </div>`;

    dom.templateGrid.innerHTML = LAYOUTS.map(itemHTML).join('');

    dom.templateGrid.querySelectorAll('.mc__template-item').forEach(el => {
        el.addEventListener('click', () => pickLayout(el.dataset.id));
    });
}

export function renderImageModes() {
    if (!dom.imageModeGrid) return;

    const activeMode = getImageMode(store.opts.imageMode);
    const activeVariant = resolveVariant(activeMode, store.opts.imageVariant);

    dom.imageModeGrid.innerHTML = IMAGE_MODES.map(m => `
        <button type="button" class="mc__img-mode-item ${m.id === activeMode.id ? 'mc__img-mode-item--active' : ''}" data-mode="${m.id}">
            ${t('imageModes.' + m.id + '.name')}
        </button>
    `).join('');

    dom.imageModeGrid.querySelectorAll('.mc__img-mode-item').forEach(el => {
        el.addEventListener('click', () => pickImageMode(el.dataset.mode));
    });

    if (dom.imageVariantBar) {
        if (activeMode.variants.length === 0) {
            dom.imageVariantBar.hidden = true;
            dom.imageVariantBar.innerHTML = '';
        } else {
            dom.imageVariantBar.hidden = false;
            dom.imageVariantBar.innerHTML = activeMode.variants.map(v => `
                <button type="button" class="mc__img-variant-pill ${v === activeVariant ? 'mc__img-variant-pill--active' : ''}" data-variant="${v}">
                    ${t('imageModes.' + activeMode.id + '.variants.' + v)}
                </button>
            `).join('');

            dom.imageVariantBar.querySelectorAll('.mc__img-variant-pill').forEach(el => {
                el.addEventListener('click', () => pickImageVariant(el.dataset.variant));
            });
        }
    }
}

export function pickImageMode(id) {
    const modeObj = getImageMode(id);
    store.opts.imageMode = modeObj.id;
    store.opts.imageVariant = modeObj.defaultVariant || '';
    renderImageModes();
    refresh();
    syncPreviewBar();
}

export function pickImageVariant(variant) {
    const modeObj = getImageMode(store.opts.imageMode);
    store.opts.imageVariant = resolveVariant(modeObj, variant);
    renderImageModes();
    refresh();
    syncPreviewBar();
}

export function applyPalette(idx) {
    const p = PALETTES[idx];
    store.opts.bg = p.bg;
    store.opts.headC = p.head;
    store.opts.bodyC = p.body;
}

export function pickPalette(idx) {
    applyPalette(idx);
    store.paletteIdx = idx;
    writeDomSettings();
    renderPalettes();
    refresh();
    syncPreviewBar();
}

export function pickLayout(id) {
    store.layoutId = id;
    const layout = LAYOUTS.find(l => l.id === id);
    // Reset only layout-specific fields — preserve user color customizations
    const layoutFields = ['pad', 'my', 'bw', 'br', 'h1', 'h2', 'h3', 'bodyFs', 'lh'];
    for (const key of layoutFields) {
        store.opts[key] = DEFAULTS[key];
    }
    if (layout && layout.defaults) {
        Object.assign(store.opts, layout.defaults);
    }
    writeDomSettings();
    renderLayouts();
    refresh();
    syncPreviewBar();
}

export function openDrawer() {
    dom.drawer.classList.add('mc__drawer--open');
    initDrawerSwipe();
}
export function closeDrawer() {
    dom.drawer.classList.remove('mc__drawer--open');
    const panel = dom.drawer.querySelector('.mc__drawer-panel');
    if (panel) {
        panel.style.transform = '';
        panel.classList.remove('mc__drawer-panel--dragging');
    }
    dom.drawer.querySelector('.mc__drawer-overlay').style.opacity = '';
}

export function initCollapsibleGroups() {
    dom.drawer.querySelectorAll('.mc__group-header').forEach(header => {
        header.addEventListener('click', () => {
            header.parentElement.classList.toggle('mc__group--collapsed');
        });
    });
}

/* ── Swipe-to-close gesture ────────────────────────────────────────────── */

let swipeInitialized = false;

function initDrawerSwipe() {
    if (swipeInitialized) return;
    swipeInitialized = true;

    const panel = dom.drawer.querySelector('.mc__drawer-panel');
    const overlay = dom.drawer.querySelector('.mc__drawer-overlay');
    if (!panel) return;

    let startX = 0;
    let currentX = 0;
    let dragging = false;

    panel.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        dragging = true;
        panel.classList.add('mc__drawer-panel--dragging');
    }, { passive: true });

    panel.addEventListener('touchmove', (e) => {
        if (!dragging) return;
        currentX = e.touches[0].clientX;
        const dx = currentX - startX;
        // Only allow rightward drag (positive dx)
        if (dx > 0) {
            panel.style.transform = `translateX(${dx}px)`;
            // Fade overlay proportionally
            const panelWidth = panel.offsetWidth;
            const progress = Math.min(dx / panelWidth, 1);
            overlay.style.opacity = String(1 - progress);
        }
    }, { passive: true });

    panel.addEventListener('touchend', () => {
        if (!dragging) return;
        dragging = false;
        panel.classList.remove('mc__drawer-panel--dragging');

        const dx = currentX - startX;
        const panelWidth = panel.offsetWidth;

        if (dx > panelWidth * 0.3) {
            // Swipe past threshold — close
            closeDrawer();
        } else {
            // Snap back
            panel.style.transform = '';
            overlay.style.opacity = '';
        }
        startX = 0;
        currentX = 0;
    });
}
