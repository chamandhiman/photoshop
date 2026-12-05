/**
 * Paint Bucket (Flood Fill) & 5-Mode Gradient Canvas Utilities
 */

export function parseHexToRgba(hex = '#000000', alpha255 = 255) {
  const clean = String(hex || '#000000').trim().replace('#', '');
  let r = 0;
  let g = 0;
  let b = 0;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16) || 0;
    g = parseInt(clean[1] + clean[1], 16) || 0;
    b = parseInt(clean[2] + clean[2], 16) || 0;
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16) || 0;
    g = parseInt(clean.slice(2, 4), 16) || 0;
    b = parseInt(clean.slice(4, 6), 16) || 0;
  }
  return [r, g, b, Math.max(0, Math.min(255, Math.round(alpha255)))];
}

/**
 * Fast iterative scanline flood-fill (or global non-contiguous replace) on ImageData.
 * Respects tolerance, anti-aliasing, opacity, and optional selectionMask (Uint8Array w*h).
 */
export function floodFillImageData(
  imageData,
  startX,
  startY,
  fillHex,
  {
    tolerance = 32,
    contiguous = true,
    antiAlias = true,
    opacity = 100,
    sampleImageData = null,
    selectionMask = null,
  } = {}
) {
  const { width: w, height: h, data } = imageData;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

  if (selectionMask && selectionMask[sy * w + sx] <= 127) {
    return false;
  }

  const sampleData = sampleImageData?.data || data;
  const seedOff = (sy * w + sx) * 4;
  const sr = sampleData[seedOff];
  const sg = sampleData[seedOff + 1];
  const sb = sampleData[seedOff + 2];
  const sa = sampleData[seedOff + 3];

  const [fr, fg, fb] = parseHexToRgba(fillHex, 255);
  const opFactor = Math.max(0, Math.min(1, Number(opacity ?? 100) / 100));
  const tol = Math.max(0, Math.min(255, Number(tolerance ?? 32)));
  const softRange = antiAlias ? Math.max(4, Math.min(24, tol * 0.25 + 4)) : 0;

  const matchStrength = (idx) => {
    if (selectionMask && selectionMask[idx] <= 127) return 0;
    const off = idx * 4;
    const dr = Math.abs(sampleData[off] - sr);
    const dg = Math.abs(sampleData[off + 1] - sg);
    const db = Math.abs(sampleData[off + 2] - sb);
    const da = Math.abs(sampleData[off + 3] - sa);
    const diff = Math.max(dr, dg, db, da);
    if (diff <= tol) return 1;
    if (softRange > 0 && diff <= tol + softRange) {
      return 1 - (diff - tol) / softRange;
    }
    return 0;
  };

  const blendPixel = (idx, strength) => {
    const effA = opFactor * strength * (selectionMask ? selectionMask[idx] / 255 : 1);
    if (effA <= 0) return;
    const off = idx * 4;
    const dstA = data[off + 3] / 255;
    const outA = effA + dstA * (1 - effA);
    if (outA <= 0) return;
    data[off] = Math.round((fr * effA + data[off] * dstA * (1 - effA)) / outA);
    data[off + 1] = Math.round((fg * effA + data[off + 1] * dstA * (1 - effA)) / outA);
    data[off + 2] = Math.round((fb * effA + data[off + 2] * dstA * (1 - effA)) / outA);
    data[off + 3] = Math.round(outA * 255);
  };

  let modified = false;

  if (!contiguous) {
    for (let i = 0; i < w * h; i++) {
      const m = matchStrength(i);
      if (m > 0) {
        blendPixel(i, m);
        modified = true;
      }
    }
    return modified;
  }

  const visited = new Uint8Array(w * h);
  const stack = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop();
    const x = stack.pop();
    let lx = x;
    while (lx >= 0 && !visited[y * w + lx] && matchStrength(y * w + lx) > 0) {
      lx--;
    }
    lx++;

    let spanAbove = false;
    let spanBelow = false;
    while (lx < w && !visited[y * w + lx]) {
      const idx = y * w + lx;
      const m = matchStrength(idx);
      if (m <= 0) break;

      visited[idx] = 1;
      blendPixel(idx, m);
      modified = true;

      if (y > 0) {
        const upIdx = (y - 1) * w + lx;
        const upMatch = !visited[upIdx] && matchStrength(upIdx) > 0;
        if (!spanAbove && upMatch) {
          stack.push(lx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < h - 1) {
        const dnIdx = (y + 1) * w + lx;
        const dnMatch = !visited[dnIdx] && matchStrength(dnIdx) > 0;
        if (!spanBelow && dnMatch) {
          stack.push(lx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !dnMatch) {
          spanBelow = false;
        }
      }

      lx++;
    }
  }

  return modified;
}

function sampleStops(stops, t) {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= stops[0].offset) return stops[0].rgba;
  const last = stops[stops.length - 1];
  if (clamped >= last.offset) return last.rgba;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (clamped >= a.offset && clamped <= b.offset) {
      const span = Math.max(1e-6, b.offset - a.offset);
      const u = (clamped - a.offset) / span;
      return [
        a.rgba[0] + (b.rgba[0] - a.rgba[0]) * u,
        a.rgba[1] + (b.rgba[1] - a.rgba[1]) * u,
        a.rgba[2] + (b.rgba[2] - a.rgba[2]) * u,
        a.rgba[3] + (b.rgba[3] - a.rgba[3]) * u,
      ];
    }
  }
  return last.rgba;
}

