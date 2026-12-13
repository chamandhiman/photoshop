/**
 * Photoshop-style Pixel Selection, Masking, Edge-Following & Object Selection Utilities
 */

/**
 * Check if a 2D point is inside a polygon
 */
export function isPointInPolygon([x, y], vs) {
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].x, yi = vs[i].y;
    const xj = vs[j].x, yj = vs[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export const pointInPolygon = isPointInPolygon;

/**
 * Rasterizes any selection object (rect, ellipse, lasso, polygon, mask)
 * into a Uint8Array alpha mask (0..255) of size docWidth * docHeight.
 */
export function selectionToMask(selection, docWidth, docHeight) {
  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));
  const mask = new Uint8Array(w * h);
  if (!selection) return mask;

  if ((selection.type === 'mask' || selection.type === 'wand') && selection.mask) {
    if (selection.mask.length === w * h) {
      for (let i = 0; i < mask.length; i++) {
        mask[i] = selection.mask[i] > 1 ? selection.mask[i] : selection.mask[i] ? 255 : 0;
      }
      return mask;
    }
  }

  if (selection.type === 'rect') {
    const minX = Math.max(0, Math.round(selection.x || 0));
    const minY = Math.max(0, Math.round(selection.y || 0));
    const maxX = Math.min(w, Math.round((selection.x || 0) + (selection.width || 0)));
    const maxY = Math.min(h, Math.round((selection.y || 0) + (selection.height || 0)));
    for (let y = minY; y < maxY; y++) {
      const row = y * w;
      for (let x = minX; x < maxX; x++) {
        mask[row + x] = 255;
      }
    }
    return mask;
  }

  if (selection.type === 'ellipse') {
    const cx = (selection.x || 0) + (selection.width || 0) / 2;
    const cy = (selection.y || 0) + (selection.height || 0) / 2;
    const rx = Math.abs((selection.width || 0) / 2);
    const ry = Math.abs((selection.height || 0) / 2);
    if (rx <= 0 || ry <= 0) return mask;
    const minX = Math.max(0, Math.floor(cx - rx));
    const maxX = Math.min(w, Math.ceil(cx + rx));
    const minY = Math.max(0, Math.floor(cy - ry));
    const maxY = Math.min(h, Math.ceil(cy + ry));
    for (let y = minY; y < maxY; y++) {
      const dy = (y + 0.5 - cy) / ry;
      const dy2 = dy * dy;
      const row = y * w;
      for (let x = minX; x < maxX; x++) {
        const dx = (x + 0.5 - cx) / rx;
        if (dx * dx + dy2 <= 1) mask[row + x] = 255;
      }
    }
    return mask;
  }

  if ((selection.type === 'lasso' || selection.type === 'polygon') && selection.points?.length >= 3) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    selection.points.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
    const imgData = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) {
      mask[i] = imgData[i * 4 + 3];
    }
  }

  return mask;
}

/**
 * Builds an SVG path string (d) tracing the outer & inner boundaries
 * of a pixel mask for crisp animated marching ants.
 */
export function getSelectionBounds(selection, docWidth, docHeight) {
  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));
  if (!selection) return { minX: 0, minY: 0, maxX: 0, maxY: 0, empty: true };

  let minX = 0;
  let minY = 0;
  let maxX = 0;
  let maxY = 0;

  if (selection.type === 'lasso' || selection.type === 'polygon') {
    const pts = selection.points;
    if (!pts || pts.length < 3) return { minX: 0, minY: 0, maxX: 0, maxY: 0, empty: true };
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i].x;
      const py = pts[i].y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    minX = Math.max(0, Math.floor(minX));
    minY = Math.max(0, Math.floor(minY));
    maxX = Math.min(w, Math.ceil(maxX));
    maxY = Math.min(h, Math.ceil(maxY));
  } else {
    minX = Math.max(0, Math.floor(selection.x || 0));
    minY = Math.max(0, Math.floor(selection.y || 0));
    maxX = Math.min(w, Math.ceil((selection.x || 0) + (selection.width || 0)));
    maxY = Math.min(h, Math.ceil((selection.y || 0) + (selection.height || 0)));
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    empty: maxX <= minX || maxY <= minY,
  };
}

function intersectBounds(a, b) {
  if (!a || !b || a.empty || b.empty) return { minX: 0, minY: 0, maxX: 0, maxY: 0, empty: true };
  const minX = Math.max(a.minX, b.minX);
  const minY = Math.max(a.minY, b.minY);
  const maxX = Math.min(a.maxX, b.maxX);
  const maxY = Math.min(a.maxY, b.maxY);
  return { minX, minY, maxX, maxY, empty: maxX <= minX || maxY <= minY };
}

function applyAlphaOp(cur, incoming, mode) {
  if (mode === 'set') return incoming;
  if (mode === 'add') return cur > incoming ? cur : incoming;
  if (mode === 'subtract') return cur > incoming ? cur - incoming : 0;
  if (mode === 'intersect') return cur < incoming ? cur : incoming;
  return incoming;
}

/**
 * Rasterizes a selection directly into a target buffer inside `roi` (in doc coordinates),
 * mapping doc (x, y) to buffer ((x - bufOffsetX) * scaleX, (y - bufOffsetY) * scaleY).
 */
