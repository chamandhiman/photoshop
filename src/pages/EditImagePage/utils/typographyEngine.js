/**
 * typographyEngine.js
 * Shared geometric typography engine for:
 *  1. Vertical Type layout (true top-to-bottom column flow, Indic/Unicode grapheme safe)
 *  2. Type on a Path (arc-length parameterization along Bezier/polygon paths)
 *  3. Text Inside Shapes (scanline chord intersection wrapping inside closed shapes)
 *  4. Photoshop-Style Warp Text (16 geometric warp styles + orientation + bend + H/V distortion)
 *
 * Used identically by live SVG/DOM stage rendering AND 2D canvas / SVG export.
 */

import { convertShapeLayerToVectorPoints } from './vectorPathUtils.js';

let measureCtx = null;
const getMeasureCtx = () => {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
};

/**
 * Splits text into user-perceived grapheme clusters so Hindi/Punjabi matras,
 * virama conjuncts, and combining marks stay together as a single glyph unit.
 */
export function segmentGraphemes(text) {
  const str = String(text ?? '');
  if (!str) return [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

/**
 * Applies character case & typographic transforms (All Caps, Small Caps, Super/Subscript).
 */
export function resolveGlyphStyle(char, layer = {}) {
  let displayChar = char;
  let scaleFactor = 1;
  let yOffset = -(Number(layer.baselineShift) || 0);

  const fontSize = Number(layer.fontSize) || 32;

  if (layer.allCaps) {
    displayChar = char.toUpperCase();
  } else if (layer.smallCaps && char !== char.toUpperCase() && char === char.toLowerCase()) {
    displayChar = char.toUpperCase();
    scaleFactor *= 0.78;
  }

  if (layer.superscript) {
    scaleFactor *= 0.62;
    yOffset -= fontSize * 0.34;
  } else if (layer.subscript) {
    scaleFactor *= 0.62;
    yOffset += fontSize * 0.22;
  }

  return { displayChar, scaleFactor, yOffset };
}

export function buildCanvasFont(layer = {}, overrideFontSize = null) {
  const fontStyle = layer.fontStyle || 'normal';
  const fontWeight = layer.fontWeight || 'bold';
  const fontSize = overrideFontSize ?? (Number(layer.fontSize) || 32);
  const fontFamily = layer.fontFamily || 'Poppins';
  return `${fontStyle} ${fontWeight} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif`;
}

export function measureTextWidth(str, layer = {}, overrideFontSize = null) {
  if (!str) return 0;
  const ctx = getMeasureCtx();
  const fontSize = overrideFontSize ?? (Number(layer.fontSize) || 32);
  if (!ctx) return str.length * fontSize * 0.55;
  ctx.font = buildCanvasFont(layer, fontSize);
  const baseW = ctx.measureText(str).width;
  const hScale = (Number(layer.horizontalScale) || 100) / 100;
  return baseW * hScale;
}

// ============================================================================
// 1. VERTICAL TYPE LAYOUT (Top-to-Bottom Columns, Unicode/Indic Safe)
// ============================================================================

/**
 * Computes top-to-bottom vertical column layout.
 * Each grapheme is placed upright from top to bottom; when a column reaches
 * maxHeight (or '\n'), it wraps to the next column (right-to-left like PS vertical type,
 * or left-to-right if verticalDirection === 'ltr').
 */
export function computeVerticalTextLayout(text, layer = {}) {
  const fontSize = Number(layer.fontSize) || 32;
  const lineHeight = Number(layer.lineHeight) || 1.25;
  const tracking = Number(layer.tracking ?? layer.letterSpacing) || 0;
  const hScale = (Number(layer.horizontalScale) || 100) / 100;
  const vScale = (Number(layer.verticalScale) || 100) / 100;
  const padding = 8;

  const charStepY = Math.max(8, Math.round(fontSize * vScale * 1.08 + tracking));
  const colStepX = Math.max(12, Math.round(fontSize * lineHeight * hScale));
  const boxHeight = Math.max(charStepY + padding * 2, Number(layer.height) || 260);
  const maxColHeight = boxHeight - padding * 2;
  const maxRowsPerCol = layer.autoHeight !== false && !layer.isParagraph
    ? Infinity
    : Math.max(1, Math.floor(maxColHeight / charStepY));

  const paragraphs = String(text ?? '').split('\n');
  const columns = [];

  paragraphs.forEach((para) => {
    const graphemes = segmentGraphemes(para);
    if (graphemes.length === 0) {
      columns.push([]);
      return;
    }
    let currentCol = [];
    graphemes.forEach((g) => {
      if (currentCol.length >= maxRowsPerCol) {
        columns.push(currentCol);
        currentCol = [];
      }
      currentCol.push(g);
    });
    if (currentCol.length > 0) {
      columns.push(currentCol);
    }
  });

  if (columns.length === 0) columns.push([]);

  const maxRowsUsed = Math.max(1, ...columns.map((c) => c.length));
  const computedWidth = Math.max(colStepX + padding * 2, columns.length * colStepX + padding * 2);
  const computedHeight =
    layer.autoHeight !== false && !layer.isParagraph
      ? Math.max(charStepY + padding * 2, maxRowsUsed * charStepY + padding * 2)
      : boxHeight;

  const glyphs = [];
  const align = layer.align || 'left'; // left=top, center=middle, right=bottom in vertical mode
  const isLtrCols = layer.verticalDirection === 'ltr';

  columns.forEach((col, colIdx) => {
    const visualColIdx = isLtrCols ? colIdx : columns.length - 1 - colIdx;
    const cx = padding + visualColIdx * colStepX + colStepX / 2;
    const colContentH = col.length * charStepY;
    let startY = padding;
    if (align === 'center') {
      startY = Math.max(padding, (computedHeight - colContentH) / 2);
    } else if (align === 'right') {
      startY = Math.max(padding, computedHeight - padding - colContentH);
    }

    col.forEach((g, rowIdx) => {
      const { displayChar, scaleFactor, yOffset } = resolveGlyphStyle(g, layer);
      const cy = startY + rowIdx * charStepY + charStepY * 0.5 + yOffset;
      glyphs.push({
        char: displayChar,
        rawChar: g,
        x: cx,
        y: cy,
        colIdx,
        rowIdx,
        fontSize: fontSize * scaleFactor,
        scaleX: hScale,
        scaleY: vScale,
      });
    });
  });

  return {
    glyphs,
    columns,
    width: computedWidth,
    height: computedHeight,
    charStepY,
    colStepX,
  };
}

// ============================================================================
// 2. PATH SAMPLING & TYPE ON A PATH
// ============================================================================

function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

/**
 * Extracts document-space vector points from a shape layer or raw path points.
 */
export function getShapeDocPoints(shapeLayer) {
  if (!shapeLayer) return [];
  const ox = shapeLayer.x || 0;
  const oy = shapeLayer.y || 0;
  const w = shapeLayer.width || 100;
  const h = shapeLayer.height || 100;
  const cx = ox + w / 2;
  const cy = oy + h / 2;
  const rot = Number(shapeLayer.rotation) || 0;
  const rad = (rot * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);

  const rotatePt = (px, py) => {
    const gx = ox + px;
    const gy = oy + py;
    if (Math.abs(rot) < 0.01) return { x: gx, y: gy };
    const dx = gx - cx;
    const dy = gy - cy;
    return {
      x: cx + dx * cosR - dy * sinR,
      y: cy + dx * sinR + dy * cosR,
    };
  };

  const localPts =
    shapeLayer.points && shapeLayer.points.length >= 2
      ? shapeLayer.points
      : convertShapeLayerToVectorPoints(shapeLayer);

  return localPts.map((p) => {
    const main = rotatePt(p.x, p.y);
    return {
      x: main.x,
      y: main.y,
      cp1: p.cp1 ? rotatePt(p.cp1.x, p.cp1.y) : undefined,
      cp2: p.cp2 ? rotatePt(p.cp2.x, p.cp2.y) : undefined,
    };
  });
}

/**
 * Samples a vector path into a dense polyline with cumulative arc lengths.
 */
export function sampleVectorPath(points, closed = true, stepsPerSeg = 36) {
  if (!points || points.length < 2) {
    return { samples: [], totalLength: 0 };
  }

  const segCount = closed ? points.length : points.length - 1;
  const rawPts = [];

  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const isCurve = Boolean(a.cp2 || b.cp1);
    const p1 = a.cp2 || a;
    const p2 = b.cp1 || b;
    const steps = isCurve ? stepsPerSeg : 8;

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const pt = isCurve ? evalCubic(a, p1, p2, b, t) : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      rawPts.push(pt);
    }
  }
  const lastPt = closed ? points[0] : points[points.length - 1];
  rawPts.push({ x: lastPt.x, y: lastPt.y });

  const samples = [];
  let totalLength = 0;
  for (let i = 0; i < rawPts.length; i++) {
    const cur = rawPts[i];
    if (i > 0) {
      const prev = rawPts[i - 1];
      totalLength += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    }
    const prevSample = rawPts[Math.max(0, i - 1)];
    const nextSample = rawPts[Math.min(rawPts.length - 1, i + 1)];
    const angle = Math.atan2(nextSample.y - prevSample.y, nextSample.x - prevSample.x);
    samples.push({ x: cur.x, y: cur.y, dist: totalLength, angle });
  }

  return { samples, totalLength };
}

