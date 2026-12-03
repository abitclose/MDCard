import { getAllImageStyleGroups } from '../image-syntax-editor.js';
import { t } from '../i18n.js';

let popoverEl = null;
let currentAnchor = null;
let currentOnSelect = null;
let currentOnClose = null;
let isOpen = false;

const CHECK_SVG =
    '<svg class="mc__img-pop-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function ensurePopoverEl() {
    if (popoverEl && popoverEl.isConnected) return popoverEl;

    popoverEl = document.createElement('div');
    popoverEl.className = 'mc__img-popover';
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-modal', 'false');
    popoverEl.hidden = true;

    popoverEl.addEventListener('mousedown', (e) => {
        e.preventDefault();
    });

    popoverEl.addEventListener('click', (e) => {
        const optBtn = e.target.closest('.mc__img-pop-opt');
        if (!optBtn) return;
        e.stopPropagation();
        const mode = optBtn.dataset.mode || 'inline';
        const variant = optBtn.dataset.variant || '';
        const selectCb = currentOnSelect;
        if (selectCb) selectCb(mode, variant);
        closeImageStylePopover();
    });

    document.body.appendChild(popoverEl);
    return popoverEl;
}

function renderPopoverContent(activeKey) {
    const groups = getAllImageStyleGroups();
    const title = escapeHtml(t('imageStylePicker.title'));

    const groupsHtml = groups
        .map((group) => {
            const groupLabel = escapeHtml(t(`imageStylePicker.groups.${group.modeId}`));
            const optionsHtml = group.options
                .map((opt) => {
                    const isActive = opt.key === activeKey;
                    const label = escapeHtml(t(`imageStylePicker.options.${opt.key}`));
                    const activeCls = isActive ? ' mc__img-pop-opt--active' : '';
                    return `<button type="button" class="mc__img-pop-opt${activeCls}" data-mode="${escapeHtml(opt.mode)}" data-variant="${escapeHtml(opt.variant)}" data-key="${escapeHtml(opt.key)}" aria-pressed="${isActive ? 'true' : 'false'}"><span class="mc__img-pop-opt-label">${label}</span>${isActive ? CHECK_SVG : ''}</button>`;
                })
                .join('');

            return `<div class="mc__img-pop-group"><div class="mc__img-pop-group-label">${groupLabel}</div><div class="mc__img-pop-opts">${optionsHtml}</div></div>`;
        })
        .join('');

    return `<div class="mc__img-pop-header">${title}</div><div class="mc__img-pop-body">${groupsHtml}</div>`;
}

function positionPopover(el, anchorEl) {
    const gap = 6;
    const margin = 8;
    const rect = anchorEl.getBoundingClientRect();
    const popWidth = el.offsetWidth || 224;
    const popHeight = el.offsetHeight || 320;

    let left = rect.right - popWidth;
    left = Math.max(margin, Math.min(left, window.innerWidth - popWidth - margin));

    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    let top = spaceBelow >= popHeight ? rect.bottom + gap : rect.top - popHeight - gap;
    top = Math.max(margin, Math.min(top, window.innerHeight - popHeight - margin));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
}

function handleKeyDown(e) {
    if (e.key === 'Escape') {
        closeImageStylePopover();
    }
}

function handleOutsideEvent(e) {
    if (!isOpen) return;
    const target = e.target;
    if (popoverEl && popoverEl.contains(target)) return;
    if (currentAnchor && (target === currentAnchor || currentAnchor.contains(target))) return;
    closeImageStylePopover();
}

function handleResize() {
    if (isOpen) closeImageStylePopover();
}

function handleScroll(e) {
    if (!isOpen) return;
    const target = e.target;
    if (popoverEl && (target === popoverEl || popoverEl.contains(target))) return;
    closeImageStylePopover();
}

function bindGlobalListeners() {
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handleOutsideEvent, true);
    document.addEventListener('click', handleOutsideEvent, true);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
}

function unbindGlobalListeners() {
    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('mousedown', handleOutsideEvent, true);
    document.removeEventListener('click', handleOutsideEvent, true);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('scroll', handleScroll, true);
}

export function isImageStylePopoverOpen() {
    return isOpen;
}

export function closeImageStylePopover() {
    if (!isOpen) return;
    isOpen = false;
    unbindGlobalListeners();

    if (popoverEl) {
        popoverEl.hidden = true;
    }

    const closeCb = currentOnClose;
    currentAnchor = null;
    currentOnSelect = null;
    currentOnClose = null;

    if (closeCb) closeCb();
}

export function openImageStylePopover({ anchorEl, activeKey, onSelect, onClose }) {
    if (!anchorEl) return;

    if (isOpen && currentAnchor === anchorEl) {
        closeImageStylePopover();
        return;
    }

    if (isOpen) {
        closeImageStylePopover();
    }

    const el = ensurePopoverEl();
    el.innerHTML = renderPopoverContent(activeKey || 'inline');
    el.hidden = false;
    el.scrollTop = 0;

    currentAnchor = anchorEl;
    currentOnSelect = typeof onSelect === 'function' ? onSelect : null;
    currentOnClose = typeof onClose === 'function' ? onClose : null;
    isOpen = true;

    positionPopover(el, anchorEl);
    bindGlobalListeners();
}