/**
 * Renders Linear, Radial, Angle, Reflected, or Diamond gradient onto a canvas
 * following the exact drag vector (startX, startY) -> (endX, endY).
 */
export function renderGradientToCanvas(
  width,
  height,
  startX,
  startY,
  endX,
  endY,
  gradState = {},
  fgColor = '#000000',
  bgColor = '#ffffff',
  selectionMask = null
) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const gType = gradState.type || 'linear';
  const op = Math.max(0, Math.min(1, Number(gradState.opacity ?? 100) / 100));
  const reverse = Boolean(gradState.reverse);
  const dither = gradState.dither !== false;
  const transparency = gradState.transparency !== false;

  let rawStops =
    Array.isArray(gradState.stops) && gradState.stops.length >= 2
      ? gradState.stops
      : gradState.presetId === 'fg-to-transparent'
        ? [
            { offset: 0, color: fgColor || '#000000', opacity: 1 },
            { offset: 1, color: fgColor || '#000000', opacity: 0 },
          ]
        : [
            { offset: 0, color: fgColor || '#000000', opacity: 1 },
            { offset: 1, color: bgColor || '#ffffff', opacity: 1 },
          ];

  const normalizedStops = rawStops
    .map((s) => {
      const off = s.offset > 1 ? s.offset / 100 : s.offset;
      const rawStopOp = s.opacity !== undefined ? Number(s.opacity) : 1;
      const normStopOp = rawStopOp > 1 ? rawStopOp / 100 : rawStopOp;
      const stopAlpha = transparency ? Math.max(0, Math.min(1, normStopOp)) : 1;
      return {
        offset: Math.max(0, Math.min(1, reverse ? 1 - off : off)),
        rgba: parseHexToRgba(s.color || '#000000', stopAlpha * 255 * op),
      };
    })
    .sort((a, b) => a.offset - b.offset);

  const dx = endX - startX;
  const dy = endY - startY;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const baseAngle = Math.atan2(dy, dx);

  const imgData = ctx.createImageData(w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (selectionMask && selectionMask[idx] <= 0) continue;

      const vx = x - startX;
      const vy = y - startY;
      let t = 0;

      if (gType === 'radial') {
        t = Math.hypot(vx, vy) / dist;
      } else if (gType === 'angle') {
        let a = Math.atan2(vy, vx) - baseAngle;
        while (a < 0) a += Math.PI * 2;
        while (a >= Math.PI * 2) a -= Math.PI * 2;
        t = a / (Math.PI * 2);
      } else if (gType === 'reflected') {
        t = Math.abs(vx * ux + vy * uy) / dist;
      } else if (gType === 'diamond') {
        const px = vx * ux + vy * uy;
        const py = -vx * uy + vy * ux;
        t = (Math.abs(px) + Math.abs(py)) / dist;
      } else {
        t = (vx * ux + vy * uy) / dist;
      }

      const [r, g, b, a] = sampleStops(normalizedStops, t);
      const ditherNoise = dither ? (((x * 19 + y * 37) & 3) - 1.5) * 0.6 : 0;
      const selFactor = selectionMask ? selectionMask[idx] / 255 : 1;
      const off = idx * 4;
      data[off] = Math.max(0, Math.min(255, Math.round(r + ditherNoise)));
      data[off + 1] = Math.max(0, Math.min(255, Math.round(g + ditherNoise)));
      data[off + 2] = Math.max(0, Math.min(255, Math.round(b + ditherNoise)));
      data[off + 3] = Math.max(0, Math.min(255, Math.round(a * selFactor)));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}
