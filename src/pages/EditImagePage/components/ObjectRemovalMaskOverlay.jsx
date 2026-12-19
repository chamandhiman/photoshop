import { useEffect, useImperativeHandle, useRef, useState, forwardRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { selectionToMask } from '../utils/selectionUtils';

const MASK_COLOR = '#ef4444';
const MAX_STROKE_HISTORY = 30;

function checkCanvasHasMask(canvas) {
  if (!canvas) return false;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 10) return true;
  }
  return false;
}

export const ObjectRemovalMaskOverlay = forwardRef(function ObjectRemovalMaskOverlay(
  {
    targetLayer,
    docWidth,
    docHeight,
    zoom = 1,
    stageRef,
    tool = 'brush',
    brushSize = 32,
    initialSelection = null,
    disabled = false,
    onHistoryChange,
  },
  ref
) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);

  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0, visible: false });

  const maskW = Math.max(1, Math.round(targetLayer?.width || docWidth || 800));
  const maskH = Math.max(1, Math.round(targetLayer?.height || docHeight || 600));

  const notifyHistory = useCallback(() => {
    const idx = historyIndexRef.current;
    const len = historyRef.current.length;
    onHistoryChange?.({
      canUndo: idx > 0,
      canRedo: idx >= 0 && idx < len - 1,
      hasMask: checkCanvasHasMask(canvasRef.current),
    });
  }, [onHistoryChange]);

  const pushStrokeSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const sliced = historyRef.current.slice(0, historyIndexRef.current + 1);
    sliced.push(snap);
    if (sliced.length > MAX_STROKE_HISTORY) {
      sliced.shift();
    }
    historyRef.current = sliced;
    historyIndexRef.current = sliced.length - 1;
    notifyHistory();
  }, [notifyHistory]);

  // Initialize canvas and optional initial selection mask on mount / layer change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = maskW;
    canvas.height = maskH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, maskW, maskH);

    if (initialSelection && docWidth > 0 && docHeight > 0) {
      try {
        const selMask = selectionToMask(initialSelection, docWidth, docHeight);
        const imgData = ctx.createImageData(maskW, maskH);
        const out = imgData.data;
        const lx = targetLayer?.x ?? 0;
        const ly = targetLayer?.y ?? 0;
        const cx = lx + maskW / 2;
        const cy = ly + maskH / 2;
        const rad = ((targetLayer?.rotation || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const flipH = Boolean(targetLayer?.flipH);
        const flipV = Boolean(targetLayer?.flipV);

        for (let my = 0; my < maskH; my++) {
          for (let mx = 0; mx < maskW; mx++) {
            let rx = mx - maskW / 2;
            let ry = my - maskH / 2;
            if (flipH) rx = -rx;
            if (flipV) ry = -ry;
            const docX = Math.round(cx + (rx * cos - ry * sin));
            const docY = Math.round(cy + (rx * sin + ry * cos));
            if (docX >= 0 && docX < docWidth && docY >= 0 && docY < docHeight) {
              if (selMask[docY * docWidth + docX] > 10) {
                const idx = (my * maskW + mx) * 4;
                out[idx] = 239;
                out[idx + 1] = 68;
                out[idx + 2] = 68;
                out[idx + 3] = 255;
              }
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Ignore incompatible selection
      }
    }

    historyRef.current = [ctx.getImageData(0, 0, maskW, maskH)];
    historyIndexRef.current = 0;
    notifyHistory();
    // Only initialize on mount or targetLayer.id change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetLayer?.id, maskW, maskH]);

  useImperativeHandle(
    ref,
    () => ({
      undo: () => {
        if (historyIndexRef.current <= 0) return;
        historyIndexRef.current -= 1;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d', { willReadFrequently: true });
        if (ctx && historyRef.current[historyIndexRef.current]) {
          ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
        }
        notifyHistory();
      },
      redo: () => {
        if (historyIndexRef.current >= historyRef.current.length - 1) return;
        historyIndexRef.current += 1;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d', { willReadFrequently: true });
        if (ctx && historyRef.current[historyIndexRef.current]) {
          ctx.putImageData(historyRef.current[historyIndexRef.current], 0, 0);
        }
        notifyHistory();
      },
      clear: () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        pushStrokeSnapshot();
      },
      getMaskCanvas: () => canvasRef.current,
    }),
    [notifyHistory, pushStrokeSnapshot]
  );

  const clientToMaskPoint = useCallback(
    (clientX, clientY) => {
      const stageEl = stageRef?.current;
      if (!stageEl || !docWidth || !docHeight) return null;
      const rect = stageEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      const docX = ((clientX - rect.left) / rect.width) * docWidth;
      const docY = ((clientY - rect.top) / rect.height) * docHeight;

      const lx = targetLayer?.x ?? 0;
      const ly = targetLayer?.y ?? 0;
      const cx = lx + maskW / 2;
      const cy = ly + maskH / 2;

      const dx = docX - cx;
      const dy = docY - cy;
      const rad = -((targetLayer?.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      let rx = dx * cos - dy * sin;
      let ry = dx * sin + dy * cos;

      if (targetLayer?.flipH) rx = -rx;
      if (targetLayer?.flipV) ry = -ry;

      return {
        x: rx + maskW / 2,
        y: ry + maskH / 2,
      };
    },
    [stageRef, docWidth, docHeight, targetLayer, maskW, maskH]
  );

  const drawSegment = useCallback(
    (from, to) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.save();
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = MASK_COLOR;
      ctx.fillStyle = MASK_COLOR;
      ctx.lineWidth = Math.max(1, brushSize);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();

      // Ensure single-click dots have crisp round edges
      if (from.x === to.x && from.y === to.y) {
        ctx.beginPath();
        ctx.arc(to.x, to.y, Math.max(0.5, brushSize / 2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
    [tool, brushSize]
  );

  const handlePointerDown = (e) => {
    if (disabled) return;
    if (e.button === 1 || e.button === 2) return;
    e.stopPropagation();
    const pt = clientToMaskPoint(e.clientX, e.clientY);
    if (!pt) return;

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    drawSegment(pt, pt);
  };

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'touch') {
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    }
    if (!isDrawingRef.current) return;
    e.stopPropagation();
    const pt = clientToMaskPoint(e.clientX, e.clientY);
    if (!pt) return;
    const prev = lastPointRef.current || pt;
    drawSegment(prev, pt);
    lastPointRef.current = pt;
  };

  const finishStroke = (e) => {
    if (!isDrawingRef.current) return;
    e.stopPropagation();
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    pushStrokeSnapshot();
  };

  const cursorDiameter = Math.max(4, brushSize * zoom);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-testid="object-removal-mask-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={() => setCursorPos((p) => (p.visible ? { ...p, visible: false } : p))}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.55,
          pointerEvents: 'auto',
          touchAction: 'none',
          cursor: 'none',
          zIndex: 25,
        }}
      />
      {cursorPos.visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="object-removal-brush-cursor"
            style={{
              position: 'fixed',
              left: cursorPos.x,
              top: cursorPos.y,
              width: cursorDiameter,
              height: cursorDiameter,
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              border: tool === 'eraser' ? '1.5px solid #ffffff' : '1.5px solid #ef4444',
              backgroundColor: tool === 'eraser' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(239, 68, 68, 0.18)',
              boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.55)',
              pointerEvents: 'none',
              zIndex: 2500,
            }}
          />,
          document.body
        )}
    </>
  );
});

export default ObjectRemovalMaskOverlay;
