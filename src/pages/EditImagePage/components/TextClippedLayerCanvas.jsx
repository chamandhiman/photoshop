import { useEffect, useRef } from 'react';
import { renderTextClippedLocalCanvas } from '../utils/textClippingMask';

const imageElementCache = new Map();

function loadCachedImage(src, onLoad) {
  if (!src) return null;
  const cached = imageElementCache.get(src);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) return cached;
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  imageElementCache.set(src, img);
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function TextClippedLayerCanvas({
  layer,
  targetLayer,
  currentDataUrl,
  drawTextOnCanvas,
  onDoubleClick,
}) {
  const canvasRef = useRef(null);

  const lW = Math.max(1, Math.round(layer?.width || 100));
  const lH = Math.max(1, Math.round(layer?.height || 40));
  const pad = Math.max(12, Math.ceil((Number(layer?.strokeWidth) || 0) * 2 + 12));

  const targetSrc = targetLayer
    ? targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : '')
    : '';
  const maskSrc = targetLayer?.mask?.enabled ? targetLayer.mask.dataUrl : '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layer || !targetLayer || !drawTextOnCanvas) return;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isTargetHidden = Boolean(targetLayer.hidden || targetLayer.visible === false);
      if (isTargetHidden) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      const targetImg = targetSrc ? loadCachedImage(targetSrc, draw) : null;
      const maskImg = maskSrc ? loadCachedImage(maskSrc, draw) : null;

      if (!targetImg) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      renderTextClippedLocalCanvas({
        ctx,
        textLayer: layer,
        targetLayer,
        targetImage: targetImg,
        targetMaskImage: maskImg,
        drawTextFn: drawTextOnCanvas,
        pad,
        width: lW,
        height: lH,
      });
    };

    draw();
  }, [
    layer,
    targetLayer,
    targetSrc,
    maskSrc,
    drawTextOnCanvas,
    pad,
    lW,
    lH,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={lW + pad * 2}
      height={lH + pad * 2}
      data-testid={`text-clipped-canvas-${layer.id}`}
      data-text-clip-target={targetLayer?.id || ''}
      onDoubleClick={onDoubleClick}
      style={{
        position: 'absolute',
        left: -pad,
        top: -pad,
        width: lW + pad * 2,
        height: lH + pad * 2,
        pointerEvents: 'auto',
        userSelect: 'none',
        display: 'block',
      }}
    />
  );
}