export function getPointAtDistance(samples, totalLength, targetDist, closed = true) {
  if (!samples || samples.length === 0) return { x: 0, y: 0, angle: 0 };
  let d = targetDist;
  if (closed && totalLength > 0) {
    d = ((d % totalLength) + totalLength) % totalLength;
  } else {
    d = Math.max(0, Math.min(totalLength, d));
  }

  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].dist < d) lo = mid + 1;
    else hi = mid;
  }
  const idx = lo;
  if (idx === 0) return samples[0];
  const a = samples[idx - 1];
  const b = samples[idx];
  const span = Math.max(0.0001, b.dist - a.dist);
  const t = Math.max(0, Math.min(1, (d - a.dist) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: b.angle,
  };
}

/**
 * Generates document-space Bezier path points for parametric path types
 * ('circle', 'ellipse', 'arc', 'semicircle') centered at (cx, cy).
 */
export function generateParametricPathPoints(config = {}, cx = 400, cy = 300) {
  const pathType = config.pathType || 'circle';
  const rx = Math.max(20, Number(config.radius) || 140);
  const ry = pathType === 'ellipse' ? Math.max(20, Number(config.radiusY ?? rx * 0.62)) : rx;
  const ox = cx + (Number(config.offsetX) || 0);
  const oy = cy + (Number(config.offsetY) || 0);

  // Full closed circle or ellipse
  if (pathType === 'circle' || pathType === 'ellipse') {
    const sDeg = Number(config.startAngle ?? 0);
    const eDeg = Number(config.endAngle ?? 360);
    if (Math.abs(eDeg - sDeg) >= 359) {
      const k = 0.5522847498307936;
      const kx = rx * k;
      const ky = ry * k;
      // Start at top (12 o'clock) going clockwise so top text is centered naturally
      const points = [
        { x: ox, y: oy - ry, cp1: { x: ox - kx, y: oy - ry }, cp2: { x: ox + kx, y: oy - ry } },
        { x: ox + rx, y: oy, cp1: { x: ox + rx, y: oy - ky }, cp2: { x: ox + rx, y: oy + ky } },
        { x: ox, y: oy + ry, cp1: { x: ox + kx, y: oy + ry }, cp2: { x: ox - kx, y: oy + ry } },
        { x: ox - rx, y: oy, cp1: { x: ox - rx, y: oy + ky }, cp2: { x: ox - rx, y: oy - ky } },
      ];
      return { points, closed: true };
    }
  }

  // Open arc or semicircle
  const defaultStart = pathType === 'semicircle' ? -180 : -150;
  const defaultEnd = pathType === 'semicircle' ? 0 : -30;
  const startDeg = Number(config.startAngle ?? defaultStart);
  const endDeg = Number(config.endAngle ?? defaultEnd);
  const spanDeg = Math.abs(endDeg - startDeg) < 5 ? 120 : endDeg - startDeg;
  const segments = Math.max(4, Math.min(24, Math.ceil(Math.abs(spanDeg) / 30)));
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const deg = startDeg + (spanDeg * i) / segments;
    const rad = (deg * Math.PI) / 180;
    points.push({
      x: ox + Math.cos(rad) * rx,
      y: oy + Math.sin(rad) * ry,
    });
  }
  return { points, closed: false };
}

