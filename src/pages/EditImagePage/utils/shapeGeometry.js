/**
 * Shared vector geometry helpers for all Shape Tools:
 * - Polygon (configurable sides & rounded corners)
 * - Star (configurable points, inner/outer radius)
 * - Line (endpoints inside bounding box, angle snapping, stroke)
 * - Arrow (start/end arrowheads, proportional scaling on resize)
 * - Custom Shapes (curated vector shape library on 0..100 grid scaled cleanly to w × h)
 */

export const SHAPE_TOOL_IDS = [
  'rect',
  'rounded-rect',
  'circle',
  'ellipse',
  'triangle',
  'polygon',
  'star',
  'line',
  'arrow',
  'custom-shape',
];

function roundCoord(val) {
  return Math.round(val * 100) / 100;
}

function buildStarburstTemplate(points = 12, innerRatio = 0.72) {
  const cmds = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 46 : 46 * innerRatio;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = roundCoord(50 + r * Math.cos(a));
    const py = roundCoord(50 + r * Math.sin(a));
    cmds.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

function buildRegularPolyTemplate(sides = 6, radius = 45) {
  const cmds = [];
  for (let i = 0; i < sides; i++) {
    const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
    const px = roundCoord(50 + radius * Math.cos(a));
    const py = roundCoord(50 + radius * Math.sin(a));
    cmds.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

/**
 * Curated Custom Shape Presets normalized to a 0..100 × 0..100 coordinate space.
 * Uses only absolute M / L / C / Q / Z commands so paths scale cleanly AND
 * convert faithfully to editable anchor points.
 */
export const CUSTOM_SHAPE_PRESETS = [
  {
    id: 'heart',
    label: 'Heart',
    pathTemplate:
      'M 50 88 C 18 66 6 44 6 28 C 6 14 17 6 30 6 C 40 6 47 12 50 18 C 53 12 60 6 70 6 C 83 6 94 14 94 28 C 94 44 82 66 50 88 Z',
  },
  {
    id: 'speech-bubble',
    label: 'Speech Bubble',
    pathTemplate:
      'M 18 10 L 82 10 Q 94 10 94 22 L 94 64 Q 94 76 82 76 L 42 76 L 20 92 L 24 76 L 18 76 Q 6 76 6 64 L 6 22 Q 6 10 18 10 Z',
  },
  {
    id: 'burst',
    label: 'Burst Seal',
    pathTemplate: buildStarburstTemplate(12, 0.72),
  },
  {
    id: 'block-arrow',
    label: 'Block Arrow',
    pathTemplate:
      'M 6 34 L 56 34 L 56 14 L 94 50 L 56 86 L 56 66 L 6 66 Z',
  },
  {
    id: 'shield',
    label: 'Shield Badge',
    pathTemplate:
      'M 50 6 L 88 20 L 88 48 C 88 72 68 88 50 95 C 32 88 12 72 12 48 L 12 20 Z',
  },
  {
    id: 'lightning',
    label: 'Lightning Bolt',
    pathTemplate:
      'M 56 6 L 16 56 L 46 56 L 38 94 L 84 42 L 54 42 Z',
  },
  {
    id: 'crown',
    label: 'Crown',
    pathTemplate:
      'M 10 82 L 8 28 L 32 52 L 50 16 L 68 52 L 92 28 L 90 82 Z',
  },
  {
    id: 'cloud',
    label: 'Cloud',
    pathTemplate:
      'M 28 76 C 14 76 6 66 6 54 C 6 43 14 34 25 32 C 29 18 42 10 56 12 C 69 13 79 23 81 36 C 90 38 96 46 96 56 C 96 67 87 76 74 76 Z',
  },
  {
    id: 'checkmark',
    label: 'Checkmark',
    pathTemplate:
      'M 10 52 L 24 38 L 42 56 L 76 22 L 90 36 L 42 84 Z',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    pathTemplate:
      'M 50 4 L 94 50 L 50 96 L 6 50 Z',
  },
  {
    id: 'moon',
    label: 'Crescent Moon',
    pathTemplate:
      'M 64 10 C 38 14 20 34 20 58 C 20 76 34 90 54 90 C 68 90 80 82 86 70 C 76 74 64 72 56 64 C 46 54 46 36 56 22 C 58 18 61 13 64 10 Z',
  },
  {
    id: 'hexagon-badge',
    label: 'Hexagon Badge',
    pathTemplate: buildRegularPolyTemplate(6, 46),
  },
];

export function getCustomShapePreset(id) {
  return CUSTOM_SHAPE_PRESETS.find((item) => item.id === id) || CUSTOM_SHAPE_PRESETS[0];
}

/**
 * Scales an absolute normalized (0..100) SVG path string to (width × height) + offset.
 */
export function scaleNormalizedSvgPath(templatePath, width, height, offsetX = 0, offsetY = 0) {
  const safePath = templatePath || CUSTOM_SHAPE_PRESETS[0].pathTemplate;
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const sx = w / 100;
  const sy = h / 100;
  const tokens = safePath.match(/[MLCQZ]|-?\d+(?:\.\d+)?/gi) || [];
  const out = [];
  let i = 0;

  while (i < tokens.length) {
    const cmd = tokens[i];
    if (cmd === 'Z' || cmd === 'z') {
      out.push('Z');
      i += 1;
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      const x = roundCoord(offsetX + Number(tokens[i + 1] || 0) * sx);
      const y = roundCoord(offsetY + Number(tokens[i + 2] || 0) * sy);
      out.push(`${cmd} ${x} ${y}`);
      i += 3;
      continue;
    }
    if (cmd === 'Q') {
      const cx = roundCoord(offsetX + Number(tokens[i + 1] || 0) * sx);
      const cy = roundCoord(offsetY + Number(tokens[i + 2] || 0) * sy);
      const x = roundCoord(offsetX + Number(tokens[i + 3] || 0) * sx);
      const y = roundCoord(offsetY + Number(tokens[i + 4] || 0) * sy);
      out.push(`Q ${cx} ${cy} ${x} ${y}`);
      i += 5;
      continue;
    }
    if (cmd === 'C') {
      const c1x = roundCoord(offsetX + Number(tokens[i + 1] || 0) * sx);
      const c1y = roundCoord(offsetY + Number(tokens[i + 2] || 0) * sy);
      const c2x = roundCoord(offsetX + Number(tokens[i + 3] || 0) * sx);
      const c2y = roundCoord(offsetY + Number(tokens[i + 4] || 0) * sy);
      const x = roundCoord(offsetX + Number(tokens[i + 5] || 0) * sx);
      const y = roundCoord(offsetY + Number(tokens[i + 6] || 0) * sy);
      out.push(`C ${c1x} ${c1y} ${c2x} ${c2y} ${x} ${y}`);
      i += 7;
      continue;
    }
    i += 1;
  }

  return out.join(' ');
}

/**
 * Parses a normalized (0..100) M/L/C/Q/Z path string into editable Bezier anchor points
 * using vectorPathUtils convention: `cp1` (incoming handle) and `cp2` (outgoing handle).
 */
export function parseNormalizedSvgPathToVectorPoints(templatePath, width, height) {
  const safePath = templatePath || CUSTOM_SHAPE_PRESETS[0].pathTemplate;
  const w = Math.max(1, Number(width) || 100);
  const h = Math.max(1, Number(height) || 100);
  const sx = w / 100;
  const sy = h / 100;
  const tokens = safePath.match(/[MLCQZ]|-?\d+(?:\.\d+)?/gi) || [];
  const points = [];
  let i = 0;

  while (i < tokens.length) {
    const cmd = tokens[i];
    if (cmd === 'M' || cmd === 'L') {
      points.push({
        x: roundCoord(Number(tokens[i + 1] || 0) * sx),
        y: roundCoord(Number(tokens[i + 2] || 0) * sy),
        type: 'corner',
      });
      i += 3;
      continue;
    }
    if (cmd === 'C') {
      const prev = points[points.length - 1];
      const c1x = roundCoord(Number(tokens[i + 1] || 0) * sx);
      const c1y = roundCoord(Number(tokens[i + 2] || 0) * sy);
      const c2x = roundCoord(Number(tokens[i + 3] || 0) * sx);
      const c2y = roundCoord(Number(tokens[i + 4] || 0) * sy);
      const x = roundCoord(Number(tokens[i + 5] || 0) * sx);
      const y = roundCoord(Number(tokens[i + 6] || 0) * sy);
      if (prev) {
        prev.cp2 = { x: c1x, y: c1y };
        prev.type = 'smooth';
      }
      points.push({
        x,
        y,
        cp1: { x: c2x, y: c2y },
        type: 'smooth',
      });
      i += 7;
      continue;
    }
    if (cmd === 'Q') {
      const prev = points[points.length - 1];
      const qx = Number(tokens[i + 1] || 0) * sx;
      const qy = Number(tokens[i + 2] || 0) * sy;
      const x = Number(tokens[i + 3] || 0) * sx;
      const y = Number(tokens[i + 4] || 0) * sy;
      if (prev) {
        prev.cp2 = {
          x: roundCoord(prev.x + (2 / 3) * (qx - prev.x)),
          y: roundCoord(prev.y + (2 / 3) * (qy - prev.y)),
        };
        prev.type = 'smooth';
        points.push({
          x: roundCoord(x),
          y: roundCoord(y),
          cp1: {
            x: roundCoord(x + (2 / 3) * (qx - x)),
            y: roundCoord(y + (2 / 3) * (qy - y)),
          },
          type: 'smooth',
        });
      }
      i += 5;
      continue;
    }
    i += 1;
  }

  // Merge closing coincident point onto first anchor if Z returns cleanly to point 0
  if (points.length > 2) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1.5) {
      if (last.cp1) {
        first.cp1 = last.cp1;
        first.type = 'smooth';
      }
      points.pop();
    }
  }

  return points;
}

/**
 * Polygon geometry with configurable sides (>=3) and corner rounding radius.
 */
export function buildPolygonGeometry(
  width,
  height,
  sides = 6,
  cornerRadius = 0,
  offsetX = 0,
  offsetY = 0
) {
  const n = Math.max(3, Math.min(32, Math.round(Number(sides) || 6)));
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const cx = offsetX + w / 2;
  const cy = offsetY + h / 2;
  const rx = w / 2;
  const ry = h / 2;

  const vertices = Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n - Math.PI / 2;
    return {
      x: roundCoord(cx + rx * Math.cos(a)),
      y: roundCoord(cy + ry * Math.sin(a)),
    };
  });

  const pointsAttr = vertices.map((v) => `${v.x},${v.y}`).join(' ');
  const cr = Math.max(0, Number(cornerRadius) || 0);

  if (cr <= 0.1) {
    const pathData =
      vertices
        .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${v.x} ${v.y}`)
        .join(' ') + ' Z';
    return { vertices, pointsAttr, pathData };
  }

  const cmds = [];
  for (let i = 0; i < n; i++) {
    const curr = vertices[i];
    const prev = vertices[(i - 1 + n) % n];
    const next = vertices[(i + 1) % n];
    const dx1 = prev.x - curr.x;
    const dy1 = prev.y - curr.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const d = Math.min(cr, len1 * 0.45, len2 * 0.45);
    const startPt = {
      x: roundCoord(curr.x + (dx1 / len1) * d),
      y: roundCoord(curr.y + (dy1 / len1) * d),
    };
    const endPt = {
      x: roundCoord(curr.x + (dx2 / len2) * d),
      y: roundCoord(curr.y + (dy2 / len2) * d),
    };
    cmds.push(`${i === 0 ? 'M' : 'L'} ${startPt.x} ${startPt.y}`);
    cmds.push(`Q ${curr.x} ${curr.y} ${endPt.x} ${endPt.y}`);
  }
  cmds.push('Z');

  return { vertices, pointsAttr, pathData: cmds.join(' ') };
}

/**
 * Star geometry with configurable point count, inner radius %, and outer radius %.
 */
export function buildStarGeometry(
  width,
  height,
  starPoints = 5,
  innerRadiusVal = 45,
  outerRadiusVal = 100,
  offsetX = 0,
  offsetY = 0
) {
  const n = Math.max(3, Math.min(32, Math.round(Number(starPoints) || 5)));
  const rawInner = Number(innerRadiusVal);
  const innerRatio = Number.isFinite(rawInner)
    ? Math.min(0.95, Math.max(0.1, rawInner > 1 ? rawInner / 100 : rawInner))
    : 0.45;
  const rawOuter = Number(outerRadiusVal);
  const outerRatio = Number.isFinite(rawOuter)
    ? Math.min(1, Math.max(0.4, rawOuter > 1 ? rawOuter / 100 : rawOuter))
    : 1;

  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const cx = offsetX + w / 2;
  const cy = offsetY + h / 2;
  const rx = (w / 2) * outerRatio;
  const ry = (h / 2) * outerRatio;
  const irx = rx * innerRatio;
  const iry = ry * innerRatio;

  const vertices = Array.from({ length: n * 2 }, (_, i) => {
    const isOuter = i % 2 === 0;
    const a = (i * Math.PI) / n - Math.PI / 2;
    return {
      x: roundCoord(cx + (isOuter ? rx : irx) * Math.cos(a)),
      y: roundCoord(cy + (isOuter ? ry : iry) * Math.sin(a)),
    };
  });

  const pointsAttr = vertices.map((v) => `${v.x},${v.y}`).join(' ');
  const pathData =
    vertices
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${v.x} ${v.y}`)
      .join(' ') + ' Z';

  return { vertices, pointsAttr, pathData };
}

