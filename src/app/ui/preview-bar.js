import { FORMATS } from '../config.js';
import PALETTES from '../palettes.js';
import LAYOUTS from '../templates.js';
import { dom } from '../dom.js';
import { store, syncFormatDom } from '../store.js';
import { t } from '../i18n.js';
import {
    pickPalette,
    pickLayout,
    openDrawer,
} from './drawer.js';
import {
    getPreviewCols,
    setPreviewCols,
    applyPreviewGridScale,
} from './preview-layout.js';

function syncPreviewColsButtons() {
    if (!dom.pbCols) return;
    const cols = getPreviewCols();
    dom.pbCols.querySelectorAll('.mc__pb-col-btn').forEach((btn) => {
        const active = Number(btn.dataset.cols) === cols;
        btn.classList.toggle('mc__pb-col-btn--active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

export function updatePreviewCardCount(count) {
    if (!dom.pbCount) return;
    if (count > 0) {
        dom.pbCount.textContent = t('status.cards', { count });
        dom.pbCount.hidden = false;
    } else {
        dom.pbCount.textContent = '';
        dom.pbCount.hidden = true;
    }
}

export function syncPreviewBar() {
    if (!dom.previewBar) return;

    if (dom.pbFormat) {
        const formatKeys = Object.keys(FORMATS);
        dom.pbFormat.innerHTML = formatKeys
            .map(key => `<option value="${key}">${t('format.' + key)}</option>`)
            .join('');
        dom.pbFormat.value = store.format;
    }

    if (dom.pbTemplate) {
        dom.pbTemplate.innerHTML = LAYOUTS
            .map(l => `<option value="${l.id}">${t('templates.' + l.id + '.name')}</option>`)
            .join('');
        dom.pbTemplate.value = store.layoutId;
    }

    if (dom.pbPaletteSwatch) {
        dom.pbPaletteSwatch.style.background =
            `linear-gradient(135deg, ${store.opts.bg} 50%, ${store.opts.headC} 50%)`;
    }

    if (dom.pbPalettePop) {
        dom.pbPalettePop.innerHTML = PALETTES.map((p, i) => {
            const name = t('palettes.' + i);
            const activeCls = i === store.paletteIdx ? ' mc__pb-dot--active' : '';
            return `<button type="button" class="mc__pb-dot${activeCls}" data-idx="${i}" title="${name}" aria-label="${name}" style="background: linear-gradient(135deg, ${p.bg} 50%, ${p.head} 50%)"></button>`;
        }).join('');

        dom.pbPalettePop.querySelectorAll('.mc__pb-dot').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                pickPalette(+btn.dataset.idx);
                dom.pbPalettePop.hidden = true;
            });
        });
    }

    if (Array.isArray(store.pages)) {
        updatePreviewCardCount(store.pages.length);
    }

    syncPreviewColsButtons();
}

export function initPreviewBar() {
    if (!dom.previewBar) return;

    if (dom.pbFormat) {
        dom.pbFormat.addEventListener('change', () => {
            store.format = dom.pbFormat.value;
            syncFormatDom();
            if (dom.format) {
                dom.format.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
    }

    if (dom.pbTemplate) {
        dom.pbTemplate.addEventListener('change', () => {
            pickLayout(dom.pbTemplate.value);
        });
    }

    if (dom.pbPaletteBtn && dom.pbPalettePop) {
        dom.pbPaletteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            dom.pbPalettePop.hidden = !dom.pbPalettePop.hidden;
        });

        document.addEventListener('click', (e) => {
            if (dom.pbPaletteWrap && !dom.pbPaletteWrap.contains(e.target)) {
                dom.pbPalettePop.hidden = true;
            }
        });
    }

    if (dom.pbCols) {
        dom.pbCols.addEventListener('click', (e) => {
            const btn = e.target.closest('.mc__pb-col-btn');
            if (!btn) return;
            setPreviewCols(Number(btn.dataset.cols));
            syncPreviewColsButtons();
            applyPreviewGridScale();
        });
    }

    if (dom.pbMoreBtn) {
        dom.pbMoreBtn.addEventListener('click', () => {
            openDrawer();
        });
    }

    syncPreviewBar();
}
