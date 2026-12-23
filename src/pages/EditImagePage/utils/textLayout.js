/**
 * textLayout.js
 * Comprehensive text measurement, auto-wrapping, and layout calculations
 * for Photoshop-style point text and paragraph text boxes.
 */

import { splitRunsByParagraph, extractBaseCharStyle, extractBaseParagraphStyle } from './richTextUtils.js';

let measurementCtx = null;
let domMirrorEl = null;

/**
 * Returns a cached 2D canvas rendering context for measuring text strings.
 */
const getMeasurementCtx = () => {
  if (typeof document === 'undefined') return null;
  if (!measurementCtx) {
    const canvas = document.createElement('canvas');
    measurementCtx = canvas.getContext('2d');
  }
  return measurementCtx;
};

/**
 * Returns a cached offscreen DOM element that mirrors `.stageTextContent` /
 * `.inlineEditTextarea` typography and box styling so Unicode shaping,
 * Devanagari/Gurmukhi matras, conjuncts, and CSS wrapping match 1:1.
 */
const getDomMirror = () => {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!domMirrorEl || !document.body.contains(domMirrorEl)) {
    domMirrorEl = document.createElement('div');
    domMirrorEl.setAttribute('aria-hidden', 'true');
    domMirrorEl.setAttribute('data-text-measure-mirror', 'true');
    Object.assign(domMirrorEl.style, {
      position: 'fixed',
      left: '-99999px',
      top: '-99999px',
      visibility: 'hidden',
      pointerEvents: 'none',
      boxSizing: 'border-box',
      margin: '0',
      padding: '2px',
      border: '0',
      overflow: 'visible',
    });
    document.body.appendChild(domMirrorEl);
  }
  return domMirrorEl;
};

/**
 * Measures text using the browser's actual DOM shaping/layout engine.
 * Returns null if DOM is unavailable (e.g. SSR).
 */
