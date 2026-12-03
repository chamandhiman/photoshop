import { useState, useEffect } from 'react';
import { Sliders, RotateCcw, Check } from 'lucide-react';
import {
  modalStyles,
  ModalHeader,
  ModalFooter,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import styles from './FilterDialog.module.css';

export function FilterDialog({
  filter,
  onClose,
  onApply,
  onLivePreview,
}) {
  const [val, setVal] = useState(filter?.defaultVal ?? 5);
  const [previewEnabled, setPreviewEnabled] = useState(true);

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen: Boolean(filter),
    defaultWidth: 380,
    defaultHeight: 240,
    persistKey: 'filter-dialog',
  });

  useEffect(() => {
    if (!filter) return;
    const initVal = filter.defaultVal ?? 5;
    setVal(initVal);
    if (previewEnabled) {
      onLivePreview?.(filter, initVal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter?.id, filter?.type]);

  useModalBehavior({
    isOpen: Boolean(filter),
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: false,
    onEscape: onClose,
    onEnter: () => onApply?.(val),
    capture: false,
  });

  if (!filter) return null;

  const minVal = filter.min ?? 1;
  const maxVal = filter.max ?? 100;
  const stepVal = filter.step ?? 1;

  const handleChange = (newVal) => {
    const clamped = Math.max(minVal, Math.min(maxVal, Number(newVal)));
    if (Number.isNaN(clamped)) return;
    setVal(clamped);
    if (previewEnabled) {
      onLivePreview?.(filter, clamped);
    }
  };

  const handleTogglePreview = (checked) => {
    setPreviewEnabled(checked);
    if (checked) {
      onLivePreview?.(filter, val);
    } else {
      onLivePreview?.(filter, null);
    }
  };

  const handleReset = () => {
    const defVal = filter.defaultVal ?? 5;
    setVal(defVal);
    if (previewEnabled) {
      onLivePreview?.(filter, defVal);
    }
  };

  return (
    <div className={modalStyles.floatingLayer} data-testid="filter-dialog-backdrop">
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.filterWindow}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        onClick={(e) => e.stopPropagation()}
        data-testid="filter-dialog"
        role="dialog"
        aria-label={filter.label}
      >
        <ModalHeader
          icon={Sliders}
          title={filter.label}
          subtitle={filter.category === 'ADJUSTMENTS' ? 'Image Adjustment' : 'Filter Parameter'}
          onClose={onClose}
          closeTestId="filter-close-btn"
          headerTestId="filter-dialog-drag-handle"
          dragHandleProps={dragHandleProps}
        />

        <div className={styles.filterBody}>
          <div className={styles.paramRow}>
            <div className={styles.paramHeader}>
              <label className={styles.paramLabel} htmlFor="filter-param-number">
                {filter.paramName || 'Amount'}
              </label>
              <div className={styles.paramValueBox}>
                <input
                  id="filter-param-number"
                  type="number"
                  min={minVal}
                  max={maxVal}
                  step={stepVal}
                  value={val}
                  onChange={(e) => handleChange(e.target.value)}
                  className={styles.paramNumInput}
                  data-testid="filter-param-input"
                />
                {filter.unit ? <span className={styles.paramUnit}>{filter.unit}</span> : null}
              </div>
            </div>

            <input
              type="range"
              min={minVal}
              max={maxVal}
              step={stepVal}
              value={val}
              onChange={(e) => handleChange(Number(e.target.value))}
              className={modalStyles.rangeInput}
              data-testid="filter-param-slider"
            />
            <span className={styles.srOnlyValue} data-testid="filter-param-value">
              {val} {filter.unit || ''}
            </span>
          </div>

          <label className={styles.previewCheckboxRow}>
            <input
              type="checkbox"
              checked={previewEnabled}
              onChange={(e) => handleTogglePreview(e.target.checked)}
              className={modalStyles.checkboxInput}
              data-testid="filter-live-preview-checkbox"
            />
            <span>Live Preview</span>
          </label>
        </div>

        <ModalFooter
          leftContent={
            <button
              type="button"
              className={styles.resetBtn}
              onClick={handleReset}
              data-testid="filter-reset-btn"
              title="Reset to default value"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          }
        >
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="filter-cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={() => onApply?.(val)}
            data-testid="filter-apply-btn"
          >
            <Check size={14} />
            <span>Apply</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default FilterDialog;