/**
 * Computes per-grapheme positions & angles along a vector path.
 */
export function computePathTextLayout(text, pathPoints, closed = true, layer = {}) {
  const orderedPoints = layer.reverseDirection ? [...pathPoints].reverse().map((p) => ({
    ...p,
    cp1: p.cp2,
    cp2: p.cp1,
  })) : pathPoints;

  const { samples, totalLength } = sampleVectorPath(orderedPoints, closed, 40);
  if (totalLength <= 1) return { glyphs: [], totalLength: 0, samples };

  const fontSize = Number(layer.fontSize) || 32;
  const spacingPct = Number(layer.pathSpacingPct) || 0;
  const tracking = (Number(layer.tracking ?? layer.letterSpacing) || 0) + (spacingPct / 100) * fontSize * 0.5;
  const hScale = (Number(layer.horizontalScale) || 100) / 100;
  const vScale = (Number(layer.verticalScale) || 100) / 100;
  const placement = layer.pathPlacement || 'center';
  const placementOffset =
    placement === 'above' || placement === 'outside'
      ? fontSize * 0.45
      : placement === 'below' || placement === 'inside'
        ? -fontSize * 0.45
        : 0;
  const pathBaselineShift = (Number(layer.pathBaselineShift ?? layer.baselineShift) || 0) + placementOffset;
  const flipSide = Boolean(layer.flipSide);
  const transformAlongPath = layer.transformAlongPath !== false;
  const align = layer.align || (closed ? 'center' : 'left');

  const startPct = Math.max(0, Math.min(100, Number(layer.pathStartOffset ?? 0)));
  const endPct = Math.max(startPct + 1, Math.min(100, Number(layer.pathEndOffset ?? 100)));
  const startDist = (startPct / 100) * totalLength;
  const endDist = (endPct / 100) * totalLength;
  const availableDist = Math.max(10, endDist - startDist);

  const graphemes = segmentGraphemes(text || '');
  const charWidths = graphemes.map((g) => {
    const { displayChar, scaleFactor } = resolveGlyphStyle(g, layer);
    return Math.max(4, measureTextWidth(displayChar, layer, fontSize * scaleFactor) + tracking);
  });
  const totalTextWidth = charWidths.reduce((acc, w) => acc + w, 0);

  let cursorDist = startDist;
  if (align === 'center') {
    cursorDist = closed ? 0 - totalTextWidth / 2 : startDist + (availableDist - totalTextWidth) / 2;
  } else if (align === 'right') {
    cursorDist = endDist - totalTextWidth;
  }

  const glyphs = [];
  graphemes.forEach((g, idx) => {
    const w = charWidths[idx];
    const centerDist = cursorDist + w / 2;
    cursorDist += w;

    if (!closed && (centerDist < startDist || centerDist > endDist)) return;

    const pt = getPointAtDistance(samples, totalLength, centerDist, closed);
    const angleRad = flipSide ? pt.angle + Math.PI : pt.angle;
    const normalAngle = angleRad - Math.PI / 2;
    const { displayChar, scaleFactor, yOffset } = resolveGlyphStyle(g, layer);
    const perpOffset = pathBaselineShift - yOffset;

    glyphs.push({
      char: displayChar,
      rawChar: g,
      x: pt.x + Math.cos(normalAngle) * perpOffset,
      y: pt.y + Math.sin(normalAngle) * perpOffset,
      angleDeg: transformAlongPath ? (angleRad * 180) / Math.PI : 0,
      fontSize: fontSize * scaleFactor,
      scaleX: hScale,
      scaleY: vScale,
    });
  });

  // Optional bottom circular text (for badges/seals on closed circular/ellipse paths)
  if (closed && layer.pathBottomText && String(layer.pathBottomText).trim()) {
    const bottomGraphemes = segmentGraphemes(String(layer.pathBottomText));
    const bWidths = bottomGraphemes.map((g) => {
      const { displayChar, scaleFactor } = resolveGlyphStyle(g, layer);
      return Math.max(4, measureTextWidth(displayChar, layer, fontSize * scaleFactor) + tracking);
    });
    const bTotalW = bWidths.reduce((a, b) => a + b, 0);
    // Center around bottom (50% of closed perimeter), reversed along bottom so letters read upright left-to-right
    let bCursor = totalLength * 0.5 + bTotalW / 2;
    bottomGraphemes.forEach((g, idx) => {
      const w = bWidths[idx];
      const cDist = bCursor - w / 2;
      bCursor -= w;
      const pt = getPointAtDistance(samples, totalLength, cDist, true);
      const angleRad = pt.angle + Math.PI;
      const normalAngle = angleRad - Math.PI / 2;
      const { displayChar, scaleFactor, yOffset } = resolveGlyphStyle(g, layer);
      const perpOffset = -pathBaselineShift - yOffset;
      glyphs.push({
        char: displayChar,
        rawChar: g,
        x: pt.x + Math.cos(normalAngle) * perpOffset,
        y: pt.y + Math.sin(normalAngle) * perpOffset,
        angleDeg: transformAlongPath ? (angleRad * 180) / Math.PI : 0,
        fontSize: fontSize * scaleFactor,
        scaleX: hScale,
        scaleY: vScale,
      });
    });
  }

  return { glyphs, totalLength, samples };
}