const measureTextWithDomMirror = (text, options = {}) => {
  const mirror = getDomMirror();
  if (!mirror) return null;

  const {
    fontSize = 32,
    fontFamily = 'Poppins',
    fontWeight = 'bold',
    fontStyle = 'normal',
    letterSpacing = 0,
    lineHeight = 1.2,
    width = 180,
    autoWidth = false,
    padding = 4,
    richTextRuns = null,
    paragraphStyles = null,
    wordSpacing = 0,
    spaceBefore = 0,
    spaceAfter = 0,
    firstLineIndent = 0,
    leftIndent = 0,
    rightIndent = 0,
    listType = 'none',
    direction = 'ltr',
  } = options;

  const padSide = Math.max(0, padding / 2);
  const resolvedFamily = fontFamily
    ? `"${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`
    : 'sans-serif';

  mirror.style.fontFamily = resolvedFamily;
  mirror.style.fontSize = `${fontSize}px`;
  mirror.style.fontWeight = String(fontWeight || 'normal');
  mirror.style.fontStyle = fontStyle || 'normal';
  mirror.style.letterSpacing = `${letterSpacing || 0}px`;
  mirror.style.lineHeight = String(lineHeight || 1.2);
  mirror.style.padding = `${padSide}px`;

  if (autoWidth) {
    mirror.style.display = 'inline-block';
    mirror.style.width = 'auto';
    mirror.style.minWidth = '0px';
    mirror.style.maxWidth = 'none';
    mirror.style.whiteSpace = 'pre';
    mirror.style.wordBreak = 'normal';
    mirror.style.overflowWrap = 'normal';
  } else {
    mirror.style.display = 'block';
    mirror.style.width = `${Math.max(24, width || 180)}px`;
    mirror.style.minWidth = `${Math.max(24, width || 180)}px`;
    mirror.style.maxWidth = `${Math.max(24, width || 180)}px`;
    mirror.style.whiteSpace = 'pre-wrap';
    mirror.style.wordBreak = 'break-word';
    mirror.style.overflowWrap = 'break-word';
  }

  // Ensure trailing newline or empty string still measures a full line height
  const raw = text ?? '';
  const displayText = raw === '' ? 'M' : raw.endsWith('\n') ? `${raw}\u200b` : raw;
  // Force text layout invalidation when only fontSize/fontFamily changes on identical text
  mirror.textContent = '';

  const hasRich =
    (Array.isArray(richTextRuns) && richTextRuns.length > 0) ||
    (Array.isArray(paragraphStyles) && paragraphStyles.length > 0) ||
    spaceBefore ||
    spaceAfter ||
    firstLineIndent ||
    leftIndent ||
    rightIndent ||
    (listType && listType !== 'none') ||
    wordSpacing;

  if (hasRich) {
    const mockLayer = {
      text: raw,
      fontSize,
      fontFamily,
      fontWeight,
      fontStyle,
      letterSpacing,
      lineHeight,
      wordSpacing,
      spaceBefore,
      spaceAfter,
      firstLineIndent,
      leftIndent,
      rightIndent,
      listType,
      direction,
      richTextRuns,
      paragraphStyles,
    };
    const paras = splitRunsByParagraph(mockLayer);
    const baseChar = extractBaseCharStyle(mockLayer);
    const basePara = extractBaseParagraphStyle(mockLayer);
    paras.forEach((p, idx) => {
      const pEl = document.createElement('div');
      const ps = { ...basePara, ...(p.style || {}) };
      pEl.style.marginTop = `${ps.spaceBefore || 0}px`;
      pEl.style.marginBottom = `${ps.spaceAfter || 0}px`;
      pEl.style.paddingLeft = `${ps.leftIndent || 0}px`;
      pEl.style.paddingRight = `${ps.rightIndent || 0}px`;
      pEl.style.textIndent = `${ps.firstLineIndent || 0}px`;
      pEl.style.lineHeight = String(ps.lineHeight || lineHeight || 1.2);
      pEl.style.direction = ps.direction || 'ltr';
      if (ps.listType === 'bullet' || ps.listType === 'number') {
        const prefix = document.createElement('span');
        prefix.textContent = ps.listType === 'bullet' ? '• ' : `${idx + 1}. `;
        pEl.appendChild(prefix);
      }
      if (!p.runs || p.runs.length === 0) {
        pEl.appendChild(document.createTextNode('\u200b'));
      } else {
        p.runs.forEach((r) => {
          const st = { ...baseChar, ...(r.style || {}) };
          const span = document.createElement('span');
          const rFamily = st.fontFamily
            ? `"${st.fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`
            : resolvedFamily;
          span.style.fontFamily = rFamily;
          span.style.fontSize = `${(st.fontSize || fontSize) * (st.superscript || st.subscript ? 0.62 : 1)}px`;
          span.style.fontWeight = String(st.fontWeight || 'normal');
          span.style.fontStyle = st.fontStyle || 'normal';
          span.style.letterSpacing = `${st.letterSpacing || 0}px`;
          span.style.wordSpacing = `${st.wordSpacing || 0}px`;
          let txt = r.text || '';
          if (st.allCaps) txt = txt.toUpperCase();
          span.textContent = txt;
          pEl.appendChild(span);
        });
      }
      mirror.appendChild(pEl);
    });
  } else {
    mirror.textContent = displayText;
  }

  const rect = mirror.getBoundingClientRect();
  let ctxMaxLineW = 0;
  let fontAscent = fontSize * 0.85;
  let fontDescent = fontSize * 0.25;
  const ctx = getMeasurementCtx();
  if (ctx) {
    ctx.font = `${fontStyle || 'normal'} ${fontWeight || 'normal'} ${fontSize}px ${resolvedFamily}`;
    if (ctx.letterSpacing !== undefined) {
      ctx.letterSpacing = `${letterSpacing || 0}px`;
    }
    const sampleMetrics = ctx.measureText('Ágjpqy|M');
    if (Number.isFinite(sampleMetrics.fontBoundingBoxAscent) || Number.isFinite(sampleMetrics.actualBoundingBoxAscent)) {
      fontAscent = Math.max(
        sampleMetrics.fontBoundingBoxAscent || 0,
        sampleMetrics.actualBoundingBoxAscent || 0,
        fontSize * 0.8
      );
    }
    if (Number.isFinite(sampleMetrics.fontBoundingBoxDescent) || Number.isFinite(sampleMetrics.actualBoundingBoxDescent)) {
      fontDescent = Math.max(
        sampleMetrics.fontBoundingBoxDescent || 0,
        sampleMetrics.actualBoundingBoxDescent || 0,
        fontSize * 0.2
      );
    }
    if (autoWidth && !hasRich) {
      for (const line of displayText.split('\n')) {
        const m = ctx.measureText(line);
        const bboxW = (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || 0);
        const w = Math.max(m.width, bboxW);
        if (w > ctxMaxLineW) ctxMaxLineW = w;
      }
    }
  }
  const lineHeightPx = fontSize * (lineHeight || 1.2);
  const glyphSpanH = fontAscent + fontDescent;
  const minLineH = Math.ceil(Math.max(lineHeightPx, glyphSpanH)) + padding;
  const measuredW = autoWidth
    ? Math.max(Math.ceil(fontSize * 0.6) + padding, Math.ceil(rect.width), Math.ceil(ctxMaxLineW) + padding)
    : Math.max(24, width || 180);
  const measuredH = Math.max(minLineH, Math.ceil(rect.height));

  return { width: measuredW, height: measuredH, fontAscent, fontDescent };
};

