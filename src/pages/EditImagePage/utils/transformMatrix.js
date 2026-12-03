/**
 * Photoshop-Style 4-Corner Transformation, Projective Homography,
 * Mesh Rendering, and Corner Radius Utilities.
 */

/**
 * Returns default rectangular 4 corners [NW, NE, SE, SW] for dimensions (width, height)
 */
export function getDefaultCorners(width = 100, height = 100) {
  const w = Math.max(1, Number(width) || 100);
  const h = Math.max(1, Number(height) || 100);
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
}

/**
 * Returns valid 4 corners for layer, falling back to default rectangle
 */
export function getLayerCorners(layer) {
  if (
    layer &&
    Array.isArray(layer.corners) &&
    layer.corners.length === 4 &&
    layer.corners.every((pt) => pt && typeof pt.x === 'number' && typeof pt.y === 'number')
  ) {
    return layer.corners.map((pt) => ({ x: pt.x, y: pt.y }));
  }
  return getDefaultCorners(layer?.width || 100, layer?.height || 100);
}

/**
 * Returns whether the given corners represent a standard unskewed, undistorted rectangle
 */
export function isQuadDefault(corners, width, height) {
  if (!corners || corners.length !== 4) return true;
  const w = Math.max(1, Number(width) || 100);
  const h = Math.max(1, Number(height) || 100);
  const eps = 0.5;
  return (
    Math.abs(corners[0].x - 0) < eps &&
    Math.abs(corners[0].y - 0) < eps &&
    Math.abs(corners[1].x - w) < eps &&
    Math.abs(corners[1].y - 0) < eps &&
    Math.abs(corners[2].x - w) < eps &&
    Math.abs(corners[2].y - h) < eps &&
    Math.abs(corners[3].x - 0) < eps &&
    Math.abs(corners[3].y - h) < eps
  );
}

/**
 * Compute 3x3 Projective Homography mapping (0,0, srcW, srcH) -> 4 corners
 */
export function getQuadHomography(srcW, srcH, corners) {
  if (!corners || corners.length !== 4) return null;
  const w = Math.max(1, Number(srcW) || 100);
  const h = Math.max(1, Number(srcH) || 100);

  const [c0, c1, c2, c3] = corners;
  const u0 = c0.x, v0 = c0.y;
  const u1 = c1.x, v1 = c1.y;
  const u2 = c2.x, v2 = c2.y;
  const u3 = c3.x, v3 = c3.y;

  const dx1 = u1 - u2;
  const dx2 = u3 - u2;
  const sx = u0 - u1 + u2 - u3;
  const dy1 = v1 - v2;
  const dy2 = v3 - v2;
  const sy = v0 - v1 + v2 - v3;

  let a11, a12, a13, a21, a22, a23, a31, a32, a33 = 1;

  if (Math.abs(sx) < 1e-6 && Math.abs(sy) < 1e-6) {
    // Affine quad
    a11 = u1 - u0;
    a21 = u3 - u0;
    a31 = u0;
    a12 = v1 - v0;
    a22 = v3 - v0;
    a32 = v0;
    a13 = 0;
    a23 = 0;
  } else {
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1e-7) {
      return null;
    }
    a13 = (sx * dy2 - sy * dx2) / det;
    a23 = (dx1 * sy - dy1 * sx) / det;
    a11 = u1 - u0 + a13 * u1;
    a21 = u3 - u0 + a23 * u3;
    a31 = u0;
    a12 = v1 - v0 + a13 * v1;
    a22 = v3 - v0 + a23 * v3;
    a32 = v0;
  }

  // Pre-compose with scaling matrix from rectangle (0..w, 0..h) to unit square (0..1, 0..1)
  const h00 = a11 / w;
  const h01 = a21 / h;
  const h02 = a31;
  const h10 = a12 / w;
  const h11 = a22 / h;
  const h12 = a32;
  const h20 = a13 / w;
  const h21 = a23 / h;
  const h22 = a33;

  return [h00, h01, h02, h10, h11, h12, h20, h21, h22];
}