// ============================================================================
// 3. TEXT INSIDE SHAPE (Scanline Chord Wrapping)
// ============================================================================

/**
 * Computes horizontal [xMin, xMax] intervals inside a closed polygon at scanline y.
 */
function getPolygonChordsAtY(polygon, y) {
  const xs = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const t = (y - a.y) / (b.y - a.y);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  xs.sort((u, v) => u - v);
  const intervals = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    intervals.push([xs[i], xs[i + 1]]);
  }
  return intervals;
}

/**
 * Flows and wraps paragraph text inside the actual closed shape boundary.
 */
export function computeShapeTextLayout(text, shapePoints, layer = {}) {
  const { samples: polygon } = sampleVectorPath(shapePoints, true, 20);
  if (!polygon || polygon.length < 3) return { lines: [], bounds: { x: 0, y: 0, width: 100, height: 100 } };

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  polygon.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  });

  const fontSize = Number(layer.fontSize) || 24;
  const lineHeight = Number(layer.lineHeight) || 1.25;
  const lineH = Math.max(12, Math.round(fontSize * lineHeight));
  const pad = Math.max(6, Number(layer.shapePadding ?? 14));
  const paraSpacing = Number(layer.paragraphSpacing) || 0;
  const indent = Number(layer.indent) || 0;
  const align = layer.align || 'center';

  const paragraphs = String(text ?? '').split('\n');
  const lines = [];
  let curY = minY + pad + fontSize * 0.4;
  let paraIdx = 0;
  let wordQueue = paragraphs[0] ? paragraphs[0].split(/\s+/).filter(Boolean) : [];
  let isFirstLineOfPara = true;

  while (curY <= maxY - pad && paraIdx < paragraphs.length) {
    // Intersect polygon at top & bottom of line band for safe containment
    const topChords = getPolygonChordsAtY(polygon, curY - fontSize * 0.35);
    const botChords = getPolygonChordsAtY(polygon, curY + fontSize * 0.35);
    const chords = topChords.length ? topChords : botChords;

    if (!chords.length) {
      curY += lineH * 0.5;
      continue;
    }

    // Pick widest chord
    let bestChord = chords[0];
    chords.forEach((c) => {
      if (c[1] - c[0] > bestChord[1] - bestChord[0]) bestChord = c;
    });

    const leftBound = bestChord[0] + pad + (isFirstLineOfPara ? indent : 0);
    const rightBound = bestChord[1] - pad;
    const availW = rightBound - leftBound;

    if (availW < fontSize * 0.8) {
      curY += lineH * 0.6;
      continue;
    }

    if (wordQueue.length === 0) {
      // Empty paragraph line
      paraIdx++;
      if (paraIdx < paragraphs.length) {
        wordQueue = paragraphs[paraIdx] ? paragraphs[paraIdx].split(/\s+/).filter(Boolean) : [];
        isFirstLineOfPara = true;
        curY += lineH + paraSpacing;
      }
      continue;
    }

    let lineText = '';
    while (wordQueue.length > 0) {
      const nextWord = wordQueue[0];
      const candidate = lineText ? `${lineText} ${nextWord}` : nextWord;
      const candW = measureTextWidth(candidate, layer, fontSize);
      if (candW <= availW || !lineText) {
        lineText = candidate;
        wordQueue.shift();
      } else {
        break;
      }
    }

    const lineW = measureTextWidth(lineText, layer, fontSize);
    let textX = leftBound;
    if (align === 'center') textX = leftBound + (availW - lineW) / 2;
    else if (align === 'right') textX = rightBound - lineW;

    lines.push({
      text: lineText,
      x: textX,
      y: curY,
      width: lineW,
      availW,
      leftBound,
      rightBound,
    });

    isFirstLineOfPara = false;
    if (wordQueue.length === 0) {
      paraIdx++;
      if (paraIdx < paragraphs.length) {
        wordQueue = paragraphs[paraIdx] ? paragraphs[paraIdx].split(/\s+/).filter(Boolean) : [];
        isFirstLineOfPara = true;
        curY += paraSpacing;
      }
    }
    curY += lineH;
  }

  return {
    lines,
    bounds: { x: minX, y: minY, width: Math.max(20, maxX - minX), height: Math.max(20, maxY - minY) },
  };
}

