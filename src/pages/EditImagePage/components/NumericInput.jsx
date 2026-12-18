import { useState, useEffect, useRef } from 'react';
import { stepNumericValue } from '../utils/numericInputUtils';

/**
 * Shared controlled numeric input with:
 * - Cursor-safe direct decimal/negative typing (draft string while focused)
 * - Mouse-wheel increment/decrement (prevents panel scroll & canvas zoom)
 * - ArrowUp / ArrowDown + Shift / Ctrl large increments (stops propagation)
 * - Enter commit without blurring or ending text editing
 */
export function NumericInput({
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  shiftStep = null,
  onValueChange,
  className = '',
  allowNegative = false,
  ...rest
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const inputRef = useRef(null);
  const valueRef = useRef(value);
  const draftRef = useRef(draft);
  const onValueChangeRef = useRef(onValueChange);

  valueRef.current = value;
  draftRef.current = draft;
  onValueChangeRef.current = onValueChange;

  useEffect(() => {
    if (!isFocused) {
      setDraft(value ?? '');
    }
  }, [value, isFocused]);

  const clampNum = (num) => {
    const parsedMin = min !== '' && min !== null && min !== undefined ? parseFloat(min) : -Infinity;
    const parsedMax = max !== '' && max !== null && max !== undefined ? parseFloat(max) : Infinity;
    const effMin = Number.isFinite(parsedMin) ? parsedMin : -Infinity;
    const effMax = Number.isFinite(parsedMax) ? parsedMax : Infinity;
    return Math.max(effMin, Math.min(effMax, num));
  };

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      if (el.disabled || el.readOnly) return;
      if (Math.abs(e.deltaY) < 0.01 && Math.abs(e.deltaX) < 0.01) return;
      e.preventDefault();
      e.stopPropagation();

      const dir = (e.deltaY !== 0 ? e.deltaY : e.deltaX) < 0 ? 1 : -1;
      const cur = draftRef.current !== '' && draftRef.current !== '-' ? draftRef.current : valueRef.current;
      const next = stepNumericValue(cur, dir, {
        min,
        max,
        step,
        shiftStep,
        large: Boolean(e.shiftKey || e.ctrlKey || e.metaKey),
      });
      setDraft(String(next));
      onValueChangeRef.current?.(next);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [min, max, step, shiftStep]);

  const commitDraft = (raw) => {
    const str = String(raw ?? '').trim();
    const parsed = parseFloat(str);
    if (Number.isFinite(parsed) && str !== '' && str !== '-' && str !== '.') {
      const next = clampNum(parsed);
      setDraft(String(next));
      onValueChange?.(next);
    } else {
      setDraft(value ?? '');
    }
  };

  return (
    <input
      ref={inputRef}
      type="number"
      inputMode={allowNegative ? 'text' : 'decimal'}
      min={min}
      max={max}
      step={step}
      data-numeric-managed="true"
      className={className}
      value={isFocused ? draft : (value ?? '')}
      onFocus={() => {
        setIsFocused(true);
        setDraft(value ?? '');
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw === '' || raw === '-' || raw === '.' || raw.endsWith('.')) {
          return;
        }
        const parsed = parseFloat(raw);
        const parsedMin = min !== '' && min !== null && min !== undefined ? parseFloat(min) : -Infinity;
        const parsedMax = max !== '' && max !== null && max !== undefined ? parseFloat(max) : Infinity;
        if (
          Number.isFinite(parsed) &&
          (!Number.isFinite(parsedMin) || parsed >= parsedMin) &&
          (!Number.isFinite(parsedMax) || parsed <= parsedMax)
        ) {
          onValueChange?.(parsed);
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const dir = e.key === 'ArrowUp' ? 1 : -1;
          const cur = draft !== '' && draft !== '-' ? draft : value;
          const next = stepNumericValue(cur, dir, {
            min,
            max,
            step,
            shiftStep,
            large: Boolean(e.shiftKey || e.ctrlKey || e.metaKey),
          });
          setDraft(String(next));
          onValueChange?.(next);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          commitDraft(draft);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setDraft(value ?? '');
          setIsFocused(false);
          e.currentTarget.blur();
        }
      }}
      onBlur={() => {
        commitDraft(draft);
        setIsFocused(false);
      }}
      {...rest}
    />
  );
}
