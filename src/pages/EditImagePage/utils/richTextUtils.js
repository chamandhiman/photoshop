/**
 * richTextUtils.js
 * Character-range (text runs) and paragraph-level rich-text document model
 * for Photoshop Studio's Advanced Typography System.
 *
 * Backwards-compatible: plain `layer.text` layers without `richTextRuns`
 * render identically using layer-level properties.
 */

export const CHARACTER_STYLE_KEYS = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'underline',
  'strikethrough',
  'color',
  'strokeColor',
  'strokeWidth',
  'letterSpacing',
  'wordSpacing',
  'horizontalScale',
  'verticalScale',
  'baselineShift',
  'kerning',
  'superscript',
  'subscript',
  'allCaps',
  'smallCaps',
];

export const PARAGRAPH_STYLE_KEYS = [
  'align',
  'lineHeight',
  'spaceBefore',
  'spaceAfter',
  'firstLineIndent',
  'leftIndent',
  'rightIndent',
  'listType',
  'direction',
];

export function extractBaseCharStyle(layer = {}) {
  return {
    fontFamily: layer.fontFamily || 'Poppins',
    fontSize: Number(layer.fontSize) || 32,
    fontWeight: layer.fontWeight ?? 'normal',
    fontStyle: layer.fontStyle || 'normal',
    underline: Boolean(layer.underline),
    strikethrough: Boolean(layer.strikethrough),
    color: layer.color || '#000000',
    strokeColor: layer.strokeColor || '#000000',
    strokeWidth: Number(layer.strokeWidth) || 0,
    letterSpacing: Number(layer.letterSpacing) || 0,
    wordSpacing: Number(layer.wordSpacing) || 0,
    horizontalScale: Number(layer.horizontalScale) || 100,
    verticalScale: Number(layer.verticalScale) || 100,
    baselineShift: Number(layer.baselineShift) || 0,
    kerning: layer.kerning !== false,
    superscript: Boolean(layer.superscript),
    subscript: Boolean(layer.subscript),
    allCaps: Boolean(layer.allCaps),
    smallCaps: Boolean(layer.smallCaps),
  };
}

export function extractBaseParagraphStyle(layer = {}) {
  return {
    align: layer.align || 'left',
    lineHeight: Number(layer.lineHeight) || 1.2,
    spaceBefore: Number(layer.spaceBefore) || 0,
    spaceAfter: Number(layer.spaceAfter) || 0,
    firstLineIndent: Number(layer.firstLineIndent) || 0,
    leftIndent: Number(layer.leftIndent) || 0,
    rightIndent: Number(layer.rightIndent) || 0,
    listType: layer.listType || 'none',
    direction: layer.direction || 'ltr',
  };
}

export function charStylesEqual(a = {}, b = {}) {
  for (let i = 0; i < CHARACTER_STYLE_KEYS.length; i++) {
    const k = CHARACTER_STYLE_KEYS[i];
    if (a[k] !== b[k]) return false;
  }
  return true;
}

export function coalesceRuns(runs, baseStyle) {
  const merged = [];
  for (const run of runs) {
    if (!run || !run.text) continue;
    const style = { ...baseStyle, ...(run.style || {}) };
    if (merged.length > 0 && charStylesEqual(merged[merged.length - 1].style, style)) {
      merged[merged.length - 1] = {
        text: merged[merged.length - 1].text + run.text,
        style: merged[merged.length - 1].style,
      };
    } else {
      merged.push({ text: run.text, style });
    }
  }
  return merged;
}

export function hasMixedRuns(layer = {}) {
  if (!Array.isArray(layer.richTextRuns) || layer.richTextRuns.length === 0) return false;
  const base = extractBaseCharStyle(layer);
  if (layer.richTextRuns.length > 1) return true;
  return !charStylesEqual({ ...base, ...(layer.richTextRuns[0]?.style || {}) }, base);
}

export function hasRichParagraphStyles(layer = {}) {
  if (!Array.isArray(layer.paragraphStyles) && !layer.spaceBefore && !layer.spaceAfter && !layer.firstLineIndent && !layer.leftIndent && !layer.rightIndent && (!layer.listType || layer.listType === 'none') && layer.align !== 'justify') {
    return false;
  }
  return true;
}

export function hasRichTextFormatting(layer = {}) {
  return hasMixedRuns(layer) || hasRichParagraphStyles(layer);
}

/**
 * Returns normalized character runs covering the entire `layer.text`.
 */
export function getEffectiveRuns(layer = {}) {
  const text = String(layer.text ?? '');
  const base = extractBaseCharStyle(layer);
  if (!Array.isArray(layer.richTextRuns) || layer.richTextRuns.length === 0) {
    return text ? [{ text, style: base }] : [];
  }
  const joined = layer.richTextRuns.map((r) => r.text || '').join('');
  if (joined !== text) {
    return syncRunsWithText(layer.richTextRuns, joined, text, base);
  }
  return coalesceRuns(layer.richTextRuns, base);
}