// ============================================================================
// 4. PHOTOSHOP-STYLE WARP TEXT (16 Styles + Orientation + Bend + H/V Distort)
// ============================================================================

export const WARP_STYLES = [
  { id: 'none', label: 'None' },
  { id: 'arc', label: 'Arc' },
  { id: 'arc-lower', label: 'Arc Lower' },
  { id: 'arc-upper', label: 'Arc Upper' },
  { id: 'arch', label: 'Arch' },
  { id: 'bulge', label: 'Bulge' },
  { id: 'shell-lower', label: 'Shell Lower' },
  { id: 'shell-upper', label: 'Shell Upper' },
  { id: 'flag', label: 'Flag' },
  { id: 'wave', label: 'Wave' },
  { id: 'fish', label: 'Fish' },
  { id: 'rise', label: 'Rise' },
  { id: 'fisheye', label: 'Fisheye' },
  { id: 'inflate', label: 'Inflate' },
  { id: 'squeeze', label: 'Squeeze' },
  { id: 'twist', label: 'Twist' },
  { id: 'perspective', label: 'Perspective' },
  { id: 'custom-curve', label: 'Custom Curve' },
];

/**
 * Applies Photoshop-style geometric warp to a normalized point (u, v in [-1, 1])
 * and returns warped coordinates (wx, wy), local rotation angleDeg, and scale factors.
 */