/**
 * Maps canvas drag start/end coordinates into a padded bounding box + normalized [0..1] endpoints.
 * Ensures strictly horizontal/vertical lines keep a comfortable hit box while storing exact endpoints.
 */
export function computeLineBoxAndEndpoints(startX, startY, endX, endY, minBoxDim = 24) {
  const rawW = Math.abs(endX - startX);
  const rawH = Math.abs(endY - startY);
  const width = Math.max(minBoxDim, rawW);
  const height = Math.max(minBoxDim, rawH);

  const left =
    rawW >= minBoxDim
      ? Math.min(startX, endX)
      : Math.min(startX, endX) - (minBoxDim - rawW) / 2;
  const top =
    rawH >= minBoxDim
      ? Math.min(startY, endY)
      : Math.min(startY, endY) - (minBoxDim - rawH) / 2;

  const roundedLeft = Math.round(left);
  const roundedTop = Math.round(top);
  const roundedW = Math.round(width);
  const roundedH = Math.round(height);

  return {
    left: roundedLeft,
    top: roundedTop,
    width: roundedW,
    height: roundedH,
    lineX1: (startX - roundedLeft) / Math.max(1, roundedW),
    lineY1: (startY - roundedTop) / Math.max(1, roundedH),
    lineX2: (endX - roundedLeft) / Math.max(1, roundedW),
    lineY2: (endY - roundedTop) / Math.max(1, roundedH),
    length: Math.hypot(endX - startX, endY - startY),
  };
}

