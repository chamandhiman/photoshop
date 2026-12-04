/**
 * Eraser Engine Utilities
 *
 * Pure pixel / canvas / ImageData engines for:
 *  - Eraser Tool (non-compounding stroke-buffered pixel erasure + Layer Mask erasing)
 *  - Background Eraser (Continuous / Once / Background Swatch sampling, Contiguous /
 *    Discontiguous / Find-Edges Sobel barrier limits, Hardness, Tolerance, Protect Foreground)
 *  - Magic Eraser (Connected / Global fill erasure, Tolerance, Anti-Aliasing, Feather,
 *    Opacity, Sample All Layers)
 */

import { drawBrushSegment, parseHexColor } from './paintEngine';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Convert stage/document coordinates to layer-local pixel coordinates,
 * accounting for layer position and rotation around the layer center.
 */
export function docPointToLayerLocal(docX, docY, layer) {
  const lx0 = layer?.x || 0;
  const ly0 = layer?.y || 0;
  const w = layer?.width || 0;
  const h = layer?.height || 0;
  const rotDeg = layer?.rotation || 0;
  if (!rotDeg || Math.abs(rotDeg) < 0.001) {
    return { x: docX - lx0, y: docY - ly0 };
  }
  const cx = lx0 + w / 2;
  const cy = ly0 + h / 2;
  const rad = (-rotDeg * Math.PI) / 180;
  const dx = docX - cx;
  const dy = docY - cy;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: dx * cos - dy * sin + w / 2,
    y: dx * sin + dy * cos + h / 2,
  };
}

/**
 * Rasterize the current activeSelection into a layer-local Uint8Array (0..255) weight mask,
 * or return null when no selection is active.
 */
