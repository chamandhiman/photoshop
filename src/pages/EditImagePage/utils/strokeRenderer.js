import {
  buildPolygonGeometry,
  buildStarGeometry,
  buildArrowGeometry,
  getCustomShapePreset,
  scaleNormalizedSvgPath,
} from './shapeGeometry.js';
import { getLayerCornerRadii, getRoundedRectPath } from './transformMatrix.js';

export const STROKE_TYPE_OPTIONS = [
  { id: 'solid', label: 'Solid' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'dotted', label: 'Dotted' },
  { id: 'dash-dot', label: 'Dash-Dot' },
  { id: 'double', label: 'Double' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'pattern', label: 'Pattern' },
  { id: 'custom-dash', label: 'Custom Dash' },
];

export const STROKE_PATTERN_OPTIONS = [
  { id: 'dots', label: 'Polka Dots' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'diagonal', label: 'Diagonal Hatch' },
  { id: 'grid', label: 'Grid' },
  { id: 'checkerboard', label: 'Checkerboard' },
];

export const DEFAULT_STROKE_GRADIENT = {
  type: 'linear',
  angle: 90,
  stops: [
    { offset: 0, color: '#8b5cf6' },
    { offset: 100, color: '#ec4899' },
  ],
};

export const DEFAULT_STROKE_PATTERN = {
  pattern: 'dots',
  scale: 100,
  rotation: 0,
  spacing: 2,
  opacity: 100,
  align: 'center',
};

export function resolveStrokeConfig(shape = {}) {
  const sw = Math.max(0, Math.min(500, Number(shape.strokeWidth ?? 0) || 0));
  const type = shape.strokeType || 'solid';
  const color = shape.strokeColor || '#ffffff';
  const opacity = Math.max(0, Math.min(100, Number(shape.strokeOpacity ?? 100))) / 100;
  const align = shape.strokeAlign || 'center';
  const linejoin = shape.strokeLinejoin || 'round';
  const rawCap = shape.strokeLinecap || (type === 'dotted' ? 'round' : 'butt');
  const linecap = type === 'dotted' && shape.strokeDottedRound !== false ? 'round' : rawCap;

  const hasExplicitDash = shape.strokeDashLength != null && Number(shape.strokeDashLength) > 0;
  const hasExplicitGap = shape.strokeGapLength != null && Number(shape.strokeGapLength) > 0;
  const dashLen = hasExplicitDash
    ? Math.max(0.5, Number(shape.strokeDashLength))
    : Math.max(8, sw * 2.4 || 12);
  const gapLen = hasExplicitGap
    ? Math.max(0.5, Number(shape.strokeGapLength))
    : Math.max(6, sw * 1.8 || 10);
  const dashOffset = Number(shape.strokeDashOffset ?? 0) || 0;

  // Round/square caps extend sw/2 beyond each dash endpoint (sw total);
  // ensure minimum gap clearance so dots and dashes never merge into a solid line.
  const capExtra = linecap === 'round' || linecap === 'square' ? sw : 0;

  let dashArray = null;
  if (type === 'dashed') {
    const safeDash = hasExplicitDash ? dashLen : Math.max(dashLen, sw * 1.4);
    const safeGap = Math.max(gapLen, capExtra + Math.max(5, sw * 0.8));
    dashArray = [safeDash, safeGap];
  } else if (type === 'dotted') {
    const dotLen = linecap === 'round' ? 0.1 : Math.max(1, sw || 2);
    const safeGap = Math.max(gapLen, capExtra + Math.max(4, sw * 0.85));
    dashArray = [dotLen, safeGap];
  } else if (type === 'dash-dot') {
    const safeDash = hasExplicitDash ? dashLen : Math.max(dashLen, sw * 1.4);
    const dotLen = linecap === 'round' ? 0.1 : Math.max(1, sw * 0.5 || 1.5);
    const safeGap = Math.max(gapLen, capExtra + Math.max(5, sw * 0.75));
    dashArray = [safeDash, safeGap, dotLen, safeGap];
  } else if (type === 'custom-dash') {
    const parsed = String(shape.strokeCustomDash || '10, 4, 2, 4')
      .split(/[\s,]+/)
      .map((n) => parseFloat(n))
      .filter((n) => Number.isFinite(n) && n >= 0);
    dashArray = parsed.length >= 2 ? parsed : [dashLen, gapLen];
  }

  const grad = {
    ...DEFAULT_STROKE_GRADIENT,
    ...(shape.strokeGradient || {}),
    stops:
      Array.isArray(shape.strokeGradient?.stops) && shape.strokeGradient.stops.length >= 2
        ? shape.strokeGradient.stops
        : DEFAULT_STROKE_GRADIENT.stops,
  };

  const pat = {
    ...DEFAULT_STROKE_PATTERN,
    ...(shape.strokePattern || {}),
  };

  const enabled =
    sw > 0 &&
    (type === 'gradient' ||
      type === 'pattern' ||
      (color && color !== 'transparent' && color !== 'none'));

  return {
    enabled,
    width: sw,
    type,
    color,
    opacity,
    align,
    linecap,
    linejoin,
    dashArray,
    dashOffset,
    dashLen,
    gapLen,
    gradient: grad,
    pattern: pat,
  };
}