/**
 * Resolves local bounding-box endpoints (0..w, 0..h) for Line and Arrow layers,
 * falling back cleanly to horizontal centerline when legacy layers omit lineX1..lineY2.
 */
export function getLineEndpointsInLayer(layer, overrideW, overrideH, offsetX = 0, offsetY = 0) {
  const w = Math.max(1, Number(overrideW ?? layer?.width) || 1);
  const h = Math.max(1, Number(overrideH ?? layer?.height) || 1);
  const hasEndpoints =
    typeof layer?.lineX1 === 'number' &&
    typeof layer?.lineY1 === 'number' &&
    typeof layer?.lineX2 === 'number' &&
    typeof layer?.lineY2 === 'number';

  if (!hasEndpoints) {
    return {
      x1: offsetX,
      y1: roundCoord(offsetY + h / 2),
      x2: roundCoord(offsetX + w),
      y2: roundCoord(offsetY + h / 2),
    };
  }

  return {
    x1: roundCoord(offsetX + layer.lineX1 * w),
    y1: roundCoord(offsetY + layer.lineY1 * h),
    x2: roundCoord(offsetX + layer.lineX2 * w),
    y2: roundCoord(offsetY + layer.lineY2 * h),
  };
}

/**
 * Arrow geometry at arbitrary angle with start/end arrowhead support and automatic
 * proportional head scaling when resizing the bounding box.
 */