function rasterizeSelectionIntoBuffer(
  selection,
  outBuf,
  bufW,
  bufH,
  roi,
  mode = 'set',
  bufOffsetX = 0,
  bufOffsetY = 0,
  scale = 1
) {
  if (!selection || !roi || roi.empty) return;

  const bx0 = Math.max(0, Math.floor((roi.minX - bufOffsetX) * scale));
  const by0 = Math.max(0, Math.floor((roi.minY - bufOffsetY) * scale));
  const bx1 = Math.min(bufW, Math.ceil((roi.maxX - bufOffsetX) * scale));
  const by1 = Math.min(bufH, Math.ceil((roi.maxY - bufOffsetY) * scale));
  if (bx1 <= bx0 || by1 <= by0) return;

  if (selection.type === 'rect') {
    const rMinX = (selection.x || 0);
    const rMinY = (selection.y || 0);
    const rMaxX = rMinX + (selection.width || 0);
    const rMaxY = rMinY + (selection.height || 0);
    const x0 = Math.max(bx0, Math.round((rMinX - bufOffsetX) * scale));
    const y0 = Math.max(by0, Math.round((rMinY - bufOffsetY) * scale));
    const x1 = Math.min(bx1, Math.round((rMaxX - bufOffsetX) * scale));
    const y1 = Math.min(by1, Math.round((rMaxY - bufOffsetY) * scale));

    if (mode === 'set' || mode === 'add') {
      for (let y = y0; y < y1; y++) {
        outBuf.fill(255, y * bufW + x0, y * bufW + x1);
      }
      return;
    }
    if (mode === 'subtract') {
      for (let y = y0; y < y1; y++) {
        outBuf.fill(0, y * bufW + x0, y * bufW + x1);
      }
      return;
    }
    // intersect: keep existing inside [x0..x1, y0..y1], zero outside
    for (let y = by0; y < by1; y++) {
      const row = y * bufW;
      if (y < y0 || y >= y1) {
        outBuf.fill(0, row + bx0, row + bx1);
      } else {
        if (x0 > bx0) outBuf.fill(0, row + bx0, row + x0);
        if (x1 < bx1) outBuf.fill(0, row + x1, row + bx1);
      }
    }
    return;
  }

  if (selection.type === 'ellipse') {
    const cx = ((selection.x || 0) + (selection.width || 0) / 2 - bufOffsetX) * scale;
    const cy = ((selection.y || 0) + (selection.height || 0) / 2 - bufOffsetY) * scale;
    const rx = Math.abs(((selection.width || 0) / 2) * scale);
    const ry = Math.abs(((selection.height || 0) / 2) * scale);
    if (rx <= 0 || ry <= 0) {
      if (mode === 'intersect') {
        for (let y = by0; y < by1; y++) outBuf.fill(0, y * bufW + bx0, y * bufW + bx1);
      }
      return;
    }
    const invRx = 1 / rx;
    const invRy = 1 / ry;
    for (let y = by0; y < by1; y++) {
      const dy = (y + 0.5 - cy) * invRy;
      const dy2 = dy * dy;
      const row = y * bufW;
      if (dy2 > 1) {
        if (mode === 'intersect') outBuf.fill(0, row + bx0, row + bx1);
        continue;
      }
      const maxDx = Math.sqrt(1 - dy2) * rx;
      const ex0 = Math.max(bx0, Math.ceil(cx - maxDx - 0.5));
      const ex1 = Math.min(bx1, Math.floor(cx + maxDx - 0.5) + 1);
      if (mode === 'set' || mode === 'add') {
        if (ex1 > ex0) outBuf.fill(255, row + ex0, row + ex1);
      } else if (mode === 'subtract') {
        if (ex1 > ex0) outBuf.fill(0, row + ex0, row + ex1);
      } else if (mode === 'intersect') {
        if (ex0 > bx0) outBuf.fill(0, row + bx0, row + Math.min(ex0, bx1));
        if (ex1 < bx1) outBuf.fill(0, row + Math.max(ex1, bx0), row + bx1);
      }
    }
    return;
  }

  if ((selection.type === 'mask' || selection.type === 'wand') && selection.mask) {
    const mW = selection.maskWidth || bufW;
    const mH = selection.maskHeight || bufH;
    const srcMask = selection.mask;
    const invScale = 1 / scale;
    for (let y = by0; y < by1; y++) {
      const dy = Math.min(mH - 1, Math.max(0, Math.floor(bufOffsetY + y * invScale)));
      const srcRow = dy * mW;
      const dstRow = y * bufW;
      for (let x = bx0; x < bx1; x++) {
        const dx = Math.min(mW - 1, Math.max(0, Math.floor(bufOffsetX + x * invScale)));
        const raw = srcMask[srcRow + dx];
        const v = raw > 1 ? raw : raw ? 255 : 0;
        outBuf[dstRow + x] = applyAlphaOp(outBuf[dstRow + x], v, mode);
      }
    }
    return;
  }

  if ((selection.type === 'lasso' || selection.type === 'polygon') && selection.points?.length >= 3) {
    const cw = Math.max(1, bx1 - bx0);
    const ch = Math.max(1, by1 - by0);
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const pts = selection.points;
    for (let i = 0; i < pts.length; i++) {
      const px = (pts[i].x - bufOffsetX) * scale - bx0;
      const py = (pts[i].y - bufOffsetY) * scale - by0;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    const imgData = ctx.getImageData(0, 0, cw, ch).data;
    for (let y = 0; y < ch; y++) {
      const dstRow = (by0 + y) * bufW + bx0;
      const srcRow = y * cw;
      for (let x = 0; x < cw; x++) {
        const v = imgData[(srcRow + x) * 4 + 3];
        outBuf[dstRow + x] = applyAlphaOp(outBuf[dstRow + x], v, mode);
      }
    }
  }
}

/**
 * Builds an SVG path string (d) tracing the outer & inner boundaries
 * of a pixel mask for crisp animated marching ants.
 * When `bounds` is provided, only scans within [minX..maxX, minY..maxY].
 */
export function maskToContourPath(mask, width, height, step = 1, bounds = null) {
  if (!mask || width <= 0 || height <= 0) return '';
  const segs = [];
  const s = Math.max(1, step);

  const bMinX = bounds ? Math.max(0, Math.floor(bounds.minX / s) * s) : 0;
  const bMinY = bounds ? Math.max(0, Math.floor(bounds.minY / s) * s) : 0;
  const bMaxX = bounds ? Math.min(width, Math.ceil(bounds.maxX / s) * s) : width;
  const bMaxY = bounds ? Math.min(height, Math.ceil(bounds.maxY / s) * s) : height;
  if (bMaxX <= bMinX || bMaxY <= bMinY) return '';

  // Merge contiguous horizontal top/bottom boundary runs so SVG stroke-dasharray renders smooth marching ants
  for (let y = bMinY; y < bMaxY; y += s) {
    const row = y * width;
    let topStart = -1;
    let botStart = -1;
    for (let x = bMinX; x < bMaxX; x += s) {
      const inside = mask[row + x] > 127;
      const topEdge = inside && (y - s < 0 || mask[(y - s) * width + x] <= 127);
      const botEdge = inside && (y + s >= height || mask[(y + s) * width + x] <= 127);

      if (topEdge) {
        if (topStart < 0) topStart = x;
      } else if (topStart >= 0) {
        segs.push(`M${topStart},${y}h${x - topStart}`);
        topStart = -1;
      }

      if (botEdge) {
        if (botStart < 0) botStart = x;
      } else if (botStart >= 0) {
        segs.push(`M${botStart},${y + s}h${x - botStart}`);
        botStart = -1;
      }
    }
    if (topStart >= 0) segs.push(`M${topStart},${y}h${bMaxX - topStart}`);
    if (botStart >= 0) segs.push(`M${botStart},${y + s}h${bMaxX - botStart}`);
  }

  // Merge contiguous vertical left/right boundary runs
  for (let x = bMinX; x < bMaxX; x += s) {
    let leftStart = -1;
    let rightStart = -1;
    for (let y = bMinY; y < bMaxY; y += s) {
      const row = y * width;
      const inside = mask[row + x] > 127;
      const leftEdge = inside && (x - s < 0 || mask[row + (x - s)] <= 127);
      const rightEdge = inside && (x + s >= width || mask[row + (x + s)] <= 127);

      if (leftEdge) {
        if (leftStart < 0) leftStart = y;
      } else if (leftStart >= 0) {
        segs.push(`M${x},${leftStart}v${y - leftStart}`);
        leftStart = -1;
      }

      if (rightEdge) {
        if (rightStart < 0) rightStart = y;
      } else if (rightStart >= 0) {
        segs.push(`M${x + s},${rightStart}v${y - rightStart}`);
        rightStart = -1;
      }
    }
    if (leftStart >= 0) segs.push(`M${x},${leftStart}v${bMaxY - leftStart}`);
    if (rightStart >= 0) segs.push(`M${x + s},${rightStart}v${bMaxY - rightStart}`);
  }

  return segs.join('');
}

/**
 * Fast 60 FPS live preview contour for boolean selection drags (Add / Subtract / Intersect).
 * Operates on a bounded <= 280x280 preview grid so even 4000x3000+ docs update in < 2ms.
 */
export function computeLiveCombinedPreview(
  existingSel,
  newSel,
  mode = 'replace',
  docWidth = 800,
  docHeight = 600,
  maxPreviewDim = 280
) {
  if (!newSel) return null;
  if (mode === 'replace' || !existingSel) return null;

  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));
  const bA = getSelectionBounds(existingSel, w, h);
  const bB = getSelectionBounds(newSel, w, h);
  if (bA.empty) return null;

  const roi =
    mode === 'add'
      ? {
          minX: Math.min(bA.minX, bB.empty ? bA.minX : bB.minX),
          minY: Math.min(bA.minY, bB.empty ? bA.minY : bB.minY),
          maxX: Math.max(bA.maxX, bB.empty ? bA.maxX : bB.maxX),
          maxY: Math.max(bA.maxY, bB.empty ? bA.maxY : bB.maxY),
          empty: false,
        }
      : mode === 'subtract'
        ? bA
        : intersectBounds(bA, bB);

  if (!roi || roi.empty) {
    return { contourPath: '', originX: 0, originY: 0, scale: 1 };
  }

  const roiW = roi.maxX - roi.minX;
  const roiH = roi.maxY - roi.minY;
  const scale = Math.min(1, maxPreviewDim / Math.max(roiW, roiH));
  const bufW = Math.max(2, Math.ceil(roiW * scale));
  const bufH = Math.max(2, Math.ceil(roiH * scale));
  const buf = new Uint8Array(bufW * bufH);

  rasterizeSelectionIntoBuffer(existingSel, buf, bufW, bufH, roi, 'set', roi.minX, roi.minY, scale);
  if (mode === 'add') {
    rasterizeSelectionIntoBuffer(newSel, buf, bufW, bufH, bB, 'add', roi.minX, roi.minY, scale);
  } else if (mode === 'subtract') {
    const ix = intersectBounds(bA, bB);
    if (!ix.empty) {
      rasterizeSelectionIntoBuffer(newSel, buf, bufW, bufH, ix, 'subtract', roi.minX, roi.minY, scale);
    }
  } else if (mode === 'intersect') {
    rasterizeSelectionIntoBuffer(newSel, buf, bufW, bufH, roi, 'intersect', roi.minX, roi.minY, scale);
  }

  const contourPath = maskToContourPath(buf, bufW, bufH, 1);
  return {
    contourPath,
    originX: roi.minX,
    originY: roi.minY,
    scale,
  };
}