/**
 * Map point (x, y) through 3x3 homography matrix H
 */
export function mapQuadPoint(H, x, y) {
  if (!H) return { x, y };
  const [h00, h01, h02, h10, h11, h12, h20, h21, h22] = H;
  const w = h20 * x + h21 * y + h22;
  if (Math.abs(w) < 1e-7) return { x, y };
  return {
    x: (h00 * x + h01 * y + h02) / w,
    y: (h10 * x + h11 * y + h12) / w,
  };
}

/**
 * Generate CSS matrix3d() string for 4-corner transformation
 */
export function getMatrix3dCss(corners, width, height) {
  if (!corners || corners.length !== 4 || isQuadDefault(corners, width, height)) {
    return 'none';
  }
  const H = getQuadHomography(width, height, corners);
  if (!H) return 'none';

  const [h00, h01, h02, h10, h11, h12, h20, h21, h22] = H;

  // CSS matrix3d(a1, b1, c1, d1, a2, b2, c2, d2, a3, b3, c3, d3, a4, b4, c4, d4)
  // Maps column-major 4x4 matrix
  const m11 = Number(h00.toFixed(7));
  const m12 = Number(h10.toFixed(7));
  const m14 = Number(h20.toFixed(7));

  const m21 = Number(h01.toFixed(7));
  const m22 = Number(h11.toFixed(7));
  const m24 = Number(h21.toFixed(7));

  const m41 = Number(h02.toFixed(4));
  const m42 = Number(h12.toFixed(4));
  const m44 = Number(h22.toFixed(7));

  return `matrix3d(${m11}, ${m12}, 0, ${m14}, ${m21}, ${m22}, 0, ${m24}, 0, 0, 1, 0, ${m41}, ${m42}, 0, ${m44})`;
}

/**
 * Compute affine transformation for triangle (u0, v0), (u1, v1), (u2, v2) -> (x0, y0), (x1, y1), (x2, y2)
 */
function getTriangleAffine(u0, v0, u1, v1, u2, v2, x0, y0, x1, y1, x2, y2) {
  const delta = u0 * (v1 - v2) - v0 * (u1 - u2) + (u1 * v2 - u2 * v1);
  if (Math.abs(delta) < 1e-7) return null;
  const a = (x0 * (v1 - v2) - v0 * (x1 - x2) + (x1 * v2 - x2 * v1)) / delta;
  const b = (y0 * (v1 - v2) - v0 * (y1 - y2) + (y1 * v2 - y2 * v1)) / delta;
  const c = (u0 * (x1 - x2) - x0 * (u1 - u2) + (u1 * x2 - u2 * x1)) / delta;
  const d = (u0 * (y1 - y2) - y0 * (u1 - u2) + (u1 * y2 - u2 * y1)) / delta;
  const e = (u0 * (v1 * x2 - v2 * x1) - v0 * (u1 * x2 - u2 * x1) + x0 * (u1 * v2 - u2 * v1)) / delta;
  const f = (u0 * (v1 * y2 - v2 * y1) - v0 * (u1 * y2 - u2 * y1) + y0 * (u1 * v2 - u2 * v1)) / delta;
  return { a, b, c, d, e, f };
}

/**
 * Draw image transformed by arbitrary 4-corner quad onto 2D canvas context via mesh subdivision
 */
