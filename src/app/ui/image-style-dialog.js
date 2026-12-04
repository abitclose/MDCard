import { FORMATS, normalizeFormat } from '../config.js';
import LAYOUTS from '../templates.js';
import { applyCardVars } from '../settings.js';
import { paginateCards } from '../paginator.js';
import { resolveMarkdown } from '../image-upload.js';
import { store, readDomSettings } from '../store.js';
import { t } from '../i18n.js';
import {
    getImageStyleCategories,
    getStyleOptionKey,
    replaceImageStyleInMarkdown,
} from '../image-syntax-editor.js';
import { getDemoImages, getDemoThumbnailMap } from '../image-demo.js';
import { escHtml, findPageByImageIndex, renderCardMarkup } from './card-render.js';

const CLOSE_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

const CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

let overlayEl = null;
let isOpen = false;
let rafId = 0;

let state = {
    rawMarkdown: '',
    imgIndex: 0,
    initialMode: 'inline',
    initialVariant: '',
    initialKey: 'inline',
    selectedMode: 'inline',
    selectedVariant: '',
    selectedKey: 'inline',
    onApply: null,
    onClose: null,
};

function renderTabsHtml(activeTab) {
    const categories = getImageStyleCategories();
    const tabs = [
        { id: 'all', label: t('imageStylePicker.all') },
        ...categories.map((c) => ({
            id: c.categoryId,
            label: t(`imageStylePicker.categories.${c.categoryId}`),
        })),
    ];

    return tabs
        .map((tab) => {
            const isActive = tab.id === activeTab;
            const activeCls = isActive ? ' mc__img-dialog-tab--active' : '';
            return `<button type="button" class="mc__img-dialog-tab${activeCls}" role="tab" data-tab="${escHtml(tab.id)}" aria-selected="${isActive ? 'true' : 'false'}">${escHtml(tab.label)}</button>`;
        })
        .join('');
}

function renderOptionsHtml(activeKey) {
    const fmt = normalizeFormat(store.format);
    const { pw, ph } = FORMATS[fmt];
    const layout = LAYOUTS.find((l) => l.id === store.layoutId);
    const familyClass = layout ? 'mc--' + layout.family : '';
    const layoutClass = layout ? layout.cssClass : '';
    const thumbScale = Math.min(180 / pw, 240 / ph);
    const thumbW = Math.round(pw * thumbScale);
    const thumbH = Math.round(ph * thumbScale);
    const thumbMap = getDemoThumbnailMap(t);
    const fallbackSrc = getDemoImages()[0]?.[1] || '';

    const allOptions = getImageStyleCategories().flatMap((c) => c.options);
    return allOptions
        .map((opt) => {
            const isActive = opt.key === activeKey;
            const activeCls = isActive ? ' mc__img-dialog-opt--active' : '';
            const rawName = t(`imageStylePicker.options.${opt.key}`);
            const name = escHtml(rawName);
            const desc = escHtml(t(`imageStylePicker.descriptions.${opt.key}`));
            let thumbPage = thumbMap.get(opt.key);
            if (!thumbPage) {
                thumbPage =
                    opt.mode === 'inline'
                        ? {
                              html: `<h2>${name}</h2><div class="md-img-wrap"><img src="${fallbackSrc}" alt="" /></div>`,
                              image: null,
                              cover: false,
                          }
                        : {
                              html: `<h2>${name}</h2>`,
                              image: {
                                  src: fallbackSrc,
                                  alt: '',
                                  caption: '',
                                  mode: opt.mode,
                                  variant: opt.variant,
                              },
                              cover: false,
                          };
            }
            const thumbCardHtml = renderCardMarkup(thumbPage, {
                fmt,
                familyClass,
                layoutClass,
                watermark: '',
            });
            return `<button type="button" class="mc__img-dialog-opt${activeCls}" style="width:${thumbW}px;height:${thumbH}px" data-scale="${thumbScale}" data-category="${escHtml(opt.categoryId)}" data-mode="${escHtml(opt.mode)}" data-variant="${escHtml(opt.variant)}" data-key="${escHtml(opt.key)}" title="${name} - ${desc}" aria-pressed="${isActive ? 'true' : 'false'}">${thumbCardHtml}<span class="mc__img-dialog-opt-label">${name}</span><span class="mc__img-dialog-opt-check" aria-hidden="true">${CHECK_SVG}</span></button>`;
        })
        .join('');
}

