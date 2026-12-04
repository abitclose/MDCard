import {
  IMAGE_CATEGORIES,
  IMAGE_MODES,
  getImageMode,
  resolveVariant,
  resolveImageSpec,
} from './image-modes.js';

const MODE_MAP = new Map(IMAGE_MODES.map((m) => [m.id, m]));

/**
 * Build a stable option key for a (mode, variant) pair.
 * @param {string} mode
 * @param {string} [variant='']
 * @returns {string}
 */
export function getStyleOptionKey(mode, variant = '') {
  if (mode === 'inline') return 'inline';
  return variant ? `${mode}-${variant}` : mode;
}

/**
 * Return all grouped image style options derived from IMAGE_MODES (SSOT).
 * @returns {Array<{ modeId: string, options: Array<{ mode: string, variant: string, key: string }> }>}
 */
export function getAllImageStyleGroups() {
  return IMAGE_MODES.map((modeObj) => {
    if (!Array.isArray(modeObj.variants) || modeObj.variants.length === 0) {
      return {
        modeId: modeObj.id,
        options: [
          {
            mode: modeObj.id,
            variant: '',
            key: getStyleOptionKey(modeObj.id, ''),
          },
        ],
      };
    }

    return {
      modeId: modeObj.id,
      options: modeObj.variants.map((variant) => ({
        mode: modeObj.id,
        variant,
        key: getStyleOptionKey(modeObj.id, variant),
      })),
    };
  });
}

/**
 * Return image style options grouped by UI category (ordered by IMAGE_CATEGORIES.order),
 * reusing getAllImageStyleGroups() and omitting empty categories.
 * @returns {Array<{ categoryId: string, options: Array<{ mode: string, variant: string, key: string, categoryId: string }> }>}
 */
export function getImageStyleCategories() {
  const sortedCategories = [...IMAGE_CATEGORIES].sort((a, b) => a.order - b.order);
  const buckets = new Map(sortedCategories.map((cat) => [cat.id, []]));

  for (const group of getAllImageStyleGroups()) {
    const modeObj = MODE_MAP.get(group.modeId);
    const catId = buckets.has(modeObj?.category) ? modeObj.category : 'layout';
    const bucket = buckets.get(catId);
    if (!bucket) continue;
    for (const opt of group.options) {
      bucket.push({ ...opt, categoryId: catId });
    }
  }

  return sortedCategories
    .map((cat) => ({
      categoryId: cat.id,
      options: buckets.get(cat.id) || [],
    }))
    .filter((entry) => entry.options.length > 0);
}

/**
 * Check whether alt text explicitly carries a whitelisted `#mode` or `#mode-variant` tag,
 * including `#inline`.
 * @param {string} alt
 * @returns {boolean}
 */
function hasExplicitImageTag(alt) {
  const rawAlt = typeof alt === 'string' ? alt : '';
  const tagPattern = /(?:^|\s)(#([a-zA-Z0-9]+)(?:-([a-zA-Z0-9]+))?)(?=$|\s)/g;

  let match;
  while ((match = tagPattern.exec(rawAlt)) !== null) {
    const modeId = match[2].toLowerCase();
    const variantId = match[3] ? match[3].toLowerCase() : '';

    const modeObj = MODE_MAP.get(modeId);
    if (!modeObj) continue;

    if (variantId && !modeObj.variants.includes(variantId)) {
      continue;
    }

    return true;
  }

  return false;
}

/**
 * Split Markdown text into lines while tracking exact UTF-16 offsets (LF & CRLF safe).
 * @param {string} md
 * @returns {Array<{ text: string, lineStart: number, lineEnd: number, inFence: boolean }>}
 */
function splitLinesWithFenceState(md) {
  const lines = [];
  const len = md.length;
  let pos = 0;
  let fenceChar = '';
  let fenceLen = 0;

  while (pos <= len) {
    let end = pos;
    while (end < len && md[end] !== '\n' && md[end] !== '\r') {
      end += 1;
    }

    const text = md.slice(pos, end);
    let inFence = false;

    if (!fenceChar) {
      const openMatch = text.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (openMatch) {
        const marker = openMatch[1];
        const rest = openMatch[2] || '';
        const ch = marker[0];
        if (ch === '~' || !rest.includes('`')) {
          fenceChar = ch;
          fenceLen = marker.length;
          inFence = true;
        }
      }
    } else {
      inFence = true;
      const closeMatch = text.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
        fenceChar = '';
        fenceLen = 0;
      }
    }

    lines.push({
      text,
      lineStart: pos,
      lineEnd: end,
      inFence,
    });

    if (end >= len) break;
    if (md[end] === '\r' && md[end + 1] === '\n') {
      pos = end + 2;
    } else {
      pos = end + 1;
    }
  }

  return lines;
}

/**
 * Find the closing backtick run matching the exact opening length on a single line.
 * @param {string} text
 * @param {number} fromIdx
 * @param {number} tickCount
 * @returns {number} Index right after the closing backtick run, or -1 if unclosed
 */
