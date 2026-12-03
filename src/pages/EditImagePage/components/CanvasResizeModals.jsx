import { useState, useEffect, useRef } from 'react';
import {
  Crop,
  Image as ImageIcon,
  Link2,
  Unlink2,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { modalStyles, ModalHeader, ModalFooter, useModalBehavior } from './ModalSystem';
import styles from './CanvasResizeModals.module.css';

const ANCHOR_POINTS = [
  { id: 'tl', label: 'Top Left', row: 0, col: 0 },
  { id: 'tc', label: 'Top Center', row: 0, col: 1 },
  { id: 'tr', label: 'Top Right', row: 0, col: 2 },
  { id: 'ml', label: 'Middle Left', row: 1, col: 0 },
  { id: 'mc', label: 'Middle Center', row: 1, col: 1 },
  { id: 'mr', label: 'Middle Right', row: 1, col: 2 },
  { id: 'bl', label: 'Bottom Left', row: 2, col: 0 },
  { id: 'bc', label: 'Bottom Center', row: 2, col: 1 },
  { id: 'br', label: 'Bottom Right', row: 2, col: 2 },
];

const ANCHOR_GLYPHS = {
  tl: '↖',
  tc: '↑',
  tr: '↗',
  ml: '←',
  mc: '•',
  mr: '→',
  bl: '↙',
  bc: '↓',
  br: '↘',
};

const RESAMPLING_OPTIONS = [
  { id: 'bicubic', label: 'Bicubic (Smoother)' },
  { id: 'bilinear', label: 'Bilinear (Standard)' },
  { id: 'nearest', label: 'Nearest Neighbor (Hard Edges)' },
];

const EXTENSION_COLORS = [
  { id: 'transparent', label: 'Transparent' },
  { id: 'white', label: 'White' },
  { id: 'black', label: 'Black' },
  { id: 'custom', label: 'Custom Color...' },
];

/**
 * Photoshop-Style Canvas Size Modal
 * Features interactive 9-point anchor grid, relative/percent units, and canvas extension fill.
 */
export function CanvasSizeModal({
  isOpen,
  onClose,
  currentWidth = 800,
  currentHeight = 600,
  currentBgOption = 'transparent',
  currentBgColor = '#ffffff',
  currentAnchor = 'mc',
  onApply,
}) {
  const dialogRef = useRef(null);
  const customColorInputRef = useRef(null);
  const widthInputRef = useRef(null);

  const [width, setWidth] = useState(currentWidth);
  const [height, setHeight] = useState(currentHeight);
  const [unit, setUnit] = useState('px');
  const [relative, setRelative] = useState(false);
  const [lockAspect, setLockAspect] = useState(false);
  const [anchor, setAnchor] = useState(currentAnchor || 'mc');
  const [bgOption, setBgOption] = useState(currentBgOption || 'transparent');
  const [customColor, setCustomColor] = useState(currentBgColor || '#ffffff');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setWidth(currentWidth);
    setHeight(currentHeight);
    setUnit('px');
    setRelative(false);
    setLockAspect(false);
    setAnchor(currentAnchor || 'mc');
    setBgOption(currentBgOption || 'transparent');
    setCustomColor(currentBgColor || '#ffffff');
    setIsSubmitting(false);

    const t = setTimeout(() => {
      widthInputRef.current?.focus();
      widthInputRef.current?.select?.();
    }, 30);
    return () => clearTimeout(t);
  }, [isOpen, currentWidth, currentHeight, currentBgOption, currentBgColor, currentAnchor]);

  const computeTargetPx = (rawW, rawH) => {
    const nw = parseFloat(rawW);
    const nh = parseFloat(rawH);
    const validW = Number.isFinite(nw) ? nw : 0;
    const validH = Number.isFinite(nh) ? nh : 0;
    if (relative) {
      const dw = unit === '%' ? Math.round((currentWidth * validW) / 100) : Math.round(validW);
      const dh = unit === '%' ? Math.round((currentHeight * validH) / 100) : Math.round(validH);
      return {
        targetW: Math.max(0, currentWidth + dw),
        targetH: Math.max(0, currentHeight + dh),
      };
    }
    const targetW =
      unit === '%' ? Math.max(0, Math.round((currentWidth * validW) / 100)) : Math.round(validW);
    const targetH =
      unit === '%' ? Math.max(0, Math.round((currentHeight * validH) / 100)) : Math.round(validH);
    return { targetW, targetH };
  };

  const { targetW: previewTargetW, targetH: previewTargetH } = computeTargetPx(width, height);
  const isValid =
    previewTargetW >= 1 &&
    previewTargetW <= 16384 &&
    previewTargetH >= 1 &&
    previewTargetH <= 16384;

  const handleSubmit = () => {
    if (!isValid || isSubmitting) return;
    setIsSubmitting(true);
    onApply?.({
      width: previewTargetW,
      height: previewTargetH,
      anchor,
      bgOption,
      customColor,
    });
    onClose?.();
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleSubmit,
  });

  if (!isOpen) return null;

  const handleWidthChange = (val) => {
    setWidth(val);
    const num = parseFloat(val);
    if (lockAspect && !relative && currentWidth > 0 && currentHeight > 0 && Number.isFinite(num) && num > 0) {
      if (unit === '%') {
        setHeight(Math.max(1, Math.round(num)));
      } else {
        const ratio = currentWidth / currentHeight;
        setHeight(Math.max(1, Math.round(num / ratio)));
      }
    }
  };

  const handleHeightChange = (val) => {
    setHeight(val);
    const num = parseFloat(val);
    if (lockAspect && !relative && currentWidth > 0 && currentHeight > 0 && Number.isFinite(num) && num > 0) {
      if (unit === '%') {
        setWidth(Math.max(1, Math.round(num)));
      } else {
        const ratio = currentWidth / currentHeight;
        setWidth(Math.max(1, Math.round(num * ratio)));
      }
    }
  };

  const handleToggleLock = () => {
    setLockAspect((prev) => {
      const next = !prev;
      if (next && !relative && currentWidth > 0 && currentHeight > 0) {
        const curW = parseFloat(width);
        if (Number.isFinite(curW) && curW > 0) {
          if (unit === '%') {
            setHeight(Math.max(1, Math.round(curW)));
          } else {
            setHeight(Math.max(1, Math.round(curW / (currentWidth / currentHeight))));
          }
        }
      }
      return next;
    });
  };

  const diffW = previewTargetW - currentWidth;
  const diffH = previewTargetH - currentHeight;
  const willClip = previewTargetW > 0 && previewTargetH > 0 && (previewTargetW < currentWidth || previewTargetH < currentHeight);

  const selectedSwatchStyle =
    bgOption === 'white'
      ? { backgroundColor: '#ffffff' }
      : bgOption === 'black'
        ? { backgroundColor: '#000000' }
        : bgOption === 'custom'
          ? { backgroundColor: customColor }
          : null;

  return (
    <div
      className={modalStyles.modalBackdrop}
      data-testid="modal-canvas-size"
      role="dialog"
      aria-modal="true"
      aria-labelledby="canvas-size-title"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.canvasSizeCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={Crop}
          title="Canvas Size"
          titleId="canvas-size-title"
          onClose={onClose}
          closeTestId="btn-close-canvas-modal"
        />

        <div className={styles.twoColBody}>
          {/* Left Column: Anchor Point Selector & Current Summary */}
          <div className={styles.leftColumn}>
            <span className={styles.sectionTitle}>Anchor</span>
            <div className={styles.anchorBox}>
              <div className={styles.anchorGrid} data-testid="grid-canvas-anchor">
                {ANCHOR_POINTS.map((pt) => {
                  const isActive = anchor === pt.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      className={`${styles.anchorCell} ${isActive ? styles.anchorCellActive : ''}`}
                      onClick={() => setAnchor(pt.id)}
                      title={pt.label}
                      aria-label={pt.label}
                      aria-pressed={isActive}
                      data-testid={`anchor-${pt.id}`}
                    >
                      {isActive ? <span className={styles.anchorDot} /> : ANCHOR_GLYPHS[pt.id]}
                    </button>
                  );
                })}
              </div>

              <div className={styles.metaList}>
                <div className={styles.metaRow}>
                  <span className={styles.metaLabel}>Current:</span>
                  <span className={styles.metaVal}>
                    {currentWidth} × {currentHeight} px
                  </span>
                </div>
                <div className={styles.metaRow}>
                  <span className={styles.metaLabel}>New:</span>
                  <span className={styles.metaVal}>
                    {previewTargetW} × {previewTargetH} px
                  </span>
                </div>
                {(diffW !== 0 || diffH !== 0) && (
                  <div className={styles.deltaPill}>
                    {diffW >= 0 ? `+${diffW}` : diffW} W / {diffH >= 0 ? `+${diffH}` : diffH} H
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: New Canvas Size, Relative & Extension Color */}
          <div className={styles.rightColumn}>
            <span className={styles.sectionTitle}>New Canvas Size</span>

            <div className={styles.dimInputRow}>
              <div className={styles.fieldCol}>
                <label className={styles.microLabel} htmlFor="canvas-modal-width">
                  Width
                </label>
                <div className={modalStyles.inputWithSuffix}>
                  <input
                    ref={widthInputRef}
                    id="canvas-modal-width"
                    type="number"
                    min={relative ? '-16384' : '1'}
                    max="16384"
                    value={width}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    className={modalStyles.numberInput}
                    data-testid="input-canvas-modal-width"
                  />
                  <span className={modalStyles.inputSuffix}>{unit}</span>
                </div>
              </div>

              <button
                type="button"
                className={`${styles.aspectLockBtn} ${lockAspect ? styles.aspectLockBtnActive : ''}`}
                onClick={handleToggleLock}
                disabled={relative}
                title={relative ? 'Aspect lock unavailable in Relative mode' : lockAspect ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                aria-label="Toggle Aspect Ratio Lock"
                data-testid="btn-canvas-modal-lock"
              >
                {lockAspect ? <Link2 size={14} /> : <Unlink2 size={14} />}
              </button>

              <div className={styles.fieldCol}>
                <label className={styles.microLabel} htmlFor="canvas-modal-height">
                  Height
                </label>
                <div className={modalStyles.inputWithSuffix}>
                  <input
                    id="canvas-modal-height"
                    type="number"
                    min={relative ? '-16384' : '1'}
                    max="16384"
                    value={height}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    className={modalStyles.numberInput}
                    data-testid="input-canvas-modal-height"
                  />
                  <span className={modalStyles.inputSuffix}>{unit}</span>
                </div>
              </div>
            </div>

            <div className={styles.relativeUnitBar}>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  className={modalStyles.checkboxInput}
                  checked={relative}
                  onChange={(e) => {
                    const nextRel = e.target.checked;
                    setRelative(nextRel);
                    if (nextRel) {
                      setLockAspect(false);
                      setWidth(0);
                      setHeight(0);
                    } else {
                      setWidth(unit === '%' ? 100 : currentWidth);
                      setHeight(unit === '%' ? 100 : currentHeight);
                    }
                  }}
                  data-testid="checkbox-canvas-relative"
                />
                <span>Relative</span>
              </label>

              <div className={styles.unitSelectWrap}>
                <span className={styles.microLabelInline}>Units:</span>
                <select
                  value={unit}
                  onChange={(e) => {
                    const nextUnit = e.target.value;
                    setUnit(nextUnit);
                    if (relative) {
                      setWidth(0);
                      setHeight(0);
                    } else if (nextUnit === '%') {
                      setWidth(100);
                      setHeight(100);
                    } else {
                      setWidth(currentWidth);
                      setHeight(currentHeight);
                    }
                  }}
                  className={`${modalStyles.selectInput} ${styles.compactSelect}`}
                  data-testid="select-canvas-unit"
                >
                  <option value="px">Pixels (px)</option>
                  <option value="%">Percent (%)</option>
                </select>
              </div>
            </div>

            {/* Canvas Extension Color */}
            <div>
              <label className={modalStyles.fieldLabel} htmlFor="canvas-ext-color-select">
                Canvas Extension Color
              </label>
              <div className={styles.extColorControlRow}>
                <button
                  type="button"
                  className={`${styles.extColorPreviewBtn} ${bgOption === 'transparent' ? styles.checkerSwatch : ''}`}
                  style={selectedSwatchStyle || undefined}
                  onClick={() => {
                    if (bgOption === 'custom') {
                      customColorInputRef.current?.click();
                    } else {
                      setBgOption('custom');
                      setTimeout(() => customColorInputRef.current?.click(), 10);
                    }
                  }}
                  title={bgOption === 'custom' ? `Pick color (${customColor})` : 'Click to pick custom color'}
                  aria-label="Canvas extension color swatch"
                />
                <select
                  id="canvas-ext-color-select"
                  className={modalStyles.selectInput}
                  value={bgOption}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBgOption(val);
                    if (val === 'custom') {
                      setTimeout(() => customColorInputRef.current?.click(), 10);
                    }
                  }}
                  data-testid="select-canvas-extension-color"
                >
                  {EXTENSION_COLORS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.id === 'custom' ? `Custom (${customColor.toUpperCase()})` : opt.label}
                    </option>
                  ))}
                </select>
                <input
                  ref={customColorInputRef}
                  type="color"
                  value={customColor}
                  onChange={(e) => {
                    setCustomColor(e.target.value);
                    setBgOption('custom');
                  }}
                  className={styles.hiddenColorInput}
                  data-testid="input-canvas-extension-custom-color"
                />
              </div>
            </div>

            {willClip && (
              <div className={styles.clipWarning} data-testid="canvas-clipping-warning">
                <AlertTriangle size={14} />
                <span>
                  New size ({previewTargetW} × {previewTargetH} px) is smaller; some content may clip.
                </span>
              </div>
            )}
          </div>
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="btn-cancel-canvas-modal"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={handleSubmit}
            disabled={isSubmitting || !isValid}
            data-testid="btn-apply-canvas-modal"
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
 * Photoshop-Style Image Size Modal
 * Features live thumbnail preview, byte-size readout, aspect ratio lock, resolution, and resampling.
 */
