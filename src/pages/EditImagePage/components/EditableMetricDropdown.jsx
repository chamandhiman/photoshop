import { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import styles from './EditableMetricDropdown.module.css';

/**
 * Editable numeric combobox with direct typing, mouse wheel adjustment,
 * Enter/Escape, ArrowUp/ArrowDown (+ Shift step), mixed-state support,
 * and preset dropdown list.
 */
export function EditableMetricDropdown({
  value = 32,
  options = [],
  min = 1,
  max = 500,
  step = 1,
  shiftStep = 10,
  suffix = '',
  width = 58,
  title = '',
  ariaLabel = '',
  dataTestId = '',
  selectTestId = '',
  onChange,
}) {
  const isMixed = value === '' || value === null || value === undefined;
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(isMixed ? '' : String(value));
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const preEditValueRef = useRef(value);
  const valueRef = useRef(value);
  const draftRef = useRef(draft);
  const onChangeRef = useRef(onChange);

  valueRef.current = value;
  draftRef.current = draft;
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!isEditing) {
      setDraft(value === '' || value === null || value === undefined ? '' : String(value));
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [menuOpen]);

  const clampVal = (num) => {
    const clamped = Math.max(min, Math.min(max, num));
    return Math.round(clamped * 100) / 100;
  };

  // Mouse wheel / trackpad adjustment over the control without scrolling the editor
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (Math.abs(e.deltaY) < 0.01 && Math.abs(e.deltaX) < 0.01) return;
      const dir = (e.deltaY !== 0 ? e.deltaY : e.deltaX) < 0 ? 1 : -1;
      const curParsed = parseFloat(draftRef.current);
      const valParsed = parseFloat(valueRef.current);
      const base = Number.isFinite(curParsed)
        ? curParsed
        : Number.isFinite(valParsed)
          ? valParsed
          : min;
      const delta = dir * (e.shiftKey ? shiftStep : step);
      const next = clampVal(base + delta);
      setDraft(String(next));
      onChangeRef.current?.(next);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [min, max, step, shiftStep]);

  const sanitizeNumeric = (raw) =>
    String(raw ?? '')
      .replace(/[^0-9.]/g, '')
      .replace(/(\..*)\./g, '$1');

  const commitValue = (rawStr) => {
    const cleaned = sanitizeNumeric(rawStr);
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed) && cleaned !== '' && cleaned !== '.') {
      const next = clampVal(parsed);
      setDraft(String(next));
      onChange?.(next);
    } else {
      const prev = preEditValueRef.current;
      setDraft(prev === '' || prev === null || prev === undefined ? '' : String(prev));
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      commitValue(draft);
      inputRef.current?.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const prev = preEditValueRef.current;
      setDraft(prev === '' || prev === null || prev === undefined ? '' : String(prev));
      setIsEditing(false);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = parseFloat(draft);
      const valNum = parseFloat(value);
      const base = Number.isFinite(cur) ? cur : Number.isFinite(valNum) ? valNum : min;
      const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? shiftStep : step);
      const next = clampVal(base + delta);
      setDraft(String(next));
      onChange?.(next);
    }
  };

  const displayValue = isEditing
    ? draft
    : isMixed
      ? ''
      : `${value}${suffix ? ` ${suffix}` : ''}`;

  return (
    <div
      ref={wrapRef}
      className={styles.wrap}
      style={{ width: `${width}px` }}
      title={title}
      data-testid={selectTestId || undefined}
    >
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        className={styles.input}
        value={displayValue}
        placeholder={isMixed ? '—' : undefined}
        aria-label={ariaLabel || title}
        data-testid={dataTestId || undefined}
        onMouseDown={(e) => e.stopPropagation()}
        onFocus={(e) => {
          preEditValueRef.current = value;
          setIsEditing(true);
          const initStr = value === '' || value === null || value === undefined ? '' : String(value);
          setDraft(initStr);
          requestAnimationFrame(() => e.target?.select?.());
        }}
        onChange={(e) => {
          const cleaned = sanitizeNumeric(e.target.value);
          setIsEditing(true);
          setDraft(cleaned);
        }}
        onPaste={(e) => {
          e.preventDefault();
          const pasted = e.clipboardData?.getData('text') || '';
          const cleaned = sanitizeNumeric(pasted);
          if (cleaned) {
            setIsEditing(true);
            setDraft(cleaned);
          }
        }}
        onBlur={() => {
          if (isEditing) {
            commitValue(draft);
          }
        }}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className={styles.chevronBtn}
        tabIndex={-1}
        aria-label={`Open ${ariaLabel || title} presets`}
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenuOpen((prev) => !prev);
        }}
      >
        <ChevronDown size={11} />
      </button>

      {menuOpen && (
        <div className={styles.menu} role="listbox" onMouseDown={(e) => e.stopPropagation()}>
          {options.map((opt) => {
            const optVal = typeof opt === 'object' ? opt.value : opt;
            const optLabel = typeof opt === 'object' ? opt.label : String(opt);
            const active = !isMixed && Number(value) === Number(optVal);
            return (
              <button
                key={optVal}
                type="button"
                role="option"
                aria-selected={active}
                className={`${styles.menuItem} ${active ? styles.menuItemActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const next = clampVal(Number(optVal));
                  setDraft(String(next));
                  setIsEditing(false);
                  setMenuOpen(false);
                  onChange?.(next);
                }}
              >
                {optLabel}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
