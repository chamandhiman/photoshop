import { useEffect, useRef } from 'react';
import { renderShapeImageFillOnCanvas } from '../utils/shapeImageFill';

const imageFillCache = new Map();

function loadFillImage(src, onLoad) {
  if (!src) return null;
  const cached = imageFillCache.get(src);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) return cached;
    return null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  imageFillCache.set(src, img);
  img.onload = () => onLoad?.();
  img.src = src;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function ShapeImageFillCanvas({
  layer,
  zoom = 1,
  drawShapeOnCanvas,
}) {
  const canvasRef = useRef(null);
  const lW = Math.max(1, Math.round(layer?.width || 100));
  const lH = Math.max(1, Math.round(layer?.height || 100));
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const renderScale = Math.max(1, Math.min(3, dpr * Math.max(1, Number(zoom) || 1)));

  const src = layer?.imageFill?.dataUrl || '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layer || !src || typeof drawShapeOnCanvas !== 'function') return;

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const targetW = Math.max(1, Math.round(lW * renderScale));
      const targetH = Math.max(1, Math.round(lH * renderScale));
      if (canvas.width !== targetW) canvas.width = targetW;
      if (canvas.height !== targetH) canvas.height = targetH;

      ctx.clearRect(0, 0, targetW, targetH);

      const img = loadFillImage(src, draw);
      if (!img) return;

      ctx.save();
      ctx.scale(renderScale, renderScale);
      renderShapeImageFillOnCanvas({
        ctx,
        shape: layer,
        imageElement: img,
        drawShapeFn: drawShapeOnCanvas,
        x: 0,
        y: 0,
        width: lW,
        height: lH,
      });
      ctx.restore();
    };

    draw();
  }, [layer, src, drawShapeOnCanvas, lW, lH, renderScale]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={`shape-image-fill-canvas-${layer.id}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        display: 'block',
      }}
    />
  );
}
