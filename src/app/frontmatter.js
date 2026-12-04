import { DEFAULT_FORMAT, FORMATS } from './config.js';
import LAYOUTS, { DEFAULT_LAYOUT } from './templates.js';
import { DEFAULT_PALETTE_IDX, findPaletteIndex, getPaletteId } from './palettes.js';

const FENCE_RE = /^---[ \t]*$/;
const KV_RE = /^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/;
const CORE_KEYS = ['format', 'template', 'theme'];

export const FRONTMATTER_DEFAULTS = {
    format: DEFAULT_FORMAT,
    template: DEFAULT_LAYOUT,
    theme: DEFAULT_PALETTE_IDX,
};

/**
 * Convert an internal format key to its human-readable ratio string.
 * @param {string} fmt - Format key ('portrait' | 'story')
 * @returns {string} Ratio string ('3:4' | '9:16')
 */
export function formatToRatio(fmt) {
    return fmt === 'story' ? '9:16' : '3:4';
}

/**
 * Convert a ratio or format key string to a validated internal format key.
 * @param {string | null | undefined} val
 * @returns {string | null}
 */
export function ratioToFormat(val) {
    if (val === null || val === undefined) return null;
    const s = String(val).trim().toLowerCase();
    if (s === '3:4' || s === 'portrait') {
        return Object.prototype.hasOwnProperty.call(FORMATS, 'portrait') ? 'portrait' : null;
    }
    if (s === '9:16' || s === 'story') {
        return Object.prototype.hasOwnProperty.call(FORMATS, 'story') ? 'story' : null;
    }
    return null;
}

/**
 * Normalize a template id against registered LAYOUTS (case-insensitive).
 * @param {string | null | undefined} val
 * @returns {string | null}
 */
export function normalizeTemplateId(val) {
    if (val === null || val === undefined) return null;
    const s = String(val).trim().toLowerCase();
    if (!s) return null;
    const found = LAYOUTS.find(l => l.id === s);
    return found ? found.id : null;
}

function stripOptionalQuotes(val) {
    if (
        val.length >= 2 &&
        ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
    ) {
        return val.slice(1, -1);
    }
    return val;
}

function readLineAt(text, pos) {
    const len = text.length;
    let lineEnd = pos;
    while (lineEnd < len && text[lineEnd] !== '\n' && text[lineEnd] !== '\r') {
        lineEnd += 1;
    }
    let nextPos;
    if (lineEnd >= len) {
        nextPos = len;
    } else if (text[lineEnd] === '\r' && text[lineEnd + 1] === '\n') {
        nextPos = lineEnd + 2;
    } else {
        nextPos = lineEnd + 1;
    }
    return { lineText: text.slice(pos, lineEnd), lineEnd, nextPos };
}

/**
 * Strictly detect and strip a YAML Frontmatter block at line 1 of Markdown.
 * LF and CRLF safe; unclosed or invalid blocks are treated as plain Markdown body.
 * @param {string} md
 * @returns {{ hasFrontmatter: boolean, rawBlock: string, rawFields: Record<string, string>, body: string, bodyStart: number }}
 */
export function stripFrontmatter(md) {
    if (typeof md !== 'string' || !md) {
        return {
            hasFrontmatter: false,
            rawBlock: '',
            rawFields: {},
            body: typeof md === 'string' ? md : '',
            bodyStart: 0,
        };
    }

    const len = md.length;
    const first = readLineAt(md, 0);
    if (!FENCE_RE.test(first.lineText) || first.lineEnd >= len) {
        return { hasFrontmatter: false, rawBlock: '', rawFields: {}, body: md, bodyStart: 0 };
    }

    const rawFields = {};
    let pos = first.nextPos;
    let closingFound = false;
    let closingNextPos = 0;

    while (pos <= len) {
        const { lineText, lineEnd, nextPos } = readLineAt(md, pos);
        if (FENCE_RE.test(lineText)) {
            closingFound = true;
            closingNextPos = nextPos;
            break;
        }

        const trimmed = lineText.trim();
        if (trimmed !== '' && !trimmed.startsWith('#')) {
            const match = lineText.match(KV_RE);
            if (!match) {
                return {
                    hasFrontmatter: false,
                    rawBlock: '',
                    rawFields: {},
                    body: md,
                    bodyStart: 0,
                };
            }
            rawFields[match[1]] = stripOptionalQuotes(match[2].trim());
        }

        if (lineEnd >= len) break;
        pos = nextPos;
    }

    if (!closingFound) {
        return { hasFrontmatter: false, rawBlock: '', rawFields: {}, body: md, bodyStart: 0 };
    }

    return {
        hasFrontmatter: true,
        rawBlock: md.slice(0, closingNextPos),
        rawFields,
        body: md.slice(closingNextPos),
        bodyStart: closingNextPos,
    };
}

