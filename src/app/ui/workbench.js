import { dom } from '../dom.js';
import { t } from '../i18n.js';
import { applyPreviewGridScale } from './preview-layout.js';

export const WORKBENCH_STYLE_KEY = 'mdcard-workbench-style';
export const DEFAULT_WORKBENCH_STYLE = 'minimal';

export function normalizeWorkbenchStyle(val) {
    return val === 'rail' ? 'rail' : 'minimal';
}

export function getWorkbenchStyle() {
    try {
        return normalizeWorkbenchStyle(localStorage.getItem(WORKBENCH_STYLE_KEY));
    } catch {
        return DEFAULT_WORKBENCH_STYLE;
    }
}

export function setWorkbenchStyle(style) {
    const safe = normalizeWorkbenchStyle(style);
    document.documentElement.setAttribute('data-workbench', safe);

    try {
        localStorage.setItem(WORKBENCH_STYLE_KEY, safe);
    } catch {
        // Ignore storage write failures (e.g. private browsing quota)
    }

    if (dom.workbenchBtn) {
        const isRail = safe === 'rail';
        dom.workbenchBtn.setAttribute('aria-pressed', String(isRail));
        dom.workbenchBtn.classList.toggle('mc__workbench-btn--active', isRail);
        const title = t('workbench.toggle');
        if (title) {
            dom.workbenchBtn.title = title;
        }
    }

    applyPreviewGridScale();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => applyPreviewGridScale());
    }

    return safe;
}

export function toggleWorkbenchStyle() {
    return setWorkbenchStyle(getWorkbenchStyle() === 'rail' ? 'minimal' : 'rail');
}

export function initWorkbenchStyle() {
    setWorkbenchStyle(getWorkbenchStyle());

    dom.workbenchBtn?.addEventListener('click', () => {
        toggleWorkbenchStyle();
    });

    dom.rail?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rail-action]');
        if (!btn) return;
        switch (btn.dataset.railAction) {
            case 'drafts':
                dom.draftsBtn?.click();
                break;
            case 'new-draft':
                dom.sidebarNew?.click();
                break;
            case 'demo':
                dom.demoBtn?.click();
                break;
            case 'style':
                dom.toggleDrawer?.click();
                break;
            case 'toggle-workbench':
                toggleWorkbenchStyle();
                break;
            default:
                break;
        }
    });
}
