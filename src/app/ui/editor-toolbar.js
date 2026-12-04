import { dom } from '../dom.js';
import { t } from '../i18n.js';
import {
    findImageAtCursor,
    getStyleOptionKey,
    replaceImageStyleInMarkdown,
} from '../image-syntax-editor.js';
import { openImageStyleDialog } from './image-style-dialog.js';
import { notifyMarkdownChanged } from './toolbar.js';

const IMAGE_ICON_SVG =
    '<svg class="mc__et-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>';

const tools = [];
const buttonMap = new Map();
let initialized = false;

function getEditorContext() {
    const textarea = dom.markdown;
    const value = textarea ? textarea.value : '';
    const selectionStart = textarea ? textarea.selectionStart || 0 : 0;
    const selectionEnd = textarea ? textarea.selectionEnd || 0 : 0;
    const activeImage = findImageAtCursor(value, selectionStart);

    return {
        textarea,
        value,
        selectionStart,
        selectionEnd,
        activeImage,
    };
}

const toolbarApi = {
    applyMarkdownChange(newMarkdown, cursorPos) {
        if (!dom.markdown) return;
        dom.markdown.value = newMarkdown;
        dom.markdown.focus();
        if (typeof cursorPos === 'number' && !Number.isNaN(cursorPos)) {
            dom.markdown.setSelectionRange(cursorPos, cursorPos);
        }
        notifyMarkdownChanged();
        syncEditorToolbar();
    },
};

function renderToolbarButtons() {
    const container = dom.editorToolbar;
    if (!container) return;

    container.innerHTML = '';
    buttonMap.clear();

    const groupOrder = [];
    const grouped = new Map();

    for (const tool of tools) {
        const groupKey = tool.group || 'default';
        if (!grouped.has(groupKey)) {
            groupOrder.push(groupKey);
            grouped.set(groupKey, []);
        }
        grouped.get(groupKey).push(tool);
    }

    groupOrder.forEach((groupKey, groupIdx) => {
        if (groupIdx > 0) {
            const sep = document.createElement('span');
            sep.className = 'mc__et-sep';
            sep.setAttribute('aria-hidden', 'true');
            container.appendChild(sep);
        }

        const groupEl = document.createElement('div');
        groupEl.className = 'mc__et-group';
        groupEl.dataset.group = groupKey;

        const groupTools = grouped
            .get(groupKey)
            .slice()
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        for (const tool of groupTools) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mc__et-btn';
            btn.dataset.toolId = tool.id;
            btn.setAttribute('aria-pressed', 'false');

            const iconHtml = typeof tool.getIcon === 'function' ? tool.getIcon() : '';
            if (iconHtml) {
                btn.insertAdjacentHTML('beforeend', iconHtml);
            }

            const labelEl = document.createElement('span');
            labelEl.className = 'mc__et-label';
            btn.appendChild(labelEl);

            groupEl.appendChild(btn);
            buttonMap.set(tool.id, { btn, labelEl, tool });
        }

        container.appendChild(groupEl);
    });

    syncEditorToolbar();
}

export function registerEditorTool(toolDef) {
    if (!toolDef || !toolDef.id) return;
    const existingIdx = tools.findIndex((item) => item.id === toolDef.id);
    if (existingIdx !== -1) {
        tools[existingIdx] = toolDef;
    } else {
        tools.push(toolDef);
    }

    if (initialized) {
        renderToolbarButtons();
    }
}

export function syncEditorToolbar() {
    if (!dom.editorToolbar || buttonMap.size === 0) return;

    const ctx = getEditorContext();

    for (const { btn, labelEl, tool } of buttonMap.values()) {
        const active = typeof tool.isActive === 'function' ? Boolean(tool.isActive(ctx)) : false;
        const disabled =
            typeof tool.isDisabled === 'function' ? Boolean(tool.isDisabled(ctx)) : false;
        const label = typeof tool.getLabel === 'function' ? tool.getLabel(ctx, t) : '';
        const title = typeof tool.getTitle === 'function' ? tool.getTitle(ctx, t) : '';

        btn.classList.toggle('mc__et-btn--active', active);
        btn.disabled = disabled;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (title) {
            btn.title = title;
        } else {
            btn.removeAttribute('title');
        }
        labelEl.textContent = label;
    }
}

export function refreshEditorToolbarLabels() {
    syncEditorToolbar();
}

export function initEditorToolbar() {
    if (initialized) return;
    if (!dom.editorToolbar || !dom.markdown) return;

    initialized = true;
    renderToolbarButtons();

    dom.editorToolbar.addEventListener('mousedown', (e) => {
        if (e.target.closest('.mc__et-btn')) {
            e.preventDefault();
        }
    });

    dom.editorToolbar.addEventListener('click', (e) => {
        const btn = e.target.closest('.mc__et-btn');
        if (!btn || btn.disabled) return;
        const entry = buttonMap.get(btn.dataset.toolId);
        if (!entry || typeof entry.tool.onAction !== 'function') return;

        const ctx = getEditorContext();
        entry.tool.onAction(ctx, btn, toolbarApi);
    });

    const syncEvents = ['keyup', 'mouseup', 'click', 'input', 'focus'];
    for (const evt of syncEvents) {
        dom.markdown.addEventListener(evt, syncEditorToolbar);
    }

    document.addEventListener('selectionchange', () => {
        if (document.activeElement === dom.markdown) {
            syncEditorToolbar();
        }
    });
}

// Built-in 1st tool: Image Style Switcher
registerEditorTool({
    id: 'image-style',
    group: 'media',
    order: 10,
    isActive(ctx) {
        return Boolean(ctx.activeImage);
    },
    isDisabled(ctx) {
        return !ctx.activeImage;
    },
    getIcon() {
        return IMAGE_ICON_SVG;
    },
    getLabel(ctx, translate) {
        if (ctx.activeImage) {
            const key = getStyleOptionKey(
                ctx.activeImage.effectiveMode,
                ctx.activeImage.effectiveVariant
            );
            return `${translate('editorToolbar.imageStyle')}: ${translate(`imageStylePicker.options.${key}`)}`;
        }
        return translate('editorToolbar.imageStyle');
    },
    getTitle(ctx, translate) {
        if (ctx.activeImage) {
            return translate('imageStylePicker.switchStyle');
        }
        return translate('editorToolbar.imageStyleHint');
    },
    onAction(ctx, _anchorEl, api) {
        if (!ctx.activeImage) return;
        const targetIndex = ctx.activeImage.index;

        openImageStyleDialog({
            rawMarkdown: dom.markdown.value,
            imgIndex: targetIndex,
            initialMode: ctx.activeImage.effectiveMode,
            initialVariant: ctx.activeImage.effectiveVariant,
            onApply(mode, variant) {
                const res = replaceImageStyleInMarkdown(
                    dom.markdown.value,
                    targetIndex,
                    mode,
                    variant
                );
                if (res) {
                    api.applyMarkdownChange(res.markdown, res.cursorPos);
                }
            },
        });
    },
});
