/**
 * Computes the local unrotated bounding box { L, R, T, B } during a layer
 * transform handle drag. Shared across desktop mouse and mobile touch/pointer
 * interactions so proportional resizing behaves identically on every device.
 */
export function computeResizedBounds({
  tw0,
  th0,
  localDx,
  localDy,
  handleType,
  isCenterResize = false,
  shiftKey = false,
  layerType = 'image',
  layerId = '',
  lockAspect,
  freeTransform = false,
}) {
  let L = 0;
  let R = tw0;
  let T = 0;
  let B = th0;

  if (['e', 'ne', 'se'].includes(handleType)) {
    R = Math.max(5, tw0 + localDx);
    if (isCenterResize) {
      L = Math.min(tw0 / 2 - 2.5, -localDx);
      R = Math.max(L + 5, tw0 + localDx);
    }
  } else if (['w', 'nw', 'sw'].includes(handleType)) {
    L = Math.min(tw0 - 5, localDx);
    if (isCenterResize) {
      R = Math.max(tw0 / 2 + 2.5, tw0 - localDx);
      L = Math.min(R - 5, localDx);
    }
  }

  if (['s', 'se', 'sw'].includes(handleType)) {
    B = Math.max(5, th0 + localDy);
    if (isCenterResize) {
      T = Math.min(th0 / 2 - 2.5, -localDy);
      B = Math.max(T + 5, th0 + localDy);
    }
  } else if (['n', 'ne', 'nw'].includes(handleType)) {
    T = Math.min(th0 - 5, localDy);
    if (isCenterResize) {
      B = Math.max(th0 / 2 + 2.5, th0 - localDy);
      T = Math.min(B - 5, localDy);
    }
  }

  const isCorner = ['nw', 'ne', 'se', 'sw'].includes(handleType);
  const isSideH = handleType === 'e' || handleType === 'w';
  const isSideV = handleType === 'n' || handleType === 's';

  const isImageLayer = layerType === 'image' || layerId === 'background';
  const isShapeLayer = layerType === 'shape';
  const imageAspectLocked = isImageLayer && lockAspect !== false;

  if (th0 > 0 && tw0 > 0) {
    const aspect = tw0 / th0;

    // 1. Corner handle proportional scaling:
    // - Image layers: locked by default (imageAspectLocked), or Shift if manually unlocked
    // - Shape layers: proportional by default (unless Shift is held to temporarily unlock)
    // - Other layers (text/group/etc.): Shift locks aspect
    const lockCornerAspect = isImageLayer
      ? !freeTransform && (imageAspectLocked || shiftKey)
      : isShapeLayer
        ? !freeTransform && (!shiftKey || lockAspect === true)
        : layerType === 'text' && lockAspect === true
          ? !freeTransform && !shiftKey
          : shiftKey;

    if (isCorner && lockCornerAspect) {
      const curW = R - L;
      const curH = B - T;
      if (curW / tw0 > curH / th0) {
        const targetH = Math.max(5, curW / aspect);
        if (isCenterResize) {
          const midY = (T + B) / 2;
          T = midY - targetH / 2;
          B = midY + targetH / 2;
        } else if (['nw', 'ne'].includes(handleType)) {
          T = B - targetH;
        } else {
          B = T + targetH;
        }
      } else {
        const targetW = Math.max(5, curH * aspect);
        if (isCenterResize) {
          const midX = (L + R) / 2;
          L = midX - targetW / 2;
          R = midX + targetW / 2;
        } else if (['nw', 'sw'].includes(handleType)) {
          L = R - targetW;
        } else {
          R = L + targetW;
        }
      }
    } else if (imageAspectLocked && isSideH) {
      // Locked image layers: side handles scale height symmetrically so the image never stretches
      const curW = Math.max(5, R - L);
      const targetH = Math.max(5, curW / aspect);
      const midY = (T + B) / 2;
      T = midY - targetH / 2;
      B = midY + targetH / 2;
    } else if (imageAspectLocked && isSideV) {
      // Locked image layers: top/bottom handles scale width symmetrically so the image never stretches
      const curH = Math.max(5, B - T);
      const targetW = Math.max(5, curH * aspect);
      const midX = (L + R) / 2;
      L = midX - targetW / 2;
      R = midX + targetW / 2;
    }
  }

  return { L, R, T, B };
}
