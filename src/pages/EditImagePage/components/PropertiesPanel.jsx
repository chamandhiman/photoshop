import { useState, useRef, useEffect } from 'react';
import {
  RotateCw,
  Type,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Minus,
  Plus,
  Lock,
  Unlock,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Check,
  X,
  Square,
  Circle,
  ArrowRight,
  Triangle,
  Star,
  FlipHorizontal,
  FlipVertical,
  Trash2,
  Copy,
  FoldHorizontal,
  Paintbrush,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Info,
  SlidersHorizontal,
  PenTool,
  Spline,
  Hexagon,
  Heart,
  ArrowRightLeft,
} from 'lucide-react';
import styles from './PropertiesPanel.module.css';
import {
  EraserToolIcon,
  BackgroundEraserIcon,
  MagicEraserIcon,
  SmartBgRemoveIcon,
} from './LeftToolPanel';
import {
  STROKE_TYPE_OPTIONS,
  STROKE_PATTERN_OPTIONS,
  DEFAULT_STROKE_GRADIENT,
  DEFAULT_STROKE_PATTERN,
} from '../utils/strokeRenderer';
import { convertShapeLayerToVectorPoints, generateSvgPath } from '../utils/vectorPathUtils';
import {
  SHAPE_TOOL_IDS,
  CUSTOM_SHAPE_PRESETS,
  getCustomShapePreset,
  computeLineBoxAndEndpoints,
  generateNextShapeLayerName,
  isAutoShapeName,
} from '../utils/shapeGeometry';

import { ALL_FONT_NAMES, loadGoogleFont } from '../utils/googleFonts';
import { useTransliterationInput } from '../hooks/useTransliterationInput';
import { DEFAULT_IMAGE_FILL, normalizeImageFill } from '../utils/shapeImageFill';
import { TransliterationPopup } from './TransliterationPopup';
import { InputLanguageSelect } from './InputLanguageSelect';
import { isRtlLanguage } from '../utils/transliterationEngine';

const FONT_FAMILIES = ALL_FONT_NAMES;

const FONT_WEIGHTS = [
  { id: 'normal', label: 'Regular' },
  { id: '500', label: 'Medium' },
  { id: '600', label: 'SemiBold' },
  { id: 'bold', label: 'Bold' },
  { id: '800', label: 'ExtraBold' },
];

const SHAPE_PRESETS = [
  { id: 'rect', label: 'Rectangle', icon: Square },
  { id: 'rounded-rect', label: 'Rounded Rect', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'triangle', label: 'Triangle', icon: Triangle },
  { id: 'polygon', label: 'Polygon', icon: Hexagon },
  { id: 'star', label: 'Star', icon: Star },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowRight },
  { id: 'custom-shape', label: 'Custom Shape', icon: Heart },
];

const CROP_PRESETS = [
  { id: 'free', label: 'Freeform', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '16:9', label: '16:9 Landscape', ratio: 16 / 9 },
  { id: '4:3', label: '4:3 Standard', ratio: 4 / 3 },
  { id: '9:16', label: '9:16 Story', ratio: 9 / 16 },
  { id: '3:2', label: '3:2 Photo', ratio: 3 / 2 },
  { id: 'custom', label: 'Custom', ratio: 'custom' },
];

const ANCHOR_POINTS = [
  { id: 'tl', label: '↖' },
  { id: 'tc', label: '↑' },
  { id: 'tr', label: '↗' },
  { id: 'ml', label: '←' },
  { id: 'mc', label: '•' },
  { id: 'mr', label: '→' },
  { id: 'bl', label: '↙' },
  { id: 'bc', label: '↓' },
  { id: 'br', label: '↘' },
];

/**
 * Professional Object Rotation Controls Component
 * Provides custom angle numeric input, 1° steppers,
 * quick angle presets (0°, 45°, 90°, 180°, 270°),
 * smooth -180° to 180° fine-tuning slider, and 0° reset.
 */
function LayerRotationSection({ layer, onUpdateLayer }) {
  const rotation = layer?.rotation ?? 0;
  const [inputValue, setInputValue] = useState(String(Math.round(rotation * 10) / 10));

  useEffect(() => {
    setInputValue(String(Math.round(rotation * 10) / 10));
  }, [rotation]);

  const handleApplyAngle = (val, commitToHistory = true) => {
    let parsed = parseFloat(val);
    if (isNaN(parsed)) parsed = 0;
    let norm = Math.round(parsed * 10) / 10;
    norm = ((norm % 360) + 360) % 360;
    onUpdateLayer(layer.id, { rotation: norm }, commitToHistory);
    setInputValue(String(norm));
  };

  const presets = [0, 45, 90, 180, 270];

  let sliderValue = Math.round(rotation);
  if (sliderValue > 180) {
    sliderValue -= 360;
  }

  return (
    <div className={styles.rotationSectionCard} data-rotation-section="true">
      <div className={styles.labelWithActionRow}>
        <div className={styles.titleWithIcon}>
          <RotateCw size={14} className={styles.sectionTitleIcon} />
          <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
            Rotation
          </label>
        </div>
        <button
          type="button"
          data-rotation-reset-btn="true"
          className={styles.resetAngleBtn}
          onClick={() => {
            onUpdateLayer(layer.id, { rotation: 0 }, true);
            setInputValue('0');
          }}
          title="Reset Rotation to 0°"
        >
          <RotateCcw size={12} style={{ marginRight: 4 }} />
          Reset 0°
        </button>
      </div>

      {/* Numeric Input & Steppers */}
      <div className={styles.angleInputRow}>
        <button
          type="button"
          className={styles.angleStepperBtn}
          onClick={() => {
            const next = ((Math.round(rotation) - 1 + 360) % 360);
            onUpdateLayer(layer.id, { rotation: next }, true);
          }}
          title="Decrease angle by 1°"
        >
          <Minus size={13} />
        </button>

        <div className={styles.inputWithUnitWrap}>
          <input
            type="number"
            step="any"
            data-rotation-angle-input="true"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              const parsed = parseFloat(e.target.value);
              if (!isNaN(parsed)) {
                let norm = Math.round(parsed * 10) / 10;
                norm = ((norm % 360) + 360) % 360;
                onUpdateLayer(layer.id, { rotation: norm }, false);
              }
            }}
            onBlur={() => handleApplyAngle(inputValue, true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleApplyAngle(inputValue, true);
                e.target.blur();
              }
            }}
            className={styles.numberInputWithSuffix}
            placeholder="0"
          />
          <span className={styles.inputSuffixInside}>°</span>
        </div>

        <button
          type="button"
          className={styles.angleStepperBtn}
          onClick={() => {
            const next = ((Math.round(rotation) + 1) % 360);
            onUpdateLayer(layer.id, { rotation: next }, true);
          }}
          title="Increase angle by 1°"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Quick Rotation Presets: 0°, 45°, 90°, 180°, 270° */}
      <div className={styles.anglePresetsRow} role="group" aria-label="Quick angle presets">
        {presets.map((angle) => {
          const isActive = Math.round(rotation) === angle;
          return (
            <button
              key={angle}
              type="button"
              data-angle-preset={angle}
              data-active={isActive ? 'true' : 'false'}
              className={`${styles.anglePresetPill} ${isActive ? styles.anglePresetActive : ''}`}
              onClick={() => {
                onUpdateLayer(layer.id, { rotation: angle }, true);
                setInputValue(String(angle));
              }}
              title={`Rotate to ${angle}°`}
            >
              {angle}°
            </button>
          );
        })}
      </div>

      {/* Smooth Rotation Slider (-180° to 180°) */}
      <div className={styles.rotationSliderWrap}>
        <div className={styles.sliderLabelRow}>
          <span className={styles.subFieldLabel}>Fine Tuning (-180° to 180°)</span>
          <span className={styles.sliderValueBadge}>{Math.round(rotation)}°</span>
        </div>
        <input
          type="range"
          min="-180"
          max="180"
          step="1"
          data-rotation-slider="true"
          value={sliderValue}
          onChange={(e) => {
            const val = parseInt(e.target.value, 10);
            const norm = ((val % 360) + 360) % 360;
            onUpdateLayer(layer.id, { rotation: norm }, false);
          }}
          onMouseUp={() => onUpdateLayer(layer.id, { rotation }, true)}
          onTouchEnd={() => onUpdateLayer(layer.id, { rotation }, true)}
          className={styles.rangeTrack}
        />
      </div>
    </div>
  );
}

/**
 * Photoshop-Style Alignment Controls for selected layers
 */
function LayerAlignmentSection({ layer, onUpdateLayer, currentWidth, currentHeight }) {
  if (!layer) return null;
  const w = layer.width || 100;
  const h = layer.height || 40;
  const cW = currentWidth || 800;
  const cH = currentHeight || 600;

  return (
    <div className={styles.fieldGroup}>
      <label className={styles.fieldLabel}>Align to Canvas</label>
      <div className={styles.alignIconsGrid}>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Left"
          onClick={() => onUpdateLayer(layer.id, { x: 0 }, true)}
        >
          <AlignStartHorizontal size={15} />
        </button>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Center Horizontal"
          onClick={() => onUpdateLayer(layer.id, { x: Math.max(0, Math.round((cW - w) / 2)) }, true)}
        >
          <AlignCenterHorizontal size={15} />
        </button>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Right"
          onClick={() => onUpdateLayer(layer.id, { x: Math.max(0, cW - w) }, true)}
        >
          <AlignEndHorizontal size={15} />
        </button>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Top"
          onClick={() => onUpdateLayer(layer.id, { y: 0 }, true)}
        >
          <AlignStartVertical size={15} />
        </button>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Center Vertical"
          onClick={() => onUpdateLayer(layer.id, { y: Math.max(0, Math.round((cH - h) / 2)) }, true)}
        >
          <AlignCenterVertical size={15} />
        </button>
        <button
          type="button"
          className={styles.alignIconButton}
          title="Align Bottom"
          onClick={() => onUpdateLayer(layer.id, { y: Math.max(0, cH - h) }, true)}
        >
          <AlignEndVertical size={15} />
        </button>
      </div>
    </div>
  );
}

/**
 * Lock / Unlock layer position toggle
 */