/**
 * Splits runs at character offsets [start, end) and applies `stylePatch` ONLY to that range.
 * If start === end (no selection), updates layer-level style AND applies patch to all runs.
 */
export function applyStyleToRange(layer, start, end, stylePatch) {
  const text = String(layer.text ?? '');
  const base = extractBaseCharStyle(layer);
  const s = Math.max(0, Math.min(text.length, Number(start) || 0));
  const e = Math.max(0, Math.min(text.length, Number(end) || 0));
  const selStart = Math.min(s, e);
  const selEnd = Math.max(s, e);

  // No range selected: apply to whole layer + all existing runs
  if (selStart === selEnd) {
    const nextLayer = { ...layer, ...stylePatch };
    if (Array.isArray(layer.richTextRuns) && layer.richTextRuns.length > 0) {
      const nextBase = extractBaseCharStyle(nextLayer);
      const updatedRuns = layer.richTextRuns.map((r) => ({
        text: r.text,
        style: { ...base, ...(r.style || {}), ...stylePatch },
      }));
      const coalesced = coalesceRuns(updatedRuns, nextBase);
      nextLayer.richTextRuns = coalesced.length <= 1 ? undefined : coalesced;
    }
    return nextLayer;
  }

  // Range selected: only update runs inside [selStart, selEnd)
  const runs = getEffectiveRuns(layer);
  const nextRuns = [];
  let cursor = 0;

  for (const run of runs) {
    const len = run.text.length;
    const runStart = cursor;
    const runEnd = cursor + len;
    cursor = runEnd;

    if (runEnd <= selStart || runStart >= selEnd) {
      nextRuns.push(run);
      continue;
    }

    const cutStart = Math.max(selStart, runStart) - runStart;
    const cutEnd = Math.min(selEnd, runEnd) - runStart;

    if (cutStart > 0) {
      nextRuns.push({
        text: run.text.slice(0, cutStart),
        style: run.style,
      });
    }
    nextRuns.push({
      text: run.text.slice(cutStart, cutEnd),
      style: { ...run.style, ...stylePatch },
    });
    if (cutEnd < len) {
      nextRuns.push({
        text: run.text.slice(cutEnd),
        style: run.style,
      });
    }
  }

  const coalesced = coalesceRuns(nextRuns, base);
  // If entire text was selected and resulted in a single uniform run, sync base layer props too
  if (selStart === 0 && selEnd === text.length && coalesced.length <= 1) {
    return {
      ...layer,
      ...stylePatch,
      richTextRuns: undefined,
    };
  }

  return {
    ...layer,
    richTextRuns: coalesced,
  };
}

/**
 * Synchronizes richTextRuns when plain text changes from oldText -> newText
 * by preserving formatting before and after the edited region and inheriting
 * the style at the insertion point for newly typed/pasted characters.
 */
export function syncRunsWithText(existingRuns, oldText, newText, baseStyle) {
  const prev = String(oldText ?? '');
  const next = String(newText ?? '');
  if (!Array.isArray(existingRuns) || existingRuns.length === 0) {
    return next ? [{ text: next, style: baseStyle }] : [];
  }
  if (prev === next) return coalesceRuns(existingRuns, baseStyle);
  if (!next) return [];

  let prefixLen = 0;
  const minLen = Math.min(prev.length, next.length);
  while (prefixLen < minLen && prev[prefixLen] === next[prefixLen]) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < minLen - prefixLen &&
    prev[prev.length - 1 - suffixLen] === next[next.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const insertedText = next.slice(prefixLen, next.length - suffixLen);
  const oldSuffixStart = prev.length - suffixLen;

  // Determine style to apply to newly inserted characters (inherit from char before caret or at caret)
  let insertStyle = baseStyle;
  let pos = 0;
  const probeIdx = prefixLen > 0 ? prefixLen - 1 : 0;
  for (const r of existingRuns) {
    const rLen = (r.text || '').length;
    if (probeIdx >= pos && probeIdx < pos + rLen) {
      insertStyle = { ...baseStyle, ...(r.style || {}) };
      break;
    }
    pos += rLen;
  }

  const result = [];
  pos = 0;
  let insertedAdded = false;

  for (const r of existingRuns) {
    const txt = r.text || '';
    const rStart = pos;
    const rEnd = pos + txt.length;
    pos = rEnd;
    const style = { ...baseStyle, ...(r.style || {}) };

    // Prefix slice [0, prefixLen)
    if (rStart < prefixLen) {
      const sliceEnd = Math.min(rEnd, prefixLen) - rStart;
      result.push({ text: txt.slice(0, sliceEnd), style });
    }

    // Insert new text right at prefixLen
    if (!insertedAdded && rEnd >= prefixLen) {
      if (insertedText) {
        result.push({ text: insertedText, style: insertStyle });
      }
      insertedAdded = true;
    }

    // Suffix slice [oldSuffixStart, prev.length)
    if (rEnd > oldSuffixStart) {
      const sliceStart = Math.max(0, oldSuffixStart - rStart);
      result.push({ text: txt.slice(sliceStart), style });
    }
  }

  if (!insertedAdded && insertedText) {
    result.push({ text: insertedText, style: insertStyle });
  }

  return coalesceRuns(result, baseStyle);
}

/**
 * Returns the character style at [start, end) for UI synchronization.
 */
export function getStyleAtRange(layer = {}, start = 0, end = 0) {
  const base = extractBaseCharStyle(layer);
  const runs = getEffectiveRuns(layer);
  if (runs.length === 0) return base;

  const textLen = String(layer.text ?? '').length;
  const s = Math.max(0, Math.min(textLen, Number(start) || 0));
  const e = Math.max(0, Math.min(textLen, Number(end) || 0));
  const selStart = Math.min(s, e);
  const selEnd = Math.max(s, e);

  if (selStart === selEnd) {
    const probe = selStart > 0 ? selStart - 1 : 0;
    let cursor = 0;
    for (const r of runs) {
      const rEnd = cursor + r.text.length;
      if (probe >= cursor && probe < rEnd) {
        return { ...base, ...r.style };
      }
      cursor = rEnd;
    }
    return base;
  }

  let cursor = 0;
  const overlapping = [];
  for (const r of runs) {
    const rEnd = cursor + r.text.length;
    if (rEnd > selStart && cursor < selEnd) {
      overlapping.push({ ...base, ...r.style });
    }
    cursor = rEnd;
  }
  if (overlapping.length === 0) return base;
  if (overlapping.length === 1) return overlapping[0];

  const merged = { ...overlapping[0] };
  for (let i = 1; i < overlapping.length; i++) {
    if (overlapping[i].fontSize !== merged.fontSize) {
      merged.fontSize = '';
    }
  }
  return merged;
}

/**
 * Splits text into paragraph descriptors with [start, end) character indices.
 */
export function getParagraphRanges(text = '') {
  const lines = String(text ?? '').split('\n');
  const ranges = [];
  let cursor = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const start = cursor;
    const end = cursor + line.length;
    ranges.push({ index: i, text: line, start, end });
    cursor = end + 1;
  }
  return ranges;
}

