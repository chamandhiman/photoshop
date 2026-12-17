import { useState, useRef, useEffect } from 'react';
import {
  SquareDashed,
  MousePointer,
  Paintbrush,
  Pencil,
  Shapes,
  Type,
  MoreHorizontal,
  Crop,
  Eraser,
  Lasso,
  Pen,
  Pipette,
  PaintBucket,
  Hand,
  ZoomIn,
  Camera,
  Image as ImageIcon,
  X,
  RotateCcw,
  Check,
  Link2,
  Unlink2,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
  ChevronUp,
  RotateCw,
  FlipHorizontal2,
  FlipVertical2,
  Scaling,
  Eye,
} from 'lucide-react';
import { SearchableFontSelect } from './SearchableFontSelect';
import { applyFilter } from '../utils/filterUtils';
import styles from './MobileEditorPanel.module.css';

const ESSENTIAL_TOOLS = [
  { id: 'marquee-rect', label: 'Select', icon: SquareDashed },
  { id: 'move', label: 'Move', icon: MousePointer },
  { id: 'brush', label: 'Brush', icon: Paintbrush },
  { id: 'pencil', label: 'Pencil', icon: Pencil },
  { id: 'rect', label: 'Shapes', icon: Shapes },
  { id: 'text', label: 'Text', icon: Type },
];

const MORE_TOOLS = [
  { id: 'crop', label: 'Crop', icon: Crop },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
  { id: 'lasso', label: 'Lasso', icon: Lasso },
  { id: 'pen', label: 'Pen', icon: Pen },
  { id: 'eyedropper', label: 'Eyedropper', icon: Pipette },
  { id: 'bucket-fill', label: 'Fill', icon: PaintBucket },
  { id: 'hand', label: 'Hand', icon: Hand },
  { id: 'zoom', label: 'Zoom', icon: ZoomIn },
];

const SHAPE_TYPES = [
  { id: 'rect', label: 'Rect' },
  { id: 'rounded-rect', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'polygon', label: 'Polygon' },
];

const FONT_PREVIEW_CHOICES = [
  'Poppins',
  'Roboto',
  'Montserrat',
  'Playfair Display',
  'Oswald',
  'Inter',
];

const EFFECT_PRESETS = [
  { id: 'none', label: 'None', cssFilter: 'none', adjType: null, baseVal: 50 },
  { id: 'vintage', label: 'Vintage', cssFilter: 'sepia(0.65) contrast(1.08)', adjType: 'sepia', baseVal: 65 },
  { id: 'warm', label: 'Warm', cssFilter: 'sepia(0.35) saturate(1.25)', adjType: 'saturation', baseVal: 68 },
  { id: 'cool', label: 'Cool', cssFilter: 'hue-rotate(15deg) saturate(0.9)', adjType: 'hue', baseVal: 56 },
  { id: 'bw', label: 'B&W', cssFilter: 'grayscale(1) contrast(1.1)', adjType: 'grayscale', baseVal: 100 },
  { id: 'film', label: 'Film', cssFilter: 'contrast(1.18) saturate(0.88)', adjType: 'contrast', baseVal: 64 },
  { id: 'fade', label: 'Fade', cssFilter: 'contrast(0.82) brightness(1.08)', adjType: 'brightness', baseVal: 58 },
  { id: 'dramatic', label: 'Dramatic', cssFilter: 'contrast(1.32) saturate(1.18)', adjType: 'levels', baseVal: 68 },
];

const FILTER_PRESETS = [
  { id: 'sharpen', label: 'Sharpen', type: 'sharpen', defaultVal: 45, min: 1, max: 100 },
  { id: 'unsharp', label: 'Unsharp', type: 'unsharp', defaultVal: 55, min: 1, max: 100 },
  { id: 'emboss', label: 'Emboss', type: 'emboss', defaultVal: 50, min: 1, max: 100 },
  { id: 'find-edges', label: 'Edges', type: 'find-edges', defaultVal: 50, min: 1, max: 100 },
  { id: 'solarize', label: 'Solarize', type: 'solarize', defaultVal: 50, min: 1, max: 100 },
  { id: 'posterize', label: 'Posterize', type: 'posterize', defaultVal: 50, min: 1, max: 100 },
];

