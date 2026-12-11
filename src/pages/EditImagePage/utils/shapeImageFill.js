/**
 * Shape Image Fill & Clipping Mask utilities.
 *
 * Uses the shape's actual geometry (via `drawShapeOnCanvas`) as an alpha mask
 * (`source-in`) so the chosen image is visible strictly inside the shape's
 * boundaries while preserving the shape's vector path, stroke, transforms,
 * undo/redo history, and native project serialization.
 */

export const DEFAULT_IMAGE_FILL = {
  dataUrl: '',
  naturalWidth: 0,
  naturalHeight: 0,
  fitMode: 'fill', // 'fill' (cover) | 'fit' (contain)
  offsetX: 0,
  offsetY: 0,
  scale: 1,
};

export function normalizeImageFill(imageFill) {
  if (!imageFill || typeof imageFill !== 'object') {
    return { ...DEFAULT_IMAGE_FILL };
  }
  const scaleNum = Number(imageFill.scale);
  return {
    dataUrl: typeof imageFill.dataUrl === 'string' ? imageFill.dataUrl : '',
    naturalWidth: Math.max(0, Number(imageFill.naturalWidth) || 0),
    naturalHeight: Math.max(0, Number(imageFill.naturalHeight) || 0),
    fitMode: imageFill.fitMode === 'fit' ? 'fit' : 'fill',
    offsetX: Number.isFinite(Number(imageFill.offsetX)) ? Number(imageFill.offsetX) : 0,
    offsetY: Number.isFinite(Number(imageFill.offsetY)) ? Number(imageFill.offsetY) : 0,
    scale: Number.isFinite(scaleNum) && scaleNum > 0 ? Math.max(0.1, Math.min(8, scaleNum)) : 1,
  };
}

export function hasShapeImageFill(shape) {
  return Boolean(
    shape &&
      shape.type === 'shape' &&
      shape.fillType === 'image' &&
      shape.imageFill &&
      typeof shape.imageFill.dataUrl === 'string' &&
      shape.imageFill.dataUrl.length > 0
  );
}

/**
 * Computes the destination rectangle (x, y, width, height) in shape-local
 * coordinates for drawing the fill image inside `(shapeW, shapeH)`.
 */
export function computeImageFillDrawRect(shapeW, shapeH, imgW, imgH, imageFill) {
  const sW = Math.max(1, Number(shapeW) || 1);
  const sH = Math.max(1, Number(shapeH) || 1);
  const iW = Math.max(1, Number(imgW) || sW);
  const iH = Math.max(1, Number(imgH) || sH);
  const cfg = normalizeImageFill(imageFill);

  const scaleX = sW / iW;
  const scaleY = sH / iH;
  const baseScale = cfg.fitMode === 'fit' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
  const finalScale = baseScale * cfg.scale;

  const drawW = iW * finalScale;
  const drawH = iH * finalScale;
  const drawX = (sW - drawW) / 2 + cfg.offsetX;
  const drawY = (sH - drawH) / 2 + cfg.offsetY;

  return { x: drawX, y: drawY, width: drawW, height: drawH };
}

/**
 * Renders an image clipped to a shape's exact geometry onto `ctx` at
 * `(x, y, width, height)`. Returns `true` if rendered.
 */
export function renderShapeImageFillOnCanvas({
  ctx,
  shape,
  imageElement,
  drawShapeFn,
  x = 0,
  y = 0,
  width,
  height,
}) {
  if (!ctx || !shape || !imageElement || typeof drawShapeFn !== 'function') {
    return false;
  }
  const lW = Math.max(1, Number(width ?? shape.width) || 1);
  const lH = Math.max(1, Number(height ?? shape.height) || 1);

  const imgW = imageElement.naturalWidth || imageElement.width || shape.imageFill?.naturalWidth || lW;
  const imgH = imageElement.naturalHeight || imageElement.height || shape.imageFill?.naturalHeight || lH;

  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(lW));
  off.height = Math.max(1, Math.round(lH));
  const oCtx = off.getContext('2d');
  if (!oCtx) return false;

  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = 'high';

  // 1. Render solid shape geometry to establish the clipping alpha channel
  const maskShape = {
    ...shape,
    fillColor: '#000000',
    strokeWidth: 0,
    strokeColor: 'transparent',
    strokeType: 'none',
    styles: undefined,
  };
  oCtx.save();
  drawShapeFn(oCtx, maskShape, 0, 0, lW, lH);
  oCtx.restore();

  // 2. Composite the image strictly inside the shape's alpha boundary
  const rect = computeImageFillDrawRect(lW, lH, imgW, imgH, shape.imageFill);
  oCtx.save();
  oCtx.globalCompositeOperation = 'source-in';
  oCtx.drawImage(imageElement, rect.x, rect.y, rect.width, rect.height);
  oCtx.restore();

  // 3. Draw clipped image onto target context
  ctx.save();
  ctx.drawImage(off, x, y, lW, lH);
  ctx.restore();

  return true;
}
