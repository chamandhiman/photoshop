import {
  buildPolygonGeometry,
  buildStarGeometry,
  getLineEndpointsInLayer,
} from './shapeGeometry.js';
import { samplePolygonFromPoints, isPointInPolygon } from './vectorPathUtils.js';

/**
 * Solve 1D cubic Bezier extrema for segment (p0, c1, c2, p1) in t in [0, 1].
 */
function getCubicExtrema1D(p0, c1, c2, p1) {
  let min = Math.min(p0, p1);
  let max = Math.max(p0, p1);

  const a = -p0 + 3 * c1 - 3 * c2 + p1;
  const b = 2 * (p0 - 2 * c1 + c2);
  const c = c1 - p0;

  const evalT = (t) => {
    if (t <= 0 || t >= 1) return;
    const mt = 1 - t;
    const val = mt * mt * mt * p0 + 3 * mt * mt * t * c1 + 3 * mt * t * t * c2 + t * t * t * p1;
    if (val < min) min = val;
    if (val > max) max = val;
  };

  if (Math.abs(a) < 1e-8) {
    if (Math.abs(b) > 1e-8) {
      evalT(-c / b);
    }
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      evalT((-b + sq) / (2 * a));
      evalT((-b - sq) / (2 * a));
    }
  }
  return [min, max];
}

/**
 * Parse an SVG path `d` string (M/L/H/V/C/Q/Z) into a tight { minX, minY, maxX, maxY } box.
 */
