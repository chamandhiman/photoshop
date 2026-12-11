/**
 * Text Clipping Mask utilities.
 *
 * Preserves the natural Photoshop/Studio visual layer order:
 *   Text Layer (mask, above) -> Image Layer (content source, below) -> Background
 *
 * Links are stored by layer ID (`textClipTargetId` on the text layer) so the
 * relationship never depends on array indices and survives reordering, undo/redo,
 * visibility toggling, and project serialization.
 */

export function getTextClipTarget(layer, allLayers = []) {
  if (!layer || layer.type !== 'text' || !layer.textClipTargetId || !Array.isArray(allLayers)) {
    return null;
  }
  return allLayers.find((l) => l && l.id === layer.textClipTargetId) || null;
}

export function isTargetOfTextClip(layer, allLayers = []) {
  if (!layer || !Array.isArray(allLayers)) return false;
  return allLayers.some(
    (l) => l && l.type === 'text' && l.textClipTargetId === layer.id
  );
}

export function findTextClipTargetLayer(layers, textLayerIndex) {
  if (!Array.isArray(layers) || textLayerIndex <= 0) return null;
  const below = layers.slice(0, textLayerIndex).reverse();

  // Prefer the nearest non-background image/blank layer below the text layer
  const nonBgImage = below.find(
    (l) =>
      l &&
      (l.type === 'image' || l.type === 'blank') &&
      l.id !== 'background' &&
      !l.isBackground &&
      !l.textClipTargetId
  );
  if (nonBgImage) return nonBgImage;

  // Fallback to any non-background visual layer below (e.g. shape)
  const nonBgVisual = below.find(
    (l) =>
      l &&
      l.type !== 'group' &&
      !l.isGroup &&
      l.id !== 'background' &&
      !l.isBackground &&
      !l.textClipTargetId
  );
  if (nonBgVisual) return nonBgVisual;

  // Final fallback: background image layer if present
  return (
    below.find(
      (l) => l && (l.type === 'image' || l.type === 'blank')
    ) || null
  );
}

export function toggleTextClippingMaskOnLayers(layers, layerId) {
  if (!Array.isArray(layers) || !layerId) return null;
  const idx = layers.findIndex((l) => l && l.id === layerId);
  if (idx <= 0) return null;
  const layer = layers[idx];
  if (!layer || layer.type !== 'text') return null;

  const isCurrentlyClipped = Boolean(layer.textClipTargetId || layer.clippingMask);
  if (isCurrentlyClipped) {
    const nextLayers = layers.map((l) => {
      if (l.id !== layerId) return l;
      const updated = { ...l, clippingMask: false };
      delete updated.textClipTargetId;
      return updated;
    });
    return { nextLayers, isClipped: false, actionLabel: 'Release Clipping Mask' };
  }

  const targetLayer = findTextClipTargetLayer(layers, idx);
  if (!targetLayer) return null;

  const nextLayers = layers.map((l) =>
    l.id === layerId
      ? { ...l, clippingMask: true, textClipTargetId: targetLayer.id }
      : l
  );
  return {
    nextLayers,
    isClipped: true,
    targetLayerId: targetLayer.id,
    actionLabel: 'Create Clipping Mask',
  };
}

/**
 * Renders a text-clipped image onto `targetCtx` in the text layer's local buffer
 * coordinate space (offset by `pad, pad`, with dimensions `lW x lH`).
 *
 * Uses the text layer's rendered alpha channel as the mask (`source-in`) and
 * draws `targetLayer` in document coordinates transformed into the text layer's
 * local space, preserving live text position, size, rotation, and image transforms.
 */