/**
 * Measures text wrap lines matching DOM stage layout and canvas export 1:1.
 * Supports manual newlines (\n), natural word wrapping at box boundaries,
 * and character breaking for long unbroken strings.
 *
 * @param {string} text - The raw text content
 * @param {Object} options - Typography and layout settings
 * @returns {Object} { wrappedLines: string[], widestLine: number, maxLineWidth: number }
 */
export const computeTextWrapLines = (text, options = {}) => {
  const {
    fontSize = 32,
    fontFamily = 'Poppins',
    fontWeight = 'bold',
    fontStyle = 'normal',
    letterSpacing = 0,
    width = 180,
    autoWidth = false,
    padding = 4, // 2px left + 2px right padding matching DOM .stageTextContent
  } = options;

  const rawText = text ?? '';
  const maxLineWidth = autoWidth ? Infinity : Math.max(20, width - padding);

  const ctx = getMeasurementCtx();
  if (ctx) {
    ctx.font = `${fontStyle || 'normal'} ${fontWeight || 'normal'} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`;
    if (ctx.letterSpacing !== undefined) {
      ctx.letterSpacing = `${letterSpacing || 0}px`;
    }
  }

  const measure = (str) => {
    if (!str) return 0;
    if (!ctx) return str.length * (fontSize * 0.55);
    return ctx.measureText(str).width;
  };

  const paragraphs = rawText.split('\n');
  const wrappedLines = [];
  let widestLine = 0;

  paragraphs.forEach((para) => {
    if (!para) {
      wrappedLines.push('');
      return;
    }

    if (autoWidth) {
      wrappedLines.push(para);
      widestLine = Math.max(widestLine, measure(para));
      return;
    }

    const words = para.split(' ');
    let currentLine = '';

    words.forEach((word) => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testW = measure(testLine);

      if (testW <= maxLineWidth) {
        currentLine = testLine;
      } else {
        if (currentLine !== '') {
          wrappedLines.push(currentLine);
          widestLine = Math.max(widestLine, measure(currentLine));
          currentLine = '';
        }

        // If a single unbroken word exceeds maxLineWidth, split by characters
        const wordW = measure(word);
        if (wordW > maxLineWidth) {
          let chunk = '';
          for (const char of word) {
            const testChunk = chunk + char;
            if (measure(testChunk) > maxLineWidth && chunk !== '') {
              wrappedLines.push(chunk);
              widestLine = Math.max(widestLine, measure(chunk));
              chunk = char;
            } else {
              chunk = testChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    });

    if (currentLine !== '') {
      wrappedLines.push(currentLine);
      widestLine = Math.max(widestLine, measure(currentLine));
    }
  });

  return {
    wrappedLines: wrappedLines.length > 0 ? wrappedLines : [''],
    widestLine,
    maxLineWidth,
  };
};

/**
 * Calculates dynamic width and height for text layers.
 * - Point text (autoWidth: true): expands horizontally to fit actual rendered
 *   lines and expands vertically for explicit newlines without unintended wrapping.
 * - Paragraph text (autoWidth: false): preserves fixed width and expands height
 *   to fit all wrapped lines.
 *
 * @param {string} text - Text content
 * @param {Object} options - Typography and layout options
 * @returns {Object} { width, height, wrappedLines, lineCount, lineHeightPx, widestLine }
 */
export const calculateTextDimensions = (text, options = {}) => {
  const {
    fontSize = 32,
    fontFamily = 'Poppins',
    fontWeight = 'bold',
    fontStyle = 'normal',
    letterSpacing = 0,
    lineHeight = 1.2,
    width = 180,
    autoWidth = false,
    padding = 4,
    richTextRuns = null,
    paragraphStyles = null,
    wordSpacing = 0,
    spaceBefore = 0,
    spaceAfter = 0,
    firstLineIndent = 0,
    leftIndent = 0,
    rightIndent = 0,
    listType = 'none',
    direction = 'ltr',
  } = options;

  const domMeasured = measureTextWithDomMirror(text, {
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle,
    letterSpacing,
    lineHeight,
    width,
    autoWidth,
    padding,
    richTextRuns,
    paragraphStyles,
    wordSpacing,
    spaceBefore,
    spaceAfter,
    firstLineIndent,
    leftIndent,
    rightIndent,
    listType,
    direction,
  });

  let targetWidth = domMeasured ? domMeasured.width : (width || 180);

  if (!domMeasured && autoWidth) {
    const ctx = getMeasurementCtx();
    if (ctx) {
      ctx.font = `${fontStyle || 'normal'} ${fontWeight || 'normal'} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`;
      if (ctx.letterSpacing !== undefined) {
        ctx.letterSpacing = `${letterSpacing || 0}px`;
      }
    }
    const measure = (str) => {
      if (!str) return 0;
      if (!ctx) return str.length * (fontSize * 0.55);
      return ctx.measureText(str).width;
    };

    const paragraphs = (text || '').split('\n');
    let maxSingleLineWidth = 0;
    paragraphs.forEach((p) => {
      const w = measure(p);
      if (w > maxSingleLineWidth) maxSingleLineWidth = w;
    });

    targetWidth = Math.max(Math.ceil(fontSize * 0.8) + padding + 4, Math.ceil(maxSingleLineWidth + padding + 4));
  }

  const { wrappedLines, widestLine } = computeTextWrapLines(text, {
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle,
    letterSpacing,
    width: targetWidth,
    autoWidth,
    padding,
  });

  const lineCount = Math.max(1, wrappedLines.length);
  const lineHPx = fontSize * (lineHeight || 1.2);
  const lineH = Math.round(lineHPx);
  const ascent = domMeasured?.fontAscent ?? fontSize * 0.85;
  const descent = domMeasured?.fontDescent ?? fontSize * 0.25;
  const metricsMinHeight = Math.ceil(
    (lineCount - 1) * lineHPx + Math.max(lineHPx, ascent + descent)
  ) + padding;
  const fallbackHeight = Math.max(36, metricsMinHeight);
  const height = domMeasured ? Math.max(domMeasured.height, metricsMinHeight) : fallbackHeight;

  return {
    width: targetWidth,
    height,
    wrappedLines,
    lineCount,
    lineHeightPx: lineH,
    widestLine,
  };
};