export function buildLayerSelectionAlphaMask(activeSelection, layer) {
  if (!activeSelection || !layer) return null;
  const w = Math.max(1, Math.round(layer.width || 1));
  const h = Math.max(1, Math.round(layer.height || 1));
  const lx = Math.round(layer.x || 0);
  const ly = Math.round(layer.y || 0);

  if ((activeSelection.type === 'mask' || activeSelection.type === 'wand') && activeSelection.mask) {
    const out = new Uint8Array(w * h);
    const mW = activeSelection.maskWidth || w;
    const mH = activeSelection.maskHeight || h;
    for (let py = 0; py < h; py++) {
      const my = py + ly;
      if (my < 0 || my >= mH) continue;
      for (let px = 0; px < w; px++) {
        const mx = px + lx;
        if (mx < 0 || mx >= mW) continue;
        out[py * w + px] = activeSelection.mask[my * mW + mx];
      }
    }
    return out;
  }

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';

  if (activeSelection.type === 'rect') {
    ctx.fillRect((activeSelection.x || 0) - lx, (activeSelection.y || 0) - ly, activeSelection.width || 0, activeSelection.height || 0);
  } else if (activeSelection.type === 'ellipse') {
    const rx = (activeSelection.width || 0) / 2;
    const ry = (activeSelection.height || 0) / 2;
    ctx.beginPath();
    ctx.ellipse(
      (activeSelection.x || 0) - lx + rx,
      (activeSelection.y || 0) - ly + ry,
      Math.max(0.5, rx),
      Math.max(0.5, ry),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (Array.isArray(activeSelection.points) && activeSelection.points.length >= 3) {
    ctx.beginPath();
    activeSelection.points.forEach((pt, idx) => {
      const px = pt.x - lx;
      const py = pt.y - ly;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  } else {
    return null;
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) {
    out[i] = data[i * 4 + 3];
  }
  return out;
}

/**
 * Create an offscreen mask canvas matching a Uint8Array selection alpha mask.
 */
export function buildSelectionClipCanvas(selectionMask, width, height) {
  if (!selectionMask) return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(width, height);
  const d = imgData.data;
  for (let i = 0; i < selectionMask.length; i++) {
    const a = selectionMask[i];
    if (a > 0) {
      const idx = i * 4;
      d[idx] = 255;
      d[idx + 1] = 255;
      d[idx + 2] = 255;
      d[idx + 3] = a;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

/**
 * Draw an interpolated Eraser stroke segment onto the stroke alpha accumulator.
 * Reuses paintEngine's brush dab/segment renderer for consistent hardness and pen pressure.
 */
export function drawNormalEraserSegment(strokeCtx, x0, y0, x1, y1, size, hardness, pressure = 1) {
  drawBrushSegment(strokeCtx, x0, y0, x1, y1, size, hardness, 1, '#000000', pressure);
}

/**
 * Composite the stroke accumulator onto baseCanvas using non-compounding destination-out opacity,
 * optionally constrained to an active selection clip canvas.
 */
export function compositeNormalEraserStroke(
  baseCanvas,
  strokeCanvas,
  previewCanvas,
  opacityPct = 100,
  selectionClipCanvas = null
) {
  if (!baseCanvas || !strokeCanvas || !previewCanvas) return;
  const w = previewCanvas.width;
  const h = previewCanvas.height;
  const pCtx = previewCanvas.getContext('2d');
  if (!pCtx) return;

  pCtx.clearRect(0, 0, w, h);
  pCtx.drawImage(baseCanvas, 0, 0);

  let effectiveStroke = strokeCanvas;
  if (selectionClipCanvas) {
    const clipped = document.createElement('canvas');
    clipped.width = w;
    clipped.height = h;
    const cCtx = clipped.getContext('2d');
    if (cCtx) {
      cCtx.drawImage(strokeCanvas, 0, 0);
      cCtx.globalCompositeOperation = 'destination-in';
      cCtx.drawImage(selectionClipCanvas, 0, 0);
      effectiveStroke = clipped;
    }
  }

  pCtx.save();
  pCtx.globalAlpha = clamp((opacityPct ?? 100) / 100, 0.01, 1);
  pCtx.globalCompositeOperation = 'destination-out';
  pCtx.drawImage(effectiveStroke, 0, 0);
  pCtx.restore();
}

/**
 * Sample non-transparent pixel RGB near (x, y) from an RGBA Uint8ClampedArray buffer.
 * Searches outward up to 2px if exact pixel has zero alpha.
 */
export function sampleBufferColor(data, width, height, x, y) {
  const cx = clamp(Math.round(x), 0, width - 1);
  const cy = clamp(Math.round(y), 0, height - 1);
  const centerIdx = (cy * width + cx) * 4;
  if (data[centerIdx + 3] > 0) {
    return { r: data[centerIdx], g: data[centerIdx + 1], b: data[centerIdx + 2], alpha: data[centerIdx + 3] };
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  for (let dy = -2; dy <= 2; dy++) {
    const ny = cy + dy;
    if (ny < 0 || ny >= height) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const nx = cx + dx;
      if (nx < 0 || nx >= width) continue;
      const idx = (ny * width + nx) * 4;
      if (data[idx + 3] > 0) {
        sumR += data[idx];
        sumG += data[idx + 1];
        sumB += data[idx + 2];
        count++;
      }
    }
  }
  if (count > 0) {
    return {
      r: Math.round(sumR / count),
      g: Math.round(sumG / count),
      b: Math.round(sumB / count),
      alpha: 255,
    };
  }
  return { r: data[centerIdx], g: data[centerIdx + 1], b: data[centerIdx + 2], alpha: data[centerIdx + 3] };
}

/**
 * Compute normalized Sobel gradient magnitude [0..1] from RGBA origData
 * for Background Eraser's "Find Edges" foreground preservation mode.
 */
export function computeSobelEdgeMap(origData, width, height) {
  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const a = origData[idx + 3] / 255;
    lum[i] = ((0.299 * origData[idx] + 0.587 * origData[idx + 1] + 0.114 * origData[idx + 2]) / 255) * a;
  }

  const edgeMap = new Float32Array(total);
  for (let y = 1; y < height - 1; y++) {
    const rowPrev = (y - 1) * width;
    const row = y * width;
    const rowNext = (y + 1) * width;
    for (let x = 1; x < width - 1; x++) {
      const gx =
        -lum[rowPrev + x - 1] +
        lum[rowPrev + x + 1] -
        2 * lum[row + x - 1] +
        2 * lum[row + x + 1] -
        lum[rowNext + x - 1] +
        lum[rowNext + x + 1];
      const gy =
        -lum[rowPrev + x - 1] -
        2 * lum[rowPrev + x] -
        lum[rowPrev + x + 1] +
        lum[rowNext + x - 1] +
        2 * lum[rowNext + x] +
        lum[rowNext + x + 1];
      edgeMap[row + x] = clamp(Math.hypot(gx, gy) / 1.4, 0, 1);
    }
  }
  return edgeMap;
}

/**
 * Apply one Background Eraser dab against origData, writing smoothed erased alpha to imageData.
 * Tracks peak erase strength per pixel in maxEraseMap (Float32Array) so overlapping dabs
 * erase smoothly without eroding contrasted edges.
 */
export function applyBackgroundEraserDab({
  imageData,
  origData,
  edgeMap = null,
  maxEraseMap,
  cx,
  cy,
  radius,
  hardness = 75,
  tolerance = 32,
  targetRgb,
  limits = 'contiguous',
  protectForeground = false,
  fgRgb = null,
  selectionMask = null,
}) {
  if (!targetRgb || !imageData || !origData || !maxEraseMap) return false;
  const { width, height, data } = imageData;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));
  if (minX > maxX || minY > maxY) return false;

  // Map Photoshop 0..100 tolerance smoothly to Euclidean RGB distance [4..442]
  const maxDist = Math.max(4, (clamp(tolerance, 0, 100) / 100) * 441.67);
  const featherLow = maxDist * 0.65;
  const featherHigh = maxDist * 1.25;
  const fgSafeRadius = Math.max(12, maxDist * 0.65);
  const rSq = radius * radius;
  const hardRatio = clamp((hardness ?? 75) / 100, 0, 0.99);
  const useEdges = limits === 'find-edges' && edgeMap;

  let changed = false;

  const evaluatePixel = (px, py, distFromCenterSq) => {
    const pIdx = py * width + px;
    const dIdx = pIdx * 4;
    const origAlpha = origData[dIdx + 3];
    if (origAlpha === 0) return false;

    const selFactor = selectionMask ? selectionMask[pIdx] / 255 : 1;
    if (selFactor <= 0) return false;

    const r = origData[dIdx];
    const g = origData[dIdx + 1];
    const b = origData[dIdx + 2];

    const colorDist = Math.hypot(r - targetRgb.r, g - targetRgb.g, b - targetRgb.b);
    if (colorDist > featherHigh) return false;

    let colorMatch = 1;
    if (colorDist > featherLow) {
      colorMatch = clamp(1 - (colorDist - featherLow) / Math.max(1, featherHigh - featherLow), 0, 1);
    }

    let brushFalloff = 1;
    if (hardRatio < 0.99 && radius > 0) {
      const normDist = Math.sqrt(distFromCenterSq) / radius;
      if (normDist > hardRatio) {
        brushFalloff = clamp(1 - (normDist - hardRatio) / (1 - hardRatio), 0, 1);
      }
    }

    let fgProtection = 1;
    if (protectForeground && fgRgb) {
      const fgDist = Math.hypot(r - fgRgb.r, g - fgRgb.g, b - fgRgb.b);
      if (fgDist < fgSafeRadius) {
        fgProtection = clamp((fgDist / fgSafeRadius) * 0.25, 0, 1);
      }
    }

    let edgeGuard = 1;
    if (useEdges) {
      const edgeVal = edgeMap[pIdx];
      if (edgeVal > 0.16) {
        edgeGuard = clamp(1 - (edgeVal - 0.16) * 2.1, 0.08, 1);
      }
    }

    const eraseStrength = clamp(colorMatch * brushFalloff * fgProtection * edgeGuard * selFactor, 0, 1);
    if (eraseStrength > maxEraseMap[pIdx] + 0.004) {
      maxEraseMap[pIdx] = eraseStrength;
      data[dIdx + 3] = Math.round(origAlpha * (1 - eraseStrength));
      changed = true;
    }
    return true;
  };

  if (limits === 'discontiguous') {
    for (let py = minY; py <= maxY; py++) {
      const dy = py - cy;
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dSq = dx * dx + dy * dy;
        if (dSq <= rSq) {
          evaluatePixel(px, py, dSq);
        }
      }
    }
    return changed;
  }

  // Contiguous / Find-Edges: flood-fill within brush radius from center crosshair
  const seedX = clamp(Math.round(cx), minX, maxX);
  const seedY = clamp(Math.round(cy), minY, maxY);
  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const visited = new Uint8Array(boxW * boxH);
  const queue = new Int32Array(boxW * boxH * 2);
  let head = 0;
  let tail = 0;

  const tryPushSeed = (sx, sy) => {
    const localIdx = (sy - minY) * boxW + (sx - minX);
    if (visited[localIdx]) return;
    const pIdx = sy * width + sx;
    const dIdx = pIdx * 4;
    if (origData[dIdx + 3] === 0) return;
    const cDist = Math.hypot(
      origData[dIdx] - targetRgb.r,
      origData[dIdx + 1] - targetRgb.g,
      origData[dIdx + 2] - targetRgb.b
    );
    if (cDist <= featherHigh) {
      visited[localIdx] = 1;
      queue[tail++] = sx;
      queue[tail++] = sy;
    }
  };

  tryPushSeed(seedX, seedY);
  // If crosshair landed on a 1px transparent boundary, check immediate 3x3 neighbors
  if (tail === 0 && origData[(seedY * width + seedX) * 4 + 3] === 0) {
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const sx = clamp(seedX + ox, minX, maxX);
        const sy = clamp(seedY + oy, minY, maxY);
        tryPushSeed(sx, sy);
      }
    }
  }

  while (head < tail) {
    const px = queue[head++];
    const py = queue[head++];
    const dx = px - cx;
    const dy = py - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq > rSq) continue;

    evaluatePixel(px, py, dSq);

    // Edge barrier blocks propagation past strong foreground outlines in find-edges mode
    if (useEdges && edgeMap[py * width + px] > 0.34) {
      continue;
    }

    const dirs = [
      [px + 1, py],
      [px - 1, py],
      [px, py + 1],
      [px, py - 1],
    ];
    for (let i = 0; i < 4; i++) {
      const nx = dirs[i][0];
      const ny = dirs[i][1];
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
      const ndx = nx - cx;
      const ndy = ny - cy;
      if (ndx * ndx + ndy * ndy > rSq) continue;
      const lIdx = (ny - minY) * boxW + (nx - minX);
      if (visited[lIdx]) continue;

      const npIdx = ny * width + nx;
      const ndIdx = npIdx * 4;
      if (origData[ndIdx + 3] === 0) continue;

      const cDist = Math.hypot(
        origData[ndIdx] - targetRgb.r,
        origData[ndIdx + 1] - targetRgb.g,
        origData[ndIdx + 2] - targetRgb.b
      );
      if (cDist <= featherHigh) {
        visited[lIdx] = 1;
        queue[tail++] = nx;
        queue[tail++] = ny;
      }
    }
  }

  return changed;
}