export function getSvgPathDataBounds(d) {
  if (!d || typeof d !== 'string') return null;
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens || tokens.length === 0) return null;

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expandPt = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  const nextNum = () => {
    const v = parseFloat(tokens[i++]);
    return Number.isFinite(v) ? v : 0;
  };
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        cx = sx;
        cy = sy;
        continue;
      }
    }
    const rel = cmd === cmd.toLowerCase();
    const op = cmd.toUpperCase();
    if (!isNum()) break;

    if (op === 'M' || op === 'L' || op === 'T') {
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      expandPt(x, y);
      cx = x;
      cy = y;
      if (op === 'M') {
        sx = x;
        sy = y;
        cmd = rel ? 'l' : 'L';
      }
    } else if (op === 'H') {
      const x = nextNum() + (rel ? cx : 0);
      expandPt(x, cy);
      cx = x;
    } else if (op === 'V') {
      const y = nextNum() + (rel ? cy : 0);
      expandPt(cx, y);
      cy = y;
    } else if (op === 'C') {
      const x1 = nextNum() + (rel ? cx : 0);
      const y1 = nextNum() + (rel ? cy : 0);
      const x2 = nextNum() + (rel ? cx : 0);
      const y2 = nextNum() + (rel ? cy : 0);
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      const [bx0, bx1] = getCubicExtrema1D(cx, x1, x2, x);
      const [by0, by1] = getCubicExtrema1D(cy, y1, y2, y);
      expandPt(bx0, by0);
      expandPt(bx1, by1);
      cx = x;
      cy = y;
    } else if (op === 'S' || op === 'Q') {
      const x1 = nextNum() + (rel ? cx : 0);
      const y1 = nextNum() + (rel ? cy : 0);
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      if (op === 'Q') {
        // Elevate quadratic to cubic for exact extrema
        const c1x = cx + (2 / 3) * (x1 - cx);
        const c1y = cy + (2 / 3) * (y1 - cy);
        const c2x = x + (2 / 3) * (x1 - x);
        const c2y = y + (2 / 3) * (y1 - y);
        const [bx0, bx1] = getCubicExtrema1D(cx, c1x, c2x, x);
        const [by0, by1] = getCubicExtrema1D(cy, c1y, c2y, y);
        expandPt(bx0, by0);
        expandPt(bx1, by1);
      } else {
        expandPt(x1, y1);
        expandPt(x, y);
      }
      cx = x;
      cy = y;
    } else if (op === 'A') {
      nextNum();
      nextNum();
      nextNum();
      nextNum();
      nextNum();
      const x = nextNum() + (rel ? cx : 0);
      const y = nextNum() + (rel ? cy : 0);
      expandPt(cx, cy);
      expandPt(x, y);
      cx = x;
      cy = y;
    } else {
      break;
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Compute exact cubic Bezier bounds for a layer's `points` array.
 */
export function getVectorPointsBounds(points, closed = true) {
  if (!Array.isArray(points) || points.length === 0) return null;
  if (points.length === 1) {
    return { minX: points[0].x, minY: points[0].y, maxX: points[0].x, maxY: points[0].y };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const numSegments = closed ? points.length : points.length - 1;

  for (let i = 0; i < numSegments; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const c1x = p1.cp2 ? p1.cp2.x : p1.x;
    const c1y = p1.cp2 ? p1.cp2.y : p1.y;
    const c2x = p2.cp1 ? p2.cp1.x : p2.x;
    const c2y = p2.cp1 ? p2.cp1.y : p2.y;

    const [bx0, bx1] = getCubicExtrema1D(p1.x, c1x, c2x, p2.x);
    const [by0, by1] = getCubicExtrema1D(p1.y, c1y, c2y, p2.y);
    if (bx0 < minX) minX = bx0;
    if (bx1 > maxX) maxX = bx1;
    if (by0 < minY) minY = by0;
    if (by1 > maxY) maxY = by1;
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Visible stroke padding in local layer pixels.
 */
function getVisibleStrokePadding(layer) {
  let pad = 0;
  if (layer?.strokeColor && layer.strokeColor !== 'transparent' && (layer.strokeWidth || 0) > 0) {
    pad = Math.max(pad, (layer.strokeWidth || 0) / 2);
  }
  const fxStroke = layer?.styles?.stroke;
  if (fxStroke?.enabled && (fxStroke.size || 0) > 0) {
    const pos = fxStroke.position || 'outside';
    const extra = pos === 'outside' ? fxStroke.size : pos === 'center' ? fxStroke.size / 2 : 0;
    pad = Math.max(pad, extra);
  }
  return pad;
}

/**
 * Computes tight geometry bounds in the layer's local (0..lw, 0..lh) coordinate space.
 * Returns { minX, minY, maxX, maxY, width, height }.
 */
export function getLayerLocalGeometryBounds(layer, alphaCache = null) {
  const lw = Math.max(1, Number(layer?.width) || 100);
  const lh = Math.max(1, Number(layer?.height) || 100);

  if (!layer) {
    return { minX: 0, minY: 0, maxX: lw, maxY: lh, width: lw, height: lh };
  }

  if (layer.type === 'shape') {
    const st = layer.shapeType || 'rect';
    const pad = getVisibleStrokePadding(layer);

    if (st === 'custom-path') {
      const sx = layer.pathWidth > 0 ? lw / layer.pathWidth : 1;
      const sy = layer.pathHeight > 0 ? lh / layer.pathHeight : 1;
      let raw = null;
      if (Array.isArray(layer.points) && layer.points.length > 0) {
        raw = getVectorPointsBounds(layer.points, layer.closed !== false);
      } else if (layer.pathData) {
        raw = getSvgPathDataBounds(layer.pathData);
      }
      if (raw) {
        const minX = raw.minX * sx - pad;
        const minY = raw.minY * sy - pad;
        const maxX = raw.maxX * sx + pad;
        const maxY = raw.maxY * sy + pad;
        return {
          minX,
          minY,
          maxX,
          maxY,
          width: Math.max(4, maxX - minX),
          height: Math.max(4, maxY - minY),
        };
      }
    }

    if (st === 'polygon') {
      const pts = buildPolygonGeometry(lw, lh, layer.sides || 6);
      const raw = getVectorPointsBounds(pts, true);
      if (raw) {
        return {
          minX: raw.minX - pad,
          minY: raw.minY - pad,
          maxX: raw.maxX + pad,
          maxY: raw.maxY + pad,
          width: Math.max(4, raw.maxX - raw.minX + pad * 2),
          height: Math.max(4, raw.maxY - raw.minY + pad * 2),
        };
      }
    }

    if (st === 'star') {
      const pts = buildStarGeometry(lw, lh, layer.pointsCount || 5, layer.innerRadiusRatio || 0.42);
      const raw = getVectorPointsBounds(pts, true);
      if (raw) {
        return {
          minX: raw.minX - pad,
          minY: raw.minY - pad,
          maxX: raw.maxX + pad,
          maxY: raw.maxY + pad,
          width: Math.max(4, raw.maxX - raw.minX + pad * 2),
          height: Math.max(4, raw.maxY - raw.minY + pad * 2),
        };
      }
    }

    if (st === 'line' || st === 'arrow') {
      const ep = getLineEndpointsInLayer(layer, lw, lh);
      const linePad = Math.max(pad, st === 'arrow' ? Math.max(8, (layer.strokeWidth || 3) * 2.2) : pad);
      const minX = Math.min(ep.x1, ep.x2) - linePad;
      const minY = Math.min(ep.y1, ep.y2) - linePad;
      const maxX = Math.max(ep.x1, ep.x2) + linePad;
      const maxY = Math.max(ep.y1, ep.y2) + linePad;
      return {
        minX,
        minY,
        maxX,
        maxY,
        width: Math.max(4, maxX - minX),
        height: Math.max(4, maxY - minY),
      };
    }

    return {
      minX: -pad,
      minY: -pad,
      maxX: lw + pad,
      maxY: lh + pad,
      width: Math.max(4, lw + pad * 2),
      height: Math.max(4, lh + pad * 2),
    };
  }

  if (layer.type === 'image' && layer.dataUrl && alphaCache) {
    const cached = alphaCache.get(layer.dataUrl);
    if (cached?.status === 'ready' && cached.alphaBounds) {
      const { minU, minV, maxU, maxV } = cached.alphaBounds;
      const minX = minU * lw;
      const minY = minV * lh;
      const maxX = maxU * lw;
      const maxY = maxV * lh;
      return {
        minX,
        minY,
        maxX,
        maxY,
        width: Math.max(4, maxX - minX),
        height: Math.max(4, maxY - minY),
      };
    }
  }

  return { minX: 0, minY: 0, maxX: lw, maxY: lh, width: lw, height: lh };
}

/**
 * Returns the tight display box { left, top, width, height, rotation } for a
 * single layer's selection overlay, preserving the exact rotation pivot.
 */
export function getLayerTightDisplayBox(layer, alphaCache = null) {
  const lx = layer?.x ?? 0;
  const ly = layer?.y ?? 0;
  const lw = Math.max(1, Number(layer?.width) || 100);
  const lh = Math.max(1, Number(layer?.height) || 100);
  const local = getLayerLocalGeometryBounds(layer, alphaCache);
  const rot = layer?.rotation || 0;

  if (!rot) {
    return {
      left: lx + local.minX,
      top: ly + local.minY,
      width: local.width,
      height: local.height,
      rotation: 0,
    };
  }

  const origCx = lx + lw / 2;
  const origCy = ly + lh / 2;
  const localCx = (local.minX + local.maxX) / 2;
  const localCy = (local.minY + local.maxY) / 2;
  const dx = localCx - lw / 2;
  const dy = localCy - lh / 2;
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const worldCx = origCx + dx * cos - dy * sin;
  const worldCy = origCy + dx * sin + dy * cos;

  return {
    left: worldCx - local.width / 2,
    top: worldCy - local.height / 2,
    width: local.width,
    height: local.height,
    rotation: rot,
  };
}

/**
 * Computes the tight axis-aligned bounding box { minX, minY, maxX, maxY } in
 * document coordinates for a single layer (accounting for rotation & clipping mask).
 */
export function getLayerWorldAABB(layer, allLayers = [], alphaCache = null) {
  if (!layer) return null;
  const lx = layer.x ?? 0;
  const ly = layer.y ?? 0;
  const lw = Math.max(1, Number(layer.width) || 100);
  const lh = Math.max(1, Number(layer.height) || 100);
  const local = getLayerLocalGeometryBounds(layer, alphaCache);
  const rot = layer.rotation || 0;

  let aabb;
  if (!rot) {
    aabb = {
      minX: lx + local.minX,
      minY: ly + local.minY,
      maxX: lx + local.maxX,
      maxY: ly + local.maxY,
    };
  } else {
    const cx = lx + lw / 2;
    const cy = ly + lh / 2;
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const corners = [
      { x: local.minX - lw / 2, y: local.minY - lh / 2 },
      { x: local.maxX - lw / 2, y: local.minY - lh / 2 },
      { x: local.maxX - lw / 2, y: local.maxY - lh / 2 },
      { x: local.minX - lw / 2, y: local.maxY - lh / 2 },
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      const wx = cx + c.x * cos - c.y * sin;
      const wy = cy + c.x * sin + c.y * cos;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
    }
    aabb = { minX, minY, maxX, maxY };
  }

  if (layer.clippingMask && Array.isArray(allLayers) && allLayers.length > 0) {
    let base = null;
    if (layer.textClipTargetId) {
      base = allLayers.find((x) => x && x.id === layer.textClipTargetId) || null;
    } else {
      const idx = allLayers.findIndex((x) => x.id === layer.id);
      if (idx > 0) {
        base = allLayers.slice(0, idx).reverse().find((x) => !x.clippingMask);
      }
    }
    if (base) {
      const baseBox = getLayerWorldAABB(base, allLayers, alphaCache);
      if (baseBox) {
        const ix0 = Math.max(aabb.minX, baseBox.minX);
        const iy0 = Math.max(aabb.minY, baseBox.minY);
        const ix1 = Math.min(aabb.maxX, baseBox.maxX);
        const iy1 = Math.min(aabb.maxY, baseBox.maxY);
        if (ix1 > ix0 && iy1 > iy0) {
          return { minX: ix0, minY: iy0, maxX: ix1, maxY: iy1 };
        }
      }
    }
  }

  return aabb;
}

/**
 * Combined tight document-space AABB for an array of layers.
 */
export function getCombinedLayersWorldBounds(targetLayers, allLayers = [], alphaCache = null) {
  if (!Array.isArray(targetLayers) || targetLayers.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const l of targetLayers) {
    if (!l || l.hidden) continue;
    const box = getLayerWorldAABB(l, allLayers, alphaCache);
    if (!box) continue;
    if (box.minX < minX) minX = box.minX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.maxY > maxY) maxY = box.maxY;
  }

  if (!Number.isFinite(minX)) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(10, maxX - minX),
    height: Math.max(10, maxY - minY),
  };
}

/**
 * Distance from point (px, py) to line segment (x1, y1)-(x2, y2).
 */
export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Accurate geometry hit test for custom-path, polygon, star, and thin strokes.
 */
export function hitTestVectorShapeLocal(px, py, layer) {
  const lw = Math.max(1, Number(layer?.width) || 100);
  const lh = Math.max(1, Number(layer?.height) || 100);
  const st = layer?.shapeType || 'rect';
  const hasFill = Boolean(layer?.fillColor && layer.fillColor !== 'transparent');
  const strokeTol = Math.max(7, ((layer?.strokeWidth || 0) / 2) + 5);

  if (st === 'polygon' || st === 'star') {
    const pts =
      st === 'polygon'
        ? buildPolygonGeometry(lw, lh, layer.sides || 6)
        : buildStarGeometry(lw, lh, layer.pointsCount || 5, layer.innerRadiusRatio || 0.42);
    if (hasFill && isPointInPolygon(px, py, pts)) return true;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (distToSegment(px, py, a.x, a.y, b.x, b.y) <= strokeTol) return true;
    }
    return false;
  }

  if (st === 'custom-path' && Array.isArray(layer.points) && layer.points.length > 0) {
    const sx = layer.pathWidth > 0 ? lw / layer.pathWidth : 1;
    const sy = layer.pathHeight > 0 ? lh / layer.pathHeight : 1;
    const closed = layer.closed !== false;
    const sampled = samplePolygonFromPoints(layer.points, closed, 10).map((pt) => ({
      x: pt.x * sx,
      y: pt.y * sy,
    }));
    if (closed && hasFill && isPointInPolygon(px, py, sampled)) return true;
    const segCount = closed ? sampled.length : sampled.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = sampled[i];
      const b = sampled[(i + 1) % sampled.length];
      if (distToSegment(px, py, a.x, a.y, b.x, b.y) <= strokeTol) return true;
    }
    return false;
  }

  return true;
}