export function applyWarpToPoint(x, y, bounds, warp = {}) {
  const style = warp?.style || 'none';
  if (style === 'none') {
    return { x, y, angleDeg: 0, scaleX: 1, scaleY: 1 };
  }

  const w = Math.max(10, bounds.width || 100);
  const h = Math.max(10, bounds.height || 40);
  const cx = bounds.x + w / 2;
  const cy = bounds.y + h / 2;

  const isVert = warp.orientation === 'vertical';
  let u = ((x - cx) / (w / 2)); // -1..1
  let v = ((y - cy) / (h / 2)); // -1..1
  if (isVert) {
    const tmp = u;
    u = v;
    v = tmp;
  }

  const bend = (Number(warp.bend ?? 50)) / 100; // -1..1
  const hDist = (Number(warp.hDistortion ?? 0)) / 100;
  const vDist = (Number(warp.vDistortion ?? 0)) / 100;

  // Apply perspective-like H/V distortion first
  const uDist = u * (1 + vDist * 0.45 * v);
  const vDistorted = v * (1 + hDist * 0.45 * u);
  u = uDist;
  v = vDistorted;

  let dx = 0;
  let dy = 0;
  let angleDeg = 0;
  let scaleX = 1;
  let scaleY = 1;

  const archCurve = 1 - u * u; // 1 at center, 0 at edges
  const amp = h * 0.55 * bend;

  switch (style) {
    case 'arc': {
      dy = -amp * archCurve;
      angleDeg = Math.atan2(2 * amp * u, w / 2) * (180 / Math.PI);
      break;
    }
    case 'arc-lower': {
      const weight = (v + 1) / 2;
      dy = -amp * archCurve * weight;
      angleDeg = Math.atan2(2 * amp * u * weight, w / 2) * (180 / Math.PI);
      break;
    }
    case 'arc-upper': {
      const weight = (1 - v) / 2;
      dy = amp * archCurve * weight;
      angleDeg = -Math.atan2(2 * amp * u * weight, w / 2) * (180 / Math.PI);
      break;
    }
    case 'arch': {
      dy = -amp * archCurve;
      break;
    }
    case 'bulge': {
      dy = v * amp * archCurve * 0.85;
      scaleY = 1 + Math.abs(bend) * 0.45 * archCurve;
      break;
    }
    case 'shell-lower': {
      const weight = (v + 1) / 2;
      dy = amp * archCurve * weight;
      break;
    }
    case 'shell-upper': {
      const weight = (1 - v) / 2;
      dy = -amp * archCurve * weight;
      break;
    }
    case 'flag': {
      const s = Math.sin(u * Math.PI);
      dy = -amp * 0.7 * s;
      angleDeg = -Math.atan2(amp * 0.7 * Math.PI * Math.cos(u * Math.PI), w / 2) * (180 / Math.PI);
      break;
    }
    case 'wave': {
      const s = Math.sin(u * Math.PI);
      dy = -amp * 0.65 * s;
      dx = w * 0.06 * bend * Math.sin(v * Math.PI);
      break;
    }
    case 'fish': {
      const env = Math.sin(((u + 1) / 2) * Math.PI);
      dy = v * amp * 0.9 * (env - 0.35);
      scaleY = Math.max(0.4, 1 + bend * 0.5 * (env - 0.3));
      break;
    }
    case 'rise': {
      dy = -amp * 0.6 * (u + 0.2);
      break;
    }
    case 'fisheye': {
      const r2 = Math.min(1.4, u * u + v * v);
      const factor = 1 + bend * 0.55 * (1 - r2);
      dx = u * (w / 2) * (factor - 1) * 0.35;
      dy = v * (h / 2) * (factor - 1) * 0.55;
      scaleX = Math.max(0.5, factor);
      scaleY = Math.max(0.5, factor);
      break;
    }
    case 'inflate': {
      const factor = 1 + bend * 0.45 * archCurve;
      dy = v * (h / 2) * (factor - 1) * 0.65;
      scaleX = Math.max(0.5, 1 + Math.abs(bend) * 0.2 * archCurve);
      scaleY = Math.max(0.5, factor);
      break;
    }
    case 'squeeze': {
      const factor = 1 - bend * 0.45 * archCurve;
      dy = v * (h / 2) * (factor - 1) * 0.65;
      scaleY = Math.max(0.35, factor);
      break;
    }
    case 'twist': {
      const r = Math.hypot(u, v);
      const theta = bend * 0.9 * (1 - Math.min(1, r * 0.5));
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const rx = u * (w / 2) * cosT - v * (h / 2) * sinT;
      const ry = u * (w / 2) * sinT + v * (h / 2) * cosT;
      dx = rx - u * (w / 2);
      dy = ry - v * (h / 2);
      angleDeg = (theta * 180) / Math.PI;
      break;
    }
    case 'perspective': {
      const pFactor = 1 + bend * 0.45 * u;
      scaleX = Math.max(0.45, pFactor);
      scaleY = Math.max(0.45, pFactor);
      dy = v * (h / 2) * (pFactor - 1) * 0.7;
      break;
    }
    case 'custom-curve': {
      const intensity = Number(warp.curveIntensity ?? 50) / 50;
      const s = Math.sin(u * Math.PI * 1.25);
      dy = -amp * 0.8 * intensity * s;
      angleDeg = -Math.atan2(amp * 0.8 * intensity * Math.PI * Math.cos(u * Math.PI * 1.25), w / 2) * (180 / Math.PI);
      break;
    }
    default:
      break;
  }

  const wHScale = Number(warp.hScale ?? 100) / 100;
  const wVScale = Number(warp.vScale ?? 100) / 100;
  const wRot = Number(warp.rotation ?? 0);
  scaleX *= wHScale;
  scaleY *= wVScale;
  angleDeg += wRot;

  let outX = cx + u * (w / 2) + dx;
  let outY = cy + v * (h / 2) + dy;
  if (isVert) {
    outX = cx + v * (w / 2) + dy * (w / h);
    outY = cy + u * (h / 2) + dx * (h / w);
  }

  return { x: outX, y: outY, angleDeg, scaleX, scaleY };
}