export function MobileTopToolsBar({ activeTool = 'move', onSelectTool }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isShapeActive = ['rect', 'rounded-rect', 'circle', 'ellipse', 'triangle', 'star', 'polygon', 'line', 'arrow', 'custom-shape'].includes(activeTool);
  const isSelectActive = ['marquee-rect', 'marquee-ellipse', 'lasso', 'polygonal-lasso', 'magic-wand', 'quick-select'].includes(activeTool);
  const isPencilActive = ['pencil', 'pencil-solid-line', 'pencil-dotted-line', 'pencil-dashed-line'].includes(activeTool);

  return (
    <div className={styles.topToolsWrap} data-testid="mobile-essential-tools">
      <div className={styles.topToolsTrack} role="toolbar" aria-label="Essential editing tools">
        {ESSENTIAL_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive =
            tool.id === 'rect'
              ? isShapeActive
              : tool.id === 'marquee-rect'
                ? isSelectActive
                : tool.id === 'pencil'
                  ? isPencilActive
                  : activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              className={`${styles.topToolBtn} ${isActive ? styles.topToolBtnActive : ''}`}
              onClick={() => {
                setMoreOpen(false);
                onSelectTool?.(tool.id);
              }}
              aria-pressed={isActive}
              data-testid={`mobile-tool-${tool.id}`}
            >
              <Icon size={16} />
              <span>{tool.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          className={`${styles.topToolBtn} ${moreOpen ? styles.topToolBtnActive : ''}`}
          onClick={() => setMoreOpen((p) => !p)}
          aria-expanded={moreOpen}
          data-testid="mobile-tool-more"
        >
          <MoreHorizontal size={16} />
          <span>More</span>
        </button>
      </div>

      {moreOpen && (
        <div className={styles.moreToolsPopover} role="menu" data-testid="mobile-more-tools-menu">
          {MORE_TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`${styles.moreToolChip} ${activeTool === t.id ? styles.moreToolChipActive : ''}`}
                onClick={() => {
                  onSelectTool?.(t.id);
                  setMoreOpen(false);
                }}
                data-testid={`mobile-more-tool-${t.id}`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MobileImagePickerSheet({
  isOpen,
  onClose,
  onPickFile,
  onPickFiles,
  title = 'Add Image Layer',
  accept = 'image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.avif',
  multiple = false,
}) {
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);

  if (!isOpen) return null;

  const handleFile = (e) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      if (onPickFiles) {
        onPickFiles(files);
      } else {
        onPickFile?.(files[0]);
      }
      onClose?.();
    }
    e.target.value = '';
  };

  return (
    <div className={styles.pickerBackdrop} onClick={onClose} data-testid="mobile-image-picker-sheet">
      <div className={styles.pickerSheet} onClick={(e) => e.stopPropagation()}>
        <div className={styles.pickerHeader}>
          <span>{title}</span>
          <button type="button" className={styles.closeIconBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className={styles.pickerActions}>
          <button
            type="button"
            className={styles.pickerBtn}
            onClick={() => galleryRef.current?.click()}
            data-testid="mobile-pick-gallery"
          >
            <ImageIcon size={18} />
            <span>Choose from Gallery</span>
          </button>

          <button
            type="button"
            className={styles.pickerBtn}
            onClick={() => cameraRef.current?.click()}
            data-testid="mobile-pick-camera"
          >
            <Camera size={18} />
            <span>Take Photo</span>
          </button>
        </div>

        <input
          ref={galleryRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className={styles.hiddenFileInput}
          onChange={handleFile}
          data-testid="mobile-gallery-input"
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className={styles.hiddenFileInput}
          onChange={handleFile}
          data-testid="mobile-camera-input"
        />
      </div>
    </div>
  );
}

export function MobileBottomEditingPanel({
  activeCategory,
  onSelectCategory,
  onCloseCategory,
  activeTool,
  selectedLayer,
  layers = [],
  currentDataUrl,
  currentWidth,
  currentHeight,
  onUpdateLayer,
  onCommitProcessedLayer,
  // Brush / Pencil / Shape / Text
  brushSize,
  onBrushSizeChange,
  brushHardness,
  onBrushHardnessChange,
  brushOpacity,
  onBrushOpacityChange,
  foregroundColor,
  onForegroundColorChange,
  pencilSize,
  onPencilSizeChange,
  pencilOpacity,
  onPencilOpacityChange,
  pencilColor,
  onPencilColorChange,
  shapeToolOptions,
  onUpdateShapeToolOptions,
  textSettings,
  onUpdateTextSettings,
  onUpdateTextFormatting,
  // Selection & Image ops
  selectionMode,
  onSelectionModeChange,
  onInvertSelection,
  onDeselect,
  onSelectTool,
  onRotate90CW,
  onFlipH,
  onFlipV,
  onFreeTransform,
  // Resize
  resizeWidth,
  resizeHeight,
  onResizeWidthChange,
  onResizeHeightChange,
  lockAspectRatio,
  onToggleLockAspect,
  onApplyResize,
}) {
  const [textAdvOpen, setTextAdvOpen] = useState(false);

  // Adjustment / Effect / Filter / Blur / Noise live preview state
  const backupRef = useRef(null);
  const previewSeqRef = useRef(0);
  const [showBefore, setShowBefore] = useState(false);

  const [adjValues, setAdjValues] = useState({
    brightness: 50,
    contrast: 50,
    saturation: 50,
    exposure: 50,
    hue: 50,
    sepia: 0,
  });
  const [activeEffectId, setActiveEffectId] = useState('none');
  const [effectIntensity, setEffectIntensity] = useState(65);
  const [activeFilterId, setActiveFilterId] = useState('sharpen');
  const [filterAmount, setFilterAmount] = useState(45);
  const [blurType, setBlurType] = useState('gaussian');
  const [blurRadius, setBlurRadius] = useState(0);
  const [noiseType, setNoiseType] = useState('grain');
  const [noiseAmount, setNoiseAmount] = useState(0);

  const getTargetRasterLayer = () => {
    if (selectedLayer && (selectedLayer.type === 'image' || selectedLayer.id === 'background')) {
      return selectedLayer;
    }
    return layers.find((l) => l.type === 'image' || l.id === 'background') || layers[0] || null;
  };

  const ensureBackup = () => {
    if (backupRef.current) return backupRef.current;
    const target = getTargetRasterLayer();
    if (!target) return null;
    const dataUrl = target.dataUrl || (target.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) return null;
    backupRef.current = { layerId: target.id, dataUrl };
    return backupRef.current;
  };

  const restoreBackup = () => {
    previewSeqRef.current += 1;
    const b = backupRef.current;
    if (b) {
      onUpdateLayer?.(b.layerId, { dataUrl: b.dataUrl }, false);
      backupRef.current = null;
    }
    setShowBefore(false);
  };

  useEffect(() => {
    if (!activeCategory) {
      restoreBackup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory]);

  const runLivePixelOp = async (opType, value) => {
    const b = ensureBackup();
    if (!b) return;
    const seq = ++previewSeqRef.current;
    const outUrl = await applyFilter(b.dataUrl, opType, value);
    if (seq !== previewSeqRef.current || !outUrl) return;
    onUpdateLayer?.(b.layerId, { dataUrl: outUrl }, false);
  };

  const handleApplyPixelChanges = (label) => {
    const b = backupRef.current;
    const target = getTargetRasterLayer();
    if (b && target?.dataUrl) {
      onCommitProcessedLayer?.(b.layerId, target.dataUrl, label);
      backupRef.current = null;
    }
    setShowBefore(false);
    onCloseCategory?.();
  };

  const handleResetPixelChanges = () => {
    restoreBackup();
    setAdjValues({ brightness: 50, contrast: 50, saturation: 50, exposure: 50, hue: 50, sepia: 0 });
    setActiveEffectId('none');
    setEffectIntensity(65);
    setBlurRadius(0);
    setNoiseAmount(0);
  };

  const handleToggleBefore = () => {
    const b = backupRef.current;
    if (!b) return;
    if (!showBefore) {
      const target = getTargetRasterLayer();
      b.editedUrl = target?.dataUrl;
      onUpdateLayer?.(b.layerId, { dataUrl: b.dataUrl }, false);
      setShowBefore(true);
    } else {
      if (b.editedUrl) {
        onUpdateLayer?.(b.layerId, { dataUrl: b.editedUrl }, false);
      }
      setShowBefore(false);
    }
  };

  const targetThumbUrl = getTargetRasterLayer()?.dataUrl || currentDataUrl || null;

  // 1. Bottom-Nav Category Panel (Adjust / Effects / Filters / Blur / Noise / Resize)
  if (activeCategory) {
    const cats = [
      { id: 'adjust', label: 'Adjust' },
      { id: 'effects', label: 'Effects' },
      { id: 'filters', label: 'Filters' },
      { id: 'blur', label: 'Blur' },
      { id: 'noise', label: 'Noise' },
      { id: 'resize', label: 'Resize' },
    ];

    return (
      <section
        className={styles.bottomPanel}
        aria-label="Mobile Editing Panel"
        data-testid={`mobile-panel-${activeCategory}`}
      >
        <div className={styles.panelTabsHeader}>
          <div className={styles.panelCategoryPills}>
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`${styles.catPill} ${activeCategory === c.id ? styles.catPillActive : ''}`}
                onClick={() => onSelectCategory?.(c.id)}
                data-testid={`mobile-subcat-${c.id}`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className={styles.panelHeaderActions}>
            {activeCategory !== 'resize' && backupRef.current && (
              <button
                type="button"
                className={`${styles.beforeAfterBtn} ${showBefore ? styles.beforeAfterBtnActive : ''}`}
                onClick={handleToggleBefore}
                title="Before / After"
                data-testid="mobile-before-after-btn"
              >
                <Eye size={13} />
                <span>{showBefore ? 'Before' : 'After'}</span>
              </button>
            )}
            <button
              type="button"
              className={styles.closeIconBtn}
              onClick={() => {
                restoreBackup();
                onCloseCategory?.();
              }}
              aria-label="Close panel"
              data-testid="mobile-panel-close"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className={styles.panelBodyScroll}>
          {activeCategory === 'adjust' && (
            <div className={styles.slidersStack}>
              {[
                { key: 'brightness', label: 'Brightness' },
                { key: 'contrast', label: 'Contrast' },
                { key: 'saturation', label: 'Saturation' },
                { key: 'exposure', label: 'Exposure' },
                { key: 'hue', label: 'Temperature' },
                { key: 'sepia', label: 'Tint' },
              ].map((adj) => (
                <div key={adj.key} className={styles.sliderRow}>
                  <span className={styles.sliderLabel}>{adj.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={adjValues[adj.key]}
                    className={styles.rangeInput}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAdjValues((prev) => ({ ...prev, [adj.key]: val }));
                      runLivePixelOp(adj.key, val);
                    }}
                    data-testid={`mobile-adj-${adj.key}`}
                  />
                  <span className={styles.valueBadge}>{adjValues[adj.key]}</span>
                </div>
              ))}
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={handleResetPixelChanges}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => handleApplyPixelChanges('Adjustments')}
                  data-testid="mobile-adj-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}

          {activeCategory === 'effects' && (
            <div className={styles.slidersStack}>
              <div className={styles.presetsTrack}>
                {EFFECT_PRESETS.map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    className={`${styles.thumbCard} ${activeEffectId === ef.id ? styles.thumbCardActive : ''}`}
                    onClick={() => {
                      setActiveEffectId(ef.id);
                      if (!ef.adjType) {
                        restoreBackup();
                      } else {
                        setEffectIntensity(ef.baseVal);
                        runLivePixelOp(ef.adjType, ef.baseVal);
                      }
                    }}
                    data-testid={`mobile-effect-${ef.id}`}
                  >
                    <div className={styles.thumbImgBox}>
                      {targetThumbUrl ? (
                        <img
                          src={targetThumbUrl}
                          alt={ef.label}
                          style={{ filter: ef.cssFilter }}
                        />
                      ) : (
                        <span className={styles.thumbFallback} />
                      )}
                    </div>
                    <span className={styles.thumbLabel}>{ef.label}</span>
                  </button>
                ))}
              </div>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Intensity</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={effectIntensity}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setEffectIntensity(val);
                    const preset = EFFECT_PRESETS.find((p) => p.id === activeEffectId);
                    if (preset?.adjType) runLivePixelOp(preset.adjType, val);
                  }}
                  data-testid="mobile-effect-intensity"
                />
                <span className={styles.valueBadge}>{effectIntensity}</span>
              </div>
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={handleResetPixelChanges}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => handleApplyPixelChanges(`Effect: ${activeEffectId}`)}
                  data-testid="mobile-effect-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}

          {activeCategory === 'filters' && (
            <div className={styles.slidersStack}>
              <div className={styles.presetsTrack}>
                {FILTER_PRESETS.map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    className={`${styles.thumbCard} ${activeFilterId === flt.id ? styles.thumbCardActive : ''}`}
                    onClick={() => {
                      setActiveFilterId(flt.id);
                      setFilterAmount(flt.defaultVal);
                      runLivePixelOp(flt.type, flt.defaultVal);
                    }}
                    data-testid={`mobile-filter-${flt.id}`}
                  >
                    <div className={styles.thumbImgBox}>
                      {targetThumbUrl ? (
                        <img src={targetThumbUrl} alt={flt.label} />
                      ) : (
                        <span className={styles.thumbFallback} />
                      )}
                    </div>
                    <span className={styles.thumbLabel}>{flt.label}</span>
                  </button>
                ))}
              </div>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Amount</span>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={filterAmount}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFilterAmount(val);
                    runLivePixelOp(activeFilterId, val);
                  }}
                />
                <span className={styles.valueBadge}>{filterAmount}</span>
              </div>
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={handleResetPixelChanges}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => handleApplyPixelChanges(`Filter: ${activeFilterId}`)}
                  data-testid="mobile-filter-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}

          {activeCategory === 'blur' && (
            <div className={styles.slidersStack}>
              <div className={styles.chipRow}>
                {[
                  { id: 'gaussian', label: 'Gaussian Blur' },
                  { id: 'motion', label: 'Motion Blur' },
                  { id: 'radial', label: 'Radial Blur' },
                ].map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    className={`${styles.catPill} ${blurType === bt.id ? styles.catPillActive : ''}`}
                    onClick={() => {
                      setBlurType(bt.id);
                      if (blurRadius > 0) runLivePixelOp(bt.id, blurRadius);
                    }}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Radius</span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={blurRadius}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setBlurRadius(val);
                    if (val === 0) restoreBackup();
                    else runLivePixelOp(blurType, val);
                  }}
                  data-testid="mobile-blur-radius"
                />
                <span className={styles.valueBadge}>{blurRadius}px</span>
              </div>
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={handleResetPixelChanges}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => handleApplyPixelChanges(`Blur (${blurType})`)}
                  data-testid="mobile-blur-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}

          {activeCategory === 'noise' && (
            <div className={styles.slidersStack}>
              <div className={styles.chipRow}>
                {[
                  { id: 'grain', label: 'Film Grain' },
                  { id: 'noise', label: 'Noise' },
                  { id: 'pixelate', label: 'Pixelate' },
                ].map((nt) => (
                  <button
                    key={nt.id}
                    type="button"
                    className={`${styles.catPill} ${noiseType === nt.id ? styles.catPillActive : ''}`}
                    onClick={() => {
                      setNoiseType(nt.id);
                      if (noiseAmount > 0) runLivePixelOp(nt.id, noiseAmount);
                    }}
                  >
                    {nt.label}
                  </button>
                ))}
              </div>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Amount</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={noiseAmount}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setNoiseAmount(val);
                    if (val === 0) restoreBackup();
                    else runLivePixelOp(noiseType, val);
                  }}
                  data-testid="mobile-noise-amount"
                />
                <span className={styles.valueBadge}>{noiseAmount}</span>
              </div>
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={handleResetPixelChanges}>
                  <RotateCcw size={13} /> Reset
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => handleApplyPixelChanges(`Noise (${noiseType})`)}
                  data-testid="mobile-noise-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}

          {activeCategory === 'resize' && (
            <div className={styles.slidersStack}>
              <div className={styles.resizeInputsRow}>
                <input
                  type="number"
                  min={1}
                  max={16384}
                  value={resizeWidth}
                  onChange={(e) => onResizeWidthChange?.(e.target.value)}
                  className={styles.numInput}
                  aria-label="Resize Width"
                  data-testid="mobile-resize-width"
                />
                <button
                  type="button"
                  className={`${styles.lockBtn} ${lockAspectRatio ? styles.lockBtnActive : ''}`}
                  onClick={onToggleLockAspect}
                  aria-label="Lock aspect ratio"
                  data-testid="mobile-resize-lock"
                >
                  {lockAspectRatio ? <Link2 size={14} /> : <Unlink2 size={14} />}
                </button>
                <input
                  type="number"
                  min={1}
                  max={16384}
                  value={resizeHeight}
                  onChange={(e) => onResizeHeightChange?.(e.target.value)}
                  className={styles.numInput}
                  aria-label="Resize Height"
                  data-testid="mobile-resize-height"
                />
              </div>
              <div className={styles.chipRow}>
                {[
                  { w: 1080, h: 1080 },
                  { w: 1920, h: 1080 },
                  { w: 1080, h: 1920 },
                  { w: 800, h: 600 },
                ].map((p) => (
                  <button
                    key={`${p.w}x${p.h}`}
                    type="button"
                    className={styles.catPill}
                    onClick={() => {
                      onResizeWidthChange?.(String(p.w));
                      onResizeHeightChange?.(String(p.h));
                    }}
                  >
                    {p.w}×{p.h}
                  </button>
                ))}
              </div>
              <div className={styles.applyRow}>
                <button type="button" className={styles.resetBtn} onClick={onCloseCategory}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.applyBtn}
                  onClick={() => {
                    onApplyResize?.();
                    onCloseCategory?.();
                  }}
                  data-testid="mobile-resize-apply"
                >
                  <Check size={13} /> Apply
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  // 2. Contextual Tool / Object Controls (above bottom navigation)
  const isTextCtx = activeTool === 'text' || selectedLayer?.type === 'text';
  const isBrushCtx = activeTool === 'brush';
  const isPencilCtx = ['pencil', 'pencil-solid-line', 'pencil-dotted-line', 'pencil-dashed-line'].includes(activeTool);
  const isShapeCtx =
    selectedLayer?.type === 'shape' ||
    ['rect', 'rounded-rect', 'circle', 'ellipse', 'triangle', 'star', 'polygon', 'line', 'arrow', 'custom-shape'].includes(activeTool);
  const isSelectCtx = ['marquee-rect', 'marquee-ellipse', 'lasso', 'polygonal-lasso', 'magic-wand', 'quick-select'].includes(activeTool);
  const isImageCtx = !isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && !isSelectCtx && (selectedLayer?.type === 'image' || selectedLayer?.type === 'blank');

  if (!isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && !isSelectCtx && !isImageCtx) {
    return null;
  }

  return (
    <section className={styles.contextualStrip} aria-label="Contextual Controls" data-testid="mobile-contextual-panel">
      {isTextCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.ctxRow}>
            <div className={styles.fontSelectWrap}>
              <SearchableFontSelect
                value={selectedLayer?.fontFamily || textSettings?.fontFamily || 'Poppins'}
                onChange={(font) => {
                  if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ fontFamily: font }, false);
                  else onUpdateTextSettings?.({ fontFamily: font });
                }}
                dataTestId="mobile-text-font-select"
              />
            </div>
            <input
              type="color"
              value={selectedLayer?.color || textSettings?.color || '#ffffff'}
              onChange={(e) => {
                if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ color: e.target.value }, false);
                else onUpdateTextSettings?.({ color: e.target.value });
              }}
              className={styles.colorInput}
              aria-label="Text color"
              data-testid="mobile-text-color"
            />
          </div>

          <div className={styles.fontPreviewTrack}>
            {FONT_PREVIEW_CHOICES.map((f) => {
              const curFont = selectedLayer?.fontFamily || textSettings?.fontFamily || 'Poppins';
              return (
                <button
                  key={f}
                  type="button"
                  className={`${styles.fontPreviewCard} ${curFont === f ? styles.fontPreviewCardActive : ''}`}
                  style={{ fontFamily: f }}
                  onClick={() => {
                    if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ fontFamily: f }, false);
                    else onUpdateTextSettings?.({ fontFamily: f });
                  }}
                >
                  {f}
                </button>
              );
            })}
          </div>

          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Size</span>
            <input
              type="range"
              min={8}
              max={200}
              value={Number(selectedLayer?.fontSize || textSettings?.fontSize || 48)}
              className={styles.rangeInput}
              onChange={(e) => {
                const sz = Number(e.target.value);
                if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ fontSize: sz }, false);
                else onUpdateTextSettings?.({ fontSize: sz });
              }}
              data-testid="mobile-text-size-slider"
            />
            <span className={styles.valueBadge}>
              {Number(selectedLayer?.fontSize || textSettings?.fontSize || 48)}px
            </span>
          </div>

          <div className={styles.chipRow}>
            <button
              type="button"
              className={`${styles.miniBtn} ${(selectedLayer?.fontWeight === 'bold' || textSettings?.fontWeight === 'bold') ? styles.miniBtnActive : ''}`}
              onClick={() => {
                const next = (selectedLayer?.fontWeight || textSettings?.fontWeight) === 'bold' ? 'normal' : 'bold';
                if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ fontWeight: next }, false);
                else onUpdateTextSettings?.({ fontWeight: next });
              }}
              aria-label="Bold"
            >
              <Bold size={13} />
            </button>
            <button
              type="button"
              className={`${styles.miniBtn} ${(selectedLayer?.fontStyle === 'italic' || textSettings?.fontStyle === 'italic') ? styles.miniBtnActive : ''}`}
              onClick={() => {
                const next = (selectedLayer?.fontStyle || textSettings?.fontStyle) === 'italic' ? 'normal' : 'italic';
                if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ fontStyle: next }, false);
                else onUpdateTextSettings?.({ fontStyle: next });
              }}
              aria-label="Italic"
            >
              <Italic size={13} />
            </button>
            <button
              type="button"
              className={`${styles.miniBtn} ${(selectedLayer?.textDecoration === 'underline') ? styles.miniBtnActive : ''}`}
              onClick={() => {
                const next = selectedLayer?.textDecoration === 'underline' ? 'none' : 'underline';
                if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ textDecoration: next }, false);
                else onUpdateTextSettings?.({ textDecoration: next });
              }}
              aria-label="Underline"
            >
              <Underline size={13} />
            </button>
            {['left', 'center', 'right'].map((al) => {
              const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
              const active = (selectedLayer?.textAlign || textSettings?.textAlign || 'left') === al;
              return (
                <button
                  key={al}
                  type="button"
                  className={`${styles.miniBtn} ${active ? styles.miniBtnActive : ''}`}
                  onClick={() => {
                    if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ textAlign: al }, true);
                    else onUpdateTextSettings?.({ textAlign: al });
                  }}
                  aria-label={`Align ${al}`}
                >
                  <Icon size={13} />
                </button>
              );
            })}
            <button
              type="button"
              className={styles.catPill}
              onClick={() => setTextAdvOpen((p) => !p)}
              data-testid="mobile-text-advanced-toggle"
            >
              <span>Adv</span>
              {textAdvOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>

          {textAdvOpen && (
            <div className={styles.advBox}>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Line H</span>
                <input
                  type="range"
                  min={0.8}
                  max={2.5}
                  step={0.1}
                  value={Number(selectedLayer?.lineHeight || textSettings?.lineHeight || 1.2)}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const lh = Number(e.target.value);
                    if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ lineHeight: lh }, true);
                    else onUpdateTextSettings?.({ lineHeight: lh });
                  }}
                />
                <span className={styles.valueBadge}>
                  {Number(selectedLayer?.lineHeight || textSettings?.lineHeight || 1.2).toFixed(1)}
                </span>
              </div>
              <div className={styles.sliderRow}>
                <span className={styles.sliderLabel}>Spacing</span>
                <input
                  type="range"
                  min={-5}
                  max={40}
                  value={Number(selectedLayer?.letterSpacing || textSettings?.letterSpacing || 0)}
                  className={styles.rangeInput}
                  onChange={(e) => {
                    const ls = Number(e.target.value);
                    if (selectedLayer?.type === 'text') onUpdateTextFormatting?.({ letterSpacing: ls }, false);
                    else onUpdateTextSettings?.({ letterSpacing: ls });
                  }}
                />
                <span className={styles.valueBadge}>
                  {Number(selectedLayer?.letterSpacing || textSettings?.letterSpacing || 0)}px
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {isBrushCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.ctxRow}>
            <span className={styles.sliderLabel}>Brush</span>
            <span
              className={styles.brushDotPreview}
              style={{
                width: Math.max(8, Math.min(24, Math.round(brushSize / 4))),
                height: Math.max(8, Math.min(24, Math.round(brushSize / 4))),
                backgroundColor: foregroundColor,
                opacity: brushOpacity / 100,
              }}
            />
            <input
              type="color"
              value={foregroundColor}
              onChange={(e) => onForegroundColorChange?.(e.target.value)}
              className={styles.colorInput}
              aria-label="Brush color"
            />
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Size</span>
            <input
              type="range"
              min={1}
              max={200}
              value={brushSize}
              onChange={(e) => onBrushSizeChange?.(Number(e.target.value))}
              className={styles.rangeInput}
              data-testid="mobile-brush-size"
            />
            <span className={styles.valueBadge}>{brushSize}px</span>
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Hardness</span>
            <input
              type="range"
              min={0}
              max={100}
              value={brushHardness}
              onChange={(e) => onBrushHardnessChange?.(Number(e.target.value))}
              className={styles.rangeInput}
            />
            <span className={styles.valueBadge}>{brushHardness}%</span>
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Opacity</span>
            <input
              type="range"
              min={1}
              max={100}
              value={brushOpacity}
              onChange={(e) => onBrushOpacityChange?.(Number(e.target.value))}
              className={styles.rangeInput}
            />
            <span className={styles.valueBadge}>{brushOpacity}%</span>
          </div>
        </div>
      )}

      {isPencilCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.ctxRow}>
            <span className={styles.sliderLabel}>Pencil</span>
            <input
              type="color"
              value={pencilColor}
              onChange={(e) => onPencilColorChange?.(e.target.value)}
              className={styles.colorInput}
              aria-label="Pencil color"
            />
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Size</span>
            <input
              type="range"
              min={1}
              max={100}
              value={pencilSize}
              onChange={(e) => onPencilSizeChange?.(Number(e.target.value))}
              className={styles.rangeInput}
              data-testid="mobile-pencil-size"
            />
            <span className={styles.valueBadge}>{pencilSize}px</span>
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Opacity</span>
            <input
              type="range"
              min={1}
              max={100}
              value={pencilOpacity}
              onChange={(e) => onPencilOpacityChange?.(Number(e.target.value))}
              className={styles.rangeInput}
            />
            <span className={styles.valueBadge}>{pencilOpacity}%</span>
          </div>
        </div>
      )}

      {isShapeCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.chipRow}>
            {SHAPE_TYPES.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`${styles.catPill} ${activeTool === st.id ? styles.catPillActive : ''}`}
                onClick={() => onSelectTool?.(st.id)}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className={styles.ctxRow}>
            <span className={styles.sliderLabel}>Fill</span>
            <input
              type="color"
              value={selectedLayer?.fillColor && selectedLayer.fillColor !== 'transparent' ? selectedLayer.fillColor : foregroundColor}
              onChange={(e) => {
                if (selectedLayer?.type === 'shape') {
                  onUpdateLayer?.(selectedLayer.id, { fillColor: e.target.value }, true);
                } else {
                  onForegroundColorChange?.(e.target.value);
                }
              }}
              className={styles.colorInput}
              aria-label="Shape fill"
            />
            <span className={styles.sliderLabel}>Stroke</span>
            <input
              type="color"
              value={selectedLayer?.strokeColor || '#000000'}
              onChange={(e) => {
                if (selectedLayer?.type === 'shape') {
                  onUpdateLayer?.(selectedLayer.id, { strokeColor: e.target.value }, true);
                } else {
                  onUpdateShapeToolOptions?.({ strokeColor: e.target.value });
                }
              }}
              className={styles.colorInput}
              aria-label="Shape stroke"
            />
            <span className={styles.valueBadge}>
              {selectedLayer?.strokeWidth ?? shapeToolOptions?.strokeWidth ?? 0}px
            </span>
          </div>
        </div>
      )}

      {isSelectCtx && (
        <div className={styles.chipRow}>
          {['new', 'add', 'subtract', 'intersect'].map((m) => (
            <button
              key={m}
              type="button"
              className={`${styles.catPill} ${selectionMode === m ? styles.catPillActive : ''}`}
              onClick={() => onSelectionModeChange?.(m)}
            >
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
          <button type="button" className={styles.catPill} onClick={onInvertSelection}>
            Invert
          </button>
          <button type="button" className={styles.catPill} onClick={onDeselect}>
            Deselect
          </button>
        </div>
      )}

      {isImageCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.chipRow}>
            <button type="button" className={styles.catPill} onClick={() => onSelectTool?.('crop')}>
              <Crop size={12} /> Crop
            </button>
            <button type="button" className={styles.catPill} onClick={onRotate90CW}>
              <RotateCw size={12} /> Rotate
            </button>
            <button type="button" className={styles.catPill} onClick={onFlipH}>
              <FlipHorizontal2 size={12} /> Flip H
            </button>
            <button type="button" className={styles.catPill} onClick={onFlipV}>
              <FlipVertical2 size={12} /> Flip V
            </button>
            <button type="button" className={styles.catPill} onClick={onFreeTransform}>
              <Scaling size={12} /> Transform
            </button>
          </div>
          <div className={styles.sliderRow}>
            <span className={styles.sliderLabel}>Opacity</span>
            <input
              type="range"
              min={0}
              max={100}
              value={selectedLayer?.opacity ?? 100}
              onChange={(e) =>
                onUpdateLayer?.(selectedLayer.id, { opacity: Number(e.target.value) }, true)
              }
              className={styles.rangeInput}
            />
            <span className={styles.valueBadge}>{selectedLayer?.opacity ?? 100}%</span>
          </div>
        </div>
      )}
    </section>
  );
}