function findClosingBackticks(text, fromIdx, tickCount) {
  const len = text.length;
  let j = fromIdx;

  while (j < len) {
    if (text[j] === '`') {
      let run = 0;
      while (j + run < len && text[j + run] === '`') {
        run += 1;
      }
      if (run === tickCount) {
        return j + run;
      }
      j += run;
    } else {
      j += 1;
    }
  }

  return -1;
}

/**
 * Try to parse a Markdown image token `![alt](src)` starting at `startIdx` within `text`.
 * @param {string} text
 * @param {number} startIdx
 * @returns {{ endIdx: number, altStartIdx: number, altEndIdx: number, alt: string, src: string } | null}
 */
function parseImageAt(text, startIdx) {
  const len = text.length;
  if (text[startIdx] !== '!' || text[startIdx + 1] !== '[') {
    return null;
  }

  const altStartIdx = startIdx + 2;
  let i = altStartIdx;
  let bracketDepth = 0;
  let altEndIdx = -1;

  while (i < len) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < len) {
      i += 2;
      continue;
    }
    if (ch === '[') {
      bracketDepth += 1;
    } else if (ch === ']') {
      if (bracketDepth === 0) {
        altEndIdx = i;
        break;
      }
      bracketDepth -= 1;
    }
    i += 1;
  }

  if (altEndIdx === -1 || text[altEndIdx + 1] !== '(') {
    return null;
  }

  const srcStartIdx = altEndIdx + 2;
  let j = srcStartIdx;
  let parenDepth = 0;
  let closeParenIdx = -1;

  while (j < len) {
    const ch = text[j];
    if (ch === '\\' && j + 1 < len) {
      j += 2;
      continue;
    }
    if (ch === '(') {
      parenDepth += 1;
    } else if (ch === ')') {
      if (parenDepth === 0) {
        closeParenIdx = j;
        break;
      }
      parenDepth -= 1;
    }
    j += 1;
  }

  if (closeParenIdx === -1) {
    return null;
  }

  return {
    endIdx: closeParenIdx + 1,
    altStartIdx,
    altEndIdx,
    alt: text.slice(altStartIdx, altEndIdx),
    src: text.slice(srcStartIdx, closeParenIdx).trim(),
  };
}

/**
 * Scan a single non-fenced line for Markdown image tokens, skipping inline backtick code spans.
 * @param {{ text: string, lineStart: number, lineEnd: number }} line
 * @returns {Array<{ start: number, end: number, altStart: number, altEnd: number, lineStart: number, lineEnd: number, alt: string, src: string, isStandaloneLine: boolean }>}
 */
function scanLineImages(line) {
  const { text, lineStart, lineEnd } = line;
  const len = text.length;
  const results = [];
  let i = 0;

  while (i < len) {
    const ch = text[i];

    if (ch === '\\' && i + 1 < len) {
      i += 2;
      continue;
    }

    if (ch === '`') {
      let tickCount = 0;
      while (i + tickCount < len && text[i + tickCount] === '`') {
        tickCount += 1;
      }
      const afterClose = findClosingBackticks(text, i + tickCount, tickCount);
      i = afterClose !== -1 ? afterClose : i + tickCount;
      continue;
    }

    if (ch === '!' && text[i + 1] === '[') {
      const parsed = parseImageAt(text, i);
      if (parsed) {
        const beforeTrim = text.slice(0, i).trim();
        const afterTrim = text.slice(parsed.endIdx).trim();
        results.push({
          start: lineStart + i,
          end: lineStart + parsed.endIdx,
          altStart: lineStart + parsed.altStartIdx,
          altEnd: lineStart + parsed.altEndIdx,
          lineStart,
          lineEnd,
          alt: parsed.alt,
          src: parsed.src,
          isStandaloneLine: beforeTrim === '' && afterTrim === '',
        });
        i = parsed.endIdx;
        continue;
      }
    }

    i += 1;
  }

  return results;
}

/**
 * Scan Markdown source for all real image tokens, skipping fenced code blocks and inline code spans,
 * and annotate `>` cover-section semantics for each image.
 * @param {string} md
 * @returns {Array<{
 *   index: number,
 *   start: number,
 *   end: number,
 *   altStart: number,
 *   altEnd: number,
 *   lineStart: number,
 *   lineEnd: number,
 *   alt: string,
 *   src: string,
 *   mode: string,
 *   variant: string,
 *   caption: string,
 *   explicit: boolean,
 *   inCoverSection: boolean,
 *   isCoverAuto: boolean,
 *   effectiveMode: string,
 *   effectiveVariant: string,
 * }>}
 */