/**
 * Parse YAML Frontmatter with 4-layer fallback completion for format, template, and theme.
 * @param {string} md
 * @returns {{ hasFrontmatter: boolean, format: string, template: string, theme: number, rawFields: Record<string, string>, body: string, bodyStart: number }}
 */
export function parseFrontmatter(md) {
    const stripped = stripFrontmatter(md);
    if (!stripped.hasFrontmatter) {
        return {
            hasFrontmatter: false,
            format: DEFAULT_FORMAT,
            template: DEFAULT_LAYOUT,
            theme: DEFAULT_PALETTE_IDX,
            rawFields: {},
            body: stripped.body,
            bodyStart: 0,
        };
    }

    const format = ratioToFormat(stripped.rawFields.format) ?? DEFAULT_FORMAT;
    const template = normalizeTemplateId(stripped.rawFields.template) ?? DEFAULT_LAYOUT;
    const themeIdx = findPaletteIndex(stripped.rawFields.theme);
    const theme = themeIdx !== -1 ? themeIdx : DEFAULT_PALETTE_IDX;

    return {
        hasFrontmatter: true,
        format,
        template,
        theme,
        rawFields: stripped.rawFields,
        body: stripped.body,
        bodyStart: stripped.bodyStart,
    };
}

/**
 * Insert or update the 3 core Frontmatter fields (format, template, theme) while
 * preserving existing custom fields, comments, line endings, and exact cursor delta.
 * @param {string} md
 * @param {{ format?: string, template?: string, theme?: number | string }} fields
 * @returns {{ markdown: string, delta: number }}
 */
export function upsertFrontmatter(md, { format, template, theme } = {}) {
    const source = typeof md === 'string' ? md : '';
    const resolvedFmt = ratioToFormat(format) ?? DEFAULT_FORMAT;
    const fmtStr = formatToRatio(resolvedFmt);
    const tplStr = normalizeTemplateId(template) ?? DEFAULT_LAYOUT;
    const themeIdx = typeof theme === 'number' ? theme : findPaletteIndex(theme);
    const themeStr = getPaletteId(themeIdx);

    const eol = source.includes('\r\n') ? '\r\n' : '\n';
    const stripped = stripFrontmatter(source);

    if (!stripped.hasFrontmatter) {
        const trimmedBody = source.replace(/^(?:\r?\n)+/, '');
        const prefix =
            `---${eol}` +
            `format: ${fmtStr}${eol}` +
            `template: ${tplStr}${eol}` +
            `theme: ${themeStr}${eol}` +
            `---${eol}${eol}`;
        const markdown = prefix + trimmedBody;
        const delta = markdown.length - source.length;
        return { markdown, delta };
    }

    const updates = {
        format: fmtStr,
        template: tplStr,
        theme: themeStr,
    };
    const seen = {
        format: false,
        template: false,
        theme: false,
    };

    const endedWithEol = stripped.rawBlock.endsWith('\n') || stripped.rawBlock.endsWith('\r');
    const blockWithoutTrailingEol = stripped.rawBlock.replace(/\r?\n$/, '');
    const lines = blockWithoutTrailingEol.split(/\r?\n/);
    const openLine = lines[0];
    const closeLine = lines[lines.length - 1];
    const innerLines = lines.slice(1, -1);

    const updatedInner = [];
    for (const line of innerLines) {
        const match = line.match(KV_RE);
        if (match && Object.prototype.hasOwnProperty.call(updates, match[1])) {
            const key = match[1];
            if (!seen[key]) {
                seen[key] = true;
                updatedInner.push(`${key}: ${updates[key]}`);
            }
        } else {
            updatedInner.push(line);
        }
    }

    for (const key of CORE_KEYS) {
        if (!seen[key]) {
            updatedInner.push(`${key}: ${updates[key]}`);
        }
    }

    const trailingEol = endedWithEol ? eol : stripped.body ? eol : '';
    const newBlock = [openLine, ...updatedInner, closeLine].join(eol) + trailingEol;
    const markdown = newBlock + stripped.body;
    const delta = newBlock.length - stripped.bodyStart;

    return { markdown, delta };
}