export function getSelectedParagraphIndices(text = '', start = 0, end = 0) {
  const ranges = getParagraphRanges(text);
  const s = Math.max(0, Math.min(text.length, Math.min(start, end)));
  const e = Math.max(0, Math.min(text.length, Math.max(start, end)));
  const indices = [];
  for (const r of ranges) {
    if (s === e) {
      if (s >= r.start && s <= r.end) {
        indices.push(r.index);
        break;
      }
    } else if (r.end >= s && r.start <= e) {
      indices.push(r.index);
    }
  }
  return indices.length > 0 ? indices : [0];
}

export function getEffectiveParagraphStyles(layer = {}) {
  const text = String(layer.text ?? '');
  const count = text.split('\n').length;
  const base = extractBaseParagraphStyle(layer);
  const existing = Array.isArray(layer.paragraphStyles) ? layer.paragraphStyles : [];
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push({ ...base, ...(existing[i] || {}) });
  }
  return result;
}

export function applyParagraphStyleToSelection(layer, start, end, paraPatch, hasSelection = false) {
  const text = String(layer.text ?? '');
  const base = extractBaseParagraphStyle(layer);
  const paraCount = text.split('\n').length;

  if (!hasSelection || paraCount <= 1) {
    const nextLayer = { ...layer, ...paraPatch };
    if (Array.isArray(layer.paragraphStyles)) {
      nextLayer.paragraphStyles = layer.paragraphStyles.map((ps) => ({ ...base, ...ps, ...paraPatch }));
    }
    return nextLayer;
  }

  const targetIndices = new Set(getSelectedParagraphIndices(text, start, end));
  const currentStyles = getEffectiveParagraphStyles(layer);
  const nextStyles = currentStyles.map((ps, idx) =>
    targetIndices.has(idx) ? { ...ps, ...paraPatch } : ps
  );

  return {
    ...layer,
    paragraphStyles: nextStyles,
  };
}

/**
 * Slices runs into per-paragraph run arrays (splitting at '\n').
 */
export function splitRunsByParagraph(layer = {}) {
  const text = String(layer.text ?? '');
  const runs = getEffectiveRuns(layer);
  const paraStyles = getEffectiveParagraphStyles(layer);
  const paragraphs = [[]];

  for (const run of runs) {
    const parts = run.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].length > 0) {
        paragraphs[paragraphs.length - 1].push({ text: parts[i], style: run.style });
      }
      if (i < parts.length - 1) {
        paragraphs.push([]);
      }
    }
  }

  while (paragraphs.length < paraStyles.length) {
    paragraphs.push([]);
  }

  return paragraphs.map((pRuns, idx) => ({
    index: idx,
    runs: pRuns,
    style: paraStyles[idx] || extractBaseParagraphStyle(layer),
    plainText: text.split('\n')[idx] || '',
  }));
}