function renderDialogMarkup(activeKey) {
    return `
        <div class="mc__img-dialog">
            <header class="mc__img-dialog-header">
                <h3 class="mc__img-dialog-title" id="mc-img-dialog-title">${escHtml(t('imageStylePicker.title'))}</h3>
                <div class="mc__img-dialog-header-right">
                    <div class="mc__img-dialog-tabs" role="tablist">
                        ${renderTabsHtml('all')}
                    </div>
                    <button type="button" class="mc__btn mc__btn--icon mc__img-dialog-close" data-action="cancel" aria-label="${escHtml(t('imageStylePicker.cancel'))}">
                        ${CLOSE_SVG}
                    </button>
                </div>
            </header>
            <div class="mc__img-dialog-body">
                <div class="mc__img-dialog-preview">
                    <div class="mc__img-dialog-preview-label">${escHtml(t('imageStylePicker.previewLabel'))}</div>
                    <div class="mc__img-dialog-stage">
                        <div class="mc__img-dialog-stage-box"></div>
                    </div>
                </div>
                <div class="mc__img-dialog-options">
                    ${renderOptionsHtml(activeKey)}
                </div>
            </div>
            <footer class="mc__img-dialog-footer">
                <button type="button" class="mc__btn mc__img-dialog-cancel" data-action="cancel">${escHtml(t('imageStylePicker.cancel'))}</button>
                <button type="button" class="mc__btn mc__btn--primary mc__img-dialog-apply" data-action="apply">${escHtml(t('imageStylePicker.apply'))}</button>
            </footer>
        </div>
    `;
}

function fitPreviewScale() {
    if (!overlayEl || !isOpen) return;

    const stage = overlayEl.querySelector('.mc__img-dialog-stage');
    const stageBox = overlayEl.querySelector('.mc__img-dialog-stage-box');
    const cardEl = stageBox ? stageBox.querySelector('.mc__card') : null;
    if (!stage || !stageBox || !cardEl) return;

    const fmt = normalizeFormat(store.format);
    const { pw, ph } = FORMATS[fmt];
    const availW = stage.clientWidth - 16;
    const availH = stage.clientHeight - 16;

    let scale = 1;
    if (availW > 0 && availH > 0) {
        scale = Math.max(0.3, Math.min(1, availW / pw, availH / ph));
    } else if (availW > 0) {
        scale = Math.max(0.3, Math.min(1, availW / pw));
    }

    stageBox.style.width = `${Math.round(pw * scale)}px`;
    stageBox.style.height = `${Math.round(ph * scale)}px`;
    cardEl.style.transform = scale < 1 ? `scale(${scale})` : '';
    cardEl.style.transformOrigin = 'top left';
}

function renderPreview() {
    if (!overlayEl) return;
    const stageBox = overlayEl.querySelector('.mc__img-dialog-stage-box');
    if (!stageBox) return;

    const res = replaceImageStyleInMarkdown(
        state.rawMarkdown,
        state.imgIndex,
        state.selectedMode,
        state.selectedVariant
    );
    const candidateMd = res ? res.markdown : state.rawMarkdown;
    const resolvedMd = resolveMarkdown(candidateMd);

    const fmt = normalizeFormat(store.format);
    const layout = LAYOUTS.find((l) => l.id === store.layoutId);
    const familyClass = layout ? 'mc--' + layout.family : '';
    const layoutClass = layout ? layout.cssClass : '';

    const pages = paginateCards(resolvedMd, fmt, store.opts, null, layoutClass);
    const page = findPageByImageIndex(pages, state.imgIndex);

    if (!page) {
        stageBox.innerHTML = '';
        return;
    }

    stageBox.innerHTML = renderCardMarkup(page, {
        fmt,
        familyClass,
        layoutClass,
        watermark: store.opts.watermark,
    });

    const cardEl = stageBox.querySelector('.mc__card');
    if (cardEl) {
        applyCardVars(cardEl, store.opts);
    }

    fitPreviewScale();
}