function LayerLockSection({ layer, onUpdateLayer }) {
  if (!layer) return null;
  const isLocked = !!layer.locked;

  return (
    <div className={styles.lockRow}>
      <button
        type="button"
        className={`${styles.lockToggleBtn} ${isLocked ? styles.lockToggleBtnLocked : ''}`}
        onClick={() => onUpdateLayer(layer.id, { locked: !isLocked }, true)}
        title={isLocked ? 'Unlock layer' : 'Lock layer in position'}
      >
        {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
        <span>{isLocked ? 'Layer Locked (Click to Unlock)' : 'Lock Layer Position'}</span>
      </button>
    </div>
  );
}

export function PropertiesPanel({
  activeTab,
  activeTool = 'move',
  onSelectTool,
  selectedLayer,
  selectedLayerId,
  onUpdateLayer,
  onUpdateTextFormatting,
  adjustingShapeImageId = null,
  onToggleAdjustShapeImage,
  onOpenWarpText,
  onDeleteLayer,
  onDuplicateLayer,
  // Resize Props
  resizeWidth,
  resizeHeight,
  onResizeWidthChange,
  onResizeHeightChange,
  lockAspectRatio,
  onToggleLockAspect,
  onScalePreset,
  onApplyResize,
  // Crop Props
  cropPreset,
  onSelectCropPreset,
  cropBox,
  onApplyCrop,
  onCancelCrop,
  // Rotate Props
  rotateAngle,
  flipH,
  flipV,
  onRotateLeft90,
  onRotateRight90,
  onRotate180,
  onResetRotation,
  onFlipH,
  onFlipV,
  onAngleChange,
  onApplyRotate,
  // Canvas Props
  canvasWidth,
  canvasHeight,
  onCanvasWidthChange,
  onCanvasHeightChange,
  canvasAnchor,
  onCanvasAnchorChange,
  canvasBgOption,
  onCanvasBgOptionChange,
  canvasCustomColor,
  onCanvasCustomColorChange,
  onApplyCanvas,
  // Eraser / Brush Props
  brushSize = 36,
  onBrushSizeChange,
  brushHardness = 80,
  onBrushHardnessChange,
  brushOpacity = 100,
  onBrushOpacityChange,
  eraserSize = 36,
  onEraserSizeChange,
  eraserHardness = 80,
  onEraserHardnessChange,
  eraserOpacity = 100,
  onEraserOpacityChange,
  bgEraserSize = 40,
  onBgEraserSizeChange,
  bgEraserHardness = 75,
  onBgEraserHardnessChange,
  bgEraserTolerance = 32,
  onBgEraserToleranceChange,
  bgEraserSampling = 'continuous',
  onBgEraserSamplingChange,
  bgEraserLimits = 'contiguous',
  onBgEraserLimitsChange,
  bgEraserProtectFg = false,
  onBgEraserProtectFgChange,
  magicEraserTolerance = 32,
  onMagicEraserToleranceChange,
  magicEraserContiguous = true,
  onMagicEraserContiguousChange,
  magicEraserAntiAlias = true,
  onMagicEraserAntiAliasChange,
  magicEraserFeather = 0,
  onMagicEraserFeatherChange,
  magicEraserOpacity = 100,
  onMagicEraserOpacityChange,
  magicEraserSampleAllLayers = false,
  onMagicEraserSampleAllLayersChange,
  smartBgEdgeRefine = 75,
  onSmartBgEdgeRefineChange,
  smartBgProcessing = false,
  onRunSmartBgRemove,
  onToggleLayerMaskEnabled,
  onInvertLayerMask,
  onApplyLayerMask,
  onDeleteLayerMask,
  activeMaskLayerId = null,
  onClearEraser,
  // Shape Props
  onAddShape,
  shapeToolOptions = {
    roundedRectRadius: 16,
    polygonSides: 6,
    polygonCornerRadius: 0,
    starPoints: 5,
    starInnerRadius: 45,
    starOuterRadius: 100,
    strokeWidth: 0,
    arrowStart: false,
    arrowEnd: true,
    arrowHeadSize: 16,
    customShapeId: 'heart',
    fillEnabled: true,
  },
  onUpdateShapeToolOptions,
  // Text Props
  hasImage = false,
  currentWidth = 0,
  currentHeight = 0,
  zoom = 1,
  foregroundColor = '#ffffff',
  onForegroundColorChange,
  backgroundColor = '#FFFFFF',
  onBackgroundColorChange,
  layers = [],
  inputLanguage = 'en',
  onInputLanguageChange,
}) {
  const [effectsOpen, setEffectsOpen] = useState(true);
  const [selectedScalePreset, setSelectedScalePreset] = useState(100);
  const textColorInputRef = useRef(null);
  const textBgColorInputRef = useRef(null);
  const textStrokeColorInputRef = useRef(null);
  const shapeFillInputRef = useRef(null);
  const shapeImageInputRef = useRef(null);
  const shapeStrokeInputRef = useRef(null);
  const propTextAreaRef = useRef(null);
  const propTranslit = useTransliterationInput({
    inputLanguage,
    inputRef: propTextAreaRef,
    onCommitText: (val) => {
      if (selectedLayer?.id) {
        onUpdateLayer?.(selectedLayer.id, { text: val }, true);
      }
    },
  });
  const brushColorInputRef = useRef(null);
  const defaultTextColorInputRef = useRef(null);
  const defaultShapeFillRef = useRef(null);
  const defaultShapeStrokeRef = useRef(null);

  // Defaults for text tool creation mode
  const [defaultFontFamily, setDefaultFontFamily] = useState('Poppins');
  const [defaultFontSize, setDefaultFontSize] = useState(32);
  const [defaultFontWeight, setDefaultFontWeight] = useState('bold');
  const [defaultFontStyle, setDefaultFontStyle] = useState('normal');
  const [defaultTextAlign, setDefaultTextAlign] = useState('left');
  const [defaultTextColor, setDefaultTextColor] = useState('#FFFFFF');

  // Defaults for shape tool creation mode (synchronized with canvas & ContextualToolbar)
  const [defaultShapeOpacity, setDefaultShapeOpacity] = useState(100);

  // Single source of truth for tool state
  const effectiveTool = activeTool || (
    activeTab === 'crop' ? 'crop' :
      activeTab === 'resize' ? 'resize' :
        activeTab === 'rotate' ? 'rotate' :
          activeTab === 'canvas' ? 'canvas' :
            activeTab === 'erase' ? 'eraser' :
              activeTab === 'brush' ? 'brush' :
                activeTab === 'shapes' ? 'rect' :
                  activeTab === 'text' ? 'text' : 'move'
  );

  const isShapeToolActive = SHAPE_TOOL_IDS.includes(effectiveTool) || effectiveTool === 'shapes';
  const isSelectedLayerReal = Boolean(selectedLayer && selectedLayerId);

  // ---------------------------------------------------------------------------
  // 1. RENDER: CROP TOOL
  // ---------------------------------------------------------------------------
  const renderCropSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Crop Composition</h2>
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Aspect Ratio Presets</label>
        <div className={styles.cropPresetsGrid}>
          {CROP_PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              data-crop-preset={pr.id}
              className={`${styles.cropPresetBtn} ${cropPreset === pr.id ? styles.cropPresetBtnActive : ''
                }`}
              onClick={() => onSelectCropPreset(pr.id)}
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.infoBox}>
        <span className={styles.infoLabel}>Selected Crop Area</span>
        <strong className={styles.infoVal}>
          {Math.round(cropBox.width)} × {Math.round(cropBox.height)} px
        </strong>
      </div>

      <div className={styles.actionButtonGroup}>
        <button
          type="button"
          data-apply-crop="true"
          className={styles.primaryActionBtn}
          onClick={onApplyCrop}
        >
          <Check size={15} />
          <span>Apply Crop</span>
        </button>
        <button
          type="button"
          data-cancel-crop="true"
          className={styles.secondaryActionBtn}
          onClick={onCancelCrop}
        >
          <X size={15} />
          <span>Cancel</span>
        </button>
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 2. RENDER: RESIZE TOOL
  // ---------------------------------------------------------------------------
  const renderResizeSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Resize Dimensions</h2>
      </div>

      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Width (px)</label>
          <input
            type="number"
            min="1"
            value={resizeWidth}
            onChange={onResizeWidthChange}
            className={styles.numberInput}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Height (px)</label>
          <input
            type="number"
            min="1"
            value={resizeHeight}
            onChange={onResizeHeightChange}
            className={styles.numberInput}
          />
        </div>
      </div>

      <div className={styles.toggleRowBetween}>
        <div className={styles.toggleLeftGroup}>
          <span className={styles.lockIconBox}>
            {lockAspectRatio ? <Lock size={13} /> : <Unlock size={13} />}
          </span>
          <span className={styles.toggleText}>Maintain Aspect Ratio</span>
        </div>
        <label className={styles.toggleSwitch}>
          <input
            type="checkbox"
            checked={lockAspectRatio}
            onChange={onToggleLockAspect}
          />
          <span className={styles.sliderRound} />
        </label>
      </div>

      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Quick Scale</label>
        <div className={styles.scalePresetRow}>
          {[25, 50, 75, 100, 200].map((p) => (
            <button
              key={p}
              type="button"
              className={`${styles.scalePresetBtn} ${selectedScalePreset === p ? styles.scalePresetBtnActive : ''
                }`}
              onClick={() => {
                setSelectedScalePreset(p);
                onScalePreset(p);
              }}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>

      <button type="button" className={styles.primaryActionBtn} onClick={onApplyResize}>
        <Check size={15} />
        <span>Apply Resize</span>
      </button>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 3. RENDER: ROTATE TOOL
  // ---------------------------------------------------------------------------
  const renderRotateSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Rotate & Flip</h2>
      </div>

      <div className={styles.rotateActionsGrid}>
        <button type="button" className={styles.rotateBtn} onClick={onRotateLeft90}>
          <RotateCcw size={16} />
          <span>90° Left</span>
        </button>
        <button type="button" className={styles.rotateBtn} onClick={onRotateRight90}>
          <RotateCw size={16} />
          <span>90° Right</span>
        </button>
        <button type="button" className={styles.rotateBtn} onClick={onRotate180}>
          <span>180° Flip</span>
        </button>
        <button type="button" className={styles.rotateBtn} onClick={onResetRotation}>
          <span>Reset 0°</span>
        </button>
      </div>

      <div className={styles.gridTwoCols}>
        <button
          type="button"
          className={`${styles.flipBtn} ${flipH ? styles.flipBtnActive : ''}`}
          onClick={onFlipH}
        >
          <FlipHorizontal size={16} />
          <span>Flip Horizontal</span>
        </button>
        <button
          type="button"
          className={`${styles.flipBtn} ${flipV ? styles.flipBtnActive : ''}`}
          onClick={onFlipV}
        >
          <FlipVertical size={16} />
          <span>Flip Vertical</span>
        </button>
      </div>

      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Custom Angle</label>
          <span className={styles.sliderValueBadge}>{rotateAngle}°</span>
        </div>
        <input
          type="range"
          min="-180"
          max="180"
          value={rotateAngle}
          onChange={onAngleChange}
          className={styles.rangeTrack}
        />
      </div>

      <button type="button" className={styles.primaryActionBtn} onClick={onApplyRotate}>
        <Check size={15} />
        <span>Apply Rotation</span>
      </button>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 4. RENDER: CANVAS EXPANSION TOOL
  // ---------------------------------------------------------------------------
  const renderCanvasSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Canvas Expansion</h2>
      </div>

      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Width (px)</label>
          <input
            type="number"
            min="1"
            value={canvasWidth}
            onChange={onCanvasWidthChange}
            className={styles.numberInput}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Height (px)</label>
          <input
            type="number"
            min="1"
            value={canvasHeight}
            onChange={onCanvasHeightChange}
            className={styles.numberInput}
          />
        </div>
      </div>

      {/* Anchor Matrix */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Anchor Position</label>
        <div className={styles.anchorMatrix}>
          {ANCHOR_POINTS.map((anc) => (
            <button
              key={anc.id}
              type="button"
              className={`${styles.anchorCell} ${canvasAnchor === anc.id ? styles.anchorCellActive : ''
                }`}
              onClick={() => onCanvasAnchorChange(anc.id)}
            >
              {anc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Canvas Background Color */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Background Color</label>
        <select
          value={canvasBgOption}
          onChange={onCanvasBgOptionChange}
          className={styles.selectDropdown}
        >
          <option value="transparent">Transparent Checkerboard</option>
          <option value="#FFFFFF">Solid White</option>
          <option value="#000000">Solid Black</option>
          <option value="custom">Custom Color...</option>
        </select>
      </div>

      {canvasBgOption === 'custom' && (
        <div className={styles.propertyRow}>
          <label className={styles.fieldLabel}>Pick Color</label>
          <input
            type="color"
            value={canvasCustomColor}
            onChange={onCanvasCustomColorChange}
            className={styles.colorPickerInline}
          />
        </div>
      )}

      <button type="button" className={styles.primaryActionBtn} onClick={onApplyCanvas}>
        <Check size={15} />
        <span>Apply Canvas Size</span>
      </button>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 5. RENDER: BRUSH PAINTING TOOL
  // ---------------------------------------------------------------------------
  const renderBrushSection = () => {
    const brushPresets = [6, 12, 24, 48, 96];

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Brush Painting</h2>
          <span className={styles.docTitleBadge}>
            <Paintbrush size={11} />
            <span>Brush (B)</span>
          </span>
        </div>

        {/* Brush Size */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Brush Size</label>
            <span className={styles.sliderValueBadge}>{brushSize} px</span>
          </div>
          <input
            type="range"
            min="1"
            max="200"
            value={brushSize}
            onChange={onBrushSizeChange}
            className={styles.rangeTrack}
          />
          <div className={styles.brushPresetRow}>
            {brushPresets.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`${styles.brushPresetBtn} ${brushSize === sz ? styles.brushPresetBtnActive : ''}`}
                onClick={() => onBrushSizeChange?.({ target: { value: sz } })}
              >
                {sz}px
              </button>
            ))}
          </div>
        </div>

        {/* Brush Hardness */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Hardness</label>
            <span className={styles.sliderValueBadge}>{brushHardness}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={brushHardness}
            onChange={onBrushHardnessChange}
            className={styles.rangeTrack}
          />
        </div>

        {/* Brush Opacity */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Opacity</label>
            <span className={styles.sliderValueBadge}>{brushOpacity}%</span>
          </div>
          <input
            type="range"
            min="10"
            max="100"
            value={brushOpacity}
            onChange={onBrushOpacityChange}
            className={styles.rangeTrack}
          />
        </div>

        {/* Brush Color */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Brush Color</label>
          <div
            className={styles.colorPickerTrigger}
            onClick={() => brushColorInputRef.current?.click()}
          >
            <div
              className={styles.colorSwatchPreview}
              style={{ backgroundColor: foregroundColor || '#ffffff' }}
            />
            <span className={styles.colorHexCode}>
              {(foregroundColor || '#ffffff').toUpperCase()}
            </span>
            <input
              ref={brushColorInputRef}
              type="color"
              value={foregroundColor || '#ffffff'}
              onChange={(e) => onForegroundColorChange?.(e.target.value)}
              className={styles.hiddenNativeColorInput}
            />
          </div>
        </div>

        {/* Tip */}
        <div className={styles.tipCard}>
          <Paintbrush size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            Click and drag on the canvas to paint smooth brush strokes with the selected color and opacity.
          </p>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // 6. RENDER: ERASER TOOL FAMILY & SMART BACKGROUND REMOVER
  // ---------------------------------------------------------------------------
  const renderEraserSection = () => {
    const eraserPresets = [10, 25, 50, 100];
    const isEditingMask = Boolean(activeMaskLayerId && selectedLayer?.id === activeMaskLayerId && selectedLayer?.mask);

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">
            {isEditingMask ? 'Eraser (Mask)' : 'Eraser Tool'}
          </h2>
          <span className={styles.docTitleBadge}>
            <EraserToolIcon size={12} />
            <span>Eraser (E)</span>
          </span>
        </div>

        {/* Eraser Size */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Eraser Size</label>
            <span className={styles.sliderValueBadge}>{eraserSize} px</span>
          </div>
          <input
            type="range"
            min="1"
            max="200"
            value={eraserSize}
            onChange={(e) => onEraserSizeChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
          <div className={styles.brushPresetRow}>
            {eraserPresets.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`${styles.brushPresetBtn} ${eraserSize === sz ? styles.brushPresetBtnActive : ''}`}
                onClick={() => onEraserSizeChange?.(sz)}
              >
                {sz}px
              </button>
            ))}
          </div>
        </div>

        {/* Hardness */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Hardness</label>
            <span className={styles.sliderValueBadge}>{eraserHardness}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={eraserHardness}
            onChange={(e) => onEraserHardnessChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
        </div>

        {/* Opacity */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Opacity</label>
            <span className={styles.sliderValueBadge}>{eraserOpacity}%</span>
          </div>
          <input
            type="range"
            min="1"
            max="100"
            value={eraserOpacity}
            onChange={(e) => onEraserOpacityChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
        </div>

        {/* Reset Eraser Strokes */}
        <button type="button" className={styles.secondaryActionBtn} onClick={onClearEraser}>
          <RotateCcw size={14} />
          <span>Reset Eraser Strokes</span>
        </button>

        <div className={styles.tipCard}>
          <EraserToolIcon size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            {isEditingMask
              ? 'Mask target active: dragging hides pixels non-destructively in the active Layer Mask.'
              : 'Click and drag on an unlocked image layer to erase pixels and reveal transparency beneath.'}
          </p>
        </div>
      </div>
    );
  };

  const renderBackgroundEraserSection = () => {
    const sizePresets = [16, 40, 80, 120];
    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Background Eraser</h2>
          <span className={styles.docTitleBadge}>
            <BackgroundEraserIcon size={12} />
            <span>Bg Eraser</span>
          </span>
        </div>

        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Brush Size</label>
            <span className={styles.sliderValueBadge}>{bgEraserSize} px</span>
          </div>
          <input
            type="range"
            min="2"
            max="200"
            value={bgEraserSize}
            onChange={(e) => onBgEraserSizeChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
          <div className={styles.brushPresetRow}>
            {sizePresets.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`${styles.brushPresetBtn} ${bgEraserSize === sz ? styles.brushPresetBtnActive : ''}`}
                onClick={() => onBgEraserSizeChange?.(sz)}
              >
                {sz}px
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Tolerance</label>
            <span className={styles.sliderValueBadge}>{bgEraserTolerance}%</span>
          </div>
          <input
            type="range"
            min="1"
            max="100"
            value={bgEraserTolerance}
            onChange={(e) => onBgEraserToleranceChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
        </div>

        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Hardness</label>
            <span className={styles.sliderValueBadge}>{bgEraserHardness}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={bgEraserHardness}
            onChange={(e) => onBgEraserHardnessChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Sampling</label>
          <select
            value={bgEraserSampling}
            onChange={(e) => onBgEraserSamplingChange?.(e.target.value)}
            className={styles.selectDropdown}
          >
            <option value="continuous">Continuous</option>
            <option value="once">Once (Sample on Click)</option>
            <option value="background">Background Swatch</option>
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Limits</label>
          <select
            value={bgEraserLimits}
            onChange={(e) => onBgEraserLimitsChange?.(e.target.value)}
            className={styles.selectDropdown}
          >
            <option value="contiguous">Contiguous</option>
            <option value="discontiguous">Discontiguous</option>
            <option value="find-edges">Find Edges</option>
          </select>
        </div>

        <label className={styles.checkboxOption}>
          <input
            type="checkbox"
            checked={bgEraserProtectFg}
            onChange={(e) => onBgEraserProtectFgChange?.(e.target.checked)}
          />
          <span>Protect Foreground Color</span>
        </label>

        <div className={styles.tipCard}>
          <BackgroundEraserIcon size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            Keep the center crosshair (+) over background colors to erase them while protecting sharp subject edges.
          </p>
        </div>
      </div>
    );
  };

  const renderMagicEraserSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Magic Eraser</h2>
        <span className={styles.docTitleBadge}>
          <MagicEraserIcon size={12} />
          <span>Magic Eraser</span>
        </span>
      </div>

      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Tolerance</label>
          <span className={styles.sliderValueBadge}>{magicEraserTolerance}%</span>
        </div>
        <input
          type="range"
          min="1"
          max="100"
          value={magicEraserTolerance}
          onChange={(e) => onMagicEraserToleranceChange?.(Number(e.target.value))}
          className={styles.rangeTrack}
        />
      </div>

      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValueBadge}>{magicEraserOpacity}%</span>
        </div>
        <input
          type="range"
          min="1"
          max="100"
          value={magicEraserOpacity}
          onChange={(e) => onMagicEraserOpacityChange?.(Number(e.target.value))}
          className={styles.rangeTrack}
        />
      </div>

      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Feather</label>
          <span className={styles.sliderValueBadge}>{magicEraserFeather} px</span>
        </div>
        <input
          type="range"
          min="0"
          max="20"
          value={magicEraserFeather}
          onChange={(e) => onMagicEraserFeatherChange?.(Number(e.target.value))}
          className={styles.rangeTrack}
        />
      </div>

      <label className={styles.checkboxOption}>
        <input
          type="checkbox"
          checked={magicEraserContiguous}
          onChange={(e) => onMagicEraserContiguousChange?.(e.target.checked)}
        />
        <span>Contiguous Pixels Only</span>
      </label>

      <label className={styles.checkboxOption}>
        <input
          type="checkbox"
          checked={magicEraserAntiAlias}
          onChange={(e) => onMagicEraserAntiAliasChange?.(e.target.checked)}
        />
        <span>Anti-Aliased Edges</span>
      </label>

      <label className={styles.checkboxOption}>
        <input
          type="checkbox"
          checked={magicEraserSampleAllLayers}
          onChange={(e) => onMagicEraserSampleAllLayersChange?.(e.target.checked)}
        />
        <span>Sample All Layers</span>
      </label>

      <div className={styles.tipCard}>
        <MagicEraserIcon size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
        <p className={styles.tipCardText}>
          Click any background color area to convert matching pixels to transparency with one click.
        </p>
      </div>
    </div>
  );

  const renderSmartBgRemoverSection = () => {
    const canRun = Boolean(selectedLayer && selectedLayer.type === 'image' && !selectedLayer.locked);
    const hasMask = Boolean(selectedLayer?.mask?.dataUrl);

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Smart Background Remover</h2>
          <span className={styles.docTitleBadge}>
            <SmartBgRemoveIcon size={12} />
            <span>AI Cutout</span>
          </span>
        </div>

        <button
          type="button"
          className={styles.primaryActionBtn}
          disabled={!canRun || smartBgProcessing}
          onClick={onRunSmartBgRemove}
          data-testid="panel-smart-bg-run-btn"
        >
          <SmartBgRemoveIcon size={14} />
          <span>{smartBgProcessing ? 'Processing Subject...' : hasMask ? 'Re-run Subject Cutout' : 'Remove Background'}</span>
        </button>

        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Edge Refinement</label>
            <span className={styles.sliderValueBadge}>{smartBgEdgeRefine}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={smartBgEdgeRefine}
            onChange={(e) => onSmartBgEdgeRefineChange?.(Number(e.target.value))}
            className={styles.rangeTrack}
          />
        </div>

        {hasMask && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={onToggleLayerMaskEnabled}
            >
              <span>{selectedLayer.mask.enabled ? 'Compare Original Image' : 'Re-enable Subject Mask'}</span>
            </button>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={onInvertLayerMask}
            >
              <span>Invert Foreground / Background</span>
            </button>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={onApplyLayerMask}
            >
              <Check size={14} />
              <span>Apply Mask Permanently</span>
            </button>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={() => onDeleteLayerMask?.(selectedLayer.id)}
            >
              <RotateCcw size={14} />
              <span>Restore Original Background</span>
            </button>
          </div>
        )}

        <div className={styles.tipCard}>
          <SmartBgRemoveIcon size={15} style={{ color: '#a78bfa', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            Automatically detects the main subject locally in your browser and adds a non-destructive editable Layer Mask.
          </p>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // 7. RENDER: TEXT TOOL SETTINGS (When no text layer selected)
  // ---------------------------------------------------------------------------
  const renderTextToolSettingsSection = () => {
    const fontPresets = [14, 18, 24, 30, 36, 48, 64, 72];

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Horizontal Type Tool</h2>
          <span className={styles.docTitleBadge}>
            <Type size={11} />
            <span>Text (T)</span>
          </span>
        </div>

        {/* Font Family */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Font Family</label>
          <select
            value={defaultFontFamily}
            onChange={(e) => {
              setDefaultFontFamily(e.target.value);
              loadGoogleFont(e.target.value);
            }}
            className={styles.selectDropdown}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        {/* Font Size Stepper with Direct Input */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Font Size</label>
          <div className={styles.fontSizeStepperContainer}>
            <button
              type="button"
              className={styles.fontSizeStepBtn}
              onClick={() => setDefaultFontSize((prev) => Math.max(8, prev - 2))}
              title="Decrease Font Size"
            >
              <Minus size={13} />
            </button>
            <div className={styles.fontSizeNumberWrap}>
              <input
                type="number"
                min="8"
                max="240"
                value={defaultFontSize}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val)) setDefaultFontSize(Math.max(8, Math.min(240, val)));
                }}
                className={styles.fontSizeDirectInput}
              />
              <span className={styles.fontSizePxSuffix}>px</span>
            </div>
            <button
              type="button"
              className={styles.fontSizeStepBtn}
              onClick={() => setDefaultFontSize((prev) => Math.min(240, prev + 2))}
              title="Increase Font Size"
            >
              <Plus size={13} />
            </button>
          </div>
          {/* Quick Size Presets */}
          <div className={styles.quickSizesRow}>
            {fontPresets.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`${styles.quickSizePill} ${defaultFontSize === sz ? styles.quickSizePillActive : ''}`}
                onClick={() => setDefaultFontSize(sz)}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        {/* Font Style Toggles */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Style & Alignment</label>
          <div className={styles.styleAndAlignRow}>
            <div className={styles.btnGroupThree}>
              <button
                type="button"
                className={`${styles.formatBtn} ${defaultFontWeight === 'bold' ? styles.formatBtnActive : ''}`}
                onClick={() => setDefaultFontWeight((prev) => (prev === 'bold' ? 'normal' : 'bold'))}
                title="Bold"
              >
                <Bold size={13} />
              </button>
              <button
                type="button"
                className={`${styles.formatBtn} ${defaultFontStyle === 'italic' ? styles.formatBtnActive : ''}`}
                onClick={() => setDefaultFontStyle((prev) => (prev === 'italic' ? 'normal' : 'italic'))}
                title="Italic"
              >
                <Italic size={13} />
              </button>
            </div>
            <div className={styles.btnGroupThree}>
              <button
                type="button"
                className={`${styles.alignBtn} ${defaultTextAlign === 'left' ? styles.alignBtnActive : ''}`}
                onClick={() => setDefaultTextAlign('left')}
                title="Align Left"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                className={`${styles.alignBtn} ${defaultTextAlign === 'center' ? styles.alignBtnActive : ''}`}
                onClick={() => setDefaultTextAlign('center')}
                title="Align Center"
              >
                <AlignCenter size={13} />
              </button>
              <button
                type="button"
                className={`${styles.alignBtn} ${defaultTextAlign === 'right' ? styles.alignBtnActive : ''}`}
                onClick={() => setDefaultTextAlign('right')}
                title="Align Right"
              >
                <AlignRight size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Text Color */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Text Color</label>
          <div
            className={styles.colorPickerTrigger}
            onClick={() => defaultTextColorInputRef.current?.click()}
          >
            <div
              className={styles.colorSwatchPreview}
              style={{ backgroundColor: defaultTextColor }}
            />
            <span className={styles.colorHexCode}>
              {defaultTextColor.toUpperCase()}
            </span>
            <input
              ref={defaultTextColorInputRef}
              type="color"
              value={defaultTextColor}
              onChange={(e) => setDefaultTextColor(e.target.value)}
              className={styles.hiddenNativeColorInput}
            />
          </div>
        </div>

        {/* Instruction Guidance */}
        <div className={styles.tipCard}>
          <Type size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            Click anywhere on the image canvas to create an editable text box at that position, or click the button above.
          </p>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // 8. RENDER: SHAPE TOOL SETTINGS (When no shape layer selected)
  // ---------------------------------------------------------------------------
  const renderShapeToolSettingsSection = () => {
    const shapeId = SHAPE_TOOL_IDS.includes(effectiveTool) ? effectiveTool : 'rect';
    const shapeLabel = SHAPE_PRESETS.find((s) => s.id === shapeId)?.label || 'Shape';
    const isStrokeOnly = shapeId === 'line' || shapeId === 'arrow';
    const activeFill = shapeToolOptions.fillEnabled === false ? 'transparent' : (foregroundColor || '#ffffff');
    const activeStroke = isStrokeOnly ? (foregroundColor || '#ffffff') : (backgroundColor || '#FFFFFF');
    const activeStrokeW = shapeToolOptions.strokeWidth ?? 0;

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Shape Tool</h2>
          <span className={styles.docTitleBadge}>
            <Square size={11} />
            <span>{shapeLabel}</span>
          </span>
        </div>

        {/* Shape Types Selector Grid */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Shape Type</label>
          <div className={styles.shapesGrid}>
            {SHAPE_PRESETS.map((sh) => {
              const Icon = sh.icon;
              const active = shapeId === sh.id;
              return (
                <button
                  key={sh.id}
                  type="button"
                  className={`${styles.shapeOptionBtn} ${active ? styles.shapeOptionActive : ''}`}
                  onClick={() => onSelectTool?.(sh.id)}
                  title={`Select ${sh.label}`}
                >
                  <Icon size={14} />
                  <span>{sh.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Rounded Rectangle Corner Radius (independent from Rectangle 0px) */}
        {shapeId === 'rounded-rect' && (
          <div className={styles.sliderFieldGroup}>
            <div className={styles.sliderLabelRow}>
              <label className={styles.fieldLabel}>Corner Radius</label>
              <span className={styles.sliderValueBadge}>{shapeToolOptions.roundedRectRadius ?? 16} px</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              value={shapeToolOptions.roundedRectRadius ?? 16}
              onChange={(e) =>
                onUpdateShapeToolOptions?.({
                  roundedRectRadius: Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0)),
                })
              }
              className={styles.rangeTrack}
              data-testid="prop-create-rounded-rect-radius"
            />
          </div>
        )}

        {/* Polygon Options */}
        {shapeId === 'polygon' && (
          <>
            <div className={styles.sliderFieldGroup}>
              <div className={styles.sliderLabelRow}>
                <label className={styles.fieldLabel}>Polygon Sides</label>
                <span className={styles.sliderValueBadge}>{shapeToolOptions.polygonSides ?? 6}</span>
              </div>
              <input
                type="range"
                min="3"
                max="24"
                value={shapeToolOptions.polygonSides ?? 6}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({ polygonSides: parseInt(e.target.value, 10) || 6 })
                }
                className={styles.rangeTrack}
              />
            </div>
            <div className={styles.sliderFieldGroup}>
              <div className={styles.sliderLabelRow}>
                <label className={styles.fieldLabel}>Corner Smoothness</label>
                <span className={styles.sliderValueBadge}>{shapeToolOptions.polygonCornerRadius ?? 0} px</span>
              </div>
              <input
                type="range"
                min="0"
                max="60"
                value={shapeToolOptions.polygonCornerRadius ?? 0}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({ polygonCornerRadius: parseInt(e.target.value, 10) || 0 })
                }
                className={styles.rangeTrack}
              />
            </div>
          </>
        )}

        {/* Star Options */}
        {shapeId === 'star' && (
          <>
            <div className={styles.sliderFieldGroup}>
              <div className={styles.sliderLabelRow}>
                <label className={styles.fieldLabel}>Star Points</label>
                <span className={styles.sliderValueBadge}>{shapeToolOptions.starPoints ?? 5}</span>
              </div>
              <input
                type="range"
                min="3"
                max="24"
                value={shapeToolOptions.starPoints ?? 5}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({ starPoints: parseInt(e.target.value, 10) || 5 })
                }
                className={styles.rangeTrack}
              />
            </div>
            <div className={styles.sliderFieldGroup}>
              <div className={styles.sliderLabelRow}>
                <label className={styles.fieldLabel}>Inner Radius</label>
                <span className={styles.sliderValueBadge}>{shapeToolOptions.starInnerRadius ?? 45}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="90"
                value={shapeToolOptions.starInnerRadius ?? 45}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({ starInnerRadius: parseInt(e.target.value, 10) || 45 })
                }
                className={styles.rangeTrack}
              />
            </div>
          </>
        )}

        {/* Arrow Options */}
        {shapeId === 'arrow' && (
          <>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Arrowheads</label>
              <div className={styles.gridTwoCols}>
                <button
                  type="button"
                  className={`${styles.secondaryActionBtn} ${shapeToolOptions.arrowStart ? styles.shapeOptionActive : ''}`}
                  onClick={() => onUpdateShapeToolOptions?.({ arrowStart: !shapeToolOptions.arrowStart })}
                >
                  <span>Start: {shapeToolOptions.arrowStart ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  className={`${styles.secondaryActionBtn} ${shapeToolOptions.arrowEnd !== false ? styles.shapeOptionActive : ''}`}
                  onClick={() => onUpdateShapeToolOptions?.({ arrowEnd: shapeToolOptions.arrowEnd === false })}
                >
                  <span>End: {shapeToolOptions.arrowEnd !== false ? 'On' : 'Off'}</span>
                </button>
              </div>
            </div>
            <div className={styles.sliderFieldGroup}>
              <div className={styles.sliderLabelRow}>
                <label className={styles.fieldLabel}>Arrowhead Size</label>
                <span className={styles.sliderValueBadge}>{shapeToolOptions.arrowHeadSize ?? 16} px</span>
              </div>
              <input
                type="range"
                min="6"
                max="64"
                value={shapeToolOptions.arrowHeadSize ?? 16}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({ arrowHeadSize: parseInt(e.target.value, 10) || 16 })
                }
                className={styles.rangeTrack}
              />
            </div>
          </>
        )}

        {/* Custom Shape Preset Library */}
        {shapeId === 'custom-shape' && (
          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel}>Custom Vector Library</label>
            <div className={styles.shapesGrid}>
              {CUSTOM_SHAPE_PRESETS.map((preset) => {
                const isChosen = (shapeToolOptions.customShapeId || 'heart') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`${styles.shapeOptionBtn} ${isChosen ? styles.shapeOptionActive : ''}`}
                    onClick={() => onUpdateShapeToolOptions?.({ customShapeId: preset.id })}
                    title={preset.label}
                    data-testid={`prop-custom-preset-${preset.id}`}
                  >
                    <svg width="16" height="16" viewBox="0 0 100 100" fill="currentColor">
                      <path d={preset.pathTemplate} />
                    </svg>
                    <span style={{ fontSize: '0.68rem' }}>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Fill Color (for area shapes) */}
        {!isStrokeOnly && (
          <div className={styles.fieldGroup}>
            <div className={styles.labelWithActionRow}>
              <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>Fill Color</label>
              <button
                type="button"
                className={styles.fitWidthLinkBtn}
                onClick={() =>
                  onUpdateShapeToolOptions?.({ fillEnabled: shapeToolOptions.fillEnabled === false })
                }
              >
                {activeFill === 'transparent' ? 'Use Solid' : 'Transparent'}
              </button>
            </div>
            <div
              className={styles.colorPickerTrigger}
              onClick={() => defaultShapeFillRef.current?.click()}
            >
              <div
                className={`${styles.colorSwatchPreview} ${activeFill === 'transparent' ? styles.checkerPattern : ''}`}
                style={{ backgroundColor: activeFill !== 'transparent' ? activeFill : 'transparent' }}
              />
              <span className={styles.colorHexCode}>
                {activeFill !== 'transparent' ? activeFill.toUpperCase() : 'TRANSPARENT'}
              </span>
              <input
                ref={defaultShapeFillRef}
                type="color"
                value={activeFill !== 'transparent' ? activeFill : '#ffffff'}
                onChange={(e) => {
                  onForegroundColorChange?.(e.target.value);
                  onUpdateShapeToolOptions?.({ fillEnabled: true });
                }}
                className={styles.hiddenNativeColorInput}
              />
            </div>
          </div>
        )}

        {/* Stroke Color & Width */}
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>{isStrokeOnly ? 'Line / Arrow Color' : 'Stroke Color'}</label>
          <div
            className={styles.colorPickerTrigger}
            onClick={() => defaultShapeStrokeRef.current?.click()}
          >
            <div
              className={styles.colorSwatchPreview}
              style={{ backgroundColor: activeStroke }}
            />
            <span className={styles.colorHexCode}>
              {activeStroke.toUpperCase()}
            </span>
            <input
              ref={defaultShapeStrokeRef}
              type="color"
              value={activeStroke}
              onChange={(e) => {
                if (isStrokeOnly) onForegroundColorChange?.(e.target.value);
                else onBackgroundColorChange?.(e.target.value);
              }}
              className={styles.hiddenNativeColorInput}
            />
          </div>
        </div>

        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Stroke Width</label>
            <span className={styles.sliderValueBadge}>{activeStrokeW} px</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="0.5"
            value={activeStrokeW}
            onChange={(e) =>
              onUpdateShapeToolOptions?.({
                strokeWidth: Math.max(0, parseFloat(e.target.value) || 0),
              })
            }
            className={styles.rangeTrack}
          />
        </div>

        {/* Opacity */}
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Opacity</label>
            <span className={styles.sliderValueBadge}>{defaultShapeOpacity}%</span>
          </div>
          <input
            type="range"
            min="10"
            max="100"
            value={defaultShapeOpacity}
            onChange={(e) => setDefaultShapeOpacity(parseInt(e.target.value, 10))}
            className={styles.rangeTrack}
          />
        </div>

        {/* Add Shape to Center Button */}
        {onAddShape && (
          <button
            type="button"
            className={styles.primaryActionBtn}
            onClick={() => onAddShape(shapeId, { opacity: defaultShapeOpacity })}
          >
            <Plus size={15} />
            <span>Insert {shapeLabel} to Center</span>
          </button>
        )}

        {/* Drawing Hint */}
        <div className={styles.tipCard}>
          <Square size={15} style={{ color: '#ffffff', flexShrink: 0, marginTop: 2 }} />
          <p className={styles.tipCardText}>
            Click and drag on the canvas to draw a custom shape. Hold <strong>Shift</strong> for 1:1 proportion, and <strong>Alt</strong> to draw from center.
          </p>
        </div>
      </div>
    );
  };

  // ---------------------------------------------------------------------------
  // 9. RENDER: SELECTED TEXT LAYER PROPERTIES
  // ---------------------------------------------------------------------------
  const applyTextFormat = (changes, forceParagraph = false) => {
    if (onUpdateTextFormatting) {
      onUpdateTextFormatting(changes, forceParagraph);
    } else if (selectedLayer?.id) {
      onUpdateLayer(selectedLayer.id, changes, true);
    }
  };

  const renderTextLayerSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Text Properties</h2>
        <div className={styles.panelActionBtns}>
          {onDuplicateLayer && (
            <button
              type="button"
              className={styles.iconActionBtn}
              onClick={() => onDuplicateLayer(selectedLayer.id)}
              title="Duplicate Text Layer"
            >
              <Copy size={14} />
            </button>
          )}
          {onDeleteLayer && (
            <button
              type="button"
              className={`${styles.iconActionBtn} ${styles.dangerActionBtn}`}
              onClick={() => onDeleteLayer(selectedLayer.id)}
              title="Delete Text Layer"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Input Language Selector */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Input Language</label>
        <InputLanguageSelect
          value={inputLanguage}
          onChange={onInputLanguageChange}
          dataTestId="properties-input-language"
          compact={true}
        />
      </div>

      {/* Text Content Input */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Text Content</label>
        <textarea
          ref={propTextAreaRef}
          value={selectedLayer.text || ''}
          dir={isRtlLanguage(inputLanguage) ? 'rtl' : 'ltr'}
          onChange={propTranslit.handleChangeWithTransliteration}
          onCompositionStart={propTranslit.handleCompositionStart}
          onCompositionEnd={propTranslit.handleCompositionEnd}
          onSelect={propTranslit.handleSelectOrClickCaret}
          onKeyDown={(e) => {
            if (propTranslit.handleKeyDownWithTransliteration(e)) return;
          }}
          className={styles.textContentArea}
          placeholder="Type your text here..."
          rows={2}
        />
        <TransliterationPopup
          suggestions={propTranslit.suggestions}
          activeIndex={propTranslit.activeIndex}
          anchorRect={propTranslit.anchorRect}
          inputLanguage={inputLanguage}
          onSelectSuggestion={(val) => propTranslit.commitSuggestion(val, false)}
        />
      </div>

      {/* Font Family & Weight Row */}
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Font Family</label>
          <select
            value={selectedLayer.fontFamily || 'Poppins'}
            onChange={(e) => {
              applyTextFormat({ fontFamily: e.target.value });
              loadGoogleFont(e.target.value);
            }}
            className={styles.selectDropdown}
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Weight</label>
          <select
            value={selectedLayer.fontWeight || 'bold'}
            onChange={(e) => applyTextFormat({ fontWeight: e.target.value })}
            className={styles.selectDropdown}
          >
            {FONT_WEIGHTS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Font Size Stepper & Format Buttons Row */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Font Size</label>
        <div className={styles.fontSizeStepperContainer}>
          <button
            type="button"
            className={styles.fontSizeStepBtn}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const curr = Number(selectedLayer.fontSize) || 32;
              const step = curr > 32 ? 4 : 2;
              const nextVal = Math.max(8, curr - step);
              applyTextFormat({ fontSize: nextVal });
            }}
            title="Decrease Font Size"
          >
            <Minus size={15} />
          </button>

          <div className={styles.fontSizeNumberWrap}>
            <input
              type="number"
              min="8"
              max="300"
              value={selectedLayer.fontSize ?? 32}
              onChange={(e) => {
                const parsed = parseInt(e.target.value, 10);
                if (!isNaN(parsed) && parsed > 0) {
                  applyTextFormat({ fontSize: Math.min(300, Math.max(8, parsed)) });
                }
              }}
              className={styles.fontSizeDirectInput}
            />
            <span className={styles.fontSizePxSuffix}>px</span>
          </div>

          <button
            type="button"
            className={styles.fontSizeStepBtn}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const curr = Number(selectedLayer.fontSize) || 32;
              const step = curr >= 32 ? 4 : 2;
              const nextVal = Math.min(300, curr + step);
              applyTextFormat({ fontSize: nextVal });
            }}
            title="Increase Font Size"
          >
            <Plus size={15} />
          </button>
        </div>

        {/* Quick Size Presets */}
        <div className={styles.quickSizesRow}>
          {[14, 18, 24, 30, 36, 48, 64, 72].map((sz) => {
            const currentFontSize = Number(selectedLayer.fontSize) || 32;
            const isSelected = currentFontSize === sz;
            return (
              <button
                key={sz}
                type="button"
                data-font-size-pill={sz}
                data-active={isSelected ? 'true' : 'false'}
                className={`${styles.quickSizePill} ${isSelected ? styles.quickSizePillActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTextFormat({ fontSize: sz })}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* Style & Align Row */}
      <div className={styles.formatAndAlignRow}>
        {/* B, I, U Buttons */}
        <div className={styles.fieldSubRow}>
          <label className={styles.fieldLabel}>Style</label>
          <div className={styles.formatButtonGroup}>
            <button
              type="button"
              className={`${styles.formatBtn} ${selectedLayer.fontWeight === 'bold' || selectedLayer.fontWeight === '800'
                ? styles.formatBtnActive
                : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                applyTextFormat({
                  fontWeight:
                    selectedLayer.fontWeight === 'bold' || selectedLayer.fontWeight === '800'
                      ? 'normal'
                      : 'bold',
                })
              }
              title="Bold"
            >
              <Bold size={13} />
            </button>

            <button
              type="button"
              className={`${styles.formatBtn} ${selectedLayer.fontStyle === 'italic' ? styles.formatBtnActive : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                applyTextFormat({
                  fontStyle: selectedLayer.fontStyle === 'italic' ? 'normal' : 'italic',
                })
              }
              title="Italic"
            >
              <Italic size={13} />
            </button>

            <button
              type="button"
              className={`${styles.formatBtn} ${selectedLayer.underline ? styles.formatBtnActive : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat({ underline: !selectedLayer.underline })}
              title="Underline"
            >
              <Underline size={13} />
            </button>
          </div>
        </div>

        {/* Align Buttons */}
        <div className={styles.fieldSubRow}>
          <label className={styles.fieldLabel}>Align</label>
          <div className={styles.alignGroup}>
            <button
              type="button"
              data-align-btn="left"
              data-active={(selectedLayer.align || 'left') === 'left' ? 'true' : 'false'}
              className={`${styles.alignBtn} ${(selectedLayer.align || 'left') === 'left' ? styles.alignBtnActive : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat({ align: 'left' }, true)}
              title="Align Left"
            >
              <AlignLeft size={14} />
            </button>
            <button
              type="button"
              data-align-btn="center"
              data-active={(selectedLayer.align || 'left') === 'center' ? 'true' : 'false'}
              className={`${styles.alignBtn} ${(selectedLayer.align || 'left') === 'center' ? styles.alignBtnActive : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat({ align: 'center' }, true)}
              title="Align Center"
            >
              <AlignCenter size={14} />
            </button>
            <button
              type="button"
              data-align-btn="right"
              data-active={(selectedLayer.align || 'left') === 'right' ? 'true' : 'false'}
              className={`${styles.alignBtn} ${(selectedLayer.align || 'left') === 'right' ? styles.alignBtnActive : ''
                }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyTextFormat({ align: 'right' }, true)}
              title="Align Right"
            >
              <AlignRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Text Box Dimensions & Auto-Wrap */}
      <div className={styles.textBoxSectionCard}>
        <div className={styles.labelWithActionRow}>
          <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
            Text Box & Wrapping
          </label>
          <button
            type="button"
            data-fit-text-btn="true"
            className={styles.fitWidthLinkBtn}
            onClick={() => {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d');
              if (ctx) {
                const fontStyle = selectedLayer.fontStyle === 'italic' ? 'italic' : 'normal';
                const fontWeight = selectedLayer.fontWeight || 'bold';
                const fontSize = selectedLayer.fontSize || 32;
                const fontFamily = selectedLayer.fontFamily || 'Poppins';
                ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px "${fontFamily}", sans-serif`;
                if (selectedLayer.letterSpacing && ctx.letterSpacing !== undefined) {
                  ctx.letterSpacing = `${selectedLayer.letterSpacing}px`;
                }
                const text = selectedLayer.text || selectedLayer.placeholder || 'Type your text here';
                const lines = text.split('\n');
                let maxLineWidth = 0;
                for (const line of lines) {
                  const metrics = ctx.measureText(line);
                  if (metrics.width > maxLineWidth) {
                    maxLineWidth = metrics.width;
                  }
                }
                const fittedWidth = Math.max(60, Math.ceil(maxLineWidth + 16));
                onUpdateLayer(selectedLayer.id, { width: fittedWidth, autoWidth: false }, true);
              }
            }}
            title="Automatically calculate width to fit text without wrapping"
          >
            <FoldHorizontal size={13} style={{ marginRight: 4 }} />
            Fit to Text
          </button>
        </div>

        <div className={styles.dimensionRow}>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Width</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="40"
                max="3000"
                data-text-width-input="true"
                value={selectedLayer.width || 180}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val > 0) {
                    onUpdateLayer(selectedLayer.id, { width: val, autoWidth: false }, true);
                  }
                }}
                className={styles.numberInputWithSuffix}
              />
              <span className={styles.inputSuffixInside}>px</span>
            </div>
          </div>

          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Height (Auto)</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="text"
                readOnly
                data-text-height-display="true"
                value={`${selectedLayer.height || 44} px`}
                className={`${styles.numberInputWithSuffix} ${styles.readOnlyInput}`}
                title="Calculated automatically based on wrapped text lines"
              />
            </div>
          </div>
        </div>

        <div className={styles.autoWidthRow}>
          <label className={styles.autoWidthLabel}>
            <input
              type="checkbox"
              data-auto-width-checkbox="true"
              checked={!!selectedLayer.autoWidth}
              onChange={(e) => {
                onUpdateLayer(selectedLayer.id, { autoWidth: e.target.checked }, true);
              }}
              className={styles.autoWidthCheckbox}
            />
            <span className={styles.autoWidthText}>Auto Width (expand as you type)</span>
          </label>
        </div>
      </div>

      {/* Advanced Character, Paragraph, Typography & Warp Controls */}
      <div className={styles.textBoxSectionCard} data-testid="advanced-typography-section">
        <div className={styles.labelWithActionRow}>
          <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
            Character &amp; Paragraph
          </label>
          <button
            type="button"
            className={styles.fitWidthLinkBtn}
            onClick={() => onOpenWarpText?.(selectedLayer.id)}
            data-testid="btn-panel-warp-text"
          >
            Warp: {selectedLayer.warp?.style && selectedLayer.warp.style !== 'none' ? selectedLayer.warp.style : 'None'}
          </button>
        </div>

        <div className={styles.dimensionRow}>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Leading</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                step="0.05"
                min="0.6"
                max="4"
                value={selectedLayer.lineHeight ?? 1.2}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { lineHeight: parseFloat(e.target.value) || 1.2 }, true)}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-leading"
              />
            </div>
          </div>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Tracking</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="-50"
                max="200"
                value={selectedLayer.tracking ?? selectedLayer.letterSpacing ?? 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 0;
                  onUpdateLayer(selectedLayer.id, { tracking: val, letterSpacing: val }, true);
                }}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-tracking"
              />
              <span className={styles.inputSuffixInside}>px</span>
            </div>
          </div>
        </div>

        <div className={styles.dimensionRow}>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>H Scale</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="20"
                max="300"
                value={selectedLayer.horizontalScale ?? 100}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { horizontalScale: parseInt(e.target.value, 10) || 100 }, true)}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-hscale"
              />
              <span className={styles.inputSuffixInside}>%</span>
            </div>
          </div>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>V Scale</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="20"
                max="300"
                value={selectedLayer.verticalScale ?? 100}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { verticalScale: parseInt(e.target.value, 10) || 100 }, true)}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-vscale"
              />
              <span className={styles.inputSuffixInside}>%</span>
            </div>
          </div>
        </div>

        <div className={styles.dimensionRow}>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Baseline Shift</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="-100"
                max="100"
                value={selectedLayer.baselineShift ?? 0}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { baselineShift: parseInt(e.target.value, 10) || 0 }, true)}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-baseline"
              />
              <span className={styles.inputSuffixInside}>px</span>
            </div>
          </div>
          <div className={styles.dimensionCol}>
            <span className={styles.subFieldLabel}>Indent</span>
            <div className={styles.inputWithUnitWrap}>
              <input
                type="number"
                min="0"
                max="200"
                value={selectedLayer.indent ?? 0}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { indent: parseInt(e.target.value, 10) || 0 }, true)}
                className={styles.numberInputWithSuffix}
                data-testid="input-text-indent"
              />
              <span className={styles.inputSuffixInside}>px</span>
            </div>
          </div>
        </div>

        {/* Advanced Typography Flags: TT, Tt, T¹, T₁, S̶ */}
        <div className={styles.formatButtonGroup} style={{ marginTop: 6 }}>
          <button
            type="button"
            className={`${styles.formatBtn} ${selectedLayer.allCaps ? styles.formatBtnActive : ''}`}
            onClick={() => onUpdateLayer(selectedLayer.id, { allCaps: !selectedLayer.allCaps, smallCaps: false }, true)}
            title="All Caps"
            data-testid="btn-text-allcaps"
          >
            <span style={{ fontSize: 10, fontWeight: 700 }}>TT</span>
          </button>
          <button
            type="button"
            className={`${styles.formatBtn} ${selectedLayer.smallCaps ? styles.formatBtnActive : ''}`}
            onClick={() => onUpdateLayer(selectedLayer.id, { smallCaps: !selectedLayer.smallCaps, allCaps: false }, true)}
            title="Small Caps"
            data-testid="btn-text-smallcaps"
          >
            <span style={{ fontSize: 10, fontWeight: 700 }}>Tt</span>
          </button>
          <button
            type="button"
            className={`${styles.formatBtn} ${selectedLayer.superscript ? styles.formatBtnActive : ''}`}
            onClick={() => onUpdateLayer(selectedLayer.id, { superscript: !selectedLayer.superscript, subscript: false }, true)}
            title="Superscript"
            data-testid="btn-text-superscript"
          >
            <span style={{ fontSize: 10, fontWeight: 700 }}>X²</span>
          </button>
          <button
            type="button"
            className={`${styles.formatBtn} ${selectedLayer.subscript ? styles.formatBtnActive : ''}`}
            onClick={() => onUpdateLayer(selectedLayer.id, { subscript: !selectedLayer.subscript, superscript: false }, true)}
            title="Subscript"
            data-testid="btn-text-subscript"
          >
            <span style={{ fontSize: 10, fontWeight: 700 }}>X₂</span>
          </button>
          <button
            type="button"
            className={`${styles.formatBtn} ${selectedLayer.strikethrough ? styles.formatBtnActive : ''}`}
            onClick={() => onUpdateLayer(selectedLayer.id, { strikethrough: !selectedLayer.strikethrough }, true)}
            title="Strikethrough"
            data-testid="btn-text-strikethrough"
          >
            <span style={{ fontSize: 11, fontWeight: 700, textDecoration: 'line-through' }}>S</span>
          </button>
        </div>

        {/* Path Text Controls (when textMode === 'path') */}
        {selectedLayer.textMode === 'path' && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #3f3f46', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>Path Text Options</label>
            <div className={styles.dimensionRow}>
              <div className={styles.dimensionCol}>
                <span className={styles.subFieldLabel}>Start %</span>
                <input
                  type="number"
                  min="0"
                  max="95"
                  value={selectedLayer.pathStartOffset ?? 0}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { pathStartOffset: Number(e.target.value) || 0 }, true)}
                  className={styles.numberInputWithSuffix}
                  data-testid="input-path-start"
                />
              </div>
              <div className={styles.dimensionCol}>
                <span className={styles.subFieldLabel}>Path Shift</span>
                <input
                  type="number"
                  min="-100"
                  max="100"
                  value={selectedLayer.pathBaselineShift ?? 0}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { pathBaselineShift: Number(e.target.value) || 0 }, true)}
                  className={styles.numberInputWithSuffix}
                  data-testid="input-path-shift"
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`${styles.formatBtn} ${selectedLayer.flipSide ? styles.formatBtnActive : ''}`}
                style={{ flex: 1, fontSize: 11 }}
                onClick={() => onUpdateLayer(selectedLayer.id, { flipSide: !selectedLayer.flipSide }, true)}
                data-testid="btn-path-flip"
              >
                Flip Side
              </button>
              <button
                type="button"
                className={`${styles.formatBtn} ${selectedLayer.reverseDirection ? styles.formatBtnActive : ''}`}
                style={{ flex: 1, fontSize: 11 }}
                onClick={() => onUpdateLayer(selectedLayer.id, { reverseDirection: !selectedLayer.reverseDirection }, true)}
                data-testid="btn-path-reverse"
              >
                Reverse
              </button>
            </div>
          </div>
        )}

        {/* Text Inside Shape Controls */}
        {selectedLayer.textMode === 'shape' && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #3f3f46' }}>
            <div className={styles.dimensionRow}>
              <div className={styles.dimensionCol}>
                <span className={styles.subFieldLabel}>Shape Padding</span>
                <input
                  type="number"
                  min="4"
                  max="80"
                  value={selectedLayer.shapePadding ?? 14}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { shapePadding: Number(e.target.value) || 14 }, true)}
                  className={styles.numberInputWithSuffix}
                  data-testid="input-shape-padding"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Text Color Row */}
      <div className={styles.propertyRow}>
        <label className={styles.fieldLabel}>Text Color</label>
        <div
          className={styles.colorPickerTrigger}
          onClick={() => textColorInputRef.current?.click()}
        >
          <div
            className={styles.colorSwatchPreview}
            style={{ backgroundColor: selectedLayer.color || '#FFFFFF' }}
          />
          <span className={styles.colorHexCode}>
            {(selectedLayer.color || '#FFFFFF').toUpperCase()}
          </span>
          <ChevronDown size={12} className={styles.dimChevron} />
          <input
            ref={textColorInputRef}
            type="color"
            value={selectedLayer.color || '#FFFFFF'}
            onChange={(e) => onUpdateLayer(selectedLayer.id, { color: e.target.value }, true)}
            className={styles.hiddenColorPicker}
          />
        </div>
      </div>

      {/* Background Color Row */}
      <div className={styles.propertyRow}>
        <div className={styles.fieldLabel}>
          <span>Background</span>
          <button
            type="button"
            className={styles.smallTransparentToggle}
            onClick={() =>
              onUpdateLayer(
                selectedLayer.id,
                {
                  bgColor:
                    !selectedLayer.bgColor || selectedLayer.bgColor === 'transparent'
                      ? 'rgba(0,0,0,0.7)'
                      : 'transparent',
                },
                true
              )
            }
          >
            {!selectedLayer.bgColor || selectedLayer.bgColor === 'transparent'
              ? 'Add Fill'
              : 'Clear'}
          </button>
        </div>
        <div
          className={styles.colorPickerTrigger}
          onClick={() => textBgColorInputRef.current?.click()}
        >
          <div
            className={`${styles.colorSwatchPreview} ${!selectedLayer.bgColor || selectedLayer.bgColor === 'transparent'
              ? styles.checkerPattern
              : ''
              }`}
            style={{
              backgroundColor:
                selectedLayer.bgColor && selectedLayer.bgColor !== 'transparent'
                  ? selectedLayer.bgColor
                  : 'transparent',
            }}
          />
          <span className={styles.colorHexCode}>
            {selectedLayer.bgColor && selectedLayer.bgColor !== 'transparent'
              ? selectedLayer.bgColor.toUpperCase()
              : 'Transparent'}
          </span>
          <ChevronDown size={12} className={styles.dimChevron} />
          <input
            ref={textBgColorInputRef}
            type="color"
            value={
              selectedLayer.bgColor && selectedLayer.bgColor !== 'transparent'
                ? selectedLayer.bgColor
                : '#000000'
            }
            onChange={(e) => onUpdateLayer(selectedLayer.id, { bgColor: e.target.value }, true)}
            className={styles.hiddenColorPicker}
          />
        </div>
      </div>

      {/* Stroke (Outline) Row */}
      <div className={styles.propertyRow}>
        <div className={styles.strokeLabelRow}>
          <label className={styles.fieldLabel}>Stroke (Outline)</label>
          <label className={styles.toggleSwitch}>
            <input
              type="checkbox"
              checked={(selectedLayer.strokeWidth || 0) > 0}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    strokeWidth: e.target.checked ? 4 : 0,
                    strokeColor: selectedLayer.strokeColor || '#FFD700',
                  },
                  true
                )
              }
            />
            <span className={styles.sliderRound} />
          </label>
        </div>

        {(selectedLayer.strokeWidth || 0) > 0 && (
          <div className={styles.strokeControlsInline}>
            <div
              className={styles.colorPickerTrigger}
              onClick={() => textStrokeColorInputRef.current?.click()}
            >
              <div
                className={styles.colorSwatchPreview}
                style={{ backgroundColor: selectedLayer.strokeColor || '#FFD700' }}
              />
              <span className={styles.colorHexCode}>
                {(selectedLayer.strokeColor || '#FFD700').toUpperCase()}
              </span>
              <input
                ref={textStrokeColorInputRef}
                type="color"
                value={selectedLayer.strokeColor || '#FFD700'}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { strokeColor: e.target.value }, true)
                }
                className={styles.hiddenColorPicker}
              />
            </div>

            <select
              value={selectedLayer.strokeWidth || 4}
              onChange={(e) =>
                onUpdateLayer(selectedLayer.id, { strokeWidth: parseInt(e.target.value, 10) }, true)
              }
              className={styles.strokeWidthSelect}
            >
              <option value={1}>1 px</option>
              <option value={2}>2 px</option>
              <option value={3}>3 px</option>
              <option value={4}>4 px</option>
              <option value={6}>6 px</option>
              <option value={8}>8 px</option>
            </select>
          </div>
        )}
      </div>

      {/* Opacity Slider */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.opacity || 100}%</span>
        </div>
        <input
          type="range"
          min="5"
          max="100"
          value={selectedLayer.opacity || 100}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      {/* Letter Spacing & Line Height */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Letter Spacing</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.letterSpacing || 0}px</span>
        </div>
        <input
          type="range"
          min="-2"
          max="20"
          step="1"
          value={selectedLayer.letterSpacing || 0}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { letterSpacing: parseInt(e.target.value, 10) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Line Height</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.lineHeight || 1.25}</span>
        </div>
        <input
          type="range"
          min="0.8"
          max="2.5"
          step="0.05"
          value={selectedLayer.lineHeight || 1.25}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { lineHeight: parseFloat(e.target.value) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      {/* Effects Collapsible Section */}
      <div className={styles.accordionSection}>
        <button
          type="button"
          className={styles.accordionHeader}
          onClick={() => setEffectsOpen((prev) => !prev)}
        >
          <span>Effects (Shadow & Glow)</span>
          {effectsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {effectsOpen && (
          <div className={styles.accordionBody}>
            <label className={styles.checkboxOption}>
              <input
                type="checkbox"
                checked={(selectedLayer.shadowBlur || 0) > 0}
                onChange={(e) =>
                  onUpdateLayer(
                    selectedLayer.id,
                    {
                      shadowBlur: e.target.checked ? 10 : 0,
                      shadowColor: 'rgba(0,0,0,0.6)',
                      shadowOffsetX: 2,
                      shadowOffsetY: 2,
                    },
                    true
                  )
                }
              />
              <span>Shadow</span>
            </label>

            <label className={styles.checkboxOption}>
              <input
                type="checkbox"
                checked={Boolean(selectedLayer.glow)}
                onChange={(e) =>
                  onUpdateLayer(
                    selectedLayer.id,
                    {
                      glow: e.target.checked,
                      shadowBlur: e.target.checked ? 16 : selectedLayer.shadowBlur,
                      shadowColor: e.target.checked ? '#ffffff' : selectedLayer.shadowColor,
                    },
                    true
                  )
                }
              />
              <span>Glow</span>
            </label>
          </div>
        )}
      </div>

      {/* Position X and Y */}
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position X</label>
          <input
            type="number"
            value={selectedLayer.x || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { x: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position Y</label>
          <input
            type="number"
            value={selectedLayer.y || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { y: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
      </div>

      {/* Opacity Slider */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.opacity || 100}%</span>
        </div>
        <input
          type="range"
          min="10"
          max="100"
          value={selectedLayer.opacity || 100}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      {/* Alignment to Canvas */}
      <LayerAlignmentSection
        layer={selectedLayer}
        onUpdateLayer={onUpdateLayer}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
      />

      {/* Lock / Unlock Toggle */}
      <LayerLockSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Professional Object Rotation */}
      <LayerRotationSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Photoshop-Style Path Section (Edit Points, Convert to Path, Boolean Ops) */}
      {selectedLayer.type === 'shape' && (
        <div className={styles.propertySection} data-testid="shape-path-section" style={{ marginTop: 12 }}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0, fontWeight: 600 }}>
              Path
            </label>
          </div>
          <div className={styles.pathActionButtonsRow}>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Edit anchor points directly on canvas with Pen Tool"
              data-testid="btn-edit-points"
            >
              <PenTool size={13} color="#b8b8b8" />
              <span>Edit Points</span>
            </button>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                const points = convertShapeLayerToVectorPoints(selectedLayer);
                const pathData = generateSvgPath(points, true);
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    shapeType: 'custom-path',
                    points,
                    pathData,
                  },
                  true
                );
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Convert shape primitive to editable vector path"
              data-testid="btn-convert-to-path"
            >
              <Spline size={13} color="#b8b8b8" />
              <span>Convert to Path</span>
            </button>
          </div>
          <div className={styles.booleanOpsRow}>
            <button type="button" className={styles.booleanOpBtn} title="Combine Shapes" data-testid="btn-path-combine">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Subtract Front Shape" data-testid="btn-path-subtract">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Intersect Shape Areas" data-testid="btn-path-intersect">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity="0.3" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Exclude Overlapping Shapes" data-testid="btn-path-exclude">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="4" height="4" fill="#cbd5e1" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Layer Actions */}
      <div className={styles.layerActionButtonsRow}>
        {onDuplicateLayer && (
          <button
            type="button"
            className={styles.secondaryActionBtn}
            onClick={() => onDuplicateLayer(selectedLayer.id)}
          >
            <Copy size={13} />
            <span>Duplicate Layer</span>
          </button>
        )}
        {onDeleteLayer && (
          <button
            type="button"
            className={`${styles.secondaryActionBtn} ${styles.deleteActionBtn}`}
            onClick={() => onDeleteLayer(selectedLayer.id)}
          >
            <Trash2 size={13} />
            <span>Delete Layer</span>
          </button>
        )}
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 10. RENDER: SELECTED SHAPE LAYER PROPERTIES
  // ---------------------------------------------------------------------------
  const renderShapeLayerSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Shape Properties</h2>
      </div>

      {/* Shape Types Selector Grid */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Shape Type</label>
        <div className={styles.shapesGrid}>
          {SHAPE_PRESETS.map((sh) => {
            const Icon = sh.icon;
            const active = selectedLayer.shapeType === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                className={`${styles.shapeOptionBtn} ${active ? styles.shapeOptionActive : ''}`}
                onClick={() => {
                  const patch = { shapeType: sh.id };
                  const otherLayers = (layers || []).filter((l) => l.id !== selectedLayer.id);
                  if (sh.id === 'rect') {
                    patch.borderRadius = 0;
                    patch.cornerRadii = undefined;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('rect', otherLayers);
                    }
                  } else if (sh.id === 'rounded-rect') {
                    patch.borderRadius =
                      selectedLayer.borderRadius ?? shapeToolOptions?.roundedRectRadius ?? 16;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('rounded-rect', otherLayers);
                    }
                  } else if (sh.id === 'polygon') {
                    patch.sides = selectedLayer.sides ?? 6;
                    patch.cornerRadius = selectedLayer.cornerRadius ?? 0;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('polygon', otherLayers);
                    }
                  } else if (sh.id === 'star') {
                    patch.starPoints = selectedLayer.starPoints ?? 5;
                    patch.innerRadius = selectedLayer.innerRadius ?? 45;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('star', otherLayers);
                    }
                  } else if (sh.id === 'arrow') {
                    patch.arrowStart = Boolean(selectedLayer.arrowStart);
                    patch.arrowEnd = selectedLayer.arrowEnd !== false;
                    patch.arrowHeadSize = selectedLayer.arrowHeadSize || 16;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('arrow', otherLayers);
                    }
                  } else if (sh.id === 'custom-shape') {
                    const preset = getCustomShapePreset(selectedLayer.customShapeId);
                    patch.customShapeId = preset.id;
                    patch.customPathTemplate = preset.pathTemplate;
                    if (isAutoShapeName(selectedLayer.name)) {
                      patch.name = generateNextShapeLayerName('custom-shape', otherLayers, preset.id);
                    }
                  } else if (isAutoShapeName(selectedLayer.name)) {
                    patch.name = generateNextShapeLayerName(sh.id, otherLayers);
                  }
                  onUpdateLayer(selectedLayer.id, patch, true);
                }}
                title={sh.label}
              >
                <Icon size={16} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Fill (Solid Color, Gradient, Image) for area shapes */}
      {selectedLayer.shapeType !== 'line' && selectedLayer.shapeType !== 'arrow' && (() => {
        const activeFillMode =
          selectedLayer.fillType === 'image'
            ? 'image'
            : selectedLayer.fillType === 'gradient' || selectedLayer.styles?.gradientOverlay?.enabled
              ? 'gradient'
              : 'solid';
        const imgFill = normalizeImageFill(selectedLayer.imageFill);
        const isAdjustingThis = adjustingShapeImageId === selectedLayer.id;
        const canvasImageLayers = (layers || []).filter(
          (l) => l && l.id !== selectedLayer.id && (l.type === 'image' || l.type === 'blank') && l.dataUrl
        );

        const handlePickShapeImageFile = (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            if (!dataUrl) return;
            const probe = new Image();
            probe.onload = () => {
              onUpdateLayer(
                selectedLayer.id,
                {
                  fillType: 'image',
                  styles: {
                    ...(selectedLayer.styles || {}),
                    gradientOverlay: {
                      ...(selectedLayer.styles?.gradientOverlay || {}),
                      enabled: false,
                    },
                  },
                  imageFill: {
                    ...DEFAULT_IMAGE_FILL,
                    ...imgFill,
                    dataUrl,
                    naturalWidth: probe.naturalWidth || 0,
                    naturalHeight: probe.naturalHeight || 0,
                  },
                },
                true
              );
            };
            probe.onerror = () => {
              onUpdateLayer(
                selectedLayer.id,
                {
                  fillType: 'image',
                  imageFill: { ...DEFAULT_IMAGE_FILL, ...imgFill, dataUrl },
                },
                true
              );
            };
            probe.src = dataUrl;
          };
          reader.readAsDataURL(file);
        };

        const setFillMode = (mode) => {
          if (mode === 'solid') {
            if (isAdjustingThis) onToggleAdjustShapeImage?.(null);
            onUpdateLayer(
              selectedLayer.id,
              {
                fillType: 'solid',
                styles: {
                  ...(selectedLayer.styles || {}),
                  gradientOverlay: {
                    ...(selectedLayer.styles?.gradientOverlay || {}),
                    enabled: false,
                  },
                },
              },
              true
            );
          } else if (mode === 'gradient') {
            if (isAdjustingThis) onToggleAdjustShapeImage?.(null);
            onUpdateLayer(
              selectedLayer.id,
              {
                fillType: 'gradient',
                styles: {
                  ...(selectedLayer.styles || {}),
                  gradientOverlay: {
                    color1: '#8b5cf6',
                    color2: '#ec4899',
                    angle: 90,
                    opacity: 100,
                    ...(selectedLayer.styles?.gradientOverlay || {}),
                    enabled: true,
                  },
                },
              },
              true
            );
          } else if (mode === 'image') {
            onUpdateLayer(
              selectedLayer.id,
              {
                fillType: 'image',
                styles: {
                  ...(selectedLayer.styles || {}),
                  gradientOverlay: {
                    ...(selectedLayer.styles?.gradientOverlay || {}),
                    enabled: false,
                  },
                },
                imageFill: imgFill,
              },
              true
            );
          }
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className={styles.propertyRow}>
              <label className={styles.fieldLabel}>Fill</label>
              <div className={styles.segmentedControl} data-testid="prop-shape-fill-mode">
                {[
                  { id: 'solid', label: 'Solid Color' },
                  { id: 'gradient', label: 'Gradient' },
                  { id: 'image', label: 'Image' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`${styles.segmentBtn} ${activeFillMode === opt.id ? styles.segmentBtnActive : ''}`}
                    onClick={() => setFillMode(opt.id)}
                    data-testid={`prop-shape-fill-mode-${opt.id}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {activeFillMode === 'solid' && (
              <div className={styles.propertyRow}>
                <label className={styles.fieldLabel}>Fill Color</label>
                <div
                  className={styles.colorPickerTrigger}
                  onClick={() => shapeFillInputRef.current?.click()}
                >
                  <div
                    className={`${styles.colorSwatchPreview} ${selectedLayer.fillColor === 'transparent' ? styles.checkerPattern : ''}`}
                    style={{
                      backgroundColor:
                        selectedLayer.fillColor !== 'transparent' ? selectedLayer.fillColor : 'transparent',
                    }}
                  />
                  <span className={styles.colorHexCode}>
                    {selectedLayer.fillColor ? selectedLayer.fillColor.toUpperCase() : '#ffffff'}
                  </span>
                  <input
                    ref={shapeFillInputRef}
                    type="color"
                    value={
                      selectedLayer.fillColor && selectedLayer.fillColor !== 'transparent'
                        ? selectedLayer.fillColor
                        : '#ffffff'
                    }
                    onChange={(e) => onUpdateLayer(selectedLayer.id, { fillColor: e.target.value, fillType: 'solid' }, true)}
                    className={styles.hiddenColorPicker}
                  />
                </div>
              </div>
            )}

            {activeFillMode === 'gradient' && (() => {
              const g = selectedLayer.styles?.gradientOverlay || {};
              const updateGrad = (patch) =>
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    fillType: 'gradient',
                    styles: {
                      ...(selectedLayer.styles || {}),
                      gradientOverlay: {
                        color1: '#8b5cf6',
                        color2: '#ec4899',
                        angle: 90,
                        opacity: 100,
                        ...g,
                        enabled: true,
                        ...patch,
                      },
                    },
                  },
                  true
                );
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} data-testid="prop-shape-fill-gradient">
                  <div className={styles.propertyRow}>
                    <label className={styles.fieldLabel}>Colors</label>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="color"
                        value={g.color1 || '#8b5cf6'}
                        onChange={(e) => updateGrad({ color1: e.target.value })}
                        title="Gradient Start"
                      />
                      <input
                        type="color"
                        value={g.color2 || '#ec4899'}
                        onChange={(e) => updateGrad({ color2: e.target.value })}
                        title="Gradient End"
                      />
                    </div>
                  </div>
                  <div className={styles.sliderFieldGroup}>
                    <div className={styles.sliderHeader}>
                      <span className={styles.fieldLabel}>Angle</span>
                      <span className={styles.sliderValBadge}>{Math.round(g.angle ?? 90)}°</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={g.angle ?? 90}
                      onChange={(e) => updateGrad({ angle: Number(e.target.value) })}
                      className={styles.rangeSlider}
                    />
                  </div>
                </div>
              );
            })()}

            {activeFillMode === 'image' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="prop-shape-fill-image-controls">
                <input
                  ref={shapeImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePickShapeImageFile}
                  style={{ display: 'none' }}
                  data-testid="prop-shape-image-file-input"
                />
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={styles.secondaryActionBtn || styles.segmentBtn}
                    onClick={() => shapeImageInputRef.current?.click()}
                    data-testid="prop-shape-image-replace-btn"
                  >
                    {imgFill.dataUrl ? 'Replace Image' : 'Choose Image'}
                  </button>
                  {!imgFill.dataUrl && canvasImageLayers.length > 0 && (
                    <button
                      type="button"
                      className={styles.segmentBtn}
                      onClick={() => {
                        const srcLayer = canvasImageLayers[canvasImageLayers.length - 1];
                        onUpdateLayer(
                          selectedLayer.id,
                          {
                            fillType: 'image',
                            imageFill: {
                              ...DEFAULT_IMAGE_FILL,
                              ...imgFill,
                              dataUrl: srcLayer.dataUrl,
                              naturalWidth: srcLayer.width || 0,
                              naturalHeight: srcLayer.height || 0,
                            },
                          },
                          true
                        );
                      }}
                      data-testid="prop-shape-image-use-canvas-btn"
                    >
                      Use Canvas Image
                    </button>
                  )}
                </div>

                {imgFill.dataUrl && (
                  <>
                    <div className={styles.propertyRow}>
                      <label className={styles.fieldLabel}>Mode</label>
                      <div className={styles.segmentedControl}>
                        <button
                          type="button"
                          className={`${styles.segmentBtn} ${imgFill.fitMode === 'fit' ? styles.segmentBtnActive : ''}`}
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { imageFill: { ...imgFill, fitMode: 'fit' } },
                              true
                            )
                          }
                          data-testid="prop-shape-image-fit-btn"
                        >
                          Fit
                        </button>
                        <button
                          type="button"
                          className={`${styles.segmentBtn} ${imgFill.fitMode === 'fill' ? styles.segmentBtnActive : ''}`}
                          onClick={() =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { imageFill: { ...imgFill, fitMode: 'fill' } },
                              true
                            )
                          }
                          data-testid="prop-shape-image-fill-btn"
                        >
                          Fill
                        </button>
                      </div>
                    </div>

                    <div className={styles.sliderFieldGroup}>
                      <div className={styles.sliderHeader}>
                        <span className={styles.fieldLabel}>Image Scale</span>
                        <span className={styles.sliderValBadge}>{Math.round(imgFill.scale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="20"
                        max="300"
                        value={Math.round(imgFill.scale * 100)}
                        onChange={(e) =>
                          onUpdateLayer(
                            selectedLayer.id,
                            { imageFill: { ...imgFill, scale: Number(e.target.value) / 100 } },
                            true
                          )
                        }
                        className={styles.rangeSlider}
                        data-testid="prop-shape-image-scale-slider"
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className={`${styles.segmentBtn} ${isAdjustingThis ? styles.segmentBtnActive : ''}`}
                        onClick={() =>
                          onToggleAdjustShapeImage?.(isAdjustingThis ? null : selectedLayer.id)
                        }
                        data-testid="prop-shape-image-adjust-btn"
                      >
                        {isAdjustingThis ? 'Done Adjusting' : 'Adjust Image'}
                      </button>
                      <button
                        type="button"
                        className={styles.segmentBtn}
                        onClick={() =>
                          onUpdateLayer(
                            selectedLayer.id,
                            { imageFill: { ...imgFill, offsetX: 0, offsetY: 0, scale: 1 } },
                            true
                          )
                        }
                        data-testid="prop-shape-image-reset-btn"
                      >
                        Reset Position
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Advanced Stroke System */}
      <div className={styles.propertyRow}>
        <label className={styles.fieldLabel}>
          {selectedLayer.shapeType === 'line' || selectedLayer.shapeType === 'arrow' ? 'Stroke Color & Weight' : 'Stroke & Width'}
        </label>
        <div className={styles.strokeControlsInline}>
          <div
            className={styles.colorPickerTrigger}
            onClick={() => shapeStrokeInputRef.current?.click()}
            data-testid="prop-shape-stroke-color-trigger"
          >
            <div
              className={styles.colorSwatchPreview}
              style={{ backgroundColor: selectedLayer.strokeColor || '#FFFFFF' }}
            />
            <span className={styles.colorHexCode}>
              {(selectedLayer.strokeColor || '#FFFFFF').toUpperCase()}
            </span>
            <input
              ref={shapeStrokeInputRef}
              type="color"
              value={selectedLayer.strokeColor || '#FFFFFF'}
              onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeColor: e.target.value }, true)}
              className={styles.hiddenColorPicker}
            />
          </div>

          <input
            type="number"
            min="0"
            max="500"
            step="0.5"
            value={selectedLayer.strokeWidth ?? 0}
            onChange={(e) => {
              const val = Math.max(0, Math.min(500, parseFloat(e.target.value) || 0));
              onUpdateLayer(selectedLayer.id, { strokeWidth: val }, true);
            }}
            className={styles.strokeWidthSelect}
            data-testid="prop-shape-stroke-width"
          />
        </div>
      </div>

      {/* Stroke Width Slider (0 - 500 px) */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Stroke Width</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.strokeWidth ?? 0} px</span>
        </div>
        <input
          type="range"
          min="0"
          max="500"
          step="0.5"
          value={selectedLayer.strokeWidth ?? 0}
          onChange={(e) => {
            const val = Math.max(0, Math.min(500, parseFloat(e.target.value) || 0));
            onUpdateLayer(selectedLayer.id, { strokeWidth: val }, true);
          }}
          className={styles.rangeTrack}
          data-testid="prop-shape-stroke-slider"
        />
      </div>

      {/* Stroke Type & Opacity */}
      <div className={styles.propertyRow}>
        <label className={styles.fieldLabel}>Stroke Type</label>
        <div className={styles.strokeControlsInline}>
          <select
            value={selectedLayer.strokeType || 'solid'}
            onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeType: e.target.value }, true)}
            className={styles.strokeWidthSelect}
            style={{ flex: 1 }}
            data-testid="prop-shape-stroke-type"
          >
            {STROKE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            max="100"
            value={selectedLayer.strokeOpacity ?? 100}
            onChange={(e) =>
              onUpdateLayer(
                selectedLayer.id,
                { strokeOpacity: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)) },
                true
              )
            }
            className={styles.strokeWidthSelect}
            style={{ width: '56px' }}
            title="Stroke Opacity (%)"
            data-testid="prop-shape-stroke-opacity"
          />
        </div>
      </div>

      {/* Stroke Alignment, Caps & Joins (when stroke > 0) */}
      {(selectedLayer.strokeWidth ?? 0) > 0 && (
        <div className={styles.propertyRow} style={{ gap: '4px' }}>
          <select
            value={selectedLayer.strokeAlign || 'center'}
            onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeAlign: e.target.value }, true)}
            className={styles.strokeWidthSelect}
            title="Stroke Alignment"
            data-testid="prop-shape-stroke-align"
          >
            <option value="center">Center</option>
            <option value="inside">Inside</option>
            <option value="outside">Outside</option>
          </select>
          <select
            value={selectedLayer.strokeLinecap || (selectedLayer.strokeType === 'dotted' ? 'round' : 'butt')}
            onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeLinecap: e.target.value }, true)}
            className={styles.strokeWidthSelect}
            title="Stroke Cap"
            data-testid="prop-shape-stroke-cap"
          >
            <option value="butt">Butt</option>
            <option value="round">Round</option>
            <option value="square">Square</option>
          </select>
          <select
            value={selectedLayer.strokeLinejoin || 'round'}
            onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeLinejoin: e.target.value }, true)}
            className={styles.strokeWidthSelect}
            title="Stroke Join"
            data-testid="prop-shape-stroke-join"
          >
            <option value="miter">Miter</option>
            <option value="round">Round</option>
            <option value="bevel">Bevel</option>
          </select>
        </div>
      )}

      {/* Advanced Dash Settings */}
      {['dashed', 'dotted', 'dash-dot', 'custom-dash'].includes(selectedLayer.strokeType) && (
        <div className={styles.sliderFieldGroup} data-testid="prop-shape-dash-settings">
          <div className={styles.propertyRow} style={{ gap: '6px' }}>
            <div style={{ flex: 1 }}>
              <label className={styles.fieldLabel}>Dash</label>
              <input
                type="number"
                min="0.5"
                max="200"
                step="0.5"
                value={selectedLayer.strokeDashLength ?? 8}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { strokeDashLength: Math.max(0.5, parseFloat(e.target.value) || 1) }, true)
                }
                className={styles.strokeWidthSelect}
                data-testid="prop-shape-dash-length"
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className={styles.fieldLabel}>Gap</label>
              <input
                type="number"
                min="0.5"
                max="200"
                step="0.5"
                value={selectedLayer.strokeGapLength ?? 6}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { strokeGapLength: Math.max(0.5, parseFloat(e.target.value) || 1) }, true)
                }
                className={styles.strokeWidthSelect}
                data-testid="prop-shape-gap-length"
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className={styles.fieldLabel}>Offset</label>
              <input
                type="number"
                min="-200"
                max="200"
                step="1"
                value={selectedLayer.strokeDashOffset ?? 0}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { strokeDashOffset: parseFloat(e.target.value) || 0 }, true)
                }
                className={styles.strokeWidthSelect}
                data-testid="prop-shape-dash-offset"
              />
            </div>
          </div>
          {selectedLayer.strokeType === 'custom-dash' && (
            <div className={styles.propertyRow} style={{ marginTop: '4px' }}>
              <label className={styles.fieldLabel}>Pattern</label>
              <input
                type="text"
                value={selectedLayer.strokeCustomDash ?? '10, 4, 2, 4'}
                onChange={(e) => onUpdateLayer(selectedLayer.id, { strokeCustomDash: e.target.value }, true)}
                className={styles.strokeWidthSelect}
                placeholder="10, 4, 2, 4"
                data-testid="prop-shape-custom-dash"
              />
            </div>
          )}
        </div>
      )}

      {/* Gradient Stroke Settings */}
      {selectedLayer.strokeType === 'gradient' && (() => {
        const grad = { ...DEFAULT_STROKE_GRADIENT, ...(selectedLayer.strokeGradient || {}) };
        const stops = Array.isArray(grad.stops) && grad.stops.length >= 2 ? grad.stops : DEFAULT_STROKE_GRADIENT.stops;
        const updateGrad = (patch) =>
          onUpdateLayer(selectedLayer.id, { strokeGradient: { ...grad, stops, ...patch } }, true);
        return (
          <div className={styles.sliderFieldGroup} data-testid="prop-shape-gradient-stroke">
            <div className={styles.propertyRow} style={{ gap: '6px' }}>
              <select
                value={grad.type || 'linear'}
                onChange={(e) => updateGrad({ type: e.target.value })}
                className={styles.strokeWidthSelect}
                data-testid="prop-stroke-grad-type"
              >
                <option value="linear">Linear</option>
                <option value="radial">Radial</option>
              </select>
              {grad.type !== 'radial' && (
                <input
                  type="number"
                  min="0"
                  max="360"
                  value={grad.angle ?? 90}
                  onChange={(e) => updateGrad({ angle: parseInt(e.target.value, 10) || 0 })}
                  className={styles.strokeWidthSelect}
                  title="Gradient Angle"
                  data-testid="prop-stroke-grad-angle"
                />
              )}
            </div>
            <div className={styles.propertyRow} style={{ gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
              {stops.map((st, idx) => (
                <label key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
                  <input
                    type="color"
                    value={st.color || '#ffffff'}
                    onChange={(e) => {
                      const nextStops = stops.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s));
                      updateGrad({ stops: nextStops });
                    }}
                    data-testid={`prop-stroke-grad-stop-${idx}`}
                  />
                  <span>{st.offset}%</span>
                </label>
              ))}
              {stops.length < 4 && (
                <button
                  type="button"
                  className={styles.strokeWidthSelect}
                  onClick={() => updateGrad({ stops: [...stops, { offset: 50, color: '#38bdf8' }] })}
                  title="Add Gradient Stop"
                >
                  + Stop
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Pattern Stroke Settings */}
      {selectedLayer.strokeType === 'pattern' && (() => {
        const pat = { ...DEFAULT_STROKE_PATTERN, ...(selectedLayer.strokePattern || {}) };
        const updatePat = (patch) =>
          onUpdateLayer(selectedLayer.id, { strokePattern: { ...pat, ...patch } }, true);
        return (
          <div className={styles.sliderFieldGroup} data-testid="prop-shape-pattern-stroke">
            <div className={styles.propertyRow} style={{ gap: '6px' }}>
              <select
                value={pat.pattern || 'dots'}
                onChange={(e) => updatePat({ pattern: e.target.value })}
                className={styles.strokeWidthSelect}
                data-testid="prop-stroke-pat-preset"
              >
                {STROKE_PATTERN_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="25"
                max="300"
                value={pat.scale ?? 100}
                onChange={(e) => updatePat({ scale: Math.max(25, Math.min(300, parseInt(e.target.value, 10) || 100)) })}
                className={styles.strokeWidthSelect}
                title="Pattern Scale (%)"
                data-testid="prop-stroke-pat-scale"
              />
            </div>
            <div className={styles.propertyRow} style={{ gap: '6px', marginTop: '4px' }}>
              <input
                type="number"
                min="0"
                max="360"
                value={pat.rotation ?? 0}
                onChange={(e) => updatePat({ rotation: parseInt(e.target.value, 10) || 0 })}
                className={styles.strokeWidthSelect}
                title="Pattern Rotation"
              />
              <input
                type="number"
                min="0"
                max="40"
                value={pat.spacing ?? 2}
                onChange={(e) => updatePat({ spacing: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                className={styles.strokeWidthSelect}
                title="Pattern Spacing"
              />
              <input
                type="number"
                min="10"
                max="100"
                value={pat.opacity ?? 100}
                onChange={(e) => updatePat({ opacity: Math.max(10, Math.min(100, parseInt(e.target.value, 10) || 100)) })}
                className={styles.strokeWidthSelect}
                title="Pattern Opacity (%)"
              />
            </div>
          </div>
        );
      })()}

      {/* Open / Closed Path Controls */}
      {selectedLayer.shapeType === 'custom-path' && Array.isArray(selectedLayer.points) && selectedLayer.points.length >= 2 && (
        <div className={styles.propertyRow} data-testid="prop-path-close-row">
          <label className={styles.fieldLabel}>Path Closure</label>
          <div className={styles.strokeControlsInline}>
            <button
              type="button"
              className={styles.strokeWidthSelect}
              onClick={() => {
                const nextClosed = selectedLayer.closed === false;
                const nextPathData = generateSvgPath(selectedLayer.points, nextClosed);
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    closed: nextClosed,
                    pathData: nextPathData,
                    fillColor: nextClosed
                      ? (selectedLayer.fillColor === 'transparent' ? '#444444' : selectedLayer.fillColor)
                      : 'transparent',
                  },
                  true
                );
              }}
              data-testid="prop-path-toggle-closed"
            >
              {selectedLayer.closed === false ? 'Close Path' : 'Open Path'}
            </button>
          </div>
        </div>
      )}

      {/* Rounded Rect Border Radius (never applied to normal Rectangle) */}
      {selectedLayer.shapeType === 'rounded-rect' && (
        <div className={styles.sliderFieldGroup}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel}>Corner Radius</label>
            <span className={styles.sliderValueBadge}>{selectedLayer.borderRadius ?? 16} px</span>
          </div>
          <input
            type="range"
            min="0"
            max="200"
            value={selectedLayer.borderRadius ?? 16}
            onChange={(e) => {
              const val = Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0));
              onUpdateLayer(
                selectedLayer.id,
                { borderRadius: val, cornerRadii: { tl: val, tr: val, br: val, bl: val } },
                true
              );
            }}
            className={styles.rangeTrack}
            data-testid="prop-rounded-rect-radius"
          />
        </div>
      )}

      {/* Polygon Layer Geometry */}
      {selectedLayer.shapeType === 'polygon' && (
        <>
          <div className={styles.sliderFieldGroup}>
            <div className={styles.sliderLabelRow}>
              <label className={styles.fieldLabel}>Sides</label>
              <span className={styles.sliderValueBadge}>{selectedLayer.sides ?? selectedLayer.polygonSides ?? 6}</span>
            </div>
            <input
              type="range"
              min="3"
              max="24"
              value={selectedLayer.sides ?? selectedLayer.polygonSides ?? 6}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  { sides: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 3)) },
                  true
                )
              }
              className={styles.rangeTrack}
              data-testid="prop-polygon-sides"
            />
          </div>
          <div className={styles.sliderFieldGroup}>
            <div className={styles.sliderLabelRow}>
              <label className={styles.fieldLabel}>Corner Smoothness</label>
              <span className={styles.sliderValueBadge}>{selectedLayer.cornerRadius ?? 0} px</span>
            </div>
            <input
              type="range"
              min="0"
              max="80"
              value={selectedLayer.cornerRadius ?? 0}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  { cornerRadius: Math.max(0, parseInt(e.target.value, 10) || 0) },
                  true
                )
              }
              className={styles.rangeTrack}
              data-testid="prop-polygon-corner"
            />
          </div>
        </>
      )}

      {/* Star Layer Geometry */}
      {selectedLayer.shapeType === 'star' && (
        <>
          <div className={styles.sliderFieldGroup}>
            <div className={styles.sliderLabelRow}>
              <label className={styles.fieldLabel}>Points</label>
              <span className={styles.sliderValueBadge}>{selectedLayer.starPoints ?? 5}</span>
            </div>
            <input
              type="range"
              min="3"
              max="24"
              value={selectedLayer.starPoints ?? 5}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  { starPoints: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 5)) },
                  true
                )
              }
              className={styles.rangeTrack}
              data-testid="prop-star-points"
            />
          </div>
          <div className={styles.sliderFieldGroup}>
            <div className={styles.sliderLabelRow}>
              <label className={styles.fieldLabel}>Inner Radius</label>
              <span className={styles.sliderValueBadge}>{selectedLayer.innerRadius ?? 45}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="90"
              value={selectedLayer.innerRadius ?? 45}
              onChange={(e) =>
                onUpdateLayer(
                  selectedLayer.id,
                  { innerRadius: Math.max(10, Math.min(90, parseInt(e.target.value, 10) || 45)) },
                  true
                )
              }
              className={styles.rangeTrack}
              data-testid="prop-star-inner"
            />
          </div>
        </>
      )}

      {/* Line & Arrow Endpoints + Arrowheads */}
      {(selectedLayer.shapeType === 'line' || selectedLayer.shapeType === 'arrow') && (() => {
        const w = selectedLayer.width || 100;
        const h = selectedLayer.height || 24;
        const sx = Math.round((selectedLayer.x || 0) + (selectedLayer.lineX1 ?? 0) * w);
        const sy = Math.round((selectedLayer.y || 0) + (selectedLayer.lineY1 ?? 0.5) * h);
        const ex = Math.round((selectedLayer.x || 0) + (selectedLayer.lineX2 ?? 1) * w);
        const ey = Math.round((selectedLayer.y || 0) + (selectedLayer.lineY2 ?? 0.5) * h);
        const applyEndpoints = (nsx, nsy, nex, ney) => {
          const minDim = Math.max(24, (selectedLayer.strokeWidth || 3) * 2 + 12);
          const box = computeLineBoxAndEndpoints(nsx, nsy, nex, ney, minDim);
          onUpdateLayer(
            selectedLayer.id,
            {
              x: box.left,
              y: box.top,
              width: box.width,
              height: box.height,
              lineX1: box.lineX1,
              lineY1: box.lineY1,
              lineX2: box.lineX2,
              lineY2: box.lineY2,
            },
            true
          );
        };
        return (
          <>
            <div className={styles.fieldGroup}>
              <div className={styles.labelWithActionRow}>
                <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>Endpoints (Canvas px)</label>
                <button
                  type="button"
                  className={styles.fitWidthLinkBtn}
                  onClick={() => applyEndpoints(ex, ey, sx, sy)}
                >
                  <ArrowRightLeft size={11} style={{ marginRight: 3 }} />
                  Flip
                </button>
              </div>
              <div className={styles.gridTwoCols}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Start X</label>
                  <input
                    type="number"
                    value={sx}
                    onChange={(e) => applyEndpoints(parseInt(e.target.value, 10) || 0, sy, ex, ey)}
                    className={styles.numberInput}
                    data-testid="prop-line-x1"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Start Y</label>
                  <input
                    type="number"
                    value={sy}
                    onChange={(e) => applyEndpoints(sx, parseInt(e.target.value, 10) || 0, ex, ey)}
                    className={styles.numberInput}
                    data-testid="prop-line-y1"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>End X</label>
                  <input
                    type="number"
                    value={ex}
                    onChange={(e) => applyEndpoints(sx, sy, parseInt(e.target.value, 10) || 0, ey)}
                    className={styles.numberInput}
                    data-testid="prop-line-x2"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>End Y</label>
                  <input
                    type="number"
                    value={ey}
                    onChange={(e) => applyEndpoints(sx, sy, ex, parseInt(e.target.value, 10) || 0)}
                    className={styles.numberInput}
                    data-testid="prop-line-y2"
                  />
                </div>
              </div>
            </div>

            {selectedLayer.shapeType === 'arrow' && (
              <>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Arrowheads</label>
                  <div className={styles.gridTwoCols}>
                    <button
                      type="button"
                      className={`${styles.secondaryActionBtn} ${selectedLayer.arrowStart ? styles.shapeOptionActive : ''}`}
                      onClick={() =>
                        onUpdateLayer(selectedLayer.id, { arrowStart: !selectedLayer.arrowStart }, true)
                      }
                      data-testid="prop-arrow-start-toggle"
                    >
                      <span>Start: {selectedLayer.arrowStart ? 'On' : 'Off'}</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.secondaryActionBtn} ${selectedLayer.arrowEnd !== false ? styles.shapeOptionActive : ''}`}
                      onClick={() =>
                        onUpdateLayer(selectedLayer.id, { arrowEnd: selectedLayer.arrowEnd === false }, true)
                      }
                      data-testid="prop-arrow-end-toggle"
                    >
                      <span>End: {selectedLayer.arrowEnd !== false ? 'On' : 'Off'}</span>
                    </button>
                  </div>
                </div>
                <div className={styles.sliderFieldGroup}>
                  <div className={styles.sliderLabelRow}>
                    <label className={styles.fieldLabel}>Arrowhead Size</label>
                    <span className={styles.sliderValueBadge}>{selectedLayer.arrowHeadSize ?? 16} px</span>
                  </div>
                  <input
                    type="range"
                    min="6"
                    max="64"
                    value={selectedLayer.arrowHeadSize ?? 16}
                    onChange={(e) =>
                      onUpdateLayer(
                        selectedLayer.id,
                        { arrowHeadSize: Math.max(6, parseInt(e.target.value, 10) || 16) },
                        true
                      )
                    }
                    className={styles.rangeTrack}
                    data-testid="prop-arrow-head-size"
                  />
                </div>
              </>
            )}
          </>
        );
      })()}

      {/* Custom Shape Vector Library */}
      {selectedLayer.shapeType === 'custom-shape' && (
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Custom Vector Shape</label>
          <div className={styles.shapesGrid}>
            {CUSTOM_SHAPE_PRESETS.map((preset) => {
              const isChosen = (selectedLayer.customShapeId || 'heart') === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`${styles.shapeOptionBtn} ${isChosen ? styles.shapeOptionActive : ''}`}
                  onClick={() =>
                    onUpdateLayer(
                      selectedLayer.id,
                      {
                        customShapeId: preset.id,
                        customPathTemplate: preset.pathTemplate,
                        name: preset.label,
                      },
                      true
                    )
                  }
                  title={preset.label}
                >
                  <svg width="16" height="16" viewBox="0 0 100 100" fill="currentColor">
                    <path d={preset.pathTemplate} />
                  </svg>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Opacity */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.opacity || 100}%</span>
        </div>
        <input
          type="range"
          min="5"
          max="100"
          value={selectedLayer.opacity || 100}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      {/* Dimensions: Width & Height + Aspect Lock + Transform Free */}
      <div className={styles.sliderLabelRow} style={{ marginBottom: '4px', gap: '6px' }}>
        <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>Dimensions</label>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            className={styles.lockToggleBtn}
            style={{ width: 'auto', padding: '2px 7px', fontSize: '0.7rem', gap: '4px' }}
            onClick={() =>
              onUpdateLayer(
                selectedLayer.id,
                {
                  lockAspect: !selectedLayer.lockAspect,
                  freeTransform: selectedLayer.lockAspect ? selectedLayer.freeTransform : false,
                },
                true
              )
            }
            title={selectedLayer.lockAspect ? 'Aspect ratio locked' : 'Lock aspect ratio'}
            data-testid="shape-lock-aspect-btn"
          >
            {selectedLayer.lockAspect ? <Lock size={11} /> : <Unlock size={11} />}
            <span>{selectedLayer.lockAspect ? 'Locked' : 'Ratio'}</span>
          </button>
          <button
            type="button"
            className={`${styles.lockToggleBtn} ${selectedLayer.freeTransform ? styles.lockToggleBtnLocked : ''}`}
            style={{ width: 'auto', padding: '2px 7px', fontSize: '0.7rem', gap: '4px' }}
            onClick={() => {
              const nextFree = !selectedLayer.freeTransform;
              onUpdateLayer(
                selectedLayer.id,
                {
                  freeTransform: nextFree,
                  lockAspect: nextFree ? false : selectedLayer.lockAspect,
                },
                true
              );
            }}
            title="Unlock aspect-ratio constraints for unrestricted corner dragging"
            data-testid="shape-transform-free-btn"
          >
            <span>Transform Free</span>
          </button>
        </div>
      </div>
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Width (px)</label>
          <input
            type="number"
            min="5"
            max="8000"
            value={Math.round(selectedLayer.width || 100)}
            onChange={(e) => {
              const newW = Math.max(5, parseInt(e.target.value, 10) || 5);
              const ratio = (selectedLayer.width || 100) / Math.max(1, selectedLayer.height || 100);
              const newH = selectedLayer.lockAspect && !selectedLayer.freeTransform
                ? Math.max(5, Math.round(newW / ratio))
                : selectedLayer.height;
              onUpdateLayer(selectedLayer.id, { width: newW, height: newH }, true);
            }}
            className={styles.numberInput}
            data-testid="shape-width-input"
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Height (px)</label>
          <input
            type="number"
            min="5"
            max="8000"
            value={Math.round(selectedLayer.height || 100)}
            onChange={(e) => {
              const newH = Math.max(5, parseInt(e.target.value, 10) || 5);
              const ratio = (selectedLayer.width || 100) / Math.max(1, selectedLayer.height || 100);
              const newW = selectedLayer.lockAspect && !selectedLayer.freeTransform
                ? Math.max(5, Math.round(newH * ratio))
                : selectedLayer.width;
              onUpdateLayer(selectedLayer.id, { width: newW, height: newH }, true);
            }}
            className={styles.numberInput}
            data-testid="shape-height-input"
          />
        </div>
      </div>

      {/* Position: X and Y */}
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position X</label>
          <input
            type="number"
            value={selectedLayer.x || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { x: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position Y</label>
          <input
            type="number"
            value={selectedLayer.y || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { y: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
      </div>

      {/* Alignment to Canvas */}
      <LayerAlignmentSection
        layer={selectedLayer}
        onUpdateLayer={onUpdateLayer}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
      />

      {/* Lock / Unlock Toggle */}
      <LayerLockSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Professional Object Rotation */}
      <LayerRotationSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Photoshop-Style Path Section (Edit Points, Convert to Path, Boolean Ops) */}
      {selectedLayer.type === 'shape' && (
        <div className={styles.propertySection} data-testid="shape-path-section" style={{ marginTop: 12 }}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0, fontWeight: 600 }}>
              Path
            </label>
          </div>
          <div className={styles.pathActionButtonsRow}>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Edit anchor points directly on canvas with Pen Tool"
              data-testid="btn-edit-points"
            >
              <PenTool size={13} color="#b8b8b8" />
              <span>Edit Points</span>
            </button>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                const points = convertShapeLayerToVectorPoints(selectedLayer);
                const pathData = generateSvgPath(points, true);
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    shapeType: 'custom-path',
                    points,
                    pathData,
                  },
                  true
                );
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Convert shape primitive to editable vector path"
              data-testid="btn-convert-to-path"
            >
              <Spline size={13} color="#b8b8b8" />
              <span>Convert to Path</span>
            </button>
          </div>
          <div className={styles.booleanOpsRow}>
            <button type="button" className={styles.booleanOpBtn} title="Combine Shapes" data-testid="btn-path-combine">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Subtract Front Shape" data-testid="btn-path-subtract">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Intersect Shape Areas" data-testid="btn-path-intersect">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity="0.3" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Exclude Overlapping Shapes" data-testid="btn-path-exclude">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="4" height="4" fill="#cbd5e1" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Layer Actions */}
      <div className={styles.layerActionButtonsRow}>
        {onDuplicateLayer && (
          <button
            type="button"
            className={styles.secondaryActionBtn}
            onClick={() => onDuplicateLayer(selectedLayer.id)}
          >
            <Copy size={13} />
            <span>Duplicate Layer</span>
          </button>
        )}
        {onDeleteLayer && (
          <button
            type="button"
            className={`${styles.secondaryActionBtn} ${styles.deleteActionBtn}`}
            onClick={() => onDeleteLayer(selectedLayer.id)}
          >
            <Trash2 size={13} />
            <span>Delete Layer</span>
          </button>
        )}
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 11. RENDER: SELECTED IMAGE LAYER PROPERTIES
  // ---------------------------------------------------------------------------
  const renderImageLayerSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Image Layer</h2>
      </div>

      {/* Layer Name Input */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Layer Name</label>
        <input
          type="text"
          value={selectedLayer.name || 'Image Layer'}
          onChange={(e) => onUpdateLayer(selectedLayer.id, { name: e.target.value }, true)}
          className={styles.textInput}
          placeholder="Layer name..."
        />
      </div>

      {/* Dimensions: Width & Height */}
      <div className={styles.sliderLabelRow} style={{ marginBottom: '4px' }}>
        <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>Dimensions</label>
        <button
          type="button"
          className={styles.lockToggleBtn}
          style={{ width: 'auto', padding: '2px 8px', fontSize: '0.72rem', gap: '4px' }}
          onClick={() =>
            onUpdateLayer(
              selectedLayer.id,
              { lockAspect: selectedLayer.lockAspect === false },
              true
            )
          }
          title={
            selectedLayer.lockAspect !== false
              ? 'Aspect ratio locked (click to unlock)'
              : 'Aspect ratio unlocked (click to lock)'
          }
          data-testid="image-lock-aspect-btn"
        >
          {selectedLayer.lockAspect !== false ? <Lock size={11} /> : <Unlock size={11} />}
          <span>{selectedLayer.lockAspect !== false ? 'Ratio Locked' : 'Free'}</span>
        </button>
      </div>
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Width (px)</label>
          <input
            type="number"
            min="5"
            max="8000"
            value={selectedLayer.width || 100}
            onChange={(e) => {
              const newW = Math.max(5, parseInt(e.target.value, 10) || 5);
              const ratio = (selectedLayer.originalWidth && selectedLayer.originalHeight)
                ? selectedLayer.originalWidth / selectedLayer.originalHeight
                : (selectedLayer.width / (selectedLayer.height || 1));
              const isLocked = selectedLayer.lockAspect !== false;
              const newH = isLocked ? Math.max(5, Math.round(newW / ratio)) : selectedLayer.height;
              onUpdateLayer(selectedLayer.id, { width: newW, height: newH }, true);
            }}
            className={styles.numberInput}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Height (px)</label>
          <input
            type="number"
            min="5"
            max="8000"
            value={selectedLayer.height || 100}
            onChange={(e) => {
              const newH = Math.max(5, parseInt(e.target.value, 10) || 5);
              const ratio = (selectedLayer.originalWidth && selectedLayer.originalHeight)
                ? selectedLayer.originalWidth / selectedLayer.originalHeight
                : (selectedLayer.width / (selectedLayer.height || 1));
              const isLocked = selectedLayer.lockAspect !== false;
              const newW = isLocked ? Math.max(5, Math.round(newH * ratio)) : selectedLayer.width;
              onUpdateLayer(selectedLayer.id, { width: newW, height: newH }, true);
            }}
            className={styles.numberInput}
          />
        </div>
      </div>

      {/* Position X and Y */}
      <div className={styles.gridTwoCols}>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position X</label>
          <input
            type="number"
            value={selectedLayer.x || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { x: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel}>Position Y</label>
          <input
            type="number"
            value={selectedLayer.y || 0}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { y: parseInt(e.target.value, 10) || 0 }, true)
            }
            className={styles.numberInput}
          />
        </div>
      </div>

      {/* Opacity Slider */}
      <div className={styles.sliderFieldGroup}>
        <div className={styles.sliderLabelRow}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValueBadge}>{selectedLayer.opacity || 100}%</span>
        </div>
        <input
          type="range"
          min="5"
          max="100"
          value={selectedLayer.opacity || 100}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
          }
          className={styles.rangeTrack}
        />
      </div>

      {/* Professional Object Rotation */}
      <LayerRotationSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />
      {/* Alignment to Canvas */}
      <LayerAlignmentSection
        layer={selectedLayer}
        onUpdateLayer={onUpdateLayer}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
      />

      {/* Lock / Unlock Toggle */}
      <LayerLockSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Professional Object Rotation */}
      <LayerRotationSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Photoshop-Style Path Section (Edit Points, Convert to Path, Boolean Ops) */}
      {selectedLayer.type === 'shape' && (
        <div className={styles.propertySection} data-testid="shape-path-section" style={{ marginTop: 12 }}>
          <div className={styles.sliderLabelRow}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0, fontWeight: 600 }}>
              Path
            </label>
          </div>
          <div className={styles.pathActionButtonsRow}>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Edit anchor points directly on canvas with Pen Tool"
              data-testid="btn-edit-points"
            >
              <PenTool size={13} color="#b8b8b8" />
              <span>Edit Points</span>
            </button>
            <button
              type="button"
              className={styles.pathActionBtn}
              onClick={() => {
                const points = convertShapeLayerToVectorPoints(selectedLayer);
                const pathData = generateSvgPath(points, true);
                onUpdateLayer(
                  selectedLayer.id,
                  {
                    shapeType: 'custom-path',
                    points,
                    pathData,
                  },
                  true
                );
                if (onSelectTool) {
                  onSelectTool('pen');
                }
              }}
              title="Convert shape primitive to editable vector path"
              data-testid="btn-convert-to-path"
            >
              <Spline size={13} color="#b8b8b8" />
              <span>Convert to Path</span>
            </button>
          </div>
          <div className={styles.booleanOpsRow}>
            <button type="button" className={styles.booleanOpBtn} title="Combine Shapes" data-testid="btn-path-combine">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Subtract Front Shape" data-testid="btn-path-subtract">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Intersect Shape Areas" data-testid="btn-path-intersect">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="9" height="9" rx="1" strokeDasharray="2 2" />
                <rect x="6" y="6" width="4" height="4" fill="currentColor" opacity="0.3" />
              </svg>
            </button>
            <button type="button" className={styles.booleanOpBtn} title="Exclude Overlapping Shapes" data-testid="btn-path-exclude">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="1" y="1" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="9" height="9" rx="1" />
                <rect x="6" y="6" width="4" height="4" fill="#cbd5e1" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Layer Actions */}
      <div className={styles.layerActionButtonsRow}>
        {onDuplicateLayer && (
          <button
            type="button"
            className={styles.secondaryActionBtn}
            onClick={() => onDuplicateLayer(selectedLayer.id)}
          >
            <Copy size={13} />
            <span>Duplicate Layer</span>
          </button>
        )}
        {onDeleteLayer && (
          <button
            type="button"
            className={`${styles.secondaryActionBtn} ${styles.deleteActionBtn}`}
            onClick={() => onDeleteLayer(selectedLayer.id)}
          >
            <Trash2 size={13} />
            <span>Delete Layer</span>
          </button>
        )}
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 11B. RENDER: SELECTED BLANK LAYER PROPERTIES
  // ---------------------------------------------------------------------------
  const renderBlankLayerSection = () => (
    <div className={styles.sectionScroll}>
      <div className={styles.panelTitleRow}>
        <h2 className={styles.panelHeading} data-panel-heading="true">Blank Layer</h2>
        <span className={styles.toolBadge}>Transparent</span>
      </div>

      {/* Layer Name Input */}
      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel}>Layer Name</label>
        <input
          type="text"
          value={selectedLayer.name || 'Layer'}
          onChange={(e) => onUpdateLayer(selectedLayer.id, { name: e.target.value }, true)}
          className={styles.textInput}
          placeholder="Layer name..."
          data-testid="prop-layer-name"
        />
      </div>

      {/* Opacity Slider */}
      <div className={styles.fieldGroup}>
        <div className={styles.sliderHeader}>
          <label className={styles.fieldLabel}>Opacity</label>
          <span className={styles.sliderValue}>{selectedLayer.opacity ?? 100}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={selectedLayer.opacity ?? 100}
          onChange={(e) =>
            onUpdateLayer(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
          }
          className={styles.sliderInput}
        />
      </div>

      {/* Lock / Unlock Toggle */}
      <LayerLockSection layer={selectedLayer} onUpdateLayer={onUpdateLayer} />

      {/* Layer Actions */}
      <div className={styles.layerActionButtonsRow}>
        {onDuplicateLayer && (
          <button
            type="button"
            className={styles.secondaryActionBtn}
            onClick={() => onDuplicateLayer(selectedLayer.id)}
          >
            <Copy size={13} />
            <span>Duplicate Layer</span>
          </button>
        )}
        {onDeleteLayer && (
          <button
            type="button"
            className={`${styles.secondaryActionBtn} ${styles.deleteActionBtn}`}
            onClick={() => onDeleteLayer(selectedLayer.id)}
          >
            <Trash2 size={13} />
            <span>Delete Layer</span>
          </button>
        )}
      </div>
    </div>
  );

  // ---------------------------------------------------------------------------
  // 12. RENDER: MOVE TOOL / CANVAS DOCUMENT PROPERTIES
  // ---------------------------------------------------------------------------
  const renderCanvasDocumentSection = () => {
    const cW = currentWidth || 0;
    const cH = currentHeight || 0;
    const totalPixels = cW * cH;
    const megapixels = totalPixels > 0 ? (totalPixels / 1000000).toFixed(2) : '0';
    const totalLayers = (layers ? layers.length : 0) + (hasImage ? 1 : 0);
    const zoomPct = Math.round((zoom || 1) * 100);

    let aspectLabel = 'Custom';
    if (cW > 0 && cH > 0) {
      const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
      const d = gcd(cW, cH);
      const simpW = cW / d;
      const simpH = cH / d;
      if (simpW <= 21 && simpH <= 21) {
        aspectLabel = `${simpW}:${simpH}`;
      } else {
        const ratio = cW / cH;
        if (Math.abs(ratio - 1) < 0.02) aspectLabel = '1:1 Square';
        else if (Math.abs(ratio - 16 / 9) < 0.03) aspectLabel = '16:9 Landscape';
        else if (Math.abs(ratio - 9 / 16) < 0.03) aspectLabel = '9:16 Story';
        else if (Math.abs(ratio - 4 / 3) < 0.03) aspectLabel = '4:3 Standard';
        else if (Math.abs(ratio - 3 / 2) < 0.03) aspectLabel = '3:2 Photo';
        else aspectLabel = `${ratio.toFixed(2)}:1`;
      }
    }

    return (
      <div className={styles.sectionScroll}>
        <div className={styles.panelTitleRow}>
          <h2 className={styles.panelHeading} data-panel-heading="true">Canvas Document</h2>
        </div>

        {/* Document Dimensions Card */}
        <div className={styles.docCard}>
          <div className={styles.labelWithActionRow}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
              Document Dimensions
            </label>
            <span className={styles.docStatMeta}>{aspectLabel}</span>
          </div>

          <div className={styles.docStatGrid}>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Width</span>
              <span className={styles.docStatValue}>{cW} <small style={{ fontSize: '0.7rem', fontWeight: 500 }}>px</small></span>
            </div>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Height</span>
              <span className={styles.docStatValue}>{cH} <small style={{ fontSize: '0.7rem', fontWeight: 500 }}>px</small></span>
            </div>
          </div>

          <div className={styles.docStatGrid}>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Resolution</span>
              <span className={styles.docStatValue}>{megapixels} <small style={{ fontSize: '0.7rem', fontWeight: 500 }}>MP</small></span>
            </div>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Zoom Level</span>
              <span className={styles.docStatValue}>{zoomPct}%</span>
            </div>
          </div>
        </div>

        {/* Canvas & Layers Status Card */}
        <div className={styles.docCard}>
          <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
            Canvas & Layers
          </label>
          <div className={styles.docStatGrid}>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Layers</span>
              <span className={styles.docStatValue}>{totalLayers} <small style={{ fontSize: '0.7rem', fontWeight: 500 }}>total</small></span>
            </div>
            <div className={styles.docStatBox}>
              <span className={styles.docStatLabel}>Background</span>
              <div className={styles.bgStatValueRow}>
                {canvasBgOption === 'transparent' ? (
                  <>
                    <span className={styles.checkerThumbSmall} aria-hidden="true" />
                    <span className={styles.docStatValue} style={{ fontSize: '0.8125rem' }}>Transparent</span>
                  </>
                ) : (
                  <span className={styles.docStatValue} style={{ fontSize: '0.8125rem' }}>
                    {canvasBgOption === 'white' ? 'White' : 'Solid Color'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Document Background Options */}
        <div className={styles.docCard} data-testid="doc-bg-card">
          <div className={styles.labelWithActionRow}>
            <label className={styles.fieldLabel} style={{ marginBottom: 0 }}>
              Document Background
            </label>
            <span className={styles.docStatMeta}>Underlying Canvas</span>
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              className={`${styles.cropPresetBtn} ${canvasBgOption === 'transparent' ? styles.cropPresetBtnActive : ''}`}
              onClick={() => onCanvasBgOptionChange?.('transparent')}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
            >
              <span className={styles.checkerThumbSmall} style={{ width: 10, height: 10 }} />
              Transparent
            </button>
            <button
              type="button"
              className={`${styles.cropPresetBtn} ${canvasBgOption === 'white' ? styles.cropPresetBtnActive : ''}`}
              onClick={() => onCanvasBgOptionChange?.('white')}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
            >
              White
            </button>
            <button
              type="button"
              className={`${styles.cropPresetBtn} ${canvasBgOption === 'custom' || canvasBgOption === 'color' ? styles.cropPresetBtnActive : ''}`}
              onClick={() => onCanvasBgOptionChange?.('custom')}
              style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
            >
              <span style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: canvasCustomColor || '#ffffff', border: '1px solid rgba(0,0,0,0.15)' }} />
              Color
            </button>
          </div>

          {(canvasBgOption === 'custom' || canvasBgOption === 'color') && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
              <input
                type="color"
                value={canvasCustomColor || '#ffffff'}
                onChange={(e) => onCanvasCustomColorChange?.(e.target.value)}
                style={{ width: 32, height: 26, padding: 0, border: '1px solid #cbd5e1', borderRadius: 4, cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#475569' }}>{canvasCustomColor}</span>
            </div>
          )}
        </div>

        {/* Selection Guidance Info Box — Sleek matching mockup */}
        <div className={styles.docInfoBanner} data-testid="doc-no-selection-banner">
          <Info size={15} className={styles.docInfoIcon} />
          <span className={styles.docInfoTitle}>No Layer Selected</span>
        </div>
      </div>
    );
  };

  // ===========================================================================
  // TOP-LEVEL DYNAMIC PROPERTIES ROUTER
  // Single source of truth: active tool & selected object
  // ===========================================================================

  // Case 0: No document open
  if (!hasImage) {
    return (
      <div className={styles.propertiesContainer}>
        <div className={styles.emptyPropertiesState} data-testid="properties-empty">
          <SlidersHorizontal size={40} className={styles.emptyPropertiesIcon} />
          <h3 className={styles.emptyPropertiesTitle}>No Document Open</h3>
          <p className={styles.emptyPropertiesSubtext}>
            Create a new canvas or open an image to view and edit document properties.
          </p>
        </div>
      </div>
    );
  }

  // Case 1: Crop Tool
  if (effectiveTool === 'crop') {
    return <div className={styles.propertiesContainer}>{renderCropSection()}</div>;
  }

  // Case 2: Resize Tool
  if (effectiveTool === 'resize') {
    return <div className={styles.propertiesContainer}>{renderResizeSection()}</div>;
  }

  // Case 3: Rotate Tool
  if (effectiveTool === 'rotate') {
    return <div className={styles.propertiesContainer}>{renderRotateSection()}</div>;
  }

  // Case 4: Canvas Size Tool
  if (effectiveTool === 'canvas') {
    return <div className={styles.propertiesContainer}>{renderCanvasSection()}</div>;
  }

  // Case 5: Brush Painting Tool
  if (effectiveTool === 'brush') {
    return <div className={styles.propertiesContainer}>{renderBrushSection()}</div>;
  }

  // Case 6: Eraser Tool Family & Smart Background Remover
  if (effectiveTool === 'eraser') {
    return <div className={styles.propertiesContainer}>{renderEraserSection()}</div>;
  }
  if (effectiveTool === 'background-eraser') {
    return <div className={styles.propertiesContainer}>{renderBackgroundEraserSection()}</div>;
  }
  if (effectiveTool === 'magic-eraser') {
    return <div className={styles.propertiesContainer}>{renderMagicEraserSection()}</div>;
  }
  if (effectiveTool === 'smart-bg-remover') {
    return <div className={styles.propertiesContainer}>{renderSmartBgRemoverSection()}</div>;
  }

  // Case 7: Shape Tools (rect, circle, triangle, line, star, shapes)
  if (isShapeToolActive) {
    if (isSelectedLayerReal && selectedLayer.type === 'shape') {
      return <div className={styles.propertiesContainer}>{renderShapeLayerSection()}</div>;
    }
    return <div className={styles.propertiesContainer}>{renderShapeToolSettingsSection()}</div>;
  }

  // Case 8: Text Tool
  if (effectiveTool === 'text') {
    if (isSelectedLayerReal && selectedLayer.type === 'text') {
      return <div className={styles.propertiesContainer}>{renderTextLayerSection()}</div>;
    }
    return <div className={styles.propertiesContainer}>{renderTextToolSettingsSection()}</div>;
  }

  // Case 9: Move Tool with Object Selected
  if (isSelectedLayerReal) {
    if (selectedLayer.type === 'text') {
      return <div className={styles.propertiesContainer}>{renderTextLayerSection()}</div>;
    }
    if (selectedLayer.type === 'shape') {
      return <div className={styles.propertiesContainer}>{renderShapeLayerSection()}</div>;
    }
    if (selectedLayer.type === 'image') {
      return <div className={styles.propertiesContainer}>{renderImageLayerSection()}</div>;
    }
    if (selectedLayer.type === 'blank') {
      return <div className={styles.propertiesContainer}>{renderBlankLayerSection()}</div>;
    }
  }

  // Case 10: Move Tool with No Object Selected (or Background selected)
  return <div className={styles.propertiesContainer}>{renderCanvasDocumentSection()}</div>;
}

export default PropertiesPanel;