function getPatternTileCanvas(patternType, scale, color, spacing, opacity) {
  const base = Math.max(6, Math.round((14 + Number(spacing || 0)) * (Math.max(20, scale) / 100)));
  const half = base / 2;
  const c = document.createElement('canvas');
  c.width = base;
  c.height = base;
  const ctx = c.getContext('2d');
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity));
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  switch (patternType) {
    case 'stripes':
      ctx.fillRect(0, 0, Math.max(1, half * 0.65), base);
      break;
    case 'diagonal':
      ctx.lineWidth = Math.max(1, base * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, base);
      ctx.lineTo(base, 0);
      ctx.moveTo(-half, half);
      ctx.lineTo(half, -half);
      ctx.moveTo(half, base + half);
      ctx.lineTo(base + half, half);
      ctx.stroke();
      break;
    case 'grid':
      ctx.lineWidth = Math.max(1, base * 0.12);
      ctx.strokeRect(0.5, 0.5, base - 1, base - 1);
      break;
    case 'checkerboard':
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);
      break;
    case 'dots':
    default:
      ctx.beginPath();
      ctx.arc(half, half, Math.max(1.5, half * 0.42), 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  return c;
}

export function buildShapePathD(shape, w, h) {
  const st = shape?.shapeType || 'rect';
  if (st === 'rect' || st === 'rounded-rect') {
    const radii = getLayerCornerRadii(shape);
    if (radii.tl > 0 || radii.tr > 0 || radii.br > 0 || radii.bl > 0) {
      return getRoundedRectPath(w, h, radii);
    }
    return `M 0 0 H ${w} V ${h} H 0 Z`;
  }
  if (st === 'circle') {
    const r = Math.max(1, Math.min(w, h) / 2);
    const cx = w / 2;
    const cy = h / 2;
    return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
  }
  if (st === 'ellipse') {
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h / 2);
    return `M 0 ${ry} A ${rx} ${ry} 0 1 0 ${w} ${ry} A ${rx} ${ry} 0 1 0 0 ${ry} Z`;
  }
  if (st === 'triangle') {
    return `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`;
  }
  if (st === 'diamond') {
    return `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`;
  }
  if (st === 'polygon') {
    return buildPolygonGeometry(
      w,
      h,
      shape.sides ?? shape.polygonSides ?? 6,
      shape.cornerRadius ?? 0,
      0,
      0
    ).pathData;
  }
  if (st === 'star') {
    return buildStarGeometry(
      w,
      h,
      shape.starPoints ?? shape.pointsCount ?? 5,
      shape.innerRadius ?? 45,
      shape.outerRadius ?? 100,
      0,
      0
    ).pathData;
  }
  if (st === 'arrow') {
    return buildArrowGeometry(shape, w, h, 0, 0).pathData;
  }
  if (st === 'speech-bubble') {
    const r = Math.min(12, w * 0.12, h * 0.12);
    const bodyH = h * 0.8;
    return `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${bodyH - r} A ${r} ${r} 0 0 1 ${w - r} ${bodyH} H ${w * 0.4} L ${w * 0.2} ${h} V ${bodyH} H ${r} A ${r} ${r} 0 0 1 0 ${bodyH - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
  }
  if (st === 'custom-shape') {
    const template = shape.customPathTemplate || getCustomShapePreset(shape.customShapeId).pathTemplate;
    return scaleNormalizedSvgPath(template, w, h, 0, 0);
  }
  if (st === 'custom-path' && shape.pathData) {
    return shape.pathData;
  }
  return `M 0 0 H ${w} V ${h} H 0 Z`;
}

/**
 * Draws fill + advanced stroke (including inside/center/outside alignment,
 * solid/dashed/dotted/dash-dot/double/gradient/pattern/custom-dash) onto Canvas 2D.
 */
export function drawAdvancedShapeStrokeCanvas2D(ctx, shape, x, y, w, h, path2d, effectiveFill) {
  const cfg = resolveStrokeConfig(shape);
  const fillRule = shape.fillRule || 'nonzero';
  const hasFill = Boolean(effectiveFill && effectiveFill !== 'transparent' && effectiveFill !== 'none');

  const resolveCanvasStrokeStyle = (targetCtx) => {
    if (cfg.type === 'gradient') {
      const stops = [...cfg.gradient.stops].sort((a, b) => a.offset - b.offset);
      let grad;
      if (cfg.gradient.type === 'radial') {
        grad = targetCtx.createRadialGradient(
          w / 2,
          h / 2,
          0,
          w / 2,
          h / 2,
          Math.max(w, h) / 2
        );
      } else {
        const rad = ((cfg.gradient.angle ?? 90) * Math.PI) / 180;
        const dx = Math.cos(rad) * (w / 2);
        const dy = Math.sin(rad) * (h / 2);
        grad = targetCtx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
      }
      stops.forEach((s) => {
        grad.addColorStop(Math.max(0, Math.min(1, (s.offset ?? 0) / 100)), s.color || '#ffffff');
      });
      return grad;
    }
    if (cfg.type === 'pattern') {
      const tile = getPatternTileCanvas(
        cfg.pattern.pattern,
        cfg.pattern.scale,
        cfg.color,
        cfg.pattern.spacing,
        (cfg.pattern.opacity ?? 100) / 100
      );
      const pat = targetCtx.createPattern(tile, 'repeat');
      if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') {
        const mat = new DOMMatrix();
        if (cfg.pattern.rotation) mat.rotateSelf(cfg.pattern.rotation);
        pat.setTransform(mat);
      }
      return pat || cfg.color;
    }
    return cfg.color;
  };

  const strokePathOnce = (targetCtx, lw) => {
    targetCtx.save();
    targetCtx.globalAlpha *= cfg.opacity;
    targetCtx.strokeStyle = resolveCanvasStrokeStyle(targetCtx);
    targetCtx.lineWidth = lw;
    targetCtx.lineCap = cfg.linecap;
    targetCtx.lineJoin = cfg.linejoin;
    targetCtx.setLineDash(cfg.dashArray || []);
    targetCtx.lineDashOffset = cfg.dashOffset || 0;
    targetCtx.stroke(path2d);
    if (cfg.type === 'double' && lw > 2) {
      targetCtx.globalCompositeOperation = 'destination-out';
      targetCtx.lineWidth = lw * 0.42;
      targetCtx.stroke(path2d);
    }
    targetCtx.restore();
  };

  ctx.save();
  if (x !== 0 || y !== 0) ctx.translate(x, y);
  if (shape.shapeType === 'custom-path' && shape.pathWidth > 0 && shape.pathHeight > 0) {
    const sx = w / shape.pathWidth;
    const sy = h / shape.pathHeight;
    if (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4) {
      ctx.scale(sx, sy);
    }
  }

  if (cfg.enabled && cfg.align === 'outside' && shape.closed !== false) {
    // Render outside-only stroke via offscreen scratch so transparent fills stay hollow
    const pad = Math.ceil(cfg.width + 4);
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.ceil(w + pad * 2));
    off.height = Math.max(1, Math.ceil(h + pad * 2));
    const oCtx = off.getContext('2d');
    oCtx.translate(pad, pad);
    strokePathOnce(oCtx, cfg.width * 2);
    oCtx.globalCompositeOperation = 'destination-out';
    oCtx.fillStyle = '#000000';
    oCtx.fill(path2d, fillRule);
    ctx.drawImage(off, -pad, -pad);
  }

  if (hasFill) {
    ctx.fillStyle = effectiveFill;
    ctx.fill(path2d, fillRule);
  }

  if (cfg.enabled && (cfg.align === 'center' || shape.closed === false)) {
    strokePathOnce(ctx, cfg.width);
  } else if (cfg.enabled && cfg.align === 'inside' && shape.closed !== false) {
    ctx.save();
    ctx.clip(path2d, fillRule);
    strokePathOnce(ctx, cfg.width * 2);
    ctx.restore();
  }

  ctx.restore();
}

function escapeXmlAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Generates a pure vector SVG document string preserving shapes, paths, fills,
 * and all advanced stroke types (Solid, Dashed, Dotted, Dash-Dot, Double, Gradient, Pattern, Custom).
 */
export function buildDocumentSvgString(layers = [], width = 800, height = 600, canvasBgOption = 'white', canvasCustomColor = '#ffffff') {
  const defs = [];
  const body = [];

  if (canvasBgOption === 'white') {
    body.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff" />`);
  } else if (canvasBgOption === 'black') {
    body.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="#000000" />`);
  } else if ((canvasBgOption === 'custom' || canvasBgOption === 'color') && canvasCustomColor) {
    body.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXmlAttr(canvasCustomColor)}" />`);
  }

  for (const layer of layers) {
    if (!layer || layer.hidden || layer.visible === false) continue;
    if (layer.type !== 'shape') continue;

    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = Math.max(1, layer.width || 1);
    const h = Math.max(1, layer.height || 1);
    const rot = layer.rotation || 0;
    const op = Math.max(0, Math.min(1, (layer.opacity ?? 100) / 100));
    const fill =
      layer.fillColor === 'transparent' || layer.fillColor === 'none'
        ? 'none'
        : layer.fillColor || '#ffffff';

    const cfg = resolveStrokeConfig(layer);
    const safeId = escapeXmlAttr(layer.id || `shape_${Math.random().toString(36).slice(2, 8)}`);
    let strokePaint = cfg.color;

    if (cfg.enabled && cfg.type === 'gradient') {
      const gradId = `svg-stroke-grad-${safeId}`;
      const stopsXml = [...cfg.gradient.stops]
        .sort((a, b) => a.offset - b.offset)
        .map(
          (s) =>
            `<stop offset="${s.offset}%" stop-color="${escapeXmlAttr(s.color || '#ffffff')}" />`
        )
        .join('');
      if (cfg.gradient.type === 'radial') {
        defs.push(`<radialGradient id="${gradId}" cx="50%" cy="50%" r="50%">${stopsXml}</radialGradient>`);
      } else {
        const rad = ((cfg.gradient.angle ?? 90) * Math.PI) / 180;
        const x1 = Math.round(50 - Math.cos(rad) * 50);
        const y1 = Math.round(50 - Math.sin(rad) * 50);
        const x2 = Math.round(50 + Math.cos(rad) * 50);
        const y2 = Math.round(50 + Math.sin(rad) * 50);
        defs.push(`<linearGradient id="${gradId}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopsXml}</linearGradient>`);
      }
      strokePaint = `url(#${gradId})`;
    } else if (cfg.enabled && cfg.type === 'pattern') {
      const patId = `svg-stroke-pat-${safeId}`;
      const size = Math.max(6, Math.round((14 + (cfg.pattern.spacing || 0)) * (Math.max(20, cfg.pattern.scale || 100) / 100)));
      const half = size / 2;
      const pColor = escapeXmlAttr(cfg.color);
      const pOp = Math.max(0.05, Math.min(1, (cfg.pattern.opacity ?? 100) / 100));
      let patInner = `<circle cx="${half}" cy="${half}" r="${Math.max(1.5, half * 0.42)}" fill="${pColor}" fill-opacity="${pOp}" />`;
      if (cfg.pattern.pattern === 'stripes') {
        patInner = `<rect x="0" y="0" width="${Math.max(1, half * 0.65)}" height="${size}" fill="${pColor}" fill-opacity="${pOp}" />`;
      } else if (cfg.pattern.pattern === 'diagonal') {
        patInner = `<path d="M0 ${size} L${size} 0" stroke="${pColor}" stroke-width="${Math.max(1, size * 0.14)}" stroke-opacity="${pOp}" />`;
      } else if (cfg.pattern.pattern === 'grid') {
        patInner = `<rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" fill="none" stroke="${pColor}" stroke-width="1" stroke-opacity="${pOp}" />`;
      } else if (cfg.pattern.pattern === 'checkerboard') {
        patInner = `<rect width="${half}" height="${half}" fill="${pColor}" fill-opacity="${pOp}" /><rect x="${half}" y="${half}" width="${half}" height="${half}" fill="${pColor}" fill-opacity="${pOp}" />`;
      }
      const rotAttr = cfg.pattern.rotation ? ` patternTransform="rotate(${cfg.pattern.rotation})"` : '';
      defs.push(`<pattern id="${patId}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"${rotAttr}>${patInner}</pattern>`);
      strokePaint = `url(#${patId})`;
    }

    const d = buildShapePathD(layer, w, h);
    const scaleAttr =
      layer.shapeType === 'custom-path' && layer.pathWidth > 0 && layer.pathHeight > 0
        ? ` scale(${w / layer.pathWidth}, ${h / layer.pathHeight})`
        : '';
    const rotAttr = rot ? ` rotate(${rot} ${w / 2} ${h / 2})` : '';
    const fillRuleAttr = layer.fillRule ? ` fill-rule="${layer.fillRule}"` : '';
    const dashAttr = cfg.dashArray ? ` stroke-dasharray="${cfg.dashArray.join(' ')}" stroke-dashoffset="${cfg.dashOffset}"` : '';
    const strokeAttrs = cfg.enabled
      ? ` stroke="${strokePaint}" stroke-width="${cfg.width}" stroke-opacity="${cfg.opacity}" stroke-linecap="${cfg.linecap}" stroke-linejoin="${cfg.linejoin}"${dashAttr}`
      : ` stroke="none"`;

    body.push(
      `<g transform="translate(${x}, ${y})${rotAttr}" opacity="${op}">` +
        `<path d="${escapeXmlAttr(d)}"${scaleAttr ? ` transform="${scaleAttr.trim()}"` : ''} fill="${escapeXmlAttr(fill)}"${fillRuleAttr}${strokeAttrs} />` +
      `</g>`
    );
  }

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    (defs.length ? `  <defs>\n    ${defs.join('\n    ')}\n  </defs>\n` : '') +
    `  ${body.join('\n  ')}\n` +
    `</svg>\n`
  );
}
