import {
  buildPolygonGeometry,
  buildStarGeometry,
  getLineEndpointsInLayer,
  getCustomShapePreset,
  parseNormalizedSvgPathToVectorPoints,
} from './shapeGeometry.js';

/**
 * Vector Path Utilities for Photoshop-style Pen Tool & Vector Shape Node Editing
 */

/**
 * Generate an SVG path `d` string from a sequence of anchor points with Bézier handles.
 *
 * @param {Array<{ x: number, y: number, cp1?: { x: number, y: number }, cp2?: { x: number, y: number } }>} points
 * @param {boolean} closed
 * @returns {string} SVG path string
 */
export function generateSvgPath(points, closed = true) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${Math.round(points[0].x)} ${Math.round(points[0].y)}`;

  let d = `M ${Math.round(points[0].x)} ${Math.round(points[0].y)} `;

  const numSegments = closed ? points.length : points.length - 1;

  for (let i = 0; i < numSegments; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];

    const hasCp2 = Boolean(p1.cp2 && (p1.cp2.x !== p1.x || p1.cp2.y !== p1.y));
    const hasCp1 = Boolean(p2.cp1 && (p2.cp1.x !== p2.x || p2.cp1.y !== p2.y));

    if (hasCp2 && hasCp1) {
      d += `C ${Math.round(p1.cp2.x)} ${Math.round(p1.cp2.y)}, ${Math.round(p2.cp1.x)} ${Math.round(p2.cp1.y)}, ${Math.round(p2.x)} ${Math.round(p2.y)} `;
    } else if (hasCp2) {
      d += `C ${Math.round(p1.cp2.x)} ${Math.round(p1.cp2.y)}, ${Math.round(p2.x)} ${Math.round(p2.y)}, ${Math.round(p2.x)} ${Math.round(p2.y)} `;
    } else if (hasCp1) {
      d += `C ${Math.round(p1.x)} ${Math.round(p1.y)}, ${Math.round(p2.cp1.x)} ${Math.round(p2.cp1.y)}, ${Math.round(p2.x)} ${Math.round(p2.y)} `;
    } else {
      d += `L ${Math.round(p2.x)} ${Math.round(p2.y)} `;
    }
  }

  if (closed) {
    d += 'Z';
  }

  return d.trim();
}

/**
 * Sample points along curves to create a high-fidelity polygon for selection / raster clipping.
 */
export function samplePolygonFromPoints(points, closed = true, steps = 8) {
  if (!points || points.length === 0) return [];
  if (points.length < 3 && closed) return points;

  const result = [];
  const numSegments = closed ? points.length : points.length - 1;

  for (let i = 0; i < numSegments; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];

    const hasCp2 = Boolean(p1.cp2 && (p1.cp2.x !== p1.x || p1.cp2.y !== p1.y));
    const hasCp1 = Boolean(p2.cp1 && (p2.cp1.x !== p2.x || p2.cp1.y !== p2.y));

    if (hasCp2 || hasCp1) {
      const c1x = hasCp2 ? p1.cp2.x : p1.x;
      const c1y = hasCp2 ? p1.cp2.y : p1.y;
      const c2x = hasCp1 ? p2.cp1.x : p2.x;
      const c2y = hasCp1 ? p2.cp1.y : p2.y;

      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const x = mt * mt * mt * p1.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * p2.x;
        const y = mt * mt * mt * p1.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * p2.y;
        result.push({ x: Math.round(x), y: Math.round(y) });
      }
    } else {
      result.push({ x: Math.round(p1.x), y: Math.round(p1.y) });
    }
  }

  if (!closed && points.length > 0) {
    const last = points[points.length - 1];
    result.push({ x: Math.round(last.x), y: Math.round(last.y) });
  }

  return result;
}

/**
 * Split a cubic Bézier segment at parameter t (0 < t < 1) using De Casteljau's algorithm.
 */
export function splitBezierSegment(p1, p2, t) {
  const p0 = { x: p1.x, y: p1.y };
  const p1_ctrl = p1.cp2 ? { x: p1.cp2.x, y: p1.cp2.y } : { x: p1.x, y: p1.y };
  const p2_ctrl = p2.cp1 ? { x: p2.cp1.x, y: p2.cp1.y } : { x: p2.x, y: p2.y };
  const p3 = { x: p2.x, y: p2.y };

  const hasCurve = Boolean(
    (p1.cp2 && (p1.cp2.x !== p1.x || p1.cp2.y !== p1.y)) ||
    (p2.cp1 && (p2.cp1.x !== p2.x || p2.cp1.y !== p2.y))
  );

  if (!hasCurve) {
    const projX = Math.round(p0.x + t * (p3.x - p0.x));
    const projY = Math.round(p0.y + t * (p3.y - p0.y));
    return {
      p1Update: { ...p1 },
      newPoint: { x: projX, y: projY, type: 'corner' },
      p2Update: { ...p2 },
    };
  }

  const lerp = (a, b, r) => ({
    x: a.x + r * (b.x - a.x),
    y: a.y + r * (b.y - a.y),
  });

  const p01 = lerp(p0, p1_ctrl, t);
  const p12 = lerp(p1_ctrl, p2_ctrl, t);
  const p23 = lerp(p2_ctrl, p3, t);

  const p012 = lerp(p01, p12, t);
  const p123 = lerp(p12, p23, t);

  const p0123 = lerp(p012, p123, t);

  return {
    p1Update: {
      ...p1,
      cp2: { x: Math.round(p01.x), y: Math.round(p01.y) },
    },
    newPoint: {
      x: Math.round(p0123.x),
      y: Math.round(p0123.y),
      type: 'smooth',
      cp1: { x: Math.round(p012.x), y: Math.round(p012.y) },
      cp2: { x: Math.round(p123.x), y: Math.round(p123.y) },
    },
    p2Update: {
      ...p2,
      cp1: { x: Math.round(p23.x), y: Math.round(p23.y) },
    },
  };
}

/**
 * Insert an anchor point on segment i -> (i+1) with accurate curve splitting.
 */
export function insertPointOnSegment(points, segmentIndex, t, projX, projY, _closed = true) {
  if (!points || points.length < 2) return points;
  const nextPoints = points.map((p) => ({
    ...p,
    cp1: p.cp1 ? { ...p.cp1 } : undefined,
    cp2: p.cp2 ? { ...p.cp2 } : undefined,
  }));

  const i1 = segmentIndex;
  const i2 = (segmentIndex + 1) % points.length;
  const p1 = nextPoints[i1];
  const p2 = nextPoints[i2];

  const clampedT = Math.max(0.05, Math.min(0.95, t ?? 0.5));
  const split = splitBezierSegment(p1, p2, clampedT);

  nextPoints[i1] = split.p1Update;
  nextPoints[i2] = split.p2Update;

  if (projX !== undefined && projY !== undefined) {
    split.newPoint.x = Math.round(projX);
    split.newPoint.y = Math.round(projY);
  }

  nextPoints.splice(segmentIndex + 1, 0, split.newPoint);
  return nextPoints;
}

/**
 * Find the closest point on segment i -> (i+1) to (px, py), supporting both straight and curved segments.
 */
export function findClosestSegment(points, px, py, closed = true, threshold = 16) {
  if (!points || points.length < 2) return null;

  const numSegments = closed ? points.length : points.length - 1;
  let closest = null;
  let minDistance = threshold;

  for (let i = 0; i < numSegments; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];

    const hasCp2 = Boolean(p1.cp2 && (p1.cp2.x !== p1.x || p1.cp2.y !== p1.y));
    const hasCp1 = Boolean(p2.cp1 && (p2.cp1.x !== p2.x || p2.cp1.y !== p2.y));

    if (hasCp2 || hasCp1) {
      // Curved segment: sample 32 points along the cubic Bézier curve
      const c1x = hasCp2 ? p1.cp2.x : p1.x;
      const c1y = hasCp2 ? p1.cp2.y : p1.y;
      const c2x = hasCp1 ? p2.cp1.x : p2.x;
      const c2y = hasCp1 ? p2.cp1.y : p2.y;

      const steps = 32;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const curX = mt * mt * mt * p1.x + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * p2.x;
        const curY = mt * mt * mt * p1.y + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * p2.y;
        const dist = Math.hypot(px - curX, py - curY);

        if (dist < minDistance) {
          minDistance = dist;
          closest = {
            segmentIndex: i,
            insertIndex: i + 1,
            projectedX: Math.round(curX),
            projectedY: Math.round(curY),
            t,
            distance: dist,
            hasCurve: true,
          };
        }
      }
    } else {
      // Straight segment
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const lenSq = dx * dx + dy * dy;

      if (lenSq === 0) continue;

      let t = ((px - p1.x) * dx + (py - p1.y) * dy) / lenSq;
      t = Math.max(0.05, Math.min(0.95, t));

      const projX = p1.x + t * dx;
      const projY = p1.y + t * dy;
      const dist = Math.hypot(px - projX, py - projY);

      if (dist < minDistance) {
        minDistance = dist;
        closest = {
          segmentIndex: i,
          insertIndex: i + 1,
          projectedX: Math.round(projX),
          projectedY: Math.round(projY),
          t,
          distance: dist,
          hasCurve: false,
        };
      }
    }
  }

  return closest;
}

/**
 * Convert a standard shape layer (rect, circle, triangle, rounded-rect, polygon, star, etc.)
 * to editable vector points without rasterizing.
 */
export function convertShapeLayerToVectorPoints(layer) {
  const w = layer.width || 100;
  const h = layer.height || 100;
  const shapeType = layer.shapeType || 'rect';

  if (layer.points && layer.points.length >= 3) {
    return layer.points.map((p) => ({
      ...p,
      cp1: p.cp1 ? { ...p.cp1 } : undefined,
      cp2: p.cp2 ? { ...p.cp2 } : undefined,
    }));
  }

  if (shapeType === 'triangle') {
    return [
      { x: Math.round(w / 2), y: 0, type: 'corner' },
      { x: w, y: h, type: 'corner' },
      { x: 0, y: h, type: 'corner' },
    ];
  }

  if (shapeType === 'circle' || shapeType === 'ellipse') {
    // 4 points with Bézier handles to form a perfect circle/ellipse (kappa = 0.5522847498)
    const k = 0.5522847498;
    const rx = w / 2;
    const ry = h / 2;
    const cx = rx;
    const cy = ry;

    return [
      {
        x: cx,
        y: 0,
        type: 'smooth',
        cp1: { x: Math.round(cx - rx * k), y: 0 },
        cp2: { x: Math.round(cx + rx * k), y: 0 },
      },
      {
        x: w,
        y: cy,
        type: 'smooth',
        cp1: { x: w, y: Math.round(cy - ry * k) },
        cp2: { x: w, y: Math.round(cy + ry * k) },
      },
      {
        x: cx,
        y: h,
        type: 'smooth',
        cp1: { x: Math.round(cx + rx * k), y: h },
        cp2: { x: Math.round(cx - rx * k), y: h },
      },
      {
        x: 0,
        y: cy,
        type: 'smooth',
        cp1: { x: 0, y: Math.round(cy + ry * k) },
        cp2: { x: 0, y: Math.round(cy - ry * k) },
      },
    ];
  }

  if (shapeType === 'polygon') {
    const { vertices } = buildPolygonGeometry(
      w,
      h,
      layer.sides ?? layer.polygonSides ?? 6,
      0
    );
    return vertices.map((v) => ({
      x: Math.round(v.x),
      y: Math.round(v.y),
      type: 'corner',
    }));
  }

  if (shapeType === 'star') {
    const { vertices } = buildStarGeometry(
      w,
      h,
      layer.starPoints ?? 5,
      layer.innerRadius ?? 45,
      layer.outerRadius ?? 100
    );
    return vertices.map((v) => ({
      x: Math.round(v.x),
      y: Math.round(v.y),
      type: 'corner',
    }));
  }

  if (shapeType === 'line' || shapeType === 'arrow') {
    const { x1, y1, x2, y2 } = getLineEndpointsInLayer(layer, w, h);
    return [
      { x: Math.round(x1), y: Math.round(y1), type: 'corner' },
      { x: Math.round(x2), y: Math.round(y2), type: 'corner' },
    ];
  }

  if (shapeType === 'custom-shape') {
    const template =
      layer.customPathTemplate || getCustomShapePreset(layer.customShapeId).pathTemplate;
    return parseNormalizedSvgPathToVectorPoints(template, w, h);
  }

  if (shapeType === 'rounded-rect' || (shapeType === 'rect' && layer.borderRadius > 0)) {
    const r = Math.min(layer.borderRadius || 16, w / 2, h / 2);
    const k = 0.5522847498 * r;
    return [
      { x: r, y: 0, type: 'corner', cp1: { x: Math.round(r - k), y: 0 } },
      { x: w - r, y: 0, type: 'corner', cp2: { x: Math.round(w - r + k), y: 0 } },
      { x: w, y: r, type: 'corner', cp1: { x: w, y: Math.round(r - k) } },
      { x: w, y: h - r, type: 'corner', cp2: { x: w, y: Math.round(h - r + k) } },
      { x: w - r, y: h, type: 'corner', cp1: { x: Math.round(w - r + k), y: h } },
      { x: r, y: h, type: 'corner', cp2: { x: Math.round(r - k), y: h } },
      { x: 0, y: h - r, type: 'corner', cp1: { x: 0, y: Math.round(h - r + k) } },
      { x: 0, y: r, type: 'corner', cp2: { x: 0, y: Math.round(r - k) } },
    ];
  }

  // Default: Rectangle 4 corners
  return [
    { x: 0, y: 0, type: 'corner' },
    { x: w, y: 0, type: 'corner' },
    { x: w, y: h, type: 'corner' },
    { x: 0, y: h, type: 'corner' },
  ];
}

/**
 * Determine if a point (px, py) is inside a polygon using ray-casting algorithm.
 * Works for any closed convex or concave polygon.
 */
export function isPointInPolygon(px, py, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function perpDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  const t = Math.max(0, Math.min(1, ((pt.x - lineStart.x) * dx + (pt.y - lineStart.y) * dy) / lenSq));
  return Math.hypot(pt.x - (lineStart.x + t * dx), pt.y - (lineStart.y + t * dy));
}

function rdpSimplify(pts, epsilon) {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDistance(pts[i], pts[0], pts[pts.length - 1]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const right = rdpSimplify(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[pts.length - 1]];
}

/**
 * Simplifies raw freehand pointer samples via Ramer-Douglas-Peucker and fits
 * smooth cubic Bézier handles (cp1, cp2) for editable freeform curves & threads.
 */
export function simplifyAndSmoothFreehandPoints(rawPoints, tolerance = 5, tension = 0.28) {
  if (!Array.isArray(rawPoints) || rawPoints.length < 2) return rawPoints || [];
  const simplified = rdpSimplify(rawPoints, tolerance);
  if (simplified.length <= 2) {
    return simplified.map((p, idx) => ({
      id: p.id || `free-${Date.now()}-${idx}`,
      x: Math.round(p.x),
      y: Math.round(p.y),
      type: 'corner',
    }));
  }

  return simplified.map((pt, i) => {
    const prev = simplified[Math.max(0, i - 1)];
    const next = simplified[Math.min(simplified.length - 1, i + 1)];
    const tx = (next.x - prev.x) * tension;
    const ty = (next.y - prev.y) * tension;
    const isEndpoint = i === 0 || i === simplified.length - 1;
    return {
      id: pt.id || `free-${Date.now()}-${i}`,
      x: Math.round(pt.x),
      y: Math.round(pt.y),
      type: isEndpoint ? 'corner' : 'smooth',
      cp1: i > 0 ? { x: Math.round(pt.x - tx), y: Math.round(pt.y - ty) } : undefined,
      cp2: i < simplified.length - 1 ? { x: Math.round(pt.x + tx), y: Math.round(pt.y + ty) } : undefined,
    };
  });
}

function cubicExtrema1D(p0, p1, p2, p3) {
  const vals = [p0, p3];
  const a = -3 * p0 + 9 * p1 - 9 * p2 + 3 * p3;
  const b = 6 * p0 - 12 * p1 + 6 * p2;
  const c = 3 * p1 - 3 * p0;

  const evalAt = (t) => {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  };

  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) > 1e-9) {
      const t = -c / b;
      if (t > 0 && t < 1) vals.push(evalAt(t));
    }
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      const t1 = (-b + sq) / (2 * a);
      const t2 = (-b - sq) / (2 * a);
      if (t1 > 0 && t1 < 1) vals.push(evalAt(t1));
      if (t2 > 0 && t2 < 1) vals.push(evalAt(t2));
    }
  }
  return vals;
}

/**
 * Computes the tight bounding box of a vector path including cubic Bezier curve extrema.
 */
export function computePathBoundingBox(points, closed = true) {
  if (!Array.isArray(points) || points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 1, height: 1 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includeX = (x) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  };
  const includeY = (y) => {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (let i = 0; i < points.length; i++) {
    includeX(points[i].x);
    includeY(points[i].y);
  }

  const segCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < segCount; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % points.length];
    if (p0.cp2 || p1.cp1) {
      const c1 = p0.cp2 || p0;
      const c2 = p1.cp1 || p1;
      cubicExtrema1D(p0.x, c1.x, c2.x, p1.x).forEach(includeX);
      cubicExtrema1D(p0.y, c1.y, c2.y, p1.y).forEach(includeY);
    }
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, Math.round(maxX - minX)),
    height: Math.max(1, Math.round(maxY - minY)),
  };
}

/**
 * Recalculates a shape layer's (x, y, width, height, pathWidth, pathHeight, points, pathData)
 * from its edited vector points without scaling or moving the rendered geometry on canvas.
 */
export function normalizeShapeBoundsFromPoints(layer, points, closed = true) {
  if (!layer || !Array.isArray(points) || points.length === 0) return layer;
  const bbox = computePathBoundingBox(points, closed);
  const shiftX = Math.round(bbox.minX);
  const shiftY = Math.round(bbox.minY);

  const shiftedPoints =
    shiftX === 0 && shiftY === 0
      ? points
      : points.map((pt) => ({
          ...pt,
          x: Math.round(pt.x - shiftX),
          y: Math.round(pt.y - shiftY),
          cp1: pt.cp1 ? { x: Math.round(pt.cp1.x - shiftX), y: Math.round(pt.cp1.y - shiftY) } : undefined,
          cp2: pt.cp2 ? { x: Math.round(pt.cp2.x - shiftX), y: Math.round(pt.cp2.y - shiftY) } : undefined,
        }));

  const newW = Math.max(1, Math.round(bbox.maxX - shiftX));
  const newH = Math.max(1, Math.round(bbox.maxY - shiftY));
  const pathData = generateSvgPath(shiftedPoints, closed);

  return {
    ...layer,
    x: Math.round((layer.x || 0) + shiftX),
    y: Math.round((layer.y || 0) + shiftY),
    width: newW,
    height: newH,
    pathWidth: newW,
    pathHeight: newH,
    points: shiftedPoints,
    pathData,
  };
}


