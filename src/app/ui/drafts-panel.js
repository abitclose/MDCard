import { listDrafts, loadDraft, saveDraft, deleteDraft, setCurrentId, clearCurrentId, getCurrentId, getAutoSave, setAutoSave } from '../draft.js';
import { importImages, exportImages } from '../image-upload.js';
import { dom } from '../dom.js';
import { store } from '../store.js';
import { showToast } from '../toast.js';
import { refresh } from './preview.js';
import { syncPreviewBar } from './preview-bar.js';
import { syncUiFromFrontmatter, syncFrontmatterFromUi } from './frontmatter-sync.js';
import { confirmDialog } from './confirm-dialog.js';
import { t } from '../i18n.js';

const SIDEBAR_COLLAPSED_KEY = 'mdcard-sidebar-collapsed';

let panelEl = null;

function isPanelVisible() {
    return Boolean(panelEl && panelEl.overlay.style.display === 'flex');
}

export function syncAutoSaveButtons() {
    const enabled = getAutoSave();
    if (dom.sidebarAutosave) {
        dom.sidebarAutosave.classList.toggle('mc__drafts-autosave--on', enabled);
    }
    if (panelEl?.autosaveToggle) {
        panelEl.autosaveToggle.classList.toggle('mc__drafts-autosave--on', enabled);
    }
}

function createPanel() {
    if (panelEl) return panelEl;

    const overlay = document.createElement('div');
    overlay.className = 'mc__drafts-overlay';

    const panel = document.createElement('div');
    panel.className = 'mc__drafts-panel mc__glass';

    const header = document.createElement('div');
    header.className = 'mc__drafts-header';

    const title = document.createElement('h3');
    title.className = 'mc__drafts-title';
    title.setAttribute('data-i18n', 'draft.panelTitle');
    title.textContent = t('draft.panelTitle');

    const closeBtn = document.createElement('button');
    closeBtn.className = 'mc__btn mc__btn--icon';
    closeBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    closeBtn.addEventListener('click', closeDraftsPanel);

    const autosaveToggle = document.createElement('button');
    autosaveToggle.className = 'mc__btn mc__btn--sm mc__drafts-autosave';
    autosaveToggle.setAttribute('data-i18n', 'toolbar.autosave');
    autosaveToggle.textContent = t('toolbar.autosave');
    autosaveToggle.addEventListener('click', () => {
        setAutoSave(!getAutoSave());
        syncAutoSaveButtons();
    });

    header.appendChild(title);
    header.appendChild(autosaveToggle);
    header.appendChild(closeBtn);

    const listContainer = document.createElement('div');
    listContainer.className = 'mc__drafts-list';

    const emptyEl = document.createElement('div');
    emptyEl.className = 'mc__drafts-empty';
    emptyEl.setAttribute('data-i18n', 'draft.empty');
    emptyEl.textContent = t('draft.empty');

    panel.appendChild(header);
    panel.appendChild(listContainer);
    panel.appendChild(emptyEl);
    overlay.appendChild(panel);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeDraftsPanel();
    });

    document.body.appendChild(overlay);
    panelEl = { overlay, panel, listContainer, emptyEl, autosaveToggle };
    syncAutoSaveButtons();
    return panelEl;
}

function formatTime(ts) {
    const now = Date.now();
    const diff = now - ts;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return t('draft.justNow');
    if (minutes < 60) return t('draft.minutesAgo', { n: minutes });
    if (hours < 24) return t('draft.hoursAgo', { n: hours });
    return t('draft.daysAgo', { n: days });
}

async function handleLoad(draftId) {
    const draft = await loadDraft(draftId);
    if (!draft) {
        showToast(t('draft.notFound'));
        return;
    }
    importImages(draft.images);
    dom.markdown.value = draft.md;
    setCurrentId(draftId);
    const fmSync = syncUiFromFrontmatter({ resetIfMissing: true });
    if (fmSync.changed) {
        syncPreviewBar();
        if (dom.paletteGrid) {
            dom.paletteGrid.querySelectorAll('.mc__theme-item').forEach((el) => {
                el.classList.toggle('mc__theme-item--active', Number(el.dataset.idx) === store.paletteIdx);
            });
        }
        if (dom.templateGrid) {
            dom.templateGrid.querySelectorAll('.mc__template-item').forEach((el) => {
                el.classList.toggle('mc__template-item--active', el.dataset.id === store.layoutId);
            });
        }
    }
    syncFrontmatterFromUi({ triggerSave: false });
    refresh();
    closeDraftsPanel();
    await refreshDraftSidebar();
    showToast(t('draft.restored', { title: draft.title }));
}

async function handleDelete(draftId, title) {
    const ok = await confirmDialog({
        title: t('confirmDialog.deleteDraftTitle'),
        message: t('draft.confirmDelete', { title }),
        confirmText: t('draft.delete'),
        cancelText: t('confirmDialog.cancel'),
        danger: true,
    });
    if (!ok) return;
    await deleteDraft(draftId);
    const currentId = getCurrentId();
    if (currentId === draftId) {
        clearCurrentId();
        importImages([]);
        dom.markdown.value = '';
        refresh();
        try {
            localStorage.removeItem('mdcard-emergency-draft');
            localStorage.removeItem('mdcard-emergency-draft-id');
        } catch {
            // localStorage unavailable — ignore
        }
    }
    if (isPanelVisible()) {
        await renderDraftList();
    }
    await refreshDraftSidebar();
}