export function drawTransformedImageToCanvas(ctx, img, corners, width, height, opacity = 1) {
  if (!ctx || !img) return;
  const w = Math.max(1, Number(width) || img.naturalWidth || img.width || 100);
  const h = Math.max(1, Number(height) || img.naturalHeight || img.height || 100);

  if (!corners || corners.length !== 4 || isQuadDefault(corners, w, h)) {
    ctx.save();
    if (opacity < 1) ctx.globalAlpha *= opacity;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
    return;
  }

  const H = getQuadHomography(w, h, corners);
  if (!H) {
    ctx.save();
    if (opacity < 1) ctx.globalAlpha *= opacity;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
    return;
  }

  ctx.save();
  if (opacity < 1) ctx.globalAlpha *= opacity;

  // Subdivide into 8x8 mesh for smooth perspective and distortion
  const steps = 8;
  for (let yi = 0; yi < steps; yi++) {
    for (let xi = 0; xi < steps; xi++) {
      const u0 = (xi / steps) * w;
      const v0 = (yi / steps) * h;
      const u1 = ((xi + 1) / steps) * w;
      const v1 = (yi / steps) * h;
      const u2 = ((xi + 1) / steps) * w;
      const v2 = ((yi + 1) / steps) * h;
      const u3 = (xi / steps) * w;
      const v3 = ((yi + 1) / steps) * h;

      const p0 = mapQuadPoint(H, u0, v0);
      const p1 = mapQuadPoint(H, u1, v1);
      const p2 = mapQuadPoint(H, u2, v2);
      const p3 = mapQuadPoint(H, u3, v3);

      // Triangle 1: p0, p1, p3
      const aff1 = getTriangleAffine(u0, v0, u1, v1, u3, v3, p0.x, p0.y, p1.x, p1.y, p3.x, p3.y);
      if (aff1) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.clip();
        ctx.transform(aff1.a, aff1.b, aff1.c, aff1.d, aff1.e, aff1.f);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();
      }

      // Triangle 2: p1, p2, p3
      const aff2 = getTriangleAffine(u1, v1, u2, v2, u3, v3, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
      if (aff2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.clip();
        ctx.transform(aff2.a, aff2.b, aff2.c, aff2.d, aff2.e, aff2.f);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Normalizes corner radii object { tl, tr, br, bl }
 */
export function getLayerCornerRadii(layer) {
  if (layer?.shapeType === 'rect') {
    return { tl: 0, tr: 0, br: 0, bl: 0 };
  }
  if (layer?.cornerRadii) {
    return {
      tl: Math.max(0, Number(layer.cornerRadii.tl) || 0),
      tr: Math.max(0, Number(layer.cornerRadii.tr) || 0),
      br: Math.max(0, Number(layer.cornerRadii.br) || 0),
      bl: Math.max(0, Number(layer.cornerRadii.bl) || 0),
    };
  }
  const rad =
    layer?.borderRadius !== undefined && layer?.borderRadius !== null
      ? Math.max(0, Number(layer.borderRadius) || 0)
      : layer?.shapeType === 'rounded-rect'
        ? 16
        : 0;
  return { tl: rad, tr: rad, br: rad, bl: rad };
}

/**
 * Returns SVG path 'd' string for independent corner radiuses
 */
export function getRoundedRectPath(width, height, cornerRadii) {
  const w = Math.max(1, Number(width) || 100);
  const h = Math.max(1, Number(height) || 100);
  const r = cornerRadii || { tl: 0, tr: 0, br: 0, bl: 0 };

  const maxR = Math.min(w / 2, h / 2);
  const tl = Math.min(maxR, Math.max(0, Number(r.tl) || 0));
  const tr = Math.min(maxR, Math.max(0, Number(r.tr) || 0));
  const br = Math.min(maxR, Math.max(0, Number(r.br) || 0));
  const bl = Math.min(maxR, Math.max(0, Number(r.bl) || 0));

  return (
    `M ${tl} 0 ` +
    `L ${w - tr} 0 ` +
    `Q ${w} 0 ${w} ${tr} ` +
    `L ${w} ${h - br} ` +
    `Q ${w} ${h} ${w - br} ${h} ` +
    `L ${bl} ${h} ` +
    `Q 0 ${h} 0 ${h - bl} ` +
    `L 0 ${tl} ` +
    `Q 0 0 ${tl} 0 ` +
    `Z`
  );
}

