import PALETTES from '../palettes.js';
import LAYOUTS from '../templates.js';
import { dom } from '../dom.js';
import { store, writeDomSettings } from '../store.js';
import { t } from '../i18n.js';
import { refresh } from './preview.js';
import { syncPreviewBar } from './preview-bar.js';
import {
    applyPaletteToStore,
    applyLayoutToStore,
    syncFrontmatterFromUi,
} from './frontmatter-sync.js';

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

export function applyPalette(idx) {
    applyPaletteToStore(idx);
}

export function pickPalette(idx) {
    applyPaletteToStore(idx);
    writeDomSettings();
    renderPalettes();
    syncFrontmatterFromUi();
    refresh();
    syncPreviewBar();
}

export function pickLayout(id) {
    applyLayoutToStore(id);
    writeDomSettings();
    renderLayouts();
    syncFrontmatterFromUi();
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