/**
 * Fast separable box blur on a 2D Float32Array matte (for Magic Eraser feathering).
 */
function boxBlurFloatMatte(src, width, height, radius) {
  const r = clamp(Math.round(radius), 0, 20);
  if (r <= 0) return src;
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);
  const invWin = 1 / (2 * r + 1);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = src[row] * (r + 1);
    for (let x = 1; x <= r; x++) {
      sum += src[row + Math.min(x, width - 1)];
    }
    for (let x = 0; x < width; x++) {
      tmp[row + x] = sum * invWin;
      const removeX = Math.max(0, x - r);
      const addX = Math.min(width - 1, x + r + 1);
      sum += src[row + addX] - src[row + removeX];
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = tmp[x] * (r + 1);
    for (let y = 1; y <= r; y++) {
      sum += tmp[Math.min(y, height - 1) * width + x];
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum * invWin;
      const removeY = Math.max(0, y - r);
      const addY = Math.min(height - 1, y + r + 1);
      sum += tmp[addY * width + x] - tmp[removeY * width + x];
    }
  }

  return dst;
}

/**
 * Magic Eraser single-click operation.
 * Erases pixels matching seed pixel color within tolerance (contiguous BFS or non-contiguous global),
 * with optional anti-aliasing, feathering, opacity, Sample All Layers, and selection clipping.
 */
