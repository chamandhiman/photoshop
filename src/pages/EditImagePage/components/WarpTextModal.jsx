import { useState, useEffect } from 'react';
import { Type, RotateCcw, Check } from 'lucide-react';
import { WARP_STYLES } from '../utils/typographyEngine';
import {
  modalStyles,
  ModalHeader,
  ModalFooter,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import styles from './WarpTextModal.module.css';

const DEFAULT_WARP = {
  style: 'arc',
  orientation: 'horizontal',
  bend: 50,
  hDistortion: 0,
  vDistortion: 0,
};

export function WarpTextModal({ isOpen, initialWarp, onPreviewWarp, onApplyWarp, onCancel }) {
  const [warp, setWarp] = useState(() => ({ ...DEFAULT_WARP, ...(initialWarp || {}) }));

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen,
    defaultWidth: 360,
    defaultHeight: 355,
    persistKey: 'warp-text-modal',
  });

  useEffect(() => {
    if (isOpen) {
      const next = {
        ...DEFAULT_WARP,
        ...(initialWarp && initialWarp.style && initialWarp.style !== 'none' ? initialWarp : {}),
      };
      setWarp(next);
      onPreviewWarp?.(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useModalBehavior({
    isOpen,
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: false,
    onEscape: onCancel,
    onEnter: () => onApplyWarp?.(warp),
    capture: false,
  });

  if (!isOpen) return null;

  const updateField = (patch) => {
    const next = { ...warp, ...patch };
    setWarp(next);
    onPreviewWarp?.(next);
  };

  const handleReset = () => {
    const resetVal = { style: 'none', orientation: 'horizontal', bend: 0, hDistortion: 0, vDistortion: 0 };
    setWarp(resetVal);
    onPreviewWarp?.(resetVal);
  };

  return (
    <div className={modalStyles.floatingLayer} data-testid="warp-text-modal-backdrop">
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.warpWindow}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        data-testid="warp-text-modal"
        role="dialog"
        aria-label="Warp Text"
      >
        <ModalHeader
          icon={Type}
          title="Warp Text"
          subtitle="Live typography warp distortion"
          onClose={onCancel}
          closeTestId="btn-warp-close"
          dragHandleProps={dragHandleProps}
        />

        <div className={modalStyles.modalBody}>
          <div className={styles.row}>
            <label className={styles.label} htmlFor="warp-style-select">
              Style
            </label>
            <select
              id="warp-style-select"
              className={modalStyles.selectInput}
              style={{ height: '30px' }}
              value={warp.style}
              onChange={(e) => updateField({ style: e.target.value })}
              data-testid="select-warp-style"
            >
              {WARP_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.row}>
            <span className={styles.label}>Orientation</span>
            <div className={styles.radioGroup}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="warp-orientation"
                  checked={warp.orientation !== 'vertical'}
                  onChange={() => updateField({ orientation: 'horizontal' })}
                />
                <span>Horizontal</span>
              </label>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="warp-orientation"
                  checked={warp.orientation === 'vertical'}
                  onChange={() => updateField({ orientation: 'vertical' })}
                />
                <span>Vertical</span>
              </label>
            </div>
          </div>

          <div className={styles.sliderRow}>
            <div className={styles.sliderTop}>
              <span className={styles.label}>Bend</span>
              <span className={styles.val}>{warp.bend}%</span>
            </div>
            <input
              type="range"
              min="-100"
              max="100"
              value={warp.bend}
              onChange={(e) => updateField({ bend: Number(e.target.value) })}
              className={modalStyles.rangeInput}
              disabled={warp.style === 'none'}
              data-testid="slider-warp-bend"
            />
          </div>

          <div className={styles.sliderRow}>
            <div className={styles.sliderTop}>
              <span className={styles.label}>Horizontal Distortion</span>
              <span className={styles.val}>{warp.hDistortion}%</span>
            </div>
            <input
              type="range"
              min="-100"
              max="100"
              value={warp.hDistortion}
              onChange={(e) => updateField({ hDistortion: Number(e.target.value) })}
              className={modalStyles.rangeInput}
              disabled={warp.style === 'none'}
              data-testid="slider-warp-hdist"
            />
          </div>

          <div className={styles.sliderRow}>
            <div className={styles.sliderTop}>
              <span className={styles.label}>Vertical Distortion</span>
              <span className={styles.val}>{warp.vDistortion}%</span>
            </div>
            <input
              type="range"
              min="-100"
              max="100"
              value={warp.vDistortion}
              onChange={(e) => updateField({ vDistortion: Number(e.target.value) })}
              className={modalStyles.rangeInput}
              disabled={warp.style === 'none'}
              data-testid="slider-warp-vdist"
            />
          </div>
        </div>

        <ModalFooter
          leftContent={
            <button
              type="button"
              className={styles.resetBtn}
              onClick={handleReset}
              data-testid="btn-warp-reset"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          }
        >
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onCancel}
            data-testid="btn-warp-cancel"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={() => onApplyWarp?.(warp)}
            data-testid="btn-warp-ok"
          >
            <Check size={14} />
            <span>OK</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

export default WarpTextModal;