export function buildArrowGeometry(layer, overrideW, overrideH, offsetX = 0, offsetY = 0) {
  const { x1, y1, x2, y2 } = getLineEndpointsInLayer(layer, overrideW, overrideH, offsetX, offsetY);
  const strokeWidth = Math.max(1, Number(layer?.strokeWidth) || 3);
  const arrowEnd = layer?.arrowEnd !== false;
  const arrowStart = Boolean(layer?.arrowStart);

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);

  if (len < 1) {
    return {
      x1,
      y1,
      x2,
      y2,
      shaftX1: x1,
      shaftY1: y1,
      shaftX2: x2,
      shaftY2: y2,
      startHeadPoints: null,
      endHeadPoints: null,
      length: 0,
    };
  }

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const baseHead = Number(layer?.arrowHeadSize) > 0
    ? Number(layer.arrowHeadSize)
    : Math.max(12, strokeWidth * 3.5);
  const baseLen = Number(layer?.baseArrowLength) > 0 ? Number(layer.baseArrowLength) : 0;
  const sizeScale = baseLen > 0 ? Math.min(3.5, Math.max(0.35, len / baseLen)) : 1;

  const maxHead = len * (arrowStart && arrowEnd ? 0.36 : 0.7);
  const headLen = Math.max(4, Math.min(baseHead * sizeScale, maxHead));
  const headHalfW = Math.max(strokeWidth * 0.9, headLen * 0.56);

  const buildHeadTriangle = (tipX, tipY, dirX, dirY) => {
    const baseCx = tipX - dirX * headLen;
    const baseCy = tipY - dirY * headLen;
    const pLeft = {
      x: roundCoord(baseCx + nx * headHalfW),
      y: roundCoord(baseCy + ny * headHalfW),
    };
    const pRight = {
      x: roundCoord(baseCx - nx * headHalfW),
      y: roundCoord(baseCy - ny * headHalfW),
    };
    return [
      { x: roundCoord(tipX), y: roundCoord(tipY) },
      pLeft,
      pRight,
    ];
  };

  const endHeadPoints = arrowEnd ? buildHeadTriangle(x2, y2, ux, uy) : null;
  const startHeadPoints = arrowStart ? buildHeadTriangle(x1, y1, -ux, -uy) : null;

  const shaftStartInset = arrowStart ? headLen * 0.72 : 0;
  const shaftEndInset = arrowEnd ? headLen * 0.72 : 0;

  return {
    x1,
    y1,
    x2,
    y2,
    shaftX1: roundCoord(x1 + ux * shaftStartInset),
    shaftY1: roundCoord(y1 + uy * shaftStartInset),
    shaftX2: roundCoord(x2 - ux * shaftEndInset),
    shaftY2: roundCoord(y2 - uy * shaftEndInset),
    startHeadPoints,
    endHeadPoints,
    startHeadAttr: startHeadPoints
      ? startHeadPoints.map((p) => `${p.x},${p.y}`).join(' ')
      : null,
    endHeadAttr: endHeadPoints
      ? endHeadPoints.map((p) => `${p.x},${p.y}`).join(' ')
      : null,
    length: len,
  };
}

