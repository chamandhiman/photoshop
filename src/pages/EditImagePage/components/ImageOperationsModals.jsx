import { useState, useEffect, useRef } from 'react';
import { Info, Sliders, Palette, Check } from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './ImageOperationsModals.module.css';

/**
 * Image Information Modal
 */
export function ImageInfoModal({ isOpen, onClose, documentInfo }) {
  const dialogRef = useRef(null);

  useModalBehavior({
    isOpen: Boolean(isOpen && documentInfo),
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: onClose,
  });

  if (!isOpen || !documentInfo) return null;

  const {
    name,
    width = 0,
    height = 0,
    layersCount = 0,
    resolution = 72,
    colorSpace = 'sRGB',
    bitDepth = '8-bit',
  } = documentInfo;
  const megaPixels = ((width * height) / 1000000).toFixed(2);
  const estMb = ((width * height * 4) / (1024 * 1024)).toFixed(2);
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const div = gcd(Math.round(width), Math.round(height)) || 1;
  const aspect = `${Math.round(width / div)}:${Math.round(height / div)}`;

  const rows = [
    { label: 'Document Name', value: name || 'Untitled Document' },
    { label: 'Dimensions', value: `${width} × ${height} px` },
    { label: 'Resolution', value: `${resolution} PPI` },
    { label: 'Megapixels / Size', value: `${megaPixels} MP (~${estMb} MB)` },
    { label: 'Aspect Ratio', value: aspect },
    { label: 'Layers', value: `${layersCount} layer(s)` },
    { label: 'Color Mode', value: `RGB / ${bitDepth}` },
    { label: 'Color Profile', value: `${colorSpace} IEC61966-2.1` },
  ];

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-info-title"
      data-testid="modal-image-info"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.compactCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Info}
          title="Image Information"
          subtitle="Document properties & technical specs"
          titleId="image-info-title"
          onClose={onClose}
          closeTestId="btn-close-image-info-x"
        />

        <div className={modalStyles.modalBody}>
          <div className={styles.specTable}>
            {rows.map((r) => (
              <div key={r.label} className={styles.specRow}>
                <span className={styles.specLabel}>{r.label}</span>
                <span className={styles.specValue}>{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={onClose}
            data-testid="btn-close-image-info"
          >
            <Check size={14} />
            <span>OK</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

/**
 * Image Resolution Modal (Interactive Print Density Calculator & Document PPI Setter)
 */
export function ImageResolutionModal({
  isOpen,
  onClose,
  currentWidth = 800,
  currentHeight = 600,
  currentResolution = 72,
  onApplyResolution,
}) {
  const dialogRef = useRef(null);
  const [resolution, setResolution] = useState(currentResolution || 72);

  useEffect(() => {
    if (isOpen) {
      setResolution(currentResolution || 72);
    }
  }, [isOpen, currentResolution]);

  const handleConfirm = () => {
    const clamped = Math.max(10, Math.min(2400, Number(resolution) || 72));
    onApplyResolution?.(clamped);
    onClose?.();
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleConfirm,
  });

  if (!isOpen) return null;

  const safeRes = Math.max(1, Number(resolution) || 72);
  const widthInches = (currentWidth / safeRes).toFixed(2);
  const heightInches = (currentHeight / safeRes).toFixed(2);
  const widthCm = (parseFloat(widthInches) * 2.54).toFixed(2);
  const heightCm = (parseFloat(heightInches) * 2.54).toFixed(2);

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-res-title"
      data-testid="modal-image-resolution"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.compactCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Sliders}
          title="Image Resolution"
          subtitle="Pixel density & physical print dimensions"
          titleId="image-res-title"
          onClose={onClose}
          closeTestId="btn-close-resolution-x"
        />

        <div className={modalStyles.modalBody}>
          <div>
            <label className={modalStyles.fieldLabel} htmlFor="resolution-custom-ppi">
              Resolution (Pixels / Inch)
            </label>
            <div className={styles.ppiPresetsRow}>
              {[
                { label: '72 PPI', desc: 'Web / Screen', val: 72 },
                { label: '150 PPI', desc: 'Medium Print', val: 150 },
                { label: '300 PPI', desc: 'High Print', val: 300 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setResolution(opt.val)}
                  className={`${styles.ppiChip} ${Number(resolution) === opt.val ? styles.ppiChipActive : ''}`}
                  data-testid={`ppi-preset-${opt.val}`}
                >
                  <span className={styles.ppiVal}>{opt.label}</span>
                  <span className={styles.ppiDesc}>{opt.desc}</span>
                </button>
              ))}
            </div>
            <div className={modalStyles.inputWithSuffix} style={{ marginTop: '8px' }}>
              <input
                id="resolution-custom-ppi"
                type="number"
                min="10"
                max="2400"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className={modalStyles.numberInput}
                data-testid="input-resolution-ppi"
              />
              <span className={modalStyles.inputSuffix}>PPI</span>
            </div>
          </div>

          <div className={styles.specTable}>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Pixel Dimensions</span>
              <span className={styles.specValue}>{currentWidth} × {currentHeight} px</span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Print Size (Inches)</span>
              <span className={styles.specValue}>{widthInches}″ × {heightInches}″</span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Print Size (Centimeters)</span>
              <span className={styles.specValue}>{widthCm} cm × {heightCm} cm</span>
            </div>
          </div>
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="btn-cancel-resolution"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={handleConfirm}
            data-testid="btn-close-resolution"
          >
            <Check size={14} />
            <span>OK</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}

/**
 * Canvas Background Color Selection Modal
 */
export function CanvasBackgroundModal({
  isOpen,
  onClose,
  currentOption = 'transparent',
  currentColor = '#ffffff',
  onApply,
}) {
  const dialogRef = useRef(null);
  const colorInputRef = useRef(null);
  const [selectedOpt, setSelectedOpt] = useState(currentOption);
  const [customColor, setCustomColor] = useState(currentColor || '#ffffff');

  useEffect(() => {
    if (isOpen) {
      setSelectedOpt(currentOption || 'transparent');
      setCustomColor(currentColor || '#ffffff');
    }
  }, [isOpen, currentOption, currentColor]);

  const handleConfirm = () => {
    onApply?.(selectedOpt, customColor);
    onClose?.();
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleConfirm,
  });

  if (!isOpen) return null;

  return (
    <div
      className={modalStyles.modalBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="canvas-bg-title"
      data-testid="modal-canvas-background"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.compactCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Palette}
          title="Canvas Background"
          subtitle="Choose document canvas backdrop fill"
          titleId="canvas-bg-title"
          onClose={onClose}
          closeTestId="btn-close-canvas-bg-x"
        />

        <div className={modalStyles.modalBody}>
          <div className={styles.bgList}>
            {[
              { id: 'transparent', label: 'Transparent (Checkerboard)', swatch: 'checker' },
              { id: 'white', label: 'White (#FFFFFF)', swatch: '#ffffff' },
              { id: 'black', label: 'Black (#000000)', swatch: '#000000' },
              { id: 'custom', label: 'Custom Color', swatch: customColor },
            ].map((opt) => {
              const isSel = selectedOpt === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedOpt(opt.id)}
                  className={`${styles.bgChoiceCard} ${isSel ? styles.bgChoiceCardActive : ''}`}
                  data-testid={`canvas-bg-opt-${opt.id}`}
                >
                  <span
                    className={`${styles.bgSwatch} ${opt.swatch === 'checker' ? styles.checkerSwatch : ''}`}
                    style={opt.swatch !== 'checker' ? { backgroundColor: opt.swatch } : undefined}
                    aria-hidden="true"
                  />
                  <span className={styles.bgLabel}>{opt.label}</span>
                  <span className={`${styles.radioDot} ${isSel ? styles.radioDotActive : ''}`} />
                </button>
              );
            })}
          </div>

          {selectedOpt === 'custom' && (
            <div className={styles.customPickerRow}>
              <button
                type="button"
                className={styles.customColorBtn}
                style={{ backgroundColor: customColor }}
                onClick={() => colorInputRef.current?.click()}
                aria-label="Choose custom hex color"
              />
              <input
                ref={colorInputRef}
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className={styles.hiddenColorInput}
              />
              <input
                type="text"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className={`${modalStyles.textInput} ${styles.hexInput}`}
                aria-label="Custom color hex"
              />
            </div>
          )}
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="btn-cancel-canvas-bg"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={handleConfirm}
            data-testid="btn-apply-canvas-bg"
          >
            <Check size={14} />
            <span>Apply</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}
