import { FORMATS } from '../config.js';
import PALETTES from '../palettes.js';
import LAYOUTS from '../templates.js';
import { IMAGE_MODES, getImageMode, resolveVariant } from '../image-modes.js';
import { dom } from '../dom.js';
import { store } from '../store.js';
import { t } from '../i18n.js';
import {
    pickPalette,
    pickLayout,
    pickImageMode,
    pickImageVariant,
    openDrawer,
} from './drawer.js';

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
        dom.pbFormat.value = dom.format ? dom.format.value : formatKeys[0];
    }

    const activeMode = getImageMode(store.opts.imageMode);
    const activeVariant = resolveVariant(activeMode, store.opts.imageVariant);

    if (dom.pbImageMode) {
        dom.pbImageMode.innerHTML = IMAGE_MODES
            .map(m => `<option value="${m.id}">${t('imageModes.' + m.id + '.name')}</option>`)
            .join('');
        dom.pbImageMode.value = activeMode.id;
    }

    if (dom.pbImageVariant) {
        if (activeMode.variants.length === 0) {
            dom.pbImageVariant.hidden = true;
            dom.pbImageVariant.innerHTML = '';
        } else {
            dom.pbImageVariant.hidden = false;
            dom.pbImageVariant.innerHTML = activeMode.variants
                .map(v => `<option value="${v}">${t('imageModes.' + activeMode.id + '.variants.' + v)}</option>`)
                .join('');
            dom.pbImageVariant.value = activeVariant;
        }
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
}

export function initPreviewBar() {
    if (!dom.previewBar) return;

    if (dom.pbFormat) {
        dom.pbFormat.addEventListener('change', () => {
            const val = dom.pbFormat.value;
            if (!dom.format) return;
            dom.format.value = val;
            if (dom.formatDropdown) {
                dom.formatDropdown.querySelectorAll('.mc__format-option').forEach(o => {
                    o.classList.toggle('active', o.dataset.format === val);
                    if (o.dataset.format === val && dom.formatLabel) {
                        dom.formatLabel.textContent = o.textContent;
                    }
                });
            }
            dom.format.dispatchEvent(new Event('change', { bubbles: true }));
        });
    }

    if (dom.pbImageMode) {
        dom.pbImageMode.addEventListener('change', () => {
            pickImageMode(dom.pbImageMode.value);
        });
    }

    if (dom.pbImageVariant) {
        dom.pbImageVariant.addEventListener('change', () => {
            pickImageVariant(dom.pbImageVariant.value);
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

    if (dom.pbMoreBtn) {
        dom.pbMoreBtn.addEventListener('click', () => {
            openDrawer();
        });
    }

    syncPreviewBar();
}