/**
 * Draws Polygon, Star, Line, Arrow, or Custom Shape on Canvas2D (shared by Export & PSD renderers).
 * Returns true if handled, false if caller should fall through to standard primitives.
 */
export function drawExtendedShapeOnCanvas2D(
  ctx,
  layer,
  x,
  y,
  w,
  h,
  effectiveFill,
  strokeColor,
  strokeWidth
) {
  const shapeType = layer?.shapeType;
  const sw = Number(strokeWidth) || 0;

  if (shapeType === 'polygon') {
    const { pathData } = buildPolygonGeometry(
      w,
      h,
      layer.sides ?? layer.polygonSides ?? 6,
      layer.cornerRadius ?? 0,
      x,
      y
    );
    const p = new Path2D(pathData);
    if (effectiveFill && effectiveFill !== 'transparent') {
      ctx.fillStyle = effectiveFill;
      ctx.fill(p);
    }
    if (sw > 0 && strokeColor && strokeColor !== 'transparent') {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = sw;
      ctx.lineJoin = 'round';
      ctx.stroke(p);
    }
    return true;
  }

  if (shapeType === 'star') {
    const { pathData } = buildStarGeometry(
      w,
      h,
      layer.starPoints ?? 5,
      layer.innerRadius ?? 45,
      layer.outerRadius ?? 100,
      x,
      y
    );
    const p = new Path2D(pathData);
    if (effectiveFill && effectiveFill !== 'transparent') {
      ctx.fillStyle = effectiveFill;
      ctx.fill(p);
    }
    if (sw > 0 && strokeColor && strokeColor !== 'transparent') {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = sw;
      ctx.lineJoin = 'round';
      ctx.stroke(p);
    }
    return true;
  }

  if (shapeType === 'line') {
    const { x1, y1, x2, y2 } = getLineEndpointsInLayer(layer, w, h, x, y);
    const lineColor = strokeColor && strokeColor !== 'transparent'
      ? strokeColor
      : (effectiveFill && effectiveFill !== 'transparent' ? effectiveFill : '#ffffff');
    const lineW = Math.max(1, sw || 3);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.stroke();
    return true;
  }

  if (shapeType === 'arrow') {
    const geom = buildArrowGeometry(layer, w, h, x, y);
    const arrowColor = strokeColor && strokeColor !== 'transparent'
      ? strokeColor
      : (effectiveFill && effectiveFill !== 'transparent' ? effectiveFill : '#ffffff');
    const lineW = Math.max(1, sw || 3);

    if (geom.length >= 1) {
      ctx.beginPath();
      ctx.moveTo(geom.shaftX1, geom.shaftY1);
      ctx.lineTo(geom.shaftX2, geom.shaftY2);
      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = lineW;
      ctx.lineCap = 'round';
      ctx.stroke();

      const fillTri = (pts) => {
        if (!pts || pts.length < 3) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[2].x, pts[2].y);
        ctx.closePath();
        ctx.fillStyle = arrowColor;
        ctx.fill();
      };
      fillTri(geom.startHeadPoints);
      fillTri(geom.endHeadPoints);
    }
    return true;
  }

  if (shapeType === 'custom-shape') {
    const template =
      layer.customPathTemplate || getCustomShapePreset(layer.customShapeId).pathTemplate;
    const d = scaleNormalizedSvgPath(template, w, h, x, y);
    const p = new Path2D(d);
    if (effectiveFill && effectiveFill !== 'transparent') {
      ctx.fillStyle = effectiveFill;
      ctx.fill(p);
    }
    if (sw > 0 && strokeColor && strokeColor !== 'transparent') {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = sw;
      ctx.lineJoin = 'round';
      ctx.stroke(p);
    }
    return true;
  }

  return false;
}

