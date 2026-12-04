import { findImageAtCursor } from './image-syntax-editor.js';
import { countCardImages } from './ui/card-render.js';
import { stripFrontmatter } from './frontmatter.js';

/**
 * Split raw Markdown into non-empty `===` sections while tracking exact UTF-16
 * character offsets (LF & CRLF safe). Mirrors `paginator.js`'s
 * `body.split(/^===$/m).map(t => t.trim()).filter(Boolean)` 1:1.
 *
 * @param {string} md - Raw Markdown source
 * @returns {Array<{ sectionIndex: number, start: number, end: number, rawStart: number, rawEnd: number, text: string }>}
 */
export function splitMarkdownSectionsWithRanges(md) {
  if (typeof md !== 'string' || !md) return [];

  const { bodyStart } = stripFrontmatter(md);
  const len = md.length;
  const rawChunks = [];
  let pos = bodyStart;
  let chunkStart = bodyStart;

  while (pos <= len) {
    let lineEnd = pos;
    while (lineEnd < len && md[lineEnd] !== '\n' && md[lineEnd] !== '\r') {
      lineEnd += 1;
    }

    const lineText = md.slice(pos, lineEnd);
    let nextPos;
    if (lineEnd >= len) {
      nextPos = len;
    } else if (md[lineEnd] === '\r' && md[lineEnd + 1] === '\n') {
      nextPos = lineEnd + 2;
    } else {
      nextPos = lineEnd + 1;
    }

    if (lineText === '===') {
      rawChunks.push({ rawStart: chunkStart, rawEnd: pos });
      chunkStart = nextPos;
    }

    if (lineEnd >= len) break;
    pos = nextPos;
  }

  rawChunks.push({ rawStart: chunkStart, rawEnd: len });

  const sections = [];
  for (const { rawStart, rawEnd } of rawChunks) {
    const rawSlice = md.slice(rawStart, rawEnd);
    const trimmed = rawSlice.trim();
    if (!trimmed) continue;

    const leadingTrim = rawSlice.length - rawSlice.trimStart().length;
    const trimStart = rawStart + leadingTrim;
    const trimEnd = trimStart + trimmed.length;

    sections.push({
      sectionIndex: sections.length,
      start: trimStart,
      end: trimEnd,
      rawStart,
      rawEnd,
      text: trimmed,
    });
  }

  return sections;
}

/**
 * Resolve the active paginated card index corresponding to a Markdown cursor offset.
 *
 * Priority:
 * 1) Exact image hit via `findImageAtCursor` matched against `countCardImages`.
 * 2) Section range hit with boundary snapping (leading blanks -> first card,
 *    trailing blanks -> last card, `===` separator -> previous card).
 * 3) Proportional mapping within multi-page sections weighted by rendered text + image.
 *
 * @param {string} md - Raw Markdown source
 * @param {number} cursorPos - Editor cursor UTF-16 offset
 * @param {Array<{ html?: string, image?: object | null, sectionIndex?: number }>} pages - Paginated card descriptors
 * @returns {number} 0-based page index, or -1 if input/pages are empty
 */
export function resolveActiveCardIndex(md, cursorPos, pages) {
  if (
    typeof md !== 'string' ||
    !stripFrontmatter(md).body.trim() ||
    !Array.isArray(pages) ||
    pages.length === 0
  ) {
    return -1;
  }

  const pos = Math.max(
    0,
    Math.min(md.length, typeof cursorPos === 'number' && !Number.isNaN(cursorPos) ? cursorPos : 0),
  );

  // Priority 1: exact image hit
  const imgToken = findImageAtCursor(md, pos);
  if (imgToken) {
    let imgCursor = 0;
    for (let i = 0; i < pages.length; i += 1) {
      const count = countCardImages(pages[i]);
      if (count > 0 && imgToken.index >= imgCursor && imgToken.index < imgCursor + count) {
        return i;
      }
      imgCursor += count;
    }
  }

  // Priority 2: section range + boundary snapping
  const sections = splitMarkdownSectionsWithRanges(md);
  if (sections.length === 0) return 0;

  let secIdx = 0;
  if (pos <= sections[0].start) {
    secIdx = 0;
  } else if (pos >= sections[sections.length - 1].end) {
    secIdx = sections.length - 1;
  } else {
    for (let i = 0; i < sections.length; i += 1) {
      const sec = sections[i];
      if (pos >= sec.rawStart && pos <= sec.rawEnd) {
        secIdx = i;
        break;
      }
      if (i + 1 < sections.length && pos > sec.rawEnd && pos < sections[i + 1].rawStart) {
        secIdx = i;
        break;
      }
    }
  }

  // Priority 3: map secIdx to page index
  const pageIndices = [];
  for (let i = 0; i < pages.length; i += 1) {
    if (pages[i] && pages[i].sectionIndex === secIdx) {
      pageIndices.push(i);
    }
  }

  if (pageIndices.length === 0) {
    return Math.min(secIdx, pages.length - 1);
  }
  if (pageIndices.length === 1) {
    return pageIndices[0];
  }

  const sec = sections[secIdx];
  const span = Math.max(1, sec.end - sec.start);
  const ratio = Math.max(0, Math.min(1, (pos - sec.start) / span));

  const weights = pageIndices.map((pi) => {
    const page = pages[pi];
    const plainText = (page.html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const imageWeight = page.image ? 40 : 0;
    return Math.max(10, plainText.length + imageWeight);
  });

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let cumulative = 0;
  for (let k = 0; k < pageIndices.length; k += 1) {
    cumulative += weights[k] / totalWeight;
    if (ratio <= cumulative || k === pageIndices.length - 1) {
      return pageIndices[k];
    }
  }

  return pageIndices[pageIndices.length - 1];
}
