import { useState, useEffect, useRef, useCallback } from 'react';

const savedPositions = new Map();

function getEventClientCoords(e) {
  if (e.touches && e.touches.length > 0) {
    return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
  }
  if (e.changedTouches && e.changedTouches.length > 0) {
    return { clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY };
  }
  return { clientX: e.clientX, clientY: e.clientY };
}

/**
 * Reusable hook for dragging floating dialogs by their header within viewport bounds.
 */
export function useDraggableModal({
  isOpen,
  defaultWidth = 420,
  defaultHeight = 320,
  initialPosition = null,
  persistKey = null,
} = {}) {
  const modalRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const computeCentered = useCallback(
    (w = defaultWidth, h = defaultHeight) => {
      if (typeof window === 'undefined') return { x: 40, y: 60 };
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const clampedW = Math.min(w, vw - 16);
      const clampedH = Math.min(h, vh - 16);
      const maxX = Math.max(8, vw - clampedW - 8);
      const maxY = Math.max(8, vh - clampedH - 8);

      if (persistKey && savedPositions.has(persistKey)) {
        const stored = savedPositions.get(persistKey);
        return {
          x: Math.max(8, Math.min(maxX, stored.x)),
          y: Math.max(8, Math.min(maxY, stored.y)),
        };
      }

      if (initialPosition) {
        return {
          x: Math.max(8, Math.min(maxX, initialPosition.x)),
          y: Math.max(8, Math.min(maxY, initialPosition.y)),
        };
      }

      return {
        x: Math.max(8, Math.round((vw - clampedW) / 2)),
        y: Math.max(8, Math.round((vh - clampedH) / 2)),
      };
    },
    [defaultWidth, defaultHeight, initialPosition, persistKey]
  );

  const [position, setPosition] = useState(() => computeCentered());

  // Recalculate clamped position when opened or resized
  useEffect(() => {
    if (!isOpen) return;

    const clampCurrent = () => {
      const el = modalRef.current;
      const w = el?.offsetWidth || defaultWidth;
      const h = el?.offsetHeight || defaultHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxX = Math.max(8, vw - w - 8);
      const maxY = Math.max(8, vh - h - 8);

      setPosition((prev) => {
        const nextX = Math.max(8, Math.min(maxX, prev.x));
        const nextY = Math.max(8, Math.min(maxY, prev.y));
        if (nextX === prev.x && nextY === prev.y) return prev;
        if (persistKey) savedPositions.set(persistKey, { x: nextX, y: nextY });
        return { x: nextX, y: nextY };
      });
    };

    const rafId = requestAnimationFrame(() => {
      const el = modalRef.current;
      const w = el?.offsetWidth || defaultWidth;
      const h = el?.offsetHeight || defaultHeight;
      if (persistKey && savedPositions.has(persistKey)) {
        clampCurrent();
      } else {
        setPosition(computeCentered(w, h));
      }
    });

    window.addEventListener('resize', clampCurrent);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', clampCurrent);
    };
  }, [isOpen, defaultWidth, defaultHeight, persistKey, computeCentered]);

  const startDrag = useCallback(
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target?.closest?.('button, input, select, textarea, a, label, [data-no-drag="true"]')) {
        return;
      }
      if (e.cancelable) e.preventDefault();

      const { clientX, clientY } = getEventClientCoords(e);
      const rect = modalRef.current?.getBoundingClientRect();
      const startX = rect ? rect.left : position.x;
      const startY = rect ? rect.top : position.y;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.userSelect = 'none';
      setIsDragging(true);

      const handleMove = (moveEvt) => {
        if (moveEvt.cancelable) moveEvt.preventDefault();
        const { clientX: mx, clientY: my } = getEventClientCoords(moveEvt);
        const el = modalRef.current;
        const w = el?.offsetWidth || defaultWidth;
        const h = el?.offsetHeight || defaultHeight;
        const maxX = Math.max(8, window.innerWidth - w - 8);
        const maxY = Math.max(8, window.innerHeight - h - 8);
        const nextX = Math.round(Math.max(8, Math.min(maxX, startX + (mx - clientX))));
        const nextY = Math.round(Math.max(8, Math.min(maxY, startY + (my - clientY))));
        if (persistKey) savedPositions.set(persistKey, { x: nextX, y: nextY });
        setPosition({ x: nextX, y: nextY });
      };

      const handleEnd = () => {
        document.body.style.userSelect = prevUserSelect;
        setIsDragging(false);
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleEnd);
        window.removeEventListener('touchmove', handleMove);
        window.removeEventListener('touchend', handleEnd);
        window.removeEventListener('touchcancel', handleEnd);
      };

      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleMove, { passive: false });
      window.addEventListener('touchend', handleEnd);
      window.addEventListener('touchcancel', handleEnd);
    },
    [position.x, position.y, defaultWidth, defaultHeight, persistKey]
  );

  return {
    modalRef,
    position,
    isDragging,
    dragHandleProps: {
      onMouseDown: startDrag,
      onTouchStart: startDrag,
    },
  };
}

export default useDraggableModal;