export function renderTextClippedLocalCanvas({
  ctx,
  textLayer,
  targetLayer,
  targetImage,
  targetMaskImage = null,
  drawTextFn,
  pad = 0,
  width,
  height,
}) {
  if (!ctx || !textLayer || !targetLayer || !targetImage || typeof drawTextFn !== 'function') {
    return false;
  }
  const lW = Math.max(1, width ?? textLayer.width ?? 100);
  const lH = Math.max(1, height ?? textLayer.height ?? 40);

  ctx.clearRect(0, 0, lW + pad * 2, lH + pad * 2);

  // 1. Render text layer alpha channel in local coordinates
  const maskTextLayer = {
    ...textLayer,
    color: '#000000',
    bgColor: 'transparent',
    shadowBlur: 0,
    styles: undefined,
  };
  ctx.save();
  drawTextFn(ctx, maskTextLayer, pad, pad, lW, lH);
  ctx.restore();

  // 2. Composite the target image strictly inside the text alpha channel
  ctx.save();
  ctx.globalCompositeOperation = 'source-in';

  // Transform from text-local buffer space -> document space
  const textCenterX = (textLayer.x || 0) + lW / 2;
  const textCenterY = (textLayer.y || 0) + lH / 2;
  ctx.translate(pad + lW / 2, pad + lH / 2);
  if (textLayer.rotation) {
    ctx.rotate((-(textLayer.rotation || 0) * Math.PI) / 180);
  }
  ctx.translate(-textCenterX, -textCenterY);

  // Draw target image in document space
  const tW = Math.max(1, targetLayer.width || targetImage.naturalWidth || targetImage.width || 1);
  const tH = Math.max(1, targetLayer.height || targetImage.naturalHeight || targetImage.height || 1);
  const targetCenterX = (targetLayer.x || 0) + tW / 2;
  const targetCenterY = (targetLayer.y || 0) + tH / 2;

  ctx.translate(targetCenterX, targetCenterY);
  if (targetLayer.rotation) {
    ctx.rotate(((targetLayer.rotation || 0) * Math.PI) / 180);
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, (targetLayer.opacity ?? 100) / 100));

  if (targetLayer.mask?.enabled && targetMaskImage) {
    const tmp = document.createElement('canvas');
    tmp.width = tW;
    tmp.height = tH;
    const tmpCtx = tmp.getContext('2d');
    if (tmpCtx) {
      tmpCtx.drawImage(targetImage, 0, 0, tW, tH);
      tmpCtx.globalCompositeOperation = 'destination-in';
      tmpCtx.drawImage(targetMaskImage, 0, 0, tW, tH);
      ctx.drawImage(tmp, -tW / 2, -tH / 2, tW, tH);
    }
  } else {
    ctx.drawImage(targetImage, -tW / 2, -tH / 2, tW, tH);
  }

  ctx.restore();
  return true;
}

/**
 * Composites a text-clipped pair onto a full-document export canvas (`ctx`)
 * using `destination-in` with the text layer's rendered alpha channel.
 */
export function compositeTextClippedPairOnDocument({
  ctx,
  textLayer,
  targetLayer,
  width,
  height,
  renderLayerFn,
}) {
  if (!ctx || !textLayer || !targetLayer || typeof renderLayerFn !== 'function') {
    return false;
  }

  const groupCanvas = document.createElement('canvas');
  groupCanvas.width = width;
  groupCanvas.height = height;
  const gCtx = groupCanvas.getContext('2d');
  if (!gCtx) return false;
  gCtx.imageSmoothingEnabled = true;
  gCtx.imageSmoothingQuality = 'high';

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return false;
  mCtx.imageSmoothingEnabled = true;
  mCtx.imageSmoothingQuality = 'high';

  // Render full image content source
  renderLayerFn(gCtx, targetLayer);

  // Render text alpha mask (opaque black glyphs, transparent background)
  const maskTextLayer = {
    ...textLayer,
    color: '#000000',
    bgColor: 'transparent',
    shadowBlur: 0,
    styles: undefined,
  };
  renderLayerFn(mCtx, maskTextLayer);

  // Mask image by text alpha channel
  gCtx.save();
  gCtx.globalCompositeOperation = 'destination-in';
  gCtx.drawImage(maskCanvas, 0, 0);
  gCtx.restore();

  // Composite onto main export canvas
  ctx.save();
  if (textLayer.blendMode && textLayer.blendMode !== 'normal') {
    ctx.globalCompositeOperation = textLayer.blendMode;
  }
  ctx.drawImage(groupCanvas, 0, 0);
  ctx.restore();
  return true;
}
