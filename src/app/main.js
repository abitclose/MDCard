import './analytics.js';
import { dom } from './dom.js';
import { store, writeDomSettings, syncFormatDom } from './store.js';
import { loadFromHash, restore } from './storage.js';
import { renderPalettes, renderLayouts, initCollapsibleGroups, applyPalette } from './ui/drawer.js';
import { refresh } from './ui/preview.js';
import { bindEvents } from './ui/toolbar.js';
import { initSheet } from './ui/sheet.js';
import { initDraftSidebar, refreshDraftSidebar } from './ui/drafts-panel.js';
import { initWorkbenchStyle } from './ui/workbench.js';
import { initPreviewBar, syncPreviewBar } from './ui/preview-bar.js';
import { initEditorToolbar, refreshEditorToolbarLabels, syncEditorToolbar } from './ui/editor-toolbar.js';
import { syncUiFromFrontmatter, syncFrontmatterFromUi } from './ui/frontmatter-sync.js';
import { t, init as initI18n, onLocaleChange, getLocale } from './i18n.js';
import { loadDraft, getCurrentId, setCurrentId, clearCurrentId } from './draft.js';
import { importImages } from './image-upload.js';
import { getDemoImages, getDemoMarkdown, isKnownDemoMarkdown } from './image-demo.js';
import { showToast } from './toast.js';

marked.setOptions({ breaks: true, gfm: true });

const mdRenderer = new marked.Renderer();
mdRenderer.image = function ({ href, text }) {
    const alt = text || '';
    const src = href || '';
    return `<div class="md-img-wrap"><img src="${src}" alt="${alt}" /></div>`;
};
marked.setOptions({ renderer: mdRenderer });

function init() {
    initI18n();

    const fromHash = loadFromHash();
    const fromLocal = !fromHash && restore();

    document.documentElement.setAttribute('data-appearance', localStorage.getItem('mdcard-appearance') || 'light');

    if (!fromHash && !fromLocal) {
        applyPalette(store.paletteIdx);
    }

    writeDomSettings();
    renderPalettes();
    renderLayouts();
    initCollapsibleGroups();

    const ensureVisibleFrontmatter = () => {
        syncUiFromFrontmatter({ resetIfMissing: false });
        syncFrontmatterFromUi({ triggerSave: false });
    };

    const applyDefaultDemo = () => {
        importImages(getDemoImages());
        dom.markdown.value = getDemoMarkdown(t);
        ensureVisibleFrontmatter();
        refresh();
        syncEditorToolbar();
    };

    const emergencyMd = localStorage.getItem('mdcard-emergency-draft');
    const emergencyIdRaw = localStorage.getItem('mdcard-emergency-draft-id');
    localStorage.removeItem('mdcard-emergency-draft');
    localStorage.removeItem('mdcard-emergency-draft-id');

    const emergencyId = emergencyIdRaw ? +emergencyIdRaw || null : null;
    const draftId = emergencyId ?? getCurrentId();

    if (emergencyMd) {
        dom.markdown.value = emergencyMd;
        ensureVisibleFrontmatter();
        if (draftId != null) {
            setCurrentId(draftId);
            loadDraft(draftId).then(draft => {
                if (draft) {
                    importImages(draft.images);
                } else if (isKnownDemoMarkdown(emergencyMd)) {
                    importImages(getDemoImages());
                }
                refresh();
                syncEditorToolbar();
                refreshDraftSidebar();
            }).catch(() => {
                refresh();
                syncEditorToolbar();
            });
        } else {
            if (isKnownDemoMarkdown(emergencyMd)) {
                importImages(getDemoImages());
            }
            refresh();
            syncEditorToolbar();
        }
    } else if (draftId != null) {
        loadDraft(draftId).then(draft => {
            if (draft) {
                importImages(draft.images);
                dom.markdown.value = draft.md;
                ensureVisibleFrontmatter();
                showToast(t('draft.restored', { title: draft.title }));
                refresh();
                syncEditorToolbar();
                refreshDraftSidebar();
                return;
            }
            clearCurrentId();
            applyDefaultDemo();
        }).catch(() => {
            applyDefaultDemo();
        });
    } else {
        applyDefaultDemo();
    }

    onLocaleChange(() => {
        renderPalettes();
        renderLayouts();
        if (isKnownDemoMarkdown(dom.markdown.value)) {
            importImages(getDemoImages());
            dom.markdown.value = getDemoMarkdown(t);
            ensureVisibleFrontmatter();
        }
        // Update format dropdown button label
        syncFormatDom();
        // Update language dropdown button label
        const locale = getLocale();
        dom.langDropdown.querySelectorAll('.mc__lang-option').forEach(o => {
            if (o.dataset.lang === locale) dom.langLabel.textContent = o.textContent;
        });
        // Update mobile overflow language label
        const mobileLangLabel = document.getElementById('mc-lang-label-m');
        const mobileLangOpts = document.getElementById('mc-lang-opts-m');
        if (mobileLangLabel && mobileLangOpts) {
            mobileLangOpts.querySelectorAll('.mc__lang-option').forEach(o => {
                o.classList.toggle('active', o.dataset.lang === locale);
                if (o.dataset.lang === locale) mobileLangLabel.textContent = o.textContent;
            });
        }
        refresh();
        refreshDraftSidebar();
        syncPreviewBar();
        refreshEditorToolbarLabels();
    });

    bindEvents();
    initEditorToolbar();
    initPreviewBar();
    initDraftSidebar();
    initWorkbenchStyle();
    initSheet();
}

init();