/**
 * Computes per-grapheme warped layout for horizontal or vertical text layers.
 */
export function computeWarpedTextLayout(text, layer = {}) {
  const fontSize = Number(layer.fontSize) || 32;
  const lineHeight = Number(layer.lineHeight) || 1.2;
  const tracking = Number(layer.tracking ?? layer.letterSpacing) || 0;
  const hScale = (Number(layer.horizontalScale) || 100) / 100;
  const vScale = (Number(layer.verticalScale) || 100) / 100;
  const w = Number(layer.width) || 220;
  const h = Number(layer.height) || 80;
  const pad = 4;
  const bounds = { x: 0, y: 0, width: w, height: h };

  const lines = String(text ?? '').split('\n');
  const lineH = Math.round(fontSize * lineHeight);
  const glyphs = [];

  lines.forEach((line, lineIdx) => {
    const graphemes = segmentGraphemes(line);
    const charWidths = graphemes.map((g) => {
      const { displayChar, scaleFactor } = resolveGlyphStyle(g, layer);
      return Math.max(2, measureTextWidth(displayChar, layer, fontSize * scaleFactor) + tracking);
    });
    const totalW = charWidths.reduce((a, b) => a + b, 0);
    let cursorX = pad;
    if (layer.align === 'center') cursorX = Math.max(pad, (w - totalW) / 2);
    else if (layer.align === 'right') cursorX = Math.max(pad, w - pad - totalW);

    const baseY = pad + lineIdx * lineH + fontSize * 0.85;

    graphemes.forEach((g, idx) => {
      const cw = charWidths[idx];
      const gx = cursorX + cw / 2;
      cursorX += cw;
      const { displayChar, scaleFactor, yOffset } = resolveGlyphStyle(g, layer);
      const warped = applyWarpToPoint(gx, baseY + yOffset, bounds, layer.warp);
      glyphs.push({
        char: displayChar,
        rawChar: g,
        x: warped.x,
        y: warped.y,
        angleDeg: warped.angleDeg,
        fontSize: fontSize * scaleFactor,
        scaleX: hScale * warped.scaleX,
        scaleY: vScale * warped.scaleY,
      });
    });
  });

  return { glyphs, bounds };
}