function updateActiveOption(selectedKey) {
    if (!overlayEl) return;
    const buttons = overlayEl.querySelectorAll('.mc__img-dialog-opt');
    buttons.forEach((btn) => {
        const active = btn.dataset.key === selectedKey;
        btn.classList.toggle('mc__img-dialog-opt--active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

function handleApply() {
    if (!isOpen) return;
    const shouldApply =
        state.selectedKey !== state.initialKey && typeof state.onApply === 'function';
    const applyCb = state.onApply;
    const mode = state.selectedMode;
    const variant = state.selectedVariant;

    if (shouldApply) {
        applyCb(mode, variant);
    }

    closeImageStyleDialog();
}

function handleKeyDown(e) {
    if (!isOpen) return;

    if (e.key === 'Escape') {
        e.preventDefault();
        closeImageStyleDialog();
        return;
    }

    if (e.key === 'Enter') {
        const active = document.activeElement;
        if (active && active.closest('[data-action="cancel"]')) {
            return;
        }
        e.preventDefault();
        handleApply();
    }
}

function handleOverlayClick(e) {
    if (!isOpen) return;

    if (e.target === overlayEl) {
        closeImageStyleDialog();
        return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === 'cancel') {
            closeImageStyleDialog();
            return;
        }
        if (action === 'apply') {
            handleApply();
            return;
        }
    }

    const tabBtn = e.target.closest('.mc__img-dialog-tab');
    if (tabBtn) {
        const tabId = tabBtn.dataset.tab || 'all';
        overlayEl.querySelectorAll('.mc__img-dialog-tab').forEach((btn) => {
            const active = btn.dataset.tab === tabId;
            btn.classList.toggle('mc__img-dialog-tab--active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        overlayEl.querySelectorAll('.mc__img-dialog-opt').forEach((optEl) => {
            optEl.hidden = tabId !== 'all' && optEl.dataset.category !== tabId;
        });
        const listEl = overlayEl.querySelector('.mc__img-dialog-options');
        if (listEl) listEl.scrollTop = 0;
        return;
    }

    const optBtn = e.target.closest('.mc__img-dialog-opt');
    if (optBtn) {
        const mode = optBtn.dataset.mode || 'inline';
        const variant = optBtn.dataset.variant || '';
        const key = optBtn.dataset.key || getStyleOptionKey(mode, variant);

        if (key !== state.selectedKey) {
            state.selectedMode = mode;
            state.selectedVariant = variant;
            state.selectedKey = key;
            updateActiveOption(key);
            renderPreview();
        }
    }
}

function ensureOverlayEl() {
    if (overlayEl && overlayEl.isConnected) return overlayEl;

    overlayEl = document.createElement('div');
    overlayEl.className = 'mc__img-dialog-overlay';
    overlayEl.setAttribute('role', 'dialog');
    overlayEl.setAttribute('aria-modal', 'true');
    overlayEl.setAttribute('aria-labelledby', 'mc-img-dialog-title');
    overlayEl.hidden = true;

    overlayEl.addEventListener('click', handleOverlayClick);

    document.body.appendChild(overlayEl);
    return overlayEl;
}

function bindGlobalListeners() {
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', fitPreviewScale);
}

function unbindGlobalListeners() {
    document.removeEventListener('keydown', handleKeyDown, true);
    window.removeEventListener('resize', fitPreviewScale);
}

export function isImageStyleDialogOpen() {
    return isOpen;
}

export function closeImageStyleDialog() {
    if (!isOpen) return;
    isOpen = false;

    if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
    }

    unbindGlobalListeners();

    if (overlayEl) {
        overlayEl.hidden = true;
    }

    const closeCb = state.onClose;
    state.onApply = null;
    state.onClose = null;

    if (typeof closeCb === 'function') {
        closeCb();
    }
}

export function openImageStyleDialog({
    rawMarkdown,
    imgIndex,
    initialMode = 'inline',
    initialVariant = '',
    onApply,
    onClose,
}) {
    if (isOpen) {
        closeImageStyleDialog();
    }

    readDomSettings();

    const mode = initialMode || 'inline';
    const variant = initialVariant || '';
    const initialKey = getStyleOptionKey(mode, variant);

    state = {
        rawMarkdown: typeof rawMarkdown === 'string' ? rawMarkdown : '',
        imgIndex: typeof imgIndex === 'number' ? imgIndex : 0,
        initialMode: mode,
        initialVariant: variant,
        initialKey,
        selectedMode: mode,
        selectedVariant: variant,
        selectedKey: initialKey,
        onApply: typeof onApply === 'function' ? onApply : null,
        onClose: typeof onClose === 'function' ? onClose : null,
    };

    const el = ensureOverlayEl();
    el.innerHTML = renderDialogMarkup(initialKey);
    el.querySelectorAll('.mc__img-dialog-opt').forEach((optEl) => {
        const scale = Number(optEl.dataset.scale) || 0.32;
        const cardEl = optEl.querySelector('.mc__card');
        if (cardEl) {
            applyCardVars(cardEl, store.opts);
            cardEl.style.transform = `scale(${scale})`;
            cardEl.style.transformOrigin = 'top left';
        }
    });
    el.hidden = false;
    isOpen = true;

    renderPreview();
    fitPreviewScale();

    if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            if (isOpen) {
                fitPreviewScale();
            }
        });
    }

    bindGlobalListeners();
}
