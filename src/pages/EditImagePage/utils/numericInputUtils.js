import { useEffect } from 'react';

function countDecimals(num) {
  if (!Number.isFinite(num)) return 0;
  const str = String(num);
  if (str.includes('e-')) {
    const exp = parseInt(str.split('e-')[1], 10);
    return Number.isFinite(exp) ? exp : 0;
  }
  const dotIdx = str.indexOf('.');
  return dotIdx === -1 ? 0 : str.length - dotIdx - 1;
}

/**
 * Pure helper to increment/decrement a numeric value with decimal precision
 * and min/max clamping.
 */
export function stepNumericValue(
  rawValue,
  direction,
  { min = -Infinity, max = Infinity, step = 1, shiftStep = null, large = false } = {}
) {
  const parsedStep = parseFloat(step);
  const baseStep = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1;
  const parsedShift = parseFloat(shiftStep);
  const effShiftStep =
    Number.isFinite(parsedShift) && parsedShift > 0 ? parsedShift : baseStep * 10;

  const parsedMin = min !== '' && min !== null && min !== undefined ? parseFloat(min) : -Infinity;
  const parsedMax = max !== '' && max !== null && max !== undefined ? parseFloat(max) : Infinity;
  const effMin = Number.isFinite(parsedMin) ? parsedMin : -Infinity;
  const effMax = Number.isFinite(parsedMax) ? parsedMax : Infinity;

  const parsedVal = parseFloat(rawValue);
  const baseVal = Number.isFinite(parsedVal)
    ? parsedVal
    : Number.isFinite(effMin)
      ? effMin
      : 0;

  const delta = (direction >= 0 ? 1 : -1) * (large ? effShiftStep : baseStep);
  const precision = Math.min(4, Math.max(countDecimals(baseStep), countDecimals(baseVal)));
  const rawNext = baseVal + delta;
  const clamped = Math.max(effMin, Math.min(effMax, rawNext));
  return Number(clamped.toFixed(precision));
}

function dispatchReactInputChange(input, nextValue) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  if (setter) {
    setter.call(input, String(nextValue));
  } else {
    input.value = String(nextValue);
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Delegated listener hook for panel containers (PropertiesPanel, FontSettingsModal)
 * so every <input type="number"> supports mouse-wheel and ArrowUp/Down (+ Shift/Ctrl)
 * without scrolling the panel, zooming the canvas, or triggering editor shortcuts.
 */
export function useNumericPanelEnhancer(containerRef) {
  useEffect(() => {
    const container = containerRef?.current;
    if (!container) return undefined;

    const handleWheel = (e) => {
      const input = e.target?.closest?.('input[type="number"]');
      if (!input || input.disabled || input.readOnly) return;
      if (input.dataset.numericManaged === 'true') return;
      if (Math.abs(e.deltaY) < 0.01 && Math.abs(e.deltaX) < 0.01) return;

      e.preventDefault();
      e.stopPropagation();

      const dir = (e.deltaY !== 0 ? e.deltaY : e.deltaX) < 0 ? 1 : -1;
      const next = stepNumericValue(input.value, dir, {
        min: input.min,
        max: input.max,
        step: input.step || 1,
        large: Boolean(e.shiftKey || e.ctrlKey || e.metaKey),
      });
      dispatchReactInputChange(input, next);
    };

    const handleKeyDown = (e) => {
      const input = e.target?.closest?.('input[type="number"]');
      if (!input || input.disabled || input.readOnly) return;

      e.stopPropagation();
      if (input.dataset.numericManaged === 'true') return;

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const dir = e.key === 'ArrowUp' ? 1 : -1;
        const next = stepNumericValue(input.value, dir, {
          min: input.min,
          max: input.max,
          step: input.step || 1,
          large: Boolean(e.shiftKey || e.ctrlKey || e.metaKey),
        });
        dispatchReactInputChange(input, next);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('keydown', handleKeyDown);
    return () => {
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef]);
}