/**
 * Combines two selections using Photoshop boolean modes:
 * 'replace' | 'add' | 'subtract' | 'intersect'
 * Optimized to process only the minimal active bounding ROI.
 */
export function combineSelections(existingSel, newSel, mode = 'replace', docWidth = 800, docHeight = 600) {
  if (!newSel) return existingSel || null;
  if (mode === 'replace' || !existingSel) return newSel;

  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));
  const bA = getSelectionBounds(existingSel, w, h);
  const bB = getSelectionBounds(newSel, w, h);

  if (mode === 'add' && bB.empty) return existingSel;
  if (mode === 'subtract' && bA.empty) return null;

  let outMask;
  let searchBounds;

  if (mode === 'intersect') {
    const ix = intersectBounds(bA, bB);
    if (ix.empty) return null;
    outMask = new Uint8Array(w * h);
    rasterizeSelectionIntoBuffer(existingSel, outMask, w, h, ix, 'set');
    rasterizeSelectionIntoBuffer(newSel, outMask, w, h, ix, 'intersect');
    searchBounds = ix;
  } else if (mode === 'subtract') {
    const ix = intersectBounds(bA, bB);
    if (existingSel.type === 'mask' && existingSel.mask?.length === w * h) {
      if (ix.empty) return existingSel;
      outMask = new Uint8Array(existingSel.mask);
    } else {
      outMask = new Uint8Array(w * h);
      rasterizeSelectionIntoBuffer(existingSel, outMask, w, h, bA, 'set');
    }
    if (!ix.empty) {
      rasterizeSelectionIntoBuffer(newSel, outMask, w, h, ix, 'subtract');
    }
    searchBounds = bA;
  } else {
    // 'add'
    if (existingSel.type === 'mask' && existingSel.mask?.length === w * h) {
      outMask = new Uint8Array(existingSel.mask);
    } else {
      outMask = new Uint8Array(w * h);
      rasterizeSelectionIntoBuffer(existingSel, outMask, w, h, bA, 'set');
    }
    rasterizeSelectionIntoBuffer(newSel, outMask, w, h, bB, 'add');
    searchBounds = {
      minX: Math.min(bA.empty ? bB.minX : bA.minX, bB.minX),
      minY: Math.min(bA.empty ? bB.minY : bA.minY, bB.minY),
      maxX: Math.max(bA.empty ? bB.maxX : bA.maxX, bB.maxX),
      maxY: Math.max(bA.empty ? bB.maxY : bA.maxY, bB.maxY),
      empty: false,
    };
  }

  // Find tight bounding box strictly within searchBounds
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = searchBounds.minY; y < searchBounds.maxY; y++) {
    const row = y * w;
    for (let x = searchBounds.minX; x < searchBounds.maxX; x++) {
      if (outMask[row + x] > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null; // Empty selection
  }

  const selW = maxX - minX + 1;
  const selH = maxY - minY + 1;
  const contourStep = Math.max(1, Math.min(4, Math.ceil(Math.max(selW, selH) / 450)));
  const contourPath = maskToContourPath(outMask, w, h, contourStep, {
    minX,
    minY,
    maxX: maxX + 1,
    maxY: maxY + 1,
  });

  return {
    type: 'mask',
    mask: outMask,
    maskWidth: w,
    maskHeight: h,
    contourPath,
    contourOriginX: minX,
    contourOriginY: minY,
    x: minX,
    y: minY,
    width: selW,
    height: selH,
    feather: newSel.feather ?? existingSel.feather ?? 0,
  };
}

/**
 * Magic Wand Selection by color tolerance.
 * Supports contiguous flood-fill OR global non-contiguous matching,
 * anti-aliasing, and contour path generation.
 */
export function magicWandSelect(ctx, arg2, arg3, arg4, arg5, arg6) {
  let width, height, startX, startY, tolerance = 32, contiguous = true;

  if (typeof arg4 === 'object' && arg4 !== null) {
    width = ctx.canvas?.width || 800;
    height = ctx.canvas?.height || 600;
    startX = arg2;
    startY = arg3;
    tolerance = arg4.tolerance ?? 32;
    contiguous = arg4.contiguous !== undefined ? arg4.contiguous : true;
  } else if (typeof arg5 === 'number' || typeof arg6 === 'number') {
    width = arg2;
    height = arg3;
    startX = arg4;
    startY = arg5;
    tolerance = arg6 ?? 32;
  } else {
    width = ctx.canvas?.width || 800;
    height = ctx.canvas?.height || 600;
    startX = arg2;
    startY = arg3;
    tolerance = arg4 ?? 32;
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const mask = new Uint8Array(width * height);

  const sx = Math.max(0, Math.min(width - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(startY)));
  const startIdx = (sy * width + sx) * 4;
  const targetR = data[startIdx];
  const targetG = data[startIdx + 1];
  const targetB = data[startIdx + 2];
  const targetA = data[startIdx + 3];

  const tolSq = tolerance * tolerance * 3;
  let minX = sx, maxX = sx, minY = sy, maxY = sy;

  if (contiguous) {
    const queue = [sx, sy];
    mask[sy * width + sx] = 255;

    while (queue.length > 0) {
      const cy = queue.pop();
      const cx = queue.pop();
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      const neighbors = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];

      for (const [nx, ny] of neighbors) {
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const nIdx = ny * width + nx;
          if (mask[nIdx] === 0) {
            const pIdx = nIdx * 4;
            const dr = data[pIdx] - targetR;
            const dg = data[pIdx + 1] - targetG;
            const db = data[pIdx + 2] - targetB;
            const da = data[pIdx + 3] - targetA;
            const distSq = dr * dr + dg * dg + db * db + da * da;
            if (distSq <= tolSq) {
              mask[nIdx] = 255;
              queue.push(nx, ny);
            }
          }
        }
      }
    }
  } else {
    // Non-contiguous: match across entire image
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const nIdx = row + x;
        const pIdx = nIdx * 4;
        const dr = data[pIdx] - targetR;
        const dg = data[pIdx + 1] - targetG;
        const db = data[pIdx + 2] - targetB;
        const da = data[pIdx + 3] - targetA;
        if (dr * dr + dg * dg + db * db + da * da <= tolSq) {
          mask[nIdx] = 255;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  const selW = Math.max(1, maxX - minX + 1);
  const selH = Math.max(1, maxY - minY + 1);
  const contourStep = Math.max(1, Math.min(4, Math.round(Math.max(selW, selH) / 180)));
  const contourPath = maskToContourPath(mask, width, height, contourStep);

  // Also extract boundary points for legacy callers
  const points = [];
  const step = Math.max(2, Math.round(Math.max(selW, selH) / 60));
  for (let y = minY; y <= maxY; y += step) {
    for (let x = minX; x <= maxX; x += step) {
      if (mask[y * width + x] > 127) {
        const isEdge =
          x === 0 || x === width - 1 || y === 0 || y === height - 1 ||
          mask[y * width + (x - 1)] === 0 || mask[y * width + (x + 1)] === 0 ||
          mask[(y - 1) * width + x] === 0 || mask[(y + 1) * width + x] === 0;
        if (isEdge) points.push({ x, y });
      }
    }
  }
  if (points.length < 3) {
    points.push({ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY });
  }

  return {
    mask,
    maskWidth: width,
    maskHeight: height,
    contourPath,
    points,
    x: minX,
    y: minY,
    width: selW,
    height: selH,
  };
}

// ============================================================================
// MAGNETIC LASSO: Sobel Edge Gradient Map & Edge Snapping
// ============================================================================

export function computeEdgeGradientMap(imageData) {
  const { width, height, data } = imageData;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    lum[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  const grad = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const gx =
        -lum[i - width - 1] + lum[i - width + 1] -
        2 * lum[i - 1] + 2 * lum[i + 1] -
        lum[i + width - 1] + lum[i + width + 1];
      const gy =
        -lum[i - width - 1] - 2 * lum[i - width] - lum[i - width + 1] +
        lum[i + width - 1] + 2 * lum[i + width] + lum[i + width + 1];
      grad[i] = Math.min(255, Math.hypot(gx, gy) * 0.25);
    }
  }
  return { grad, width, height };
}

export function snapToNearestEdge(edgeMap, x, y, searchRadius = 10, contrastThreshold = 10) {
  if (!edgeMap || !edgeMap.grad) return { x, y, snapped: false };
  const { grad, width, height } = edgeMap;
  const cx = Math.max(0, Math.min(width - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(height - 1, Math.round(y)));
  const r = Math.max(2, Math.min(40, Math.round(searchRadius)));
  const minThreshold = Math.max(4, contrastThreshold * 0.8);

  let bestX = cx;
  let bestY = cy;
  let bestScore = -1;

  for (let dy = -r; dy <= r; dy++) {
    const ny = cy + dy;
    if (ny < 0 || ny >= height) continue;
    for (let dx = -r; dx <= r; dx++) {
      const nx = cx + dx;
      if (nx < 0 || nx >= width) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > r) continue;
      const g = grad[ny * width + nx];
      if (g < minThreshold) continue;
      // Favor strong edges closer to cursor
      const score = g - dist * 1.5;
      if (score > bestScore) {
        bestScore = score;
        bestX = nx;
        bestY = ny;
      }
    }
  }

  return bestScore > 0 ? { x: bestX, y: bestY, snapped: true } : { x: cx, y: cy, snapped: false };
}

// ============================================================================
// OBJECT SELECTION TOOL: Foreground Isolation inside Dragged Box
// ============================================================================

export function objectSelectInRect(ctx, rx, ry, rw, rh, docW, docH) {
  const x0 = Math.max(0, Math.round(rx));
  const y0 = Math.max(0, Math.round(ry));
  const x1 = Math.min(docW, Math.round(rx + rw));
  const y1 = Math.min(docH, Math.round(ry + rh));
  const boxW = x1 - x0;
  const boxH = y1 - y0;
  if (boxW < 4 || boxH < 4) return null;

  const imgData = ctx.getImageData(0, 0, docW, docH);
  const data = imgData.data;

  // Sample border pixels of the box as background reference
  let bgR = 0, bgG = 0, bgB = 0, bgA = 0, bgCount = 0;
  const samplePx = (px, py) => {
    const i = (py * docW + px) * 4;
    bgR += data[i];
    bgG += data[i + 1];
    bgB += data[i + 2];
    bgA += data[i + 3];
    bgCount++;
  };
  for (let x = x0; x < x1; x += 2) {
    samplePx(x, y0);
    samplePx(x, y1 - 1);
  }
  for (let y = y0; y < y1; y += 2) {
    samplePx(x0, y);
    samplePx(x1 - 1, y);
  }
  if (bgCount > 0) {
    bgR /= bgCount;
    bgG /= bgCount;
    bgB /= bgCount;
    bgA /= bgCount;
  }

  const mask = new Uint8Array(docW * docH);
  let minX = docW, minY = docH, maxX = -1, maxY = -1;
  const centerX = (x0 + x1) / 2;
  const centerY = (y0 + y1) / 2;

  for (let y = y0; y < y1; y++) {
    const row = y * docW;
    for (let x = x0; x < x1; x++) {
      const pIdx = (row + x) * 4;
      const a = data[pIdx + 3];
      if (a < 20) continue;
      const dr = data[pIdx] - bgR;
      const dg = data[pIdx + 1] - bgG;
      const db = data[pIdx + 2] - bgB;
      const colorDist = Math.hypot(dr, dg, db);
      // Combine color contrast against border + center bias
      const normDist = Math.hypot((x - centerX) / (boxW / 2), (y - centerY) / (boxH / 2));
      const isForeground = bgA < 20 ? a > 30 : colorDist > 28 + normDist * 14;
      if (isForeground) {
        mask[row + x] = 255;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback to box rect if uniform region
  if (maxX < minX || maxY < minY) {
    return {
      type: 'rect',
      x: x0,
      y: y0,
      width: boxW,
      height: boxH,
      feather: 0,
    };
  }

  const selW = maxX - minX + 1;
  const selH = maxY - minY + 1;
  const contourStep = Math.max(1, Math.min(3, Math.round(Math.max(selW, selH) / 160)));
  const contourPath = maskToContourPath(mask, docW, docH, contourStep);

  return {
    type: 'mask',
    mask,
    maskWidth: docW,
    maskHeight: docH,
    contourPath,
    x: minX,
    y: minY,
    width: selW,
    height: selH,
    feather: 0,
  };
}

/**
 * Delete pixels on a canvas inside an active selection
 */
export function deletePixelsInSelection(ctx, width, height, selection) {
  if (!selection) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  if (selection.type === 'rect') {
    const { x, y, width: w, height: h } = selection;
    const minX = Math.max(0, Math.min(Math.round(x), Math.round(x + w)));
    const maxX = Math.min(width, Math.max(Math.round(x), Math.round(x + w)));
    const minY = Math.max(0, Math.min(Math.round(y), Math.round(y + h)));
    const maxY = Math.min(height, Math.max(Math.round(y), Math.round(y + h)));

    for (let cy = minY; cy < maxY; cy++) {
      for (let cx = minX; cx < maxX; cx++) {
        const idx = (cy * width + cx) * 4;
        data[idx + 3] = 0;
      }
    }
  } else if (selection.type === 'ellipse') {
    const cx = selection.x + selection.width / 2;
    const cy = selection.y + selection.height / 2;
    const rX = Math.abs(selection.width / 2);
    const rY = Math.abs(selection.height / 2);
    if (rX <= 0 || rY <= 0) return;

    const minX = Math.max(0, Math.floor(cx - rX));
    const maxX = Math.min(width, Math.ceil(cx + rX));
    const minY = Math.max(0, Math.floor(cy - rY));
    const maxY = Math.min(height, Math.ceil(cy + rY));

    for (let y = minY; y < maxY; y++) {
      for (let x = minX; x < maxX; x++) {
        const dx = (x - cx) / rX;
        const dy = (y - cy) / rY;
        if (dx * dx + dy * dy <= 1) {
          const idx = (y * width + x) * 4;
          data[idx + 3] = 0;
        }
      }
    }
  } else if (selection.type === 'lasso' || selection.type === 'polygon') {
    const points = selection.points || [];
    if (points.length < 3) return;

    let minX = width, maxX = 0, minY = height, maxY = 0;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    minX = Math.max(0, Math.floor(minX));
    maxX = Math.min(width, Math.ceil(maxX));
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(height, Math.ceil(maxY));

    for (let y = minY; y < maxY; y++) {
      for (let x = minX; x < maxX; x++) {
        if (isPointInPolygon([x, y], points)) {
          const idx = (y * width + x) * 4;
          data[idx + 3] = 0;
        }
      }
    }
  } else if ((selection.type === 'wand' || selection.type === 'mask') && selection.mask) {
    const mask = selection.mask;
    const mW = selection.maskWidth || width;
    const mH = selection.maskHeight || height;
    const ox = Math.round(selection.offsetX || 0);
    const oy = Math.round(selection.offsetY || 0);
    for (let y = 0; y < height; y++) {
      const my = y - oy;
      if (my < 0 || my >= mH) continue;
      for (let x = 0; x < width; x++) {
        const mx = x - ox;
        if (mx < 0 || mx >= mW) continue;
        const mVal = mask[my * mW + mx];
        if (mVal > 0) {
          const alpha = mVal > 1 ? mVal / 255 : 1;
          const pIdx = (y * width + x) * 4 + 3;
          data[pIdx] = Math.round(data[pIdx] * (1 - alpha));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * High-level helper: Delete pixels inside selection from a dataURL
 */
export async function deletePixelsInsideSelection(
  dataUrl,
  selection,
  layerPos = { x: 0, y: 0 },
  layerSize = null
) {
  if (!dataUrl || !selection) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = layerSize?.width || img.naturalWidth || img.width;
      const h = layerSize?.height || img.naturalHeight || img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      const localSelection = {
        ...selection,
        x: (selection.x || 0) - (layerPos.x || 0),
        y: (selection.y || 0) - (layerPos.y || 0),
        offsetX: -(layerPos.x || 0),
        offsetY: -(layerPos.y || 0),
        points: selection.points
          ? selection.points.map((p) => ({
            x: p.x - (layerPos.x || 0),
            y: p.y - (layerPos.y || 0),
          }))
          : undefined,
      };

      deletePixelsInSelection(ctx, w, h, localSelection);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Extract pixels inside an active selection into a transparent PNG dataUrl
 */
export async function extractPixelsFromSelection(
  dataUrl,
  selection,
  layerPos = { x: 0, y: 0 },
  layerSize = null
) {
  if (!dataUrl || !selection) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const origW = layerSize?.width || img.naturalWidth || img.width;
      const origH = layerSize?.height || img.naturalHeight || img.height;

      const selX = Math.round(selection.x ?? 0);
      const selY = Math.round(selection.y ?? 0);
      const selW = Math.max(1, Math.round(selection.width ?? 1));
      const selH = Math.max(1, Math.round(selection.height ?? 1));

      const lX = Math.round(layerPos.x ?? 0);
      const lY = Math.round(layerPos.y ?? 0);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = selW;
      outCanvas.height = selH;
      const outCtx = outCanvas.getContext('2d');

      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = origW;
      fullCanvas.height = origH;
      const fullCtx = fullCanvas.getContext('2d');
      fullCtx.drawImage(img, 0, 0, origW, origH);

      const relX = selX - lX;
      const relY = selY - lY;

      outCtx.drawImage(fullCanvas, relX, relY, selW, selH, 0, 0, selW, selH);

      if (selection.type === 'ellipse') {
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = selW;
        maskCanvas.height = selH;
        const mCtx = maskCanvas.getContext('2d');
        mCtx.fillStyle = '#000000';
        mCtx.beginPath();
        mCtx.ellipse(selW / 2, selH / 2, selW / 2, selH / 2, 0, 0, Math.PI * 2);
        mCtx.fill();

        outCtx.globalCompositeOperation = 'destination-in';
        outCtx.drawImage(maskCanvas, 0, 0);
      } else if (selection.type === 'lasso' || selection.type === 'polygon') {
        const points = selection.points || [];
        if (points.length >= 3) {
          const maskCanvas = document.createElement('canvas');
          maskCanvas.width = selW;
          maskCanvas.height = selH;
          const mCtx = maskCanvas.getContext('2d');
          mCtx.fillStyle = '#000000';
          mCtx.beginPath();
          points.forEach((p, idx) => {
            const px = p.x - selX;
            const py = p.y - selY;
            if (idx === 0) mCtx.moveTo(px, py);
            else mCtx.lineTo(px, py);
          });
          mCtx.closePath();
          mCtx.fill();

          outCtx.globalCompositeOperation = 'destination-in';
          outCtx.drawImage(maskCanvas, 0, 0);
        }
      } else if ((selection.type === 'mask' || selection.type === 'wand') && selection.mask) {
        const outImg = outCtx.getImageData(0, 0, selW, selH);
        const oData = outImg.data;
        const mW = selection.maskWidth || origW;
        const mH = selection.maskHeight || origH;
        for (let y = 0; y < selH; y++) {
          const my = selY + y;
          if (my < 0 || my >= mH) continue;
          for (let x = 0; x < selW; x++) {
            const mx = selX + x;
            if (mx < 0 || mx >= mW) continue;
            const mVal = selection.mask[my * mW + mx];
            const alpha = mVal > 1 ? mVal / 255 : mVal ? 1 : 0;
            oData[(y * selW + x) * 4 + 3] = Math.round(oData[(y * selW + x) * 4 + 3] * alpha);
          }
        }
        outCtx.putImageData(outImg, 0, 0);
      }

      resolve({
        dataUrl: outCanvas.toDataURL('image/png'),
        width: selW,
        height: selH,
        x: selX,
        y: selY,
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function edt1d(f, n, v, z, d) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

function computeSquaredDistanceField(roiMask, rw, rh, targetForeground) {
  const INF = 1e12;
  const maxDim = Math.max(rw, rh);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);
  const grid = new Float64Array(rw * rh);

  for (let i = 0; i < rw * rh; i++) {
    const isFg = roiMask[i] > 127;
    grid[i] = (targetForeground ? isFg : !isFg) ? 0 : INF;
  }

  // Columns
  for (let x = 0; x < rw; x++) {
    for (let y = 0; y < rh; y++) f[y] = grid[y * rw + x];
    edt1d(f, rh, v, z, d);
    for (let y = 0; y < rh; y++) grid[y * rw + x] = d[y];
  }

  // Rows
  for (let y = 0; y < rh; y++) {
    const row = y * rw;
    for (let x = 0; x < rw; x++) f[x] = grid[row + x];
    edt1d(f, rw, v, z, d);
    for (let x = 0; x < rw; x++) grid[row + x] = d[x];
  }

  return grid;
}

/**
 * Expands (deltaPx > 0) or contracts (deltaPx < 0) the active selection boundary
 * by the specified number of pixels while preserving selection type (for rect/ellipse)
 * and feather/inverted metadata, without mutating any image or layer pixels.
 */
export function modifySelectionByPixels(selection, deltaPx, docWidth = 800, docHeight = 600) {
  if (!selection) return null;
  const delta = Number(deltaPx);
  if (!Number.isFinite(delta) || delta === 0) return selection;

  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));

  if (selection.type === 'rect' || selection.type === 'ellipse') {
    const x1 = Math.max(0, (selection.x || 0) - delta);
    const y1 = Math.max(0, (selection.y || 0) - delta);
    const x2 = Math.min(w, (selection.x || 0) + (selection.width || 0) + delta);
    const y2 = Math.min(h, (selection.y || 0) + (selection.height || 0) + delta);
    if (x2 <= x1 || y2 <= y1) return null;
    return {
      ...selection,
      x: Math.round(x1),
      y: Math.round(y1),
      width: Math.round(x2 - x1),
      height: Math.round(y2 - y1),
    };
  }

  const baseBounds = getSelectionBounds(selection, w, h);
  if (baseBounds.empty) return null;

  const radius = Math.abs(delta);
  const pad = Math.ceil(radius) + 2;
  const rMinX = Math.max(0, baseBounds.minX - pad);
  const rMinY = Math.max(0, baseBounds.minY - pad);
  const rMaxX = Math.min(w, baseBounds.maxX + pad);
  const rMaxY = Math.min(h, baseBounds.maxY + pad);
  const rw = Math.max(1, rMaxX - rMinX);
  const rh = Math.max(1, rMaxY - rMinY);

  const fullMask = selectionToMask(selection, w, h);
  const roiMask = new Uint8Array(rw * rh);
  for (let y = 0; y < rh; y++) {
    const srcOff = (rMinY + y) * w + rMinX;
    const dstOff = y * rw;
    for (let x = 0; x < rw; x++) {
      roiMask[dstOff + x] = fullMask[srcOff + x];
    }
  }

  const isExpand = delta > 0;
  const distSq = computeSquaredDistanceField(roiMask, rw, rh, isExpand);
  const radiusSq = radius * radius;
  const outMask = new Uint8Array(w * h);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < rh; y++) {
    const docY = rMinY + y;
    const roiRow = y * rw;
    const outRow = docY * w;
    for (let x = 0; x < rw; x++) {
      const docX = rMinX + x;
      const keep = isExpand
        ? roiMask[roiRow + x] > 127 || distSq[roiRow + x] <= radiusSq
        : roiMask[roiRow + x] > 127 && distSq[roiRow + x] > radiusSq;
      if (keep) {
        outMask[outRow + docX] = 255;
        if (docX < minX) minX = docX;
        if (docX > maxX) maxX = docX;
        if (docY < minY) minY = docY;
        if (docY > maxY) maxY = docY;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const selW = maxX - minX + 1;
  const selH = maxY - minY + 1;
  const contourStep = Math.max(1, Math.min(4, Math.ceil(Math.max(selW, selH) / 450)));
  const contourPath = maskToContourPath(outMask, w, h, contourStep, {
    minX,
    minY,
    maxX: maxX + 1,
    maxY: maxY + 1,
  });

  return {
    type: 'mask',
    mask: outMask,
    maskWidth: w,
    maskHeight: h,
    contourPath,
    contourOriginX: minX,
    contourOriginY: minY,
    x: minX,
    y: minY,
    width: selW,
    height: selH,
    feather: selection.feather || 0,
    inverted: Boolean(selection.inverted),
  };
}

/**
 * Transforms a selection boundary (`originSelection`) from `originBox` to `targetBox`
 * (`{ x, y, width, height, rotation }`) without mutating any image or layer pixels.
 */
export function transformSelectionByBox(
  originSelection,
  originBox,
  targetBox,
  docWidth = 800,
  docHeight = 600
) {
  if (!originSelection || !originBox || !targetBox) return originSelection || null;

  const w = Math.max(1, Math.round(docWidth));
  const h = Math.max(1, Math.round(docHeight));
  const rotDeg = Number(targetBox.rotation || 0);
  const hasRot = Math.abs(rotDeg) >= 0.01;

  if ((originSelection.type === 'rect' || originSelection.type === 'ellipse') && !hasRot) {
    return {
      ...originSelection,
      x: Math.round(targetBox.x),
      y: Math.round(targetBox.y),
      width: Math.max(1, Math.round(targetBox.width)),
      height: Math.max(1, Math.round(targetBox.height)),
    };
  }

  const origW = Math.max(1, Number(originBox.width) || 1);
  const origH = Math.max(1, Number(originBox.height) || 1);
  const tgtW = Math.max(1, Number(targetBox.width) || 1);
  const tgtH = Math.max(1, Number(targetBox.height) || 1);
  const sx = tgtW / origW;
  const sy = tgtH / origH;

  const origCx = (Number(originBox.x) || 0) + origW / 2;
  const origCy = (Number(originBox.y) || 0) + origH / 2;
  const tgtCx = (Number(targetBox.x) || 0) + tgtW / 2;
  const tgtCy = (Number(targetBox.y) || 0) + tgtH / 2;
  const rad = (rotDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);

  // Vector lasso / polygon: transform points directly
  if (
    (originSelection.type === 'lasso' || originSelection.type === 'polygon') &&
    Array.isArray(originSelection.points) &&
    originSelection.points.length >= 3
  ) {
    const nextPoints = originSelection.points.map((pt) => {
      const lx = (pt.x - origCx) * sx;
      const ly = (pt.y - origCy) * sy;
      return {
        x: tgtCx + (lx * cosR - ly * sinR),
        y: tgtCy + (lx * sinR + ly * cosR),
      };
    });
    const nextBounds = getSelectionBounds({ ...originSelection, points: nextPoints }, w, h);
    return {
      ...originSelection,
      points: nextPoints,
      x: nextBounds.minX,
      y: nextBounds.minY,
      width: Math.max(1, nextBounds.maxX - nextBounds.minX),
      height: Math.max(1, nextBounds.maxY - nextBounds.minY),
    };
  }

  // Raster mask / rotated rect / rotated ellipse: inverse affine sampling (zero holes)
  const srcMask = selectionToMask(originSelection, w, h);
  const outMask = new Uint8Array(w * h);

  // Compute target rotated AABB clamped to document bounds
  const hw = tgtW / 2;
  const hh = tgtH / 2;
  const absCos = Math.abs(cosR);
  const absSin = Math.abs(sinR);
  const halfBoundW = hw * absCos + hh * absSin;
  const halfBoundH = hw * absSin + hh * absCos;

  const scanMinX = Math.max(0, Math.floor(tgtCx - halfBoundW) - 1);
  const scanMaxX = Math.min(w - 1, Math.ceil(tgtCx + halfBoundW) + 1);
  const scanMinY = Math.max(0, Math.floor(tgtCy - halfBoundH) - 1);
  const scanMaxY = Math.min(h - 1, Math.ceil(tgtCy + halfBoundH) + 1);

  const invCos = Math.cos(-rad);
  const invSin = Math.sin(-rad);
  const invSx = 1 / sx;
  const invSy = 1 / sy;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let dy = scanMinY; dy <= scanMaxY; dy++) {
    const vy = dy + 0.5 - tgtCy;
    const outRow = dy * w;
    for (let dx = scanMinX; dx <= scanMaxX; dx++) {
      const vx = dx + 0.5 - tgtCx;
      const rx = vx * invCos - vy * invSin;
      const ry = vx * invSin + vy * invCos;
      const srcX = Math.floor(origCx + rx * invSx);
      const srcY = Math.floor(origCy + ry * invSy);
      if (srcX >= 0 && srcX < w && srcY >= 0 && srcY < h) {
        if (srcMask[srcY * w + srcX] > 127) {
          outMask[outRow + dx] = 255;
          if (dx < minX) minX = dx;
          if (dx > maxX) maxX = dx;
          if (dy < minY) minY = dy;
          if (dy > maxY) maxY = dy;
        }
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const selW = maxX - minX + 1;
  const selH = maxY - minY + 1;
  const contourStep = Math.max(1, Math.min(4, Math.ceil(Math.max(selW, selH) / 450)));
  const contourPath = maskToContourPath(outMask, w, h, contourStep, {
    minX,
    minY,
    maxX: maxX + 1,
    maxY: maxY + 1,
  });

  return {
    type: 'mask',
    mask: outMask,
    maskWidth: w,
    maskHeight: h,
    contourPath,
    contourOriginX: minX,
    contourOriginY: minY,
    x: minX,
    y: minY,
    width: selW,
    height: selH,
    feather: originSelection.feather || 0,
    inverted: Boolean(originSelection.inverted),
  };
}