function renderDraftItems(listContainer, emptyEl, drafts, currentId, { compact = false } = {}) {
    if (!listContainer) return;

    listContainer.innerHTML = '';

    if (drafts.length === 0) {
        if (emptyEl) emptyEl.style.display = 'block';
        return;
    }

    if (emptyEl) emptyEl.style.display = 'none';

    for (const draft of drafts) {
        if (compact) {
            const item = document.createElement('div');
            item.className = 'mc__sidebar-item';
            if (draft.id === currentId) {
                item.classList.add('mc__sidebar-item--active');
            }
            item.addEventListener('click', () => handleLoad(draft.id));

            const body = document.createElement('div');
            body.className = 'mc__sidebar-item__body';

            const titleEl = document.createElement('div');
            titleEl.className = 'mc__sidebar-item__title';
            titleEl.textContent = draft.title;
            titleEl.title = draft.title;

            const timeEl = document.createElement('div');
            timeEl.className = 'mc__sidebar-item__time';
            timeEl.textContent = formatTime(draft.updatedAt);

            body.appendChild(titleEl);
            body.appendChild(timeEl);

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.className = 'mc__btn mc__btn--icon mc__sidebar-item__delete';
            deleteBtn.title = t('draft.delete');
            deleteBtn.setAttribute('aria-label', t('draft.delete'));
            deleteBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                handleDelete(draft.id, draft.title);
            });

            item.appendChild(body);
            item.appendChild(deleteBtn);
            listContainer.appendChild(item);
            continue;
        }

        const item = document.createElement('div');
        item.className = 'mc__draft-item';
        if (draft.id === currentId) {
            item.classList.add('mc__draft-item--active');
        }

        const info = document.createElement('div');
        info.className = 'mc__draft-item__info';

        const titleEl = document.createElement('div');
        titleEl.className = 'mc__draft-item__title';
        titleEl.textContent = draft.title;

        const timeEl = document.createElement('div');
        timeEl.className = 'mc__draft-item__time';
        timeEl.textContent = formatTime(draft.updatedAt);

        info.appendChild(titleEl);
        info.appendChild(timeEl);

        const actions = document.createElement('div');
        actions.className = 'mc__draft-item__actions';

        const loadBtn = document.createElement('button');
        loadBtn.className = 'mc__btn mc__btn--primary mc__btn--sm';
        loadBtn.textContent = t('draft.load');
        loadBtn.addEventListener('click', () => handleLoad(draft.id));

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'mc__btn mc__btn--ghost mc__btn--sm mc__draft-item__delete';
        deleteBtn.textContent = t('draft.delete');
        deleteBtn.addEventListener('click', () => handleDelete(draft.id, draft.title));

        actions.appendChild(loadBtn);
        actions.appendChild(deleteBtn);

        item.appendChild(info);
        item.appendChild(actions);
        listContainer.appendChild(item);
    }
}

async function renderDraftList() {
    const el = panelEl || createPanel();
    try {
        const drafts = await listDrafts();
        renderDraftItems(el.listContainer, el.emptyEl, drafts, getCurrentId(), { compact: false });
    } catch {
        el.listContainer.innerHTML = '';
        el.emptyEl.style.display = 'block';
    }
    syncAutoSaveButtons();
}

export async function refreshDraftSidebar() {
    if (!dom.sidebarList) {
        syncAutoSaveButtons();
        return;
    }
    try {
        const drafts = await listDrafts();
        renderDraftItems(dom.sidebarList, dom.sidebarEmpty, drafts, getCurrentId(), { compact: true });
    } catch {
        dom.sidebarList.innerHTML = '';
        if (dom.sidebarEmpty) dom.sidebarEmpty.style.display = 'block';
    }
    syncAutoSaveButtons();
}

export async function createNewDraft() {
    if (dom.markdown.value.trim() && getAutoSave()) {
        try {
            await saveDraft(dom.markdown.value, exportImages(), getCurrentId());
        } catch {
            // IndexedDB unavailable in private mode — continue creating blank draft
        }
    }
    clearCurrentId();
    importImages([]);
    dom.markdown.value = '';
    refresh();
    await refreshDraftSidebar();
    dom.markdown.focus();
    showToast(t('draft.created'));
}

export function setSidebarCollapsed(collapsed) {
    dom.workspace?.classList.toggle('mc__workspace--sidebar-collapsed', collapsed);
    try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
        // localStorage unavailable — ignore
    }
}

export function toggleDraftSidebar() {
    const isCollapsed = dom.workspace?.classList.contains('mc__workspace--sidebar-collapsed') ?? false;
    setSidebarCollapsed(!isCollapsed);
}

export function initDraftSidebar() {
    let collapsed = false;
    try {
        collapsed = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
        // localStorage unavailable — keep default expanded state
    }
    dom.workspace?.classList.toggle('mc__workspace--sidebar-collapsed', collapsed);

    dom.sidebarNew?.addEventListener('click', createNewDraft);
    dom.sidebarCollapse?.addEventListener('click', () => setSidebarCollapsed(true));
    dom.sidebarAutosave?.addEventListener('click', () => {
        setAutoSave(!getAutoSave());
        syncAutoSaveButtons();
    });

    refreshDraftSidebar();
}

export function openDraftsPanel() {
    const el = createPanel();
    el.overlay.style.display = 'flex';
    renderDraftList();
}

export function closeDraftsPanel() {
    if (panelEl) {
        panelEl.overlay.style.display = 'none';
    }
}