export function scanMarkdownImages(md) {
  if (typeof md !== 'string' || !md) return [];

  const lines = splitLinesWithFenceState(md);
  const sections = [];
  let currentSectionLines = [];

  for (const line of lines) {
    if (!line.inFence && line.text === '===') {
      sections.push(currentSectionLines);
      currentSectionLines = [];
      continue;
    }
    currentSectionLines.push(line);
  }
  sections.push(currentSectionLines);

  const tokens = [];
  let globalIndex = 0;

  for (const sectionLines of sections) {
    const sectionImages = [];

    for (let li = 0; li < sectionLines.length; li += 1) {
      const line = sectionLines[li];
      if (line.inFence) continue;
      const lineImages = scanLineImages(line);
      for (const img of lineImages) {
        sectionImages.push({ ...img, sectionLineIdx: li });
      }
    }

    if (sectionImages.length === 0) continue;

    let coverImageLineIdx = -1;
    if (sectionImages.length === 1 && sectionImages[0].isStandaloneLine) {
      const imgLineIdx = sectionImages[0].sectionLineIdx;
      let allOthersAreQuotes = true;
      let hasQuoteText = false;

      for (let li = 0; li < sectionLines.length; li += 1) {
        if (li === imgLineIdx) continue;
        const line = sectionLines[li];
        if (!line.text.trim()) continue;
        if (line.inFence || !/^\s*>/.test(line.text)) {
          allOthersAreQuotes = false;
          break;
        }
        if (line.text.replace(/^\s*>/, '').trim().length > 0) {
          hasQuoteText = true;
        }
      }

      if (allOthersAreQuotes && hasQuoteText) {
        coverImageLineIdx = imgLineIdx;
      }
    }

    for (const raw of sectionImages) {
      const spec = resolveImageSpec(raw.alt, 'inline', '');
      const explicit = hasExplicitImageTag(raw.alt);
      const inCoverSection = coverImageLineIdx !== -1 && raw.sectionLineIdx === coverImageLineIdx;
      const isCoverAuto = inCoverSection && !explicit;
      const effectiveMode = isCoverAuto ? 'bg' : spec.mode;
      const effectiveVariant = isCoverAuto ? 'gradient' : spec.variant;

      tokens.push({
        index: globalIndex,
        start: raw.start,
        end: raw.end,
        altStart: raw.altStart,
        altEnd: raw.altEnd,
        lineStart: raw.lineStart,
        lineEnd: raw.lineEnd,
        alt: raw.alt,
        src: raw.src,
        mode: spec.mode,
        variant: spec.variant,
        caption: spec.caption,
        explicit,
        inCoverSection,
        isCoverAuto,
        effectiveMode,
        effectiveVariant,
      });

      globalIndex += 1;
    }
  }

  return tokens;
}

/**
 * Find the Markdown image token targeted by a cursor offset:
 * 1) Prefer an image whose `[start, end]` range contains `cursorPos`.
 * 2) Otherwise return the closest image on the same line (`lineStart <= cursorPos <= lineEnd`).
 * 3) Return `null` when the cursor line has no images.
 * @param {string} md
 * @param {number} cursorPos
 * @returns {ReturnType<typeof scanMarkdownImages>[number] | null}
 */
export function findImageAtCursor(md, cursorPos) {
  if (typeof md !== 'string' || typeof cursorPos !== 'number' || Number.isNaN(cursorPos)) {
    return null;
  }

  const images = scanMarkdownImages(md);
  if (images.length === 0) return null;

  for (const img of images) {
    if (cursorPos >= img.start && cursorPos <= img.end) {
      return img;
    }
  }

  let closest = null;
  let closestDist = Infinity;

  for (const img of images) {
    if (cursorPos >= img.lineStart && cursorPos <= img.lineEnd) {
      const dist =
        cursorPos < img.start
          ? img.start - cursorPos
          : cursorPos > img.end
            ? cursorPos - img.end
            : 0;
      if (dist < closestDist) {
        closestDist = dist;
        closest = img;
      }
    }
  }

  return closest;
}

/**
 * Rewrite the `#mode[-variant]` tag of a targeted Markdown image while preserving its caption
 * and handling `>` cover-section `#inline` downgrade semantics (D-4).
 * @param {string} md
 * @param {ReturnType<typeof scanMarkdownImages>[number] | number} target
 * @param {string} modeId
 * @param {string} [variantId='']
 * @returns {{ markdown: string, cursorPos: number, mode: string, variant: string } | null}
 */
export function replaceImageStyleInMarkdown(md, target, modeId, variantId = '') {
  if (typeof md !== 'string') return null;

  let token = null;
  if (typeof target === 'number') {
    const images = scanMarkdownImages(md);
    token = images.find((img) => img.index === target) || null;
  } else if (
    target &&
    typeof target === 'object' &&
    typeof target.altStart === 'number' &&
    typeof target.altEnd === 'number'
  ) {
    token = target;
  }

  if (!token) return null;

  const modeObj = getImageMode(modeId);
  const mode = modeObj.id;
  const variant = resolveVariant(modeObj, variantId);
  const caption =
    typeof token.caption === 'string'
      ? token.caption
      : resolveImageSpec(token.alt || '', 'inline', '').caption;

  let newAlt;
  if (mode === 'inline') {
    if (token.inCoverSection) {
      newAlt = caption ? `#inline ${caption}` : '#inline';
    } else {
      newAlt = caption;
    }
  } else {
    const tag = variant ? `#${mode}-${variant}` : `#${mode}`;
    newAlt = caption ? `${tag} ${caption}` : tag;
  }

  const markdown = md.slice(0, token.altStart) + newAlt + md.slice(token.altEnd);
  return {
    markdown,
    cursorPos: token.altStart + newAlt.length,
    mode,
    variant,
  };
}
