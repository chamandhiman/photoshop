/**
 * Computes layer dimensions and position for inserting an Assets image at
 * 100% of the canvas width while preserving its original aspect ratio.
 */
export function computeAssetWidthFillPlacement(imgW, imgH, canvasW, canvasH) {
  const safeImgW = Math.max(1, Number(imgW) || 1);
  const safeImgH = Math.max(1, Number(imgH) || 1);
  const safeCanvasW = Math.max(1, Math.round(Number(canvasW) || 1));
  const safeCanvasH = Math.max(1, Math.round(Number(canvasH) || 1));

  const scale = safeCanvasW / safeImgW;
  const width = safeCanvasW;
  const height = Math.max(1, Math.round(safeImgH * scale));
  const x = 0;
  const y = Math.round((safeCanvasH - height) / 2);

  return {
    scale,
    width,
    height,
    x,
    y,
  };
}