export function ImageResizeModal({
  isOpen,
  onClose,
  currentWidth = 800,
  currentHeight = 600,
  currentResolution = 72,
  previewUrl = '',
  onApply,
}) {
  const dialogRef = useRef(null);
  const widthInputRef = useRef(null);

  const [width, setWidth] = useState(currentWidth);
  const [height, setHeight] = useState(currentHeight);
  const [resolution, setResolution] = useState(currentResolution || 72);
  const [lockAspect, setLockAspect] = useState(true);
  const [resampleImage, setResampleImage] = useState(true);
  const [resampling, setResampling] = useState('bicubic');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setWidth(currentWidth);
    setHeight(currentHeight);
    setResolution(currentResolution || 72);
    setLockAspect(true);
    setResampleImage(true);
    setResampling('bicubic');
    setIsSubmitting(false);

    const t = setTimeout(() => {
      widthInputRef.current?.focus();
      widthInputRef.current?.select?.();
    }, 30);
    return () => clearTimeout(t);
  }, [isOpen, currentWidth, currentHeight, currentResolution]);

  const targetW = resampleImage ? parseInt(width, 10) : currentWidth;
  const targetH = resampleImage ? parseInt(height, 10) : currentHeight;
  const isValid =
    Number.isFinite(targetW) &&
    Number.isFinite(targetH) &&
    targetW >= 1 &&
    targetW <= 16384 &&
    targetH >= 1 &&
    targetH <= 16384;

  const handleSubmit = () => {
    if (!isValid || isSubmitting) return;
    setIsSubmitting(true);
    onApply?.({
      width: targetW,
      height: targetH,
      resampling: resampleImage ? resampling : 'bicubic',
      resample: resampleImage,
      resolution: Number(resolution) || 72,
    });
    onClose?.();
  };

  useModalBehavior({
    isOpen,
    dialogRef,
    trapFocus: true,
    preventEscapeClose: true,
    onEnter: handleSubmit,
  });

  if (!isOpen) return null;

  const handleWidthChange = (val) => {
    setWidth(val);
    const num = parseInt(val, 10);
    if (lockAspect && currentWidth > 0 && currentHeight > 0 && !Number.isNaN(num) && num > 0) {
      const ratio = currentWidth / currentHeight;
      setHeight(Math.max(1, Math.round(num / ratio)));
    }
  };

  const handleHeightChange = (val) => {
    setHeight(val);
    const num = parseInt(val, 10);
    if (lockAspect && currentWidth > 0 && currentHeight > 0 && !Number.isNaN(num) && num > 0) {
      const ratio = currentWidth / currentHeight;
      setWidth(Math.max(1, Math.round(num * ratio)));
    }
  };

  const handleToggleLock = () => {
    setLockAspect((prev) => {
      const next = !prev;
      if (next && currentWidth > 0 && currentHeight > 0) {
        const curW = parseInt(width, 10);
        if (!Number.isNaN(curW) && curW > 0) {
          setHeight(Math.max(1, Math.round(curW / (currentWidth / currentHeight))));
        }
      }
      return next;
    });
  };

  const handlePresetSelect = (factor) => {
    if (!currentWidth || !currentHeight) return;
    setResampleImage(true);
    setWidth(Math.max(1, Math.round(currentWidth * factor)));
    setHeight(Math.max(1, Math.round(currentHeight * factor)));
  };

  const numW = Number.isFinite(targetW) ? Math.max(0, targetW) : 0;
  const numH = Number.isFinite(targetH) ? Math.max(0, targetH) : 0;
  const estMb = ((numW * numH * 4) / (1024 * 1024)).toFixed(2);
  const origMb = ((currentWidth * currentHeight * 4) / (1024 * 1024)).toFixed(2);

  return (
    <div
      className={modalStyles.modalBackdrop}
      data-testid="modal-image-resize"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-size-title"
    >
      <div
        ref={dialogRef}
        className={`${modalStyles.modalCard} ${styles.imageSizeCard}`}
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={ImageIcon}
          title="Image Size"
          titleId="image-size-title"
          onClose={onClose}
          closeTestId="btn-close-resize-modal"
        />

        <div className={styles.imageSizeBody}>
          {/* Left Live Preview Thumbnail + Stats */}
          <div className={styles.previewColumn}>
            <div className={styles.previewFrame} data-testid="image-size-preview-frame">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Active document preview"
                  className={styles.previewImg}
                  style={{
                    aspectRatio: numW > 0 && numH > 0 ? `${numW} / ${numH}` : undefined,
                  }}
                />
              ) : (
                <div className={styles.previewPlaceholder}>
                  <span>{numW} × {numH}</span>
                </div>
              )}
            </div>

            <div className={styles.previewMeta}>
              <div>
                Original: <strong>{currentWidth} × {currentHeight}</strong>
              </div>
              <div>
                New: <strong>{numW} × {numH}</strong>
              </div>
              <div>
                Size: <strong>{estMb} MB</strong>{' '}
                <span className={styles.origMbNote}>(was {origMb} MB)</span>
              </div>
            </div>
          </div>

          {/* Right Controls Column */}
          <div className={styles.controlsColumn}>
            {/* Quick Scale Presets */}
            <div>
              <span className={styles.sectionTitle}>Quick Scale</span>
              <div className={styles.presetRow}>
                {[
                  { label: '25%', factor: 0.25 },
                  { label: '50%', factor: 0.5 },
                  { label: '75%', factor: 0.75 },
                  { label: '100%', factor: 1.0 },
                  { label: '200%', factor: 2.0 },
                ].map((p) => {
                  const isSelected =
                    numW === Math.round(currentWidth * p.factor) &&
                    numH === Math.round(currentHeight * p.factor);
                  return (
                    <button
                      key={p.label}
                      type="button"
                      className={`${styles.presetPill} ${isSelected ? styles.presetPillActive : ''}`}
                      onClick={() => handlePresetSelect(p.factor)}
                      data-testid={`preset-resize-${p.label.replace('%', '')}`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Image Dimensions */}
            <div>
              <span className={styles.sectionTitle}>Image Dimensions</span>
              <div className={styles.dimInputRow}>
                <div className={styles.fieldCol}>
                  <label className={styles.microLabel} htmlFor="resize-modal-width">
                    Width
                  </label>
                  <div className={modalStyles.inputWithSuffix}>
                    <input
                      ref={widthInputRef}
                      id="resize-modal-width"
                      type="number"
                      min="1"
                      max="16384"
                      disabled={!resampleImage}
                      value={resampleImage ? width : currentWidth}
                      onChange={(e) => handleWidthChange(e.target.value)}
                      className={modalStyles.numberInput}
                      data-testid="input-resize-modal-width"
                    />
                    <span className={modalStyles.inputSuffix}>px</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={`${styles.aspectLockBtn} ${lockAspect ? styles.aspectLockBtnActive : ''}`}
                  onClick={handleToggleLock}
                  disabled={!resampleImage}
                  title={lockAspect ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                  aria-label="Toggle Aspect Ratio Lock"
                  data-testid="btn-resize-modal-lock"
                >
                  {lockAspect ? <Link2 size={14} /> : <Unlink2 size={14} />}
                </button>

                <div className={styles.fieldCol}>
                  <label className={styles.microLabel} htmlFor="resize-modal-height">
                    Height
                  </label>
                  <div className={modalStyles.inputWithSuffix}>
                    <input
                      id="resize-modal-height"
                      type="number"
                      min="1"
                      max="16384"
                      disabled={!resampleImage}
                      value={resampleImage ? height : currentHeight}
                      onChange={(e) => handleHeightChange(e.target.value)}
                      className={modalStyles.numberInput}
                      data-testid="input-resize-modal-height"
                    />
                    <span className={modalStyles.inputSuffix}>px</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Resolution */}
            <div>
              <label className={modalStyles.fieldLabel} htmlFor="resize-modal-dpi">
                Resolution
              </label>
              <select
                id="resize-modal-dpi"
                value={resolution}
                onChange={(e) => setResolution(Number(e.target.value))}
                className={modalStyles.selectInput}
                data-testid="select-resize-modal-dpi"
              >
                <option value={72}>72 DPI (Screen/Web)</option>
                <option value={150}>150 DPI (Medium Print)</option>
                <option value={300}>300 DPI (High-Res Print)</option>
              </select>
            </div>

            {/* Resample Image & Algorithm */}
            <div className={styles.resampleRow}>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  className={modalStyles.checkboxInput}
                  checked={resampleImage}
                  onChange={(e) => setResampleImage(e.target.checked)}
                  data-testid="checkbox-resize-resample"
                />
                <span>Resample Image</span>
              </label>

              <select
                id="resize-modal-resampling"
                value={resampling}
                disabled={!resampleImage}
                onChange={(e) => setResampling(e.target.value)}
                className={modalStyles.selectInput}
                data-testid="select-resize-modal-resampling"
              >
                {RESAMPLING_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <ModalFooter>
          <button
            type="button"
            className={modalStyles.btnSecondary}
            onClick={onClose}
            data-testid="btn-cancel-resize-modal"
          >
            Cancel
          </button>
          <button
            type="button"
            className={modalStyles.btnPrimary}
            onClick={handleSubmit}
            disabled={isSubmitting || !isValid}
            data-testid="btn-apply-resize-modal"
          >
            <Check size={14} />
            <span>Apply</span>
          </button>
        </ModalFooter>
      </div>
    </div>
  );
}