const SHAPE_BASE_NAME_MAP = {
  rect: 'Rectangle',
  'rounded-rect': 'Rounded Rectangle',
  circle: 'Ellipse',
  ellipse: 'Ellipse',
  triangle: 'Triangle',
  polygon: 'Polygon',
  star: 'Star',
  line: 'Line',
  arrow: 'Arrow',
  diamond: 'Diamond',
  'speech-bubble': 'Speech Bubble',
  'custom-path': 'Vector Shape',
  'custom-shape': 'Custom Shape',
  'svg-asset': 'Vector Asset',
};

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Resolves a human-readable base name for any vector shape or vector asset.
 */
export function getShapeBaseName(shapeType, customShapeIdOrLabel = null) {
  if (shapeType === 'custom-shape') {
    const preset = getCustomShapePreset(customShapeIdOrLabel);
    return preset?.label || 'Custom Shape';
  }
  if (customShapeIdOrLabel && typeof customShapeIdOrLabel === 'string') {
    const cleaned = customShapeIdOrLabel.trim();
    if (cleaned && cleaned.toLowerCase() !== 'shape') {
      return cleaned;
    }
  }
  return SHAPE_BASE_NAME_MAP[shapeType] || 'Custom Shape';
}

/**
 * Generates the next sequential layer name for `baseName` (e.g., "Rectangle 1", "Rectangle 2"),
 * respecting both existing numbered layers and unnumbered exact base matches.
 */