export function applyMagicEraserAtPoint({
  targetImageData,
  sampleImageData = null,
  seedX,
  seedY,
  tolerance = 32,
  contiguous = true,
  antiAlias = true,
  feather = 0,
  opacity = 100,
  selectionMask = null,
}) {
  if (!targetImageData) return { changed: false, reason: 'invalid' };
  const { width, height, data } = targetImageData;
  const sx = clamp(Math.round(seedX), 0, width - 1);
  const sy = clamp(Math.round(seedY), 0, height - 1);

  const sampleData = sampleImageData?.data || data;
  const seedIdx = (sy * width + sx) * 4;
  const sr = sampleData[seedIdx];
  const sg = sampleData[seedIdx + 1];
  const sb = sampleData[seedIdx + 2];
  const sa = sampleData[seedIdx + 3];

  if (sa === 0) {
    return { changed: false, reason: 'transparent' };
  }

  const maxDist = Math.max(2, (clamp(tolerance, 0, 100) / 100) * 441.67);
  const total = width * height;
  let matte = new Float32Array(total);
  const coreVisited = new Uint8Array(total);

  const colorDistance = (idx) => {
    const dr = sampleData[idx] - sr;
    const dg = sampleData[idx + 1] - sg;
    const db = sampleData[idx + 2] - sb;
    const da = sampleData[idx + 3] - sa;
    return Math.hypot(dr, dg, db, da * 0.5);
  };

  if (contiguous) {
    const queue = new Int32Array(total * 2);
    let head = 0;
    let tail = 0;
    const seedP = sy * width + sx;
    coreVisited[seedP] = 1;
    matte[seedP] = 1;
    queue[tail++] = sx;
    queue[tail++] = sy;

    while (head < tail) {
      const px = queue[head++];
      const py = queue[head++];

      const neighbors = [
        [px + 1, py],
        [px - 1, py],
        [px, py + 1],
        [px, py - 1],
      ];
      for (let i = 0; i < 4; i++) {
        const nx = neighbors[i][0];
        const ny = neighbors[i][1];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const np = ny * width + nx;
        if (coreVisited[np]) continue;
        const nIdx = np * 4;
        if (sampleData[nIdx + 3] === 0) continue;

        const dist = colorDistance(nIdx);
        if (dist <= maxDist) {
          coreVisited[np] = 1;
          matte[np] = 1;
          queue[tail++] = nx;
          queue[tail++] = ny;
        } else if (antiAlias && dist <= maxDist * 1.45) {
          coreVisited[np] = 1;
          const aa = clamp(1 - (dist - maxDist) / Math.max(1, maxDist * 0.45), 0, 1);
          if (aa > matte[np]) matte[np] = aa;
        }
      }
    }
  } else {
    for (let p = 0; p < total; p++) {
      const idx = p * 4;
      if (sampleData[idx + 3] === 0) continue;
      const dist = colorDistance(idx);
      if (dist <= maxDist) {
        coreVisited[p] = 1;
        matte[p] = 1;
      } else if (antiAlias && dist <= maxDist * 1.45) {
        const aa = clamp(1 - (dist - maxDist) / Math.max(1, maxDist * 0.45), 0, 1);
        matte[p] = aa;
      }
    }
  }

  if (feather > 0) {
    matte = boxBlurFloatMatte(matte, width, height, feather);
    matte = boxBlurFloatMatte(matte, width, height, Math.max(1, Math.round(feather * 0.6)));
  } else if (antiAlias) {
    // Gentle 1px boundary smoothstep only along core perimeter
    const smoothed = new Float32Array(matte);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = row + x;
        if (matte[p] > 0 && matte[p] < 1) {
          smoothed[p] =
            (matte[p] * 4 + matte[p - 1] + matte[p + 1] + matte[p - width] + matte[p + width]) / 8;
        }
      }
    }
    matte = smoothed;
  }

  const effOpacity = clamp((opacity ?? 100) / 100, 0.01, 1);
  let changedPixels = 0;

  for (let p = 0; p < total; p++) {
    const selFactor = selectionMask ? selectionMask[p] / 255 : 1;
    const eraseAmt = clamp(matte[p] * effOpacity * selFactor, 0, 1);
    if (eraseAmt <= 0.002) continue;

    const dIdx = p * 4;
    const origA = data[dIdx + 3];
    if (origA === 0) continue;
    const nextA = Math.round(origA * (1 - eraseAmt));
    if (nextA !== origA) {
      data[dIdx + 3] = nextA;
      changedPixels++;
    }
  }

  return { changed: changedPixels > 0, changedPixels, sampledRgb: { r: sr, g: sg, b: sb } };
}

export { parseHexColor };