export function generateNextLayerName(baseName, existingLayers = []) {
  const stem = String(baseName || 'Layer').trim() || 'Layer';
  const pattern = new RegExp(`^${escapeRegExp(stem)}(?:\\s+(\\d+))?$`, 'i');
  let maxNum = 0;
  for (const layer of existingLayers || []) {
    const rawName = (layer?.name || '').trim();
    const match = rawName.match(pattern);
    if (match) {
      const n = match[1] ? parseInt(match[1], 10) : 1;
      if (n > maxNum) maxNum = n;
    }
  }
  return `${stem} ${maxNum + 1}`;
}

/**
 * Generates an automatic descriptive sequential shape layer name.
 */
export function generateNextShapeLayerName(
  shapeType,
  existingLayers = [],
  customShapeIdOrLabel = null
) {
  const baseName = getShapeBaseName(shapeType, customShapeIdOrLabel);
  return generateNextLayerName(baseName, existingLayers);
}

/**
 * Generates a unique copy name ("Star 1 copy", "Star 1 copy 2", ...) while preserving
 * user-renamed stems cleanly.
 */
export function generateDuplicateLayerName(sourceName, existingLayers = []) {
  const raw = String(sourceName || 'Layer').trim() || 'Layer';
  const stem =
    raw.replace(/(?:\s+copy(?:\s+\d+)?|\s*\(Copy(?:\s+\d+)?\))+$/i, '').trim() || raw;
  const existingSet = new Set(
    (existingLayers || []).map((l) => String(l?.name || '').trim().toLowerCase())
  );

  const firstCandidate = `${stem} copy`;
  if (!existingSet.has(firstCandidate.toLowerCase())) {
    return firstCandidate;
  }

  let idx = 2;
  while (existingSet.has(`${stem} copy ${idx}`.toLowerCase())) {
    idx += 1;
  }
  return `${stem} copy ${idx}`;
}

/**
 * Returns true if a shape layer name was auto-generated rather than manually customized.
 */
export function isAutoShapeName(name) {
  if (!name) return true;
  const trimmed = String(name).trim();
  if (/^Shape(\s+\d+)?$/i.test(trimmed)) return true;
  const stems = [
    ...Object.values(SHAPE_BASE_NAME_MAP),
    'Circle',
    'Rounded Rect',
    ...CUSTOM_SHAPE_PRESETS.map((p) => p.label),
  ];
  return stems.some((stem) =>
    new RegExp(`^${escapeRegExp(stem)}(?:\\s+Layer)?(?:\\s+\\d+)?$`, 'i').test(trimmed)
  );
}
