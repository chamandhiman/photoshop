import { useRef, useState } from 'react';
import { buildStopsCss } from './GradientEditorWindow';
import { StrokeStyleDropdown } from './StrokeStyleDropdown';
import {
  GradientToolIcon,
  EraserToolIcon,
  BackgroundEraserIcon,
  MagicEraserIcon,
  SmartBgRemoveIcon,
} from './LeftToolPanel';
import {
  MousePointer,
  Crop as CropIcon,
  Scaling,
  RotateCw,
  Layout,
  Type,
  LayoutGrid,
  Square,
  Circle,
  Triangle,
  Minus,
  Star,
  Hexagon,
  ArrowRight,
  Paintbrush,
  Pencil,
  Lock,
  Unlock,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  Check,
  X,
  Bold,
  Italic,
  Underline,
  ArrowLeftRight,
  Wand2,
  Lasso,
  PenTool,
  Bandage,
  Pipette,
  Settings,
  Trash2,
  Layers,
  SquareDashed,
  CircleDashed,
  Spline,
  ChevronDown,
  Maximize2,
  Link2,
  Link2Off,
  ArrowRightLeft,
  Heart,
  PaintBucket,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Eraser,
  Sparkles,
} from 'lucide-react';
import {
  getStyleAtRange,
  getEffectiveParagraphStyles,
  getSelectedParagraphIndices,
} from '../utils/richTextUtils';
import { EditableMetricDropdown } from './EditableMetricDropdown';
import {
  SHAPE_TOOL_IDS,
  CUSTOM_SHAPE_PRESETS,
  getCustomShapePreset,
  isAutoShapeName,
} from '../utils/shapeGeometry';
import { BLEND_MODE_GROUPS } from '../utils/layerEffectsCompositor';
import {
  MarqueeRectIcon,
  MarqueeEllipseIcon,
  LassoIcon,
  PolygonalLassoIcon,
  MagneticLassoIcon,
  MagicWandIcon,
  ObjectSelectionIcon,
} from './LeftToolPanel';
import { SearchableFontSelect } from './SearchableFontSelect';
import { InputLanguageSelect } from './InputLanguageSelect';
import styles from './ContextualToolbar.module.css';

const SHAPE_PALETTE_ITEMS = [
  { id: 'rect', label: 'Rectangle', icon: Square },
  { id: 'rounded-rect', label: 'Rounded Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'triangle', label: 'Triangle', icon: Triangle },
  { id: 'polygon', label: 'Polygon', icon: Hexagon },
  { id: 'star', label: 'Star', icon: Star },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: ArrowRight },
  { id: 'custom-shape', label: 'Custom Shape', icon: Heart },
];

const SHAPE_OPTIONS = [
  { id: 'rect', label: 'Rectangle' },
  { id: 'rounded-rect', label: 'Rounded Rectangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'polygon', label: 'Polygon' },
  { id: 'star', label: 'Star' },
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'custom-shape', label: 'Custom Shape' },
];



const CROP_RATIOS = [
  { id: 'free', label: 'Free' },
  { id: 'original', label: 'Original Ratio' },
  { id: '1:1', label: '1:1' },
  { id: '4:3', label: '4:3' },
  { id: '3:2', label: '3:2' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: 'custom', label: 'Custom' },
];

const FONT_FAMILIES = [
  'Poppins',
  'Inter',
  'Roboto',
  'Montserrat',
  'Arial',
  'Georgia',
  'Times New Roman',
  'Courier New',
];

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120, 144];

const STROKE_WIDTH_OPTIONS = [
  { value: 0, label: '0 px' },
  { value: 1, label: '1 px' },
  { value: 2, label: '2 px' },
  { value: 3, label: '3 px' },
  { value: 4, label: '4 px' },
  { value: 5, label: '5 px' },
  { value: 8, label: '8 px' },
  { value: 10, label: '10 px' },
];

const OPACITY_OPTIONS = [100, 90, 80, 75, 50, 25, 10];

export const TEXT_SAMPLE_PRESETS = [
  {
    id: 'h1',
    label: 'Heading 1',
    fontSize: 48,
    fontWeight: 'bold',
    lineHeight: 1.2,
    letterSpacing: -1,
    align: 'left',
    sampleText: 'Lorem Ipsum Dolor Sit Amet',
    autoWidth: true,
  },
  {
    id: 'h2',
    label: 'Heading 2',
    fontSize: 36,
    fontWeight: 'bold',
    lineHeight: 1.25,
    letterSpacing: -0.5,
    align: 'left',
    sampleText: 'Lorem Ipsum Dolor Sit Amet',
    autoWidth: true,
  },
  {
    id: 'h3',
    label: 'Heading 3',
    fontSize: 28,
    fontWeight: '600',
    lineHeight: 1.3,
    letterSpacing: 0,
    align: 'left',
    sampleText: 'Lorem Ipsum Dolor Sit Amet',
    autoWidth: true,
  },
  {
    id: 'h4',
    label: 'Heading 4',
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 1.35,
    letterSpacing: 0,
    align: 'left',
    sampleText: 'Lorem Ipsum Dolor Sit Amet',
    autoWidth: true,
  },
  {
    id: 'paragraph',
    label: 'Paragraph',
    fontSize: 16,
    fontWeight: 'normal',
    lineHeight: 1.5,
    letterSpacing: 0,
    align: 'left',
    sampleText:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.',
    autoWidth: false,
  },
  {
    id: 'small-paragraph',
    label: 'Small Paragraph',
    fontSize: 13,
    fontWeight: 'normal',
    lineHeight: 1.4,
    letterSpacing: 0,
    align: 'left',
    sampleText:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
    autoWidth: false,
  },
];

  export function ContextualToolbar({
  activeTool = 'move',
  onSelectTool,
  objectRemovalState = null,
  onObjectRemovalToolChange,
  onObjectRemovalBrushSizeChange,
  onObjectRemovalUndo,
  onObjectRemovalRedo,
  onObjectRemovalClear,
  onObjectRemovalCancel,
  onObjectRemovalExecute,
  selectedLayer,
  selectedLayerIds = [],
  onUpdateLayer,
  currentWidth = 800,
  currentHeight = 600,
  zoom = 1,
  // Select / Move props
  selectionMode = 'layer',
  onSelectionModeChange,
  lockAspectRatio = false,
  onToggleLockAspect,
  onAlignLayers,
  onDistributeLayers,
  canCombineShapes = false,
  onShapeBooleanOp,
  onMergeLayers,
  onDeleteSelectedLayers,
  marqueeSelectionMode = 'intersect',
  onMarqueeSelectionModeChange,
  // Selection Tools props
  activeSelection = null,
  selectionFeather = 0,
  onSelectionFeatherChange,
  selectionTolerance = 32,
  onSelectionToleranceChange,
  selectionOpMode = 'replace',
  onSelectionOpModeChange,
  marqueeStyle = 'normal',
  onMarqueeStyleChange,
  marqueeFixedW = 100,
  onMarqueeFixedWChange,
  marqueeFixedH = 100,
  onMarqueeFixedHChange,
  wandContiguous = true,
  onWandContiguousChange,
  wandSampleAllLayers = true,
  onWandSampleAllLayersChange,
  magneticWidth = 12,
  onMagneticWidthChange,
  magneticContrast = 10,
  onMagneticContrastChange,
  magneticFrequency = 30,
  onMagneticFrequencyChange,
  onDeselect,
  onInvertSelection,
  onSelectAll,
  onDeleteSelectedPixels,
  onConvertSelectionToMask,
  // Pen Tool props
  penPath = null,
  penFillColor = '#ffffff',
  onPenFillColorChange,
  penStrokeColor = '#ffffff',
  onPenStrokeColorChange,
  penStrokeWidth = 2,
  onPenStrokeWidthChange,
  onMakeSelectionFromPen,
  onMakeShapeFromPen,
  onMakeMaskFromPen,
  onStrokePenPath,
  onFillPenPath,
  onClearPenPath,
  // Patch Tool props
  patchMode = 'source',
  onPatchModeChange,
  onOpenWarpText,
  onOpenTextStyles,
  onOpenFontSettings,
  isFontSettingsOpen = false,
  onOpenPreferences,
  textSelection = null,
  onUpdateTextFormatting,
  patchFeather = 4,
  onPatchFeatherChange,
  hasPatchSelection = false,
  patchStatusMsg = '',
  onApplyPatch,
  onCancelPatch,
  // Free Transform props
  activeTransformMode = null,
  onCommitTransform,
  onCancelTransform,
  // Crop props
  cropPreset = 'free',
  onSelectCropPreset,
  cropBox = { x: 0, y: 0, width: 0, height: 0 },
  onCropBoxChange,
  cropAngle = 0,
  onCropAngleChange,
  cropOverlayMode = 'thirds',
  onCropOverlayModeChange,
  cropDeletePixels = true,
  onCropDeletePixelsChange,
  cropResolution = 72,
  onCropResolutionChange,
  cropStraightenActive = false,
  onToggleCropStraighten,
  onSwapCropOrientation,
  onClearCrop,
  customRatioW = 1,
  customRatioH = 1,
  onCustomRatioChange,
  onApplyCrop,
  onCancelCrop,
  // Perspective Crop props
  perspectiveShowGrid = true,
  onTogglePerspectiveGrid,
  onResetPerspectiveCrop,
  onApplyPerspectiveCrop,
  onCancelPerspectiveCrop,
  // Resize props
  resizeWidth = 800,
  resizeHeight = 600,
  onResizeWidthChange,
  onResizeHeightChange,
  onScalePreset,
  onApplyResize,
  onOpenResizeModal,
  // Rotate props
  rotateAngle = 0,
  onAngleChange,
  onFlipH,
  onFlipV,
  onResetRotation,
  onApplyRotate,
  // Canvas props
  canvasWidth = 800,
  canvasHeight = 600,
  onCanvasWidthChange,
  onCanvasHeightChange,
  canvasBgOption = 'transparent',
  onCanvasBgOptionChange,
  canvasCustomColor = '#ffffff',
  onCanvasCustomColorChange,
  onApplyCanvas,
  onOpenCanvasModal,
  // Text props
  textSettings = {
    fontFamily: 'Poppins',
    fontSize: 32,
    fontWeight: 'normal',
    fontStyle: 'normal',
    underline: false,
    color: '#000000',
    align: 'left',
    lineHeight: 1.2,
    letterSpacing: 0,
    bgColor: 'transparent',
    opacity: 100,
  },
  onUpdateTextSettings,
  onApplyTextPreset,
  inputLanguage = 'en',
  onInputLanguageChange,
  // Shapes props
  activeShapeType = 'rect',
  onSelectShapeType,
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
  foregroundColor = '#ffffff',
  onForegroundColorChange,
  backgroundColor = '#FFFFFF',
  onBackgroundColorChange,
  onSwapColors,
  // Brush, Pencil, Color Replacement & Eraser props
  brushSize = 36,
  onBrushSizeChange,
  brushHardness = 80,
  onBrushHardnessChange,
  brushOpacity = 100,
  onBrushOpacityChange,
  brushFlow = 100,
  onBrushFlowChange,
  brushBlendMode = 'normal',
  onBrushBlendModeChange,
  pencilSize = 10,
  onPencilSizeChange,
  pencilOpacity = 100,
  onPencilOpacityChange,
  pencilColor = '#000000',
  onPencilColorChange,
  pencilStrokeType = 'solid',
  onPencilStrokeTypeChange,
  pencilCustomDash = '',
  onPencilCustomDashChange,
  pencilSmoothing = 35,
  onPencilSmoothingChange,
  pencilPressure = true,
  onPencilPressureChange,
  colorReplaceSize = 30,
  onColorReplaceSizeChange,
  colorReplaceHardness = 80,
  onColorReplaceHardnessChange,
  colorReplaceTolerance = 32,
  onColorReplaceToleranceChange,
  colorReplaceOpacity = 100,
  onColorReplaceOpacityChange,
  colorReplaceSampling = 'continuous',
  onColorReplaceSamplingChange,
  colorReplaceLimits = 'contiguous',
  onColorReplaceLimitsChange,
  // Eyedropper props
  eyedropperSampleSize = 'point',
  onEyedropperSampleSizeChange,
  eyedropperSampleMode = 'all',
  onEyedropperSampleModeChange,
  // Spot Healing Brush props
  spotHealSize = 24,
  onSpotHealSizeChange,
  spotHealHardness = 80,
  onSpotHealHardnessChange,
  spotHealMode = 'content-aware',
  onSpotHealModeChange,
  spotHealSampleAllLayers = false,
  onSpotHealSampleAllLayersChange,
  spotHealSpacing = 25,
  onSpotHealSpacingChange,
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
  // Gradient Tool props
  gradientState = {
    presetId: 'purple-pink',
    stops: [
      { id: 'stop-0', offset: 0, color: '#ffffff' },
      { id: 'stop-1', offset: 1, color: '#ec4899' },
    ],
    type: 'linear',
    angle: 90,
    reverse: false,
    dither: true,
    transparency: true,
    opacity: 100,
  },
  onGradientChange,
  onToggleGradientEditor,
  isGradientEditorOpen = false,
  // Paint Bucket (fill) props
  fillTolerance = 32,
  onFillToleranceChange,
  fillContiguous = true,
  onFillContiguousChange,
  fillAntiAlias = true,
  onFillAntiAliasChange,
  fillSampleAllLayers = false,
  onFillSampleAllLayersChange,
  fillOpacity = 100,
  onFillOpacityChange,
  // Text commit / cancel (Photoshop style)
  onCommitText,
  onCancelText,
}) {
  const fillColorRef = useRef(null);
  const bucketColorRef = useRef(null);
  const strokeColorRef = useRef(null);
  const shapeFillColorRef = useRef(null);
  const shapeStrokeColorRef = useRef(null);
  const penFillColorRef = useRef(null);
  const penStrokeColorRef = useRef(null);
  const textColorRef = useRef(null);
  const textStrokeColorRef = useRef(null);
  const textBgColorRef = useRef(null);
  const brushColorRef = useRef(null);
  const pencilColorRef = useRef(null);
  const canvasColorRef = useRef(null);
  const fgInputRef = useRef(null);
  const bgInputRef = useRef(null);

  // Classify active selection and layer types
  const [keepShapeOriginals, setKeepShapeOriginals] = useState(false);
  const isMultiSelected = selectedLayerIds && selectedLayerIds.length > 1;
  const isShapeLayer = Boolean(selectedLayer && selectedLayer.type === 'shape');
  const isTextLayer = Boolean(selectedLayer && selectedLayer.type === 'text');
  const isImageLayer = Boolean(
    selectedLayer &&
    (selectedLayer.type === 'image' ||
      selectedLayer.type === 'raster' ||
      selectedLayer.type === 'blank' ||
      selectedLayer.id === 'background')
  );

  const isShapeTool =
    activeTool === 'shapes' || SHAPE_TOOL_IDS.includes(activeTool);

  const isSelectionTool = [
    'marquee-rect',
    'marquee-ellipse',
    'lasso',
    'polygonal-lasso',
    'magnetic-lasso',
    'magic-wand',
    'object-selection',
  ].includes(activeTool);

  const penPointsCount = penPath?.points?.length || 0;
  const isPenPathClosed = penPath?.closed || false;

  // Compute effective view according to priority waterfall:
  // Modal Tools -> Text Tool Active -> Multi-Layer Selection -> Shape Layer -> Text Layer -> Image Layer -> Shape Create -> Select Default
  let effectiveView = 'select-empty';
  if (objectRemovalState?.active) effectiveView = 'object-removal';
  else if (activeTransformMode) effectiveView = 'transform';
  else if (activeTool === 'crop') effectiveView = 'crop';
  else if (activeTool === 'perspective-crop') effectiveView = 'perspective-crop';
  else if (activeTool === 'resize') effectiveView = 'resize';
  else if (activeTool === 'rotate') effectiveView = 'rotate';
  else if (activeTool === 'canvas') effectiveView = 'canvas';
  else if (['smooth-arc', 'pencil', 'pencil-solid-line', 'pencil-dotted-line', 'pencil-dashed-line'].includes(activeTool)) effectiveView = 'pencil';
  else if (
    activeTool === 'brush' ||
    activeTool === 'eraser' ||
    activeTool === 'background-eraser'
  ) {
    effectiveView = 'brush-eraser';
  }
  else if (activeTool === 'magic-eraser') effectiveView = 'magic-eraser';
  else if (activeTool === 'smart-bg-remover') effectiveView = 'smart-bg-remover';
  else if (['pen', 'path-curve', 'freeform-pen', 'curvature-pen'].includes(activeTool)) effectiveView = 'pen';
  else if (activeTool === 'patch') effectiveView = 'patch';
  else if (activeTool === 'eyedropper') effectiveView = 'eyedropper';
  else if (activeTool === 'spot-healing') effectiveView = 'spot-healing';
  else if (activeTool === 'fill') effectiveView = 'fill';
  else if (activeTool === 'gradient') effectiveView = 'gradient';
  else if (isSelectionTool) effectiveView = 'selection';
  else if (
    ['text', 'text-vertical', 'text-mask-h'].includes(activeTool)
  )
    effectiveView = 'text';
  else if (isShapeTool) effectiveView = 'shape-create';
  else if (isMultiSelected) effectiveView = 'multi-layers';
  else if (isShapeLayer) effectiveView = 'shape';
  else if (isTextLayer) effectiveView = 'text';
  else if (isImageLayer) effectiveView = 'image';
  else effectiveView = 'select-empty';

  // Layer alignment handlers
  const handleAlign = (mode) => {
    if (selectedLayerIds && selectedLayerIds.length > 1 && onAlignLayers) {
      onAlignLayers(mode);
      return;
    }
    if (!selectedLayer || !onUpdateLayer) return;
    const lW = selectedLayer.width || 100;
    const lH = selectedLayer.height || 100;
    const cW = currentWidth || 800;
    const cH = currentHeight || 600;

    let newX = selectedLayer.x;
    let newY = selectedLayer.y;

    if (mode === 'left') newX = 0;
    else if (mode === 'center-h') newX = Math.round((cW - lW) / 2);
    else if (mode === 'right') newX = Math.round(cW - lW);
    else if (mode === 'top') newY = 0;
    else if (mode === 'middle-v') newY = Math.round((cH - lH) / 2);
    else if (mode === 'bottom') newY = Math.round(cH - lH);

    onUpdateLayer(selectedLayer.id, { x: newX, y: newY }, true);
  };

  const handleShapeTypeChange = (newType) => {
    if (!selectedLayer || selectedLayer.type !== 'shape') return;
    const shapeLabel = SHAPE_OPTIONS.find((s) => s.id === newType)?.label || 'Custom Shape';
    const nextPatch = {
      shapeType: newType,
    };
    if (isAutoShapeName(selectedLayer.name)) {
      nextPatch.name = shapeLabel;
    }
    if (newType === 'rect') {
      nextPatch.borderRadius = 0;
      nextPatch.cornerRadii = undefined;
    } else if (newType === 'rounded-rect') {
      nextPatch.borderRadius = selectedLayer.borderRadius ?? shapeToolOptions?.roundedRectRadius ?? 16;
    }
    if (newType === 'polygon') {
      nextPatch.sides = selectedLayer.sides ?? shapeToolOptions?.polygonSides ?? 6;
      nextPatch.cornerRadius = selectedLayer.cornerRadius ?? 0;
    } else if (newType === 'star') {
      nextPatch.starPoints = selectedLayer.starPoints ?? shapeToolOptions?.starPoints ?? 5;
      nextPatch.innerRadius = selectedLayer.innerRadius ?? shapeToolOptions?.starInnerRadius ?? 45;
    } else if (newType === 'custom-shape') {
      const preset = getCustomShapePreset(selectedLayer.customShapeId || shapeToolOptions?.customShapeId);
      nextPatch.customShapeId = preset.id;
      nextPatch.customPathTemplate = preset.pathTemplate;
      if (isAutoShapeName(selectedLayer.name)) {
        nextPatch.name = preset.label;
      }
    } else if (newType === 'arrow') {
      nextPatch.arrowStart = Boolean(selectedLayer.arrowStart);
      nextPatch.arrowEnd = selectedLayer.arrowEnd !== false;
      nextPatch.arrowHeadSize = selectedLayer.arrowHeadSize || 16;
    }
    onUpdateLayer?.(selectedLayer.id, nextPatch, true);
  };

  const currentText = isTextLayer ? selectedLayer : textSettings;
  const currentCharStyle =
    isTextLayer && textSelection && textSelection.start !== textSelection.end
      ? { ...currentText, ...getStyleAtRange(selectedLayer, textSelection.start, textSelection.end) }
      : currentText;

  const currentParaStyle = (() => {
    if (!isTextLayer) return currentText;
    const stylesList = getEffectiveParagraphStyles(selectedLayer);
    const selStart = textSelection?.start ?? 0;
    const selEnd = textSelection?.end ?? selStart;
    const indices = getSelectedParagraphIndices(selectedLayer.text || '', selStart, selEnd);
    const firstIdx = indices[0] ?? 0;
    return { ...currentText, ...(stylesList[firstIdx] || {}) };
  })();

  const handleTextUpdate = (changes) => {
    if (isTextLayer && onUpdateTextFormatting) {
      onUpdateTextFormatting(changes);
    } else if (isTextLayer && onUpdateLayer) {
      onUpdateLayer(selectedLayer.id, changes, true);
    } else if (onUpdateTextSettings) {
      onUpdateTextSettings((prev) => ({ ...prev, ...changes }));
    }
  };

  const handleTextPresetSelect = (presetId) => {
    const preset = TEXT_SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    if (isTextLayer && onUpdateLayer) {
      const measuredW = preset.autoWidth
        ? Math.min(currentWidth - 40, Math.round(preset.sampleText.length * preset.fontSize * 0.65) + 30)
        : Math.min(currentWidth - 40, 480);
      onUpdateLayer(
        selectedLayer.id,
        {
          fontSize: preset.fontSize,
          fontWeight: preset.fontWeight,
          lineHeight: preset.lineHeight,
          letterSpacing: preset.letterSpacing,
          align: preset.align,
          text: preset.sampleText,
          autoWidth: preset.autoWidth,
          width: measuredW,
        },
        true
      );
    } else if (onApplyTextPreset) {
      onApplyTextPreset(preset);
    }
  };

  return (
    <div
      className={`${styles.contextualToolbarWrapper} ${effectiveView === 'text' ? styles.contextualToolbarWrapperText : ''
        }`}
      data-testid="contextual-toolbar"
      role="toolbar"
      aria-label="Tool options toolbar"
    >
      <div
        className={`${styles.contextualScrollArea} ${effectiveView === 'text' ? styles.contextualScrollAreaText : ''
          }`}
      >
        {/* Selection Mode (Select Layer / Select Group) for Move Tool */}
        {(activeTool === 'move' || !activeTool) && effectiveView !== 'transform' && effectiveView !== 'object-removal' && (
          <>
            <div className={styles.inputFieldGroup} title="Canvas Click Selection Mode">
              {/* <span className={styles.inputLabel}>Selection Mode:</span> */}
              <select
                value={selectionMode}
                onChange={(e) => onSelectionModeChange?.(e.target.value)}
                className={styles.selectInput}
                data-testid="select-selection-mode"
                aria-label="Selection Mode"
              >
                <option value="layer">Select Layer</option>
                <option value="group">Select Group</option>
              </select>
            </div>
            <div className={styles.divider} />
          </>
        )}

        {/* ===================================================================
            0a. OBJECT REMOVAL MASK SELECTION MODE (Phase 2)
            =================================================================== */}
        {effectiveView === 'object-removal' && (
          <div
            data-testid="object-removal-toolbar"
            style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap' }}
          >
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Eraser size={13} className={styles.toolBadgeIcon} />
              <span>Object Removal</span>
            </div>

            <div className={styles.divider} />

            <button
              type="button"
              className={styles.actionBtnCancel}
              style={
                objectRemovalState?.tool === 'brush'
                  ? { background: 'rgba(124, 58, 237, 0.16)', borderColor: 'rgba(124, 58, 237, 0.5)', color: 'var(--ed-text-primary, #0f172a)' }
                  : undefined
              }
              disabled={Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalToolChange?.('brush')}
              data-testid="object-removal-brush-btn"
              title="Brush (Paint Mask)"
            >
              <Paintbrush size={13} />
              <span>Brush</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              style={
                objectRemovalState?.tool === 'eraser'
                  ? { background: 'rgba(124, 58, 237, 0.16)', borderColor: 'rgba(124, 58, 237, 0.5)', color: 'var(--ed-text-primary, #0f172a)' }
                  : undefined
              }
              disabled={Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalToolChange?.('eraser')}
              data-testid="object-removal-eraser-btn"
              title="Eraser (Remove Mask)"
            >
              <Eraser size={13} />
              <span>Eraser</span>
            </button>

            <div className={styles.divider} />

            <div className={styles.objectRemovalSizeGroup} title="Mask Brush Size">
              <span className={styles.objectRemovalSizeLabel}>Size</span>
              <input
                type="range"
                min="4"
                max="120"
                disabled={Boolean(objectRemovalState?.isProcessing)}
                value={objectRemovalState?.brushSize ?? 32}
                onChange={(e) => onObjectRemovalBrushSizeChange?.(Number(e.target.value))}
                className={styles.objectRemovalSlider}
                style={{
                  '--slider-pct': `${Math.round((((objectRemovalState?.brushSize ?? 32) - 4) / (120 - 4)) * 100)}%`,
                }}
                data-testid="object-removal-size-slider"
                aria-label="Object Removal Brush Size"
              />
              <span className={styles.objectRemovalSizeValue} data-testid="object-removal-size-value">
                {objectRemovalState?.brushSize ?? 32} px
              </span>
            </div>

            <div className={styles.divider} />

            <button
              type="button"
              className={styles.actionBtnCancel}
              disabled={!objectRemovalState?.canUndo || Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalUndo?.()}
              data-testid="object-removal-undo-btn"
              title="Undo Mask Stroke"
            >
              <Undo2 size={13} />
              <span>Undo</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              disabled={!objectRemovalState?.canRedo || Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalRedo?.()}
              data-testid="object-removal-redo-btn"
              title="Redo Mask Stroke"
            >
              <Redo2 size={13} />
              <span>Redo</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              disabled={!objectRemovalState?.hasMask || Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalClear?.()}
              data-testid="object-removal-clear-btn"
              title="Clear Selection"
            >
              <Trash2 size={13} />
              <span>Clear Selection</span>
            </button>

            <div className={styles.divider} />

            <button
              type="button"
              className={styles.objectRemovalPrimaryBtn}
              disabled={!objectRemovalState?.hasMask || Boolean(objectRemovalState?.isProcessing)}
              onClick={() => onObjectRemovalExecute?.()}
              data-testid="object-removal-execute-btn"
              title="Remove Selected Object"
            >
              <Sparkles size={13} />
              <span>{objectRemovalState?.isProcessing ? 'Removing…' : 'Remove Object'}</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={() => onObjectRemovalCancel?.()}
              data-testid="object-removal-cancel-btn"
              title="Exit Object Removal Mode"
            >
              <X size={13} />
              <span>Cancel</span>
            </button>
          </div>
        )}

        {/* ===================================================================
            0. FREE TRANSFORM MODE (Ctrl + T)
            =================================================================== */}
        {effectiveView === 'transform' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Maximize2 size={13} className={styles.toolBadgeIcon} />
              <span>Free Transform</span>
            </div>

            <div className={styles.divider} />

            {/* Position X & Y */}
            <div className={styles.inputFieldGroup} title="Horizontal Position (X)">
              <span className={styles.inputLabel}>X:</span>
              <input
                type="number"
                className={styles.textInput}
                value={Math.round(selectedLayer?.x ?? 0)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && onUpdateLayer && selectedLayer) {
                    onUpdateLayer(selectedLayer.id, { x: val }, false);
                  }
                }}
                data-testid="input-transform-x"
                style={{ width: 44 }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            <div className={styles.inputFieldGroup} title="Vertical Position (Y)">
              <span className={styles.inputLabel}>Y:</span>
              <input
                type="number"
                className={styles.textInput}
                value={Math.round(selectedLayer?.y ?? 0)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && onUpdateLayer && selectedLayer) {
                    onUpdateLayer(selectedLayer.id, { y: val }, false);
                  }
                }}
                data-testid="input-transform-y"
                style={{ width: 44 }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            <div className={styles.divider} />

            {/* Dimensions W & H */}
            <div className={styles.inputFieldGroup} title="Width (W)">
              <span className={styles.inputLabel}>W:</span>
              <input
                type="number"
                className={styles.textInput}
                value={Math.round(selectedLayer?.width ?? 100)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val > 0 && onUpdateLayer && selectedLayer) {
                    const updates = { width: val };
                    if (lockAspectRatio && selectedLayer.width) {
                      updates.height = Math.round(val * (selectedLayer.height / selectedLayer.width));
                    }
                    onUpdateLayer(selectedLayer.id, updates, false);
                  }
                }}
                data-testid="input-transform-w"
                style={{ width: 44 }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            {/* Aspect Ratio Lock Toggle */}
            <button
              type="button"
              className={`${styles.iconBtn} ${lockAspectRatio ? styles.iconBtnActive : ''}`}
              onClick={onToggleLockAspect}
              title={lockAspectRatio ? 'Maintain Aspect Ratio (Locked)' : 'Unconstrained Aspect Ratio'}
              data-testid="btn-toggle-transform-aspect"
            >
              {lockAspectRatio ? <Link2 size={13} /> : <Link2Off size={13} />}
            </button>

            <div className={styles.inputFieldGroup} title="Height (H)">
              <span className={styles.inputLabel}>H:</span>
              <input
                type="number"
                className={styles.textInput}
                value={Math.round(selectedLayer?.height ?? 100)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val > 0 && onUpdateLayer && selectedLayer) {
                    const updates = { height: val };
                    if (lockAspectRatio && selectedLayer.height) {
                      updates.width = Math.round(val * (selectedLayer.width / selectedLayer.height));
                    }
                    onUpdateLayer(selectedLayer.id, updates, false);
                  }
                }}
                data-testid="input-transform-h"
                style={{ width: 44 }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            <div className={styles.divider} />

            {/* Rotation Angle */}
            <div className={styles.inputFieldGroup} title="Rotation Angle">
              <span className={styles.inputLabel}>∠</span>
              <input
                type="number"
                className={styles.textInput}
                value={Math.round(selectedLayer?.rotation || 0)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && onUpdateLayer && selectedLayer) {
                    onUpdateLayer(selectedLayer.id, { rotation: ((val % 360) + 360) % 360 }, false);
                  }
                }}
                data-testid="input-transform-angle"
                style={{ width: 38 }}
              />
              <span className={styles.inputSuffix}>°</span>
            </div>

            <div className={styles.divider} />

            {/* Apply & Cancel Buttons */}
            <button
              type="button"
              className={styles.actionBtnSuccess}
              onClick={onCommitTransform}
              title="Apply Transformation (Enter)"
              data-testid="btn-apply-transform"
            >
              <Check size={12} />
              <span>Apply</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onCancelTransform}
              title="Cancel Transformation (Escape)"
              data-testid="btn-cancel-transform"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </>
        )}

        {/* ===================================================================
            1. MULTI-LAYER SELECTION MODE
            =================================================================== */}
        {effectiveView === 'multi-layers' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <MousePointer size={13} className={styles.toolBadgeIcon} />
              <span>Select</span>
            </div>

            <div className={styles.inputFieldGroup} title="Multiple layers selected">
              <span className={styles.inputLabel} data-testid="contextual-selected-count">
                {new Set(selectedLayerIds).size} layers
              </span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.btnGroup} title="Align Selected Layers">
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('left')}
                title="Align Left"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('center-h')}
                title="Align Center Horizontal"
              >
                <AlignCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('right')}
                title="Align Right"
              >
                <AlignRight size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('top')}
                title="Align Top"
              >
                <AlignVerticalJustifyStart size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('middle-v')}
                title="Align Middle Vertical"
              >
                <AlignVerticalJustifyCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('bottom')}
                title="Align Bottom"
              >
                <AlignVerticalJustifyEnd size={13} />
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {onDistributeLayers && (
              <div className={styles.btnGroup} title="Distribute Selected Layers">
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => onDistributeLayers('horizontal')}
                  title="Distribute Horizontally"
                >
                  <ArrowLeftRight size={13} />
                </button>
              </div>
            )}

            <div className={styles.vDivider} aria-hidden="true" />

            {canCombineShapes && onShapeBooleanOp && (
              <>
                <div className={styles.btnGroup} title="Vector Shape Combine & Pathfinder Operations" data-testid="shape-boolean-toolbar">
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('unite', keepShapeOriginals)}
                    title="Unite / Combine Shapes"
                    data-testid="shape-op-unite"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M2 2h7v3h5v9H5v-3H2V2z" fill="currentColor" opacity="0.9" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('subtract', keepShapeOriginals)}
                    title="Subtract Front Shape"
                    data-testid="shape-op-subtract"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M2 2h8v3H5v5H2V2z" fill="currentColor" opacity="0.9" />
                      <rect x="6" y="6" width="8" height="8" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 1.5" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('intersect', keepShapeOriginals)}
                    title="Intersect Shape Areas"
                    data-testid="shape-op-intersect"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <rect x="2" y="2" width="8" height="8" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
                      <rect x="6" y="6" width="8" height="8" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
                      <rect x="6" y="6" width="4" height="4" fill="currentColor" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('exclude', keepShapeOriginals)}
                    title="Exclude Overlapping Shapes"
                    data-testid="shape-op-exclude"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path fillRule="evenodd" clipRule="evenodd" d="M2 2h8v4h4v8H6v-4H2V2zm4 4v4h4V6H6z" fill="currentColor" opacity="0.9" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('divide', keepShapeOriginals)}
                    title="Divide Shapes at Intersections"
                    data-testid="shape-op-divide"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <rect x="2" y="2" width="8" height="8" stroke="currentColor" strokeWidth="1.2" />
                      <rect x="6" y="6" width="8" height="8" stroke="currentColor" strokeWidth="1.2" />
                      <path d="M6 6h4v4H6z" fill="currentColor" opacity="0.45" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onShapeBooleanOp('trim', keepShapeOriginals)}
                    title="Trim Overlapping Regions"
                    data-testid="shape-op-trim"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M2 2h8v4H6v4H2V2z" fill="currentColor" opacity="0.55" />
                      <rect x="6" y="6" width="8" height="8" fill="currentColor" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`${styles.iconBtn} ${keepShapeOriginals ? styles.iconBtnActive : ''}`}
                    onClick={() => setKeepShapeOriginals((v) => !v)}
                    title={keepShapeOriginals ? 'Keep Original Shapes: ON' : 'Keep Original Shapes: OFF (Click to preserve source shapes)'}
                    aria-pressed={keepShapeOriginals}
                    data-testid="shape-op-keep-originals"
                  >
                    <Layers size={12} />
                  </button>
                </div>

                <div className={styles.vDivider} aria-hidden="true" />
              </>
            )}

            {onMergeLayers && (
              <button
                type="button"
                className={styles.presetBtn}
                onClick={onMergeLayers}
                title="Merge Selected Layers into Single Raster Layer"
              >
                <Layers size={12} />
                <span>Merge</span>
              </button>
            )}

            {onDeleteSelectedLayers && (
              <button
                type="button"
                className={styles.actionBtnCancel}
                onClick={onDeleteSelectedLayers}
                title="Delete Selected Layers"
              >
                <Trash2 size={12} />
                <span>Delete</span>
              </button>
            )}
          </>
        )}

        {/* ===================================================================
            2. AUTOMATIC SHAPE PROPERTIES (When a shape layer is selected)
            =================================================================== */}
        {effectiveView === 'shape' && selectedLayer && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <LayoutGrid size={13} className={styles.toolBadgeIcon} />
              <span>Shape</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Fill Color (hidden for stroke-only Line / Arrow) */}
            {selectedLayer.shapeType !== 'line' && selectedLayer.shapeType !== 'arrow' && (
              <>
                <div
                  className={styles.colorPickerWrap}
                  onClick={() => shapeFillColorRef.current?.click()}
                  title="Shape Fill Color"
                  data-testid="shape-fill-color"
                >
                  <span className={styles.inputLabel}>Fill:</span>
                  <div
                    className={styles.colorSwatchSquare}
                    style={{
                      backgroundColor:
                        selectedLayer.fillColor === 'transparent' ? 'transparent' : selectedLayer.fillColor || '#ffffff',
                      backgroundImage:
                        selectedLayer.fillColor === 'transparent'
                          ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                          : undefined,
                      backgroundSize: '6px 6px',
                    }}
                  />
                  <span className={styles.colorHexText}>
                    {selectedLayer.fillColor === 'transparent' ? 'None' : selectedLayer.fillColor || '#ffffff'}
                  </span>
                  <input
                    ref={shapeFillColorRef}
                    type="color"
                    value={
                      selectedLayer.fillColor === 'transparent' ? '#ffffff' : selectedLayer.fillColor || '#ffffff'
                    }
                    onChange={(e) => onUpdateLayer?.(selectedLayer.id, { fillColor: e.target.value }, true)}
                    className={styles.hiddenColorInput}
                  />
                </div>

                {/* Transparent Fill Toggle */}
                <button
                  type="button"
                  className={`${styles.iconBtn} ${selectedLayer.fillColor === 'transparent' ? styles.iconBtnActive : ''}`}
                  onClick={() =>
                    onUpdateLayer?.(
                      selectedLayer.id,
                      { fillColor: selectedLayer.fillColor === 'transparent' ? (foregroundColor || '#ffffff') : 'transparent' },
                      true
                    )
                  }
                  title={selectedLayer.fillColor === 'transparent' ? 'Enable Color Fill' : 'Set Transparent Fill (No Fill)'}
                  aria-label="Toggle Transparent Fill"
                >
                  <X size={12} />
                </button>
              </>
            )}

            {/* Stroke Color */}
            <div
              className={styles.colorPickerWrap}
              onClick={() => shapeStrokeColorRef.current?.click()}
              title="Shape Stroke Color"
              data-testid="shape-stroke-color"
            >
              <span className={styles.inputLabel}>Stroke:</span>
              <div
                className={styles.colorSwatchSquare}
                style={{ backgroundColor: selectedLayer.strokeColor || '#000000' }}
              />
              <input
                ref={shapeStrokeColorRef}
                type="color"
                value={selectedLayer.strokeColor || '#000000'}
                onChange={(e) => onUpdateLayer?.(selectedLayer.id, { strokeColor: e.target.value }, true)}
                className={styles.hiddenColorInput}
              />
            </div>

            {/* Stroke Width */}
            <div className={styles.inputFieldGroup} title="Stroke Width (0-500 px)">
              <input
                type="number"
                min="0"
                max="500"
                step="0.5"
                value={selectedLayer.strokeWidth ?? 0}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(500, parseFloat(e.target.value) || 0));
                  onUpdateLayer?.(selectedLayer.id, { strokeWidth: val }, true);
                }}
                className={styles.textInput}
                style={{ width: '46px' }}
                data-testid="input-shape-stroke-width"
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            {/* Stroke Type (Visual Preview + Custom Preset +) */}
            <StrokeStyleDropdown
              value={selectedLayer.strokeType || 'solid'}
              customDash={selectedLayer.strokeCustomDash || ''}
              testIdPrefix="toolbar-shape"
              onChange={(patch) => onUpdateLayer?.(selectedLayer.id, patch, true)}
            />

            {/* Polygon Controls */}
            {selectedLayer.shapeType === 'polygon' && (
              <>
                <div className={styles.inputFieldGroup} title="Polygon Sides (3-24)">
                  <span className={styles.inputLabel}>Sides:</span>
                  <input
                    type="number"
                    min="3"
                    max="24"
                    value={selectedLayer.sides ?? selectedLayer.polygonSides ?? 6}
                    onChange={(e) =>
                      onUpdateLayer?.(
                        selectedLayer.id,
                        { sides: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 3)) },
                        true
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="selected-polygon-sides"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Polygon Corner Smoothness">
                  <span className={styles.inputLabel}>Corner:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={selectedLayer.cornerRadius ?? 0}
                    onChange={(e) =>
                      onUpdateLayer?.(
                        selectedLayer.id,
                        { cornerRadius: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)) },
                        true
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="selected-polygon-corner"
                  />
                </div>
              </>
            )}

            {/* Star Controls */}
            {selectedLayer.shapeType === 'star' && (
              <>
                <div className={styles.inputFieldGroup} title="Star Points (3-24)">
                  <span className={styles.inputLabel}>Points:</span>
                  <input
                    type="number"
                    min="3"
                    max="24"
                    value={selectedLayer.starPoints ?? 5}
                    onChange={(e) =>
                      onUpdateLayer?.(
                        selectedLayer.id,
                        { starPoints: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 5)) },
                        true
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="selected-star-points"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Inner Radius Percentage">
                  <span className={styles.inputLabel}>Inner:</span>
                  <input
                    type="number"
                    min="10"
                    max="90"
                    value={selectedLayer.innerRadius ?? 45}
                    onChange={(e) =>
                      onUpdateLayer?.(
                        selectedLayer.id,
                        { innerRadius: Math.max(10, Math.min(90, parseInt(e.target.value, 10) || 45)) },
                        true
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="selected-star-inner"
                  />
                  <span className={styles.inputSuffix}>%</span>
                </div>
              </>
            )}

            {/* Line / Arrow Direction Controls */}
            {(selectedLayer.shapeType === 'line' || selectedLayer.shapeType === 'arrow') && (
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => {
                  const x1 = selectedLayer.lineX1 ?? 0;
                  const y1 = selectedLayer.lineY1 ?? 0.5;
                  const x2 = selectedLayer.lineX2 ?? 1;
                  const y2 = selectedLayer.lineY2 ?? 0.5;
                  onUpdateLayer?.(
                    selectedLayer.id,
                    { lineX1: x2, lineY1: y2, lineX2: x1, lineY2: y1 },
                    true
                  );
                }}
                title="Flip Line/Arrow Direction"
                data-testid="btn-flip-line-direction"
              >
                <ArrowRightLeft size={13} />
              </button>
            )}

            {selectedLayer.shapeType === 'arrow' && (
              <>
                <div className={styles.btnGroup}>
                  <button
                    type="button"
                    className={`${styles.textActionBtn} ${selectedLayer.arrowStart ? styles.iconBtnActive : ''}`}
                    onClick={() =>
                      onUpdateLayer?.(selectedLayer.id, { arrowStart: !selectedLayer.arrowStart }, true)
                    }
                    title="Toggle Start Arrowhead"
                    data-testid="selected-arrow-start-toggle"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    className={`${styles.textActionBtn} ${selectedLayer.arrowEnd !== false ? styles.iconBtnActive : ''}`}
                    onClick={() =>
                      onUpdateLayer?.(selectedLayer.id, { arrowEnd: selectedLayer.arrowEnd === false }, true)
                    }
                    title="Toggle End Arrowhead"
                    data-testid="selected-arrow-end-toggle"
                  >
                    End
                  </button>
                </div>
                <div className={styles.inputFieldGroup} title="Arrowhead Size">
                  <span className={styles.inputLabel}>Head:</span>
                  <input
                    type="number"
                    min="6"
                    max="80"
                    value={selectedLayer.arrowHeadSize ?? 16}
                    onChange={(e) =>
                      onUpdateLayer?.(
                        selectedLayer.id,
                        { arrowHeadSize: Math.max(6, Math.min(80, parseInt(e.target.value, 10) || 16)) },
                        true
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="selected-arrow-head-size"
                  />
                </div>
              </>
            )}

            {/* Custom Shape Preset Switcher */}
            {selectedLayer.shapeType === 'custom-shape' && (
              <div className={styles.inputFieldGroup} title="Custom Vector Shape Preset">
                <span className={styles.inputLabel}>Vector:</span>
                <select
                  value={selectedLayer.customShapeId || 'heart'}
                  onChange={(e) => {
                    const preset = getCustomShapePreset(e.target.value);
                    onUpdateLayer?.(
                      selectedLayer.id,
                      {
                        customShapeId: preset.id,
                        customPathTemplate: preset.pathTemplate,
                        ...(isAutoShapeName(selectedLayer.name) ? { name: preset.label } : {}),
                      },
                      true
                    );
                  }}
                  className={styles.selectInsideGroup}
                  style={{ minWidth: '105px' }}
                  data-testid="selected-custom-shape-select"
                >
                  {CUSTOM_SHAPE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Corner Radius (only for Rounded Rectangle — normal Rectangles stay sharp 0px) */}
            {selectedLayer.shapeType === 'rounded-rect' && (
              <div className={styles.inputFieldGroup} title="Corner Radius (pixels)" data-testid="shape-corner-radius-wrap">
                <span className={styles.inputLabel}>Radius</span>
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={selectedLayer.borderRadius ?? 16}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0));
                    onUpdateLayer?.(
                      selectedLayer.id,
                      {
                        borderRadius: val,
                        cornerRadii: { tl: val, tr: val, br: val, bl: val },
                      },
                      true
                    );
                  }}
                  className={styles.textInput}
                  style={{ width: '42px' }}
                  data-testid="input-shape-corner-radius"
                />
                <span className={styles.inputSuffix}>px</span>
              </div>
            )}

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Opacity */}
            <div className={styles.inputFieldGroup} title="Shape Opacity">
              <span className={styles.inputLabel}>Opacity:</span>
              <select
                value={selectedLayer.opacity !== undefined ? selectedLayer.opacity : 100}
                onChange={(e) =>
                  onUpdateLayer?.(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
                }
                className={styles.selectInsideGroup}
                style={{ minWidth: '58px' }}
                data-testid="select-shape-opacity"
              >
                <option value={100}>100%</option>
                <option value={90}>90%</option>
                <option value={75}>75%</option>
                <option value={50}>50%</option>
                <option value={25}>25%</option>
                <option value={10}>10%</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Rotation Angle */}
            <div className={styles.inputFieldGroup} title="Shape Rotation">
              <span className={styles.inputLabel}>Rotate</span>
              <select
                value={selectedLayer.rotation || 0}
                onChange={(e) =>
                  onUpdateLayer?.(selectedLayer.id, { rotation: parseInt(e.target.value, 10) }, true)
                }
                className={styles.selectDropdown}
                style={{ border: 'none', padding: 0 }}
                data-testid="select-shape-rotation"
              >
                <option value={0}>0°</option>
                <option value={45}>45°</option>
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Alignment Buttons */}
            <div className={styles.btnGroup} title="Align Shape">
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('left')}
                title="Align Left"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('center-h')}
                title="Align Center Horizontal"
              >
                <AlignCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('right')}
                title="Align Right"
              >
                <AlignRight size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('top')}
                title="Align Top"
              >
                <AlignVerticalJustifyStart size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('middle-v')}
                title="Align Middle Vertical"
              >
                <AlignVerticalJustifyCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('bottom')}
                title="Align Bottom"
              >
                <AlignVerticalJustifyEnd size={13} />
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Lock Shape Layer */}
            <button
              type="button"
              className={`${styles.iconBtn} ${selectedLayer.locked ? styles.iconBtnActive : ''}`}
              onClick={() => onUpdateLayer?.(selectedLayer.id, { locked: !selectedLayer.locked }, true)}
              title={selectedLayer.locked ? 'Unlock Layer' : 'Lock Layer'}
              aria-label="Toggle Layer Lock"
              data-testid="btn-shape-lock"
            >
              {selectedLayer.locked ? <Lock size={13} /> : <Unlock size={13} />}
            </button>
          </>
        )}

        {/* ===================================================================
            3. TEXT TOOL & TEXT LAYER CONTEXTUAL CONTROLS (Premium Minimal UI)
            =================================================================== */}
        {effectiveView === 'text' && (
          <div
            className={styles.textToolbarPill}
            data-testid="premium-text-toolbar"
            role="group"
            aria-label="Text Formatting Toolbar"
          >
            {/* 1. Tool Indicator: T ⌵ */}
            <div
              className={styles.toolIndicator}
              title="Type Tool"
              data-testid="contextual-tool-badge"
              onClick={() => onSelectTool?.('text')}
            >
              <span className={styles.toolIndicatorLetter}>T</span>
              <ChevronDown size={11} className={styles.toolIndicatorChevron} aria-hidden="true" />
            </div>

            {/* 2. Font Family */}
            <div title="Font Family">
              <SearchableFontSelect
                value={currentCharStyle.fontFamily || 'Poppins'}
                onChange={(font) => handleTextUpdate({ fontFamily: font })}
                dataTestId="select-text-font-family"
              />
            </div>

            {/* 2b. Input Language (English / Hindi / Punjabi / …) */}
            <div title="Typing Input Language">
              <InputLanguageSelect
                value={inputLanguage}
                onChange={onInputLanguageChange}
                dataTestId="select-text-input-language"
              />
            </div>

            {/* 3. Font Size (Directly Editable + Mouse Wheel + Dropdown Presets) */}
            <EditableMetricDropdown
              value={currentCharStyle.fontSize === '' ? '' : (currentCharStyle.fontSize || 32)}
              options={FONT_SIZES}
              min={4}
              max={500}
              step={1}
              shiftStep={10}
              width={56}
              title="Font Size (px) — Type any number, scroll wheel, or ↑/↓ to adjust"
              ariaLabel="Font Size"
              dataTestId="input-text-font-size"
              selectTestId="select-text-font-size"
              onChange={(val) => handleTextUpdate({ fontSize: val })}
            />

            <div className={styles.pillDivider} aria-hidden="true" />

            {/* 4. Formatting: Bold, Italic, Underline */}
            <div className={styles.premiumBtnGroup} aria-label="Text Formatting">
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentCharStyle.fontWeight === 'bold' || currentCharStyle.fontWeight >= 700
                  ? styles.premiumToggleBtnActive
                  : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  handleTextUpdate({
                    fontWeight:
                      currentCharStyle.fontWeight === 'bold' || currentCharStyle.fontWeight >= 700
                        ? 'normal'
                        : 'bold',
                  })
                }
                title="Bold"
                aria-label="Bold"
                data-testid="btn-text-bold"
              >
                <span style={{ fontWeight: 700, fontSize: 13, lineHeight: 1 }}>B</span>
              </button>
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentCharStyle.fontStyle === 'italic' ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  handleTextUpdate({
                    fontStyle: currentCharStyle.fontStyle === 'italic' ? 'normal' : 'italic',
                  })
                }
                title="Italic"
                aria-label="Italic"
                data-testid="btn-text-italic"
              >
                <span style={{ fontStyle: 'italic', fontWeight: 600, fontSize: 13, fontFamily: 'serif', lineHeight: 1 }}>I</span>
              </button>
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentCharStyle.underline ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleTextUpdate({ underline: !currentCharStyle.underline })}
                title="Underline"
                aria-label="Underline"
                data-testid="btn-text-underline"
              >
                <span style={{ textDecoration: 'underline', fontWeight: 600, fontSize: 13, lineHeight: 1 }}>U</span>
              </button>
            </div>

            <div className={styles.pillDivider} aria-hidden="true" />

            {/* 5. Text Alignment: Left, Center, Right, Justify */}
            <div className={styles.premiumBtnGroup} aria-label="Text Alignment">
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${(currentParaStyle.align || 'left') === 'left' ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleTextUpdate({ align: 'left' })}
                title="Align Left"
                aria-label="Align Left"
                data-testid="btn-text-align-left"
              >
                <AlignLeft size={14} />
              </button>
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentParaStyle.align === 'center' ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleTextUpdate({ align: 'center' })}
                title="Align Center"
                aria-label="Align Center"
                data-testid="btn-text-align-center"
              >
                <AlignCenter size={14} />
              </button>
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentParaStyle.align === 'right' ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleTextUpdate({ align: 'right' })}
                title="Align Right"
                aria-label="Align Right"
                data-testid="btn-text-align-right"
              >
                <AlignRight size={14} />
              </button>
              <button
                type="button"
                className={`${styles.premiumToggleBtn} ${currentParaStyle.align === 'justify' ? styles.premiumToggleBtnActive : ''
                  }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleTextUpdate({ align: 'justify' })}
                title="Justify"
                aria-label="Justify"
                data-testid="btn-text-align-justify"
              >
                <AlignJustify size={14} />
              </button>
            </div>

            <div className={styles.pillDivider} aria-hidden="true" />

            {/* 6. Text Color: A + Swatch */}
            <div className={styles.premiumColorGroup} title="Text Color" data-testid="wrap-text-color">
              <span className={styles.textColorA}>A</span>
              <button
                type="button"
                className={styles.premiumColorSwatch}
                style={{ backgroundColor: currentCharStyle.color || '#000000' }}
                onClick={() => textColorRef.current?.click()}
                aria-label="Change text color"
              />
              <input
                ref={textColorRef}
                type="color"
                value={currentCharStyle.color || '#000000'}
                onChange={(e) => handleTextUpdate({ color: e.target.value })}
                className={styles.hiddenColorInput}
                data-testid="input-text-color"
              />
            </div>

            {onOpenPreferences && (
              <>
                <div className={styles.pillDivider} aria-hidden="true" />
                <button
                  type="button"
                  className={styles.premiumToggleBtn}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onOpenPreferences}
                  title="Type Tool Preferences..."
                  aria-label="Type Tool Preferences"
                  data-testid="btn-type-preferences"
                >
                  <Settings size={14} />
                </button>
              </>
            )}

            <div className={styles.pillDivider} aria-hidden="true" />

            {/* 7. Stroke: Label + Swatch + Editable Stroke Width */}
            <div className={styles.premiumStrokeGroup}>
              <span className={styles.premiumControlLabel}>Stroke</span>
              <button
                type="button"
                className={`${styles.premiumStrokeSwatch} ${(!currentCharStyle.strokeWidth || currentCharStyle.strokeWidth === 0) ? styles.strokeSwatchDisabled : ''
                  }`}
                style={{
                  backgroundColor:
                    (!currentCharStyle.strokeWidth || currentCharStyle.strokeWidth === 0)
                      ? '#ffffff'
                      : (currentCharStyle.strokeColor || '#000000'),
                }}
                onClick={() => {
                  if (!currentCharStyle.strokeWidth || currentCharStyle.strokeWidth === 0) {
                    handleTextUpdate({ strokeWidth: 1, strokeColor: currentCharStyle.strokeColor || '#000000' });
                  }
                  textStrokeColorRef.current?.click();
                }}
                title="Stroke Color"
                aria-label="Stroke Color"
                data-testid="wrap-text-stroke-color"
              >
                {(!currentCharStyle.strokeWidth || currentCharStyle.strokeWidth === 0) && (
                  <svg
                    className={styles.strokeSlashSvg}
                    viewBox="0 0 20 20"
                    width="20"
                    height="20"
                    aria-hidden="true"
                  >
                    <line x1="2" y1="2" x2="18" y2="18" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>
                )}
              </button>
              <input
                ref={textStrokeColorRef}
                type="color"
                value={currentCharStyle.strokeColor || '#000000'}
                onChange={(e) =>
                  handleTextUpdate({
                    strokeColor: e.target.value,
                    strokeWidth: currentCharStyle.strokeWidth || 1,
                  })
                }
                className={styles.hiddenColorInput}
                data-testid="input-text-stroke-color"
              />

              <EditableMetricDropdown
                value={currentCharStyle.strokeWidth ?? 0}
                options={STROKE_WIDTH_OPTIONS}
                min={0}
                max={100}
                step={0.5}
                shiftStep={5}
                suffix="px"
                width={66}
                title="Stroke Width (px) — Type any number, Enter to apply, 0 for none"
                ariaLabel="Stroke Width"
                dataTestId="input-text-stroke-width"
                selectTestId="select-text-stroke-width"
                onChange={(val) =>
                  handleTextUpdate({
                    strokeWidth: val,
                    strokeColor: currentCharStyle.strokeColor || '#000000',
                  })
                }
              />
            </div>

            <div className={styles.pillDivider} aria-hidden="true" />

            {/* 8. Opacity: Label + Select */}
            <div className={styles.premiumOpacityGroup}>
              <span className={styles.premiumControlLabel}>Opacity</span>
              <div className={styles.premiumSelectWrap} title="Opacity">
                <select
                  value={currentText.opacity !== undefined ? currentText.opacity : 100}
                  onChange={(e) => handleTextUpdate({ opacity: parseInt(e.target.value, 10) })}
                  className={styles.premiumSelect}
                  style={{ minWidth: '64px' }}
                  data-testid="select-text-opacity"
                >
                  {OPACITY_OPTIONS.map((op) => (
                    <option key={op} value={op}>
                      {op}%
                    </option>
                  ))}
                </select>
                <ChevronDown size={11} className={styles.premiumSelectChevron} aria-hidden="true" />
              </div>
            </div>

            {/* 9. Commit & Cancel Actions (Photoshop Style) */}
            {(onCommitText || onCancelText) && (
              <>
                <div className={styles.pillDivider} aria-hidden="true" />
                <div className={styles.premiumBtnGroup} aria-label="Commit or Cancel Text Editing">
                  {onCancelText && (
                    <button
                      type="button"
                      className={styles.actionBtnCancel}
                      onClick={onCancelText}
                      title="Cancel text editing (Esc)"
                      aria-label="Cancel text editing"
                      data-testid="btn-text-cancel"
                      style={{ height: '22px', padding: '0 6px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={12} />
                    </button>
                  )}
                  {onCommitText && (
                    <button
                      type="button"
                      className={styles.actionBtnSuccess}
                      onClick={onCommitText}
                      title="Commit text editing (Enter)"
                      aria-label="Commit text editing"
                      data-testid="btn-text-commit"
                      style={{ height: '22px', padding: '0 6px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Check size={12} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ===================================================================
            4. IMAGE / RASTER LAYER PROPERTIES (When an image layer is selected)
            =================================================================== */}
        {effectiveView === 'image' && selectedLayer && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <MousePointer size={13} className={styles.toolBadgeIcon} />
              <span>{selectedLayer.name || 'Image'}</span>
            </div>

            {/* Rotation Angle */}
            <div className={styles.inputFieldGroup} title="Layer Rotation">
              <span className={styles.inputLabel}>Rotate</span>
              <select
                value={selectedLayer.rotation || 0}
                onChange={(e) =>
                  onUpdateLayer?.(selectedLayer.id, { rotation: parseInt(e.target.value, 10) }, true)
                }
                className={styles.selectDropdown}
                style={{ border: 'none', padding: 0 }}
              >
                <option value={0}>0°</option>
                <option value={45}>45°</option>
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Alignment Buttons */}
            <div className={styles.btnGroup} title="Align Layer">
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('left')}
                title="Align Left"
              >
                <AlignLeft size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('center-h')}
                title="Align Center Horizontal"
              >
                <AlignCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('right')}
                title="Align Right"
              >
                <AlignRight size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('top')}
                title="Align Top"
              >
                <AlignVerticalJustifyStart size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('middle-v')}
                title="Align Middle Vertical"
              >
                <AlignVerticalJustifyCenter size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={() => handleAlign('bottom')}
                title="Align Bottom"
              >
                <AlignVerticalJustifyEnd size={13} />
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Opacity */}
            <div className={styles.inputFieldGroup} title="Layer Opacity">
              <span className={styles.inputLabel}>Opacity</span>
              <select
                value={selectedLayer.opacity !== undefined ? selectedLayer.opacity : 100}
                onChange={(e) =>
                  onUpdateLayer?.(selectedLayer.id, { opacity: parseInt(e.target.value, 10) }, true)
                }
                className={styles.selectInsideGroup}
                style={{ minWidth: '70px' }}
                data-testid="select-image-opacity"
              >
                <option value={100}>100%</option>
                <option value={90}>90%</option>
                <option value={75}>75%</option>
                <option value={50}>50%</option>
                <option value={25}>25%</option>
                <option value={10}>10%</option>
              </select>
            </div>

            {/* Blend Mode */}
            <div className={styles.inputFieldGroup} title="Layer Blend Mode">
              <span className={styles.inputLabel}>Blend</span>
              <select
                value={selectedLayer.blendMode || 'normal'}
                onChange={(e) =>
                  onUpdateLayer?.(selectedLayer.id, { blendMode: e.target.value }, true)
                }
                className={styles.selectInsideGroup}
                style={{ minWidth: '95px' }}
                data-testid="select-image-blend-mode"
              >
                {BLEND_MODE_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.modes.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Lock Button */}
            <button
              type="button"
              className={`${styles.iconBtn} ${selectedLayer.locked ? styles.iconBtnActive : ''}`}
              onClick={() => onUpdateLayer?.(selectedLayer.id, { locked: !selectedLayer.locked }, true)}
              title={selectedLayer.locked ? 'Unlock Layer' : 'Lock Layer'}
              aria-label="Toggle Layer Lock"
            >
              {selectedLayer.locked ? <Lock size={13} /> : <Unlock size={13} />}
            </button>
          </>
        )}

        {/* ===================================================================
            5. SHAPES CREATION PALETTE (When Shape tool is active)
            =================================================================== */}
        {effectiveView === 'shape-create' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <LayoutGrid size={13} className={styles.toolBadgeIcon} />
              <span>
                {SHAPE_PALETTE_ITEMS.find((s) => s.id === activeShapeType)?.label || 'Shape Tool'}
              </span>
            </div>

            {/* Shape Type Selector */}
            <div className={styles.btnGroup}>
              {SHAPE_PALETTE_ITEMS.map((item) => {
                const IconComponent = item.icon;
                const isSelected = activeShapeType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.iconBtn} ${isSelected ? styles.iconBtnActive : ''}`}
                    onClick={() => onSelectShapeType?.(item.id)}
                    title={item.label}
                    data-testid={`shape-option-${item.id}`}
                  >
                    <IconComponent size={13} />
                  </button>
                );
              })}
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Rounded Rectangle Options (independent from normal Rectangle 0px corners) */}
            {activeShapeType === 'rounded-rect' && (
              <div className={styles.inputFieldGroup} title="Rounded Rectangle Corner Radius (px)">
                <span className={styles.inputLabel}>Radius:</span>
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={shapeToolOptions.roundedRectRadius ?? 16}
                  onChange={(e) =>
                    onUpdateShapeToolOptions?.({
                      roundedRectRadius: Math.max(0, Math.min(200, parseInt(e.target.value, 10) || 0)),
                    })
                  }
                  className={styles.textInput}
                  style={{ width: '42px' }}
                  data-testid="create-rounded-rect-radius-input"
                />
                <span className={styles.inputSuffix}>px</span>
              </div>
            )}

            {/* Polygon Options */}
            {activeShapeType === 'polygon' && (
              <>
                <div className={styles.inputFieldGroup} title="Polygon Sides (3-24)">
                  <span className={styles.inputLabel}>Sides:</span>
                  <input
                    type="number"
                    min="3"
                    max="24"
                    value={shapeToolOptions.polygonSides ?? 6}
                    onChange={(e) =>
                      onUpdateShapeToolOptions?.({
                        polygonSides: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 3)),
                      })
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="polygon-sides-input"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Corner Smoothness (px)">
                  <span className={styles.inputLabel}>Corner:</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={shapeToolOptions.polygonCornerRadius ?? 0}
                    onChange={(e) =>
                      onUpdateShapeToolOptions?.({
                        polygonCornerRadius: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                      })
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="polygon-corner-input"
                  />
                </div>
              </>
            )}

            {/* Star Options */}
            {activeShapeType === 'star' && (
              <>
                <div className={styles.inputFieldGroup} title="Star Points (3-24)">
                  <span className={styles.inputLabel}>Points:</span>
                  <input
                    type="number"
                    min="3"
                    max="24"
                    value={shapeToolOptions.starPoints ?? 5}
                    onChange={(e) =>
                      onUpdateShapeToolOptions?.({
                        starPoints: Math.max(3, Math.min(24, parseInt(e.target.value, 10) || 5)),
                      })
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="star-points-input"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Inner Radius (%)">
                  <span className={styles.inputLabel}>Inner:</span>
                  <input
                    type="number"
                    min="10"
                    max="90"
                    value={shapeToolOptions.starInnerRadius ?? 45}
                    onChange={(e) =>
                      onUpdateShapeToolOptions?.({
                        starInnerRadius: Math.max(10, Math.min(90, parseInt(e.target.value, 10) || 45)),
                      })
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="star-inner-input"
                  />
                  <span className={styles.inputSuffix}>%</span>
                </div>
              </>
            )}

            {/* Arrow Options */}
            {activeShapeType === 'arrow' && (
              <>
                <div className={styles.btnGroup}>
                  <button
                    type="button"
                    className={`${styles.textActionBtn} ${shapeToolOptions.arrowStart ? styles.iconBtnActive : ''}`}
                    onClick={() =>
                      onUpdateShapeToolOptions?.({ arrowStart: !shapeToolOptions.arrowStart })
                    }
                    title="Start Arrowhead"
                    data-testid="arrow-start-toggle"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    className={`${styles.textActionBtn} ${shapeToolOptions.arrowEnd !== false ? styles.iconBtnActive : ''}`}
                    onClick={() =>
                      onUpdateShapeToolOptions?.({ arrowEnd: shapeToolOptions.arrowEnd === false })
                    }
                    title="End Arrowhead"
                    data-testid="arrow-end-toggle"
                  >
                    End
                  </button>
                </div>
                <div className={styles.inputFieldGroup} title="Arrowhead Size (px)">
                  <span className={styles.inputLabel}>Head:</span>
                  <input
                    type="number"
                    min="6"
                    max="80"
                    value={shapeToolOptions.arrowHeadSize ?? 16}
                    onChange={(e) =>
                      onUpdateShapeToolOptions?.({
                        arrowHeadSize: Math.max(6, Math.min(80, parseInt(e.target.value, 10) || 16)),
                      })
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="arrow-head-size-input"
                  />
                </div>
              </>
            )}

            {/* Custom Shape Preset Library */}
            {activeShapeType === 'custom-shape' && (
              <div className={styles.btnGroup} data-testid="custom-shape-presets-bar">
                {CUSTOM_SHAPE_PRESETS.slice(0, 7).map((preset) => {
                  const isChosen = (shapeToolOptions.customShapeId || 'heart') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`${styles.iconBtn} ${isChosen ? styles.iconBtnActive : ''}`}
                      onClick={() => onUpdateShapeToolOptions?.({ customShapeId: preset.id })}
                      title={preset.label}
                      data-testid={`custom-shape-preset-${preset.id}`}
                    >
                      <svg width="13" height="13" viewBox="0 0 100 100" fill="currentColor">
                        <path d={preset.pathTemplate} />
                      </svg>
                    </button>
                  );
                })}
                <select
                  value={shapeToolOptions.customShapeId || 'heart'}
                  onChange={(e) => onUpdateShapeToolOptions?.({ customShapeId: e.target.value })}
                  className={styles.selectInsideGroup}
                  style={{ minWidth: '88px' }}
                  aria-label="Custom Shape Preset"
                  data-testid="custom-shape-preset-select"
                >
                  {CUSTOM_SHAPE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Fill Color (for area shapes) */}
            {activeShapeType !== 'line' && activeShapeType !== 'arrow' && (
              <>
                <div
                  className={styles.colorPickerWrap}
                  onClick={() => fillColorRef.current?.click()}
                  title="Shape Fill Color"
                  data-testid="create-shape-fill-color"
                >
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Fill:</span>
                  <div
                    className={styles.colorSwatchSquare}
                    style={{
                      backgroundColor: shapeToolOptions.fillEnabled === false ? 'transparent' : foregroundColor,
                      backgroundImage:
                        shapeToolOptions.fillEnabled === false
                          ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                          : undefined,
                      backgroundSize: '6px 6px',
                    }}
                  />
                  <input
                    ref={fillColorRef}
                    type="color"
                    value={foregroundColor}
                    onChange={(e) => {
                      onForegroundColorChange?.(e.target.value);
                      if (shapeToolOptions.fillEnabled === false) {
                        onUpdateShapeToolOptions?.({ fillEnabled: true });
                      }
                    }}
                    className={styles.hiddenColorInput}
                  />
                </div>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${shapeToolOptions.fillEnabled === false ? styles.iconBtnActive : ''}`}
                  onClick={() =>
                    onUpdateShapeToolOptions?.({ fillEnabled: shapeToolOptions.fillEnabled === false })
                  }
                  title={shapeToolOptions.fillEnabled === false ? 'Enable Fill' : 'No Fill'}
                  aria-label="Toggle Shape Fill"
                >
                  <X size={12} />
                </button>
              </>
            )}

            {/* Stroke / Primary Color & Width */}
            <div
              className={styles.colorPickerWrap}
              onClick={() => {
                if (activeShapeType === 'line' || activeShapeType === 'arrow') {
                  fillColorRef.current?.click();
                } else {
                  strokeColorRef.current?.click();
                }
              }}
              title={activeShapeType === 'line' || activeShapeType === 'arrow' ? 'Line/Arrow Stroke Color' : 'Shape Stroke Color'}
              data-testid="create-shape-stroke-color"
            >
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Stroke:</span>
              <div
                className={styles.colorSwatchSquare}
                style={{
                  backgroundColor:
                    activeShapeType === 'line' || activeShapeType === 'arrow'
                      ? foregroundColor
                      : backgroundColor || '#000000',
                }}
              />
              {activeShapeType === 'line' || activeShapeType === 'arrow' ? (
                <input
                  ref={fillColorRef}
                  type="color"
                  value={foregroundColor}
                  onChange={(e) => onForegroundColorChange?.(e.target.value)}
                  className={styles.hiddenColorInput}
                />
              ) : (
                <input
                  ref={strokeColorRef}
                  type="color"
                  value={backgroundColor || '#000000'}
                  onChange={(e) => onBackgroundColorChange?.(e.target.value)}
                  className={styles.hiddenColorInput}
                />
              )}
            </div>

            {/* Stroke Width */}
            <div className={styles.inputFieldGroup} title="Stroke Weight (px)">
              <span className={styles.inputLabel}>W:</span>
              <input
                type="number"
                min={activeShapeType === 'line' || activeShapeType === 'arrow' ? '1' : '0'}
                max="50"
                value={shapeToolOptions.strokeWidth ?? 3}
                onChange={(e) =>
                  onUpdateShapeToolOptions?.({
                    strokeWidth: Math.max(
                      activeShapeType === 'line' || activeShapeType === 'arrow' ? 1 : 0,
                      Math.min(50, parseInt(e.target.value, 10) || 0)
                    ),
                  })
                }
                className={styles.textInput}
                style={{ width: '38px' }}
                data-testid="shape-stroke-width-input"
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            {(activeShapeType === 'line' || activeShapeType === 'arrow') && (
              <span style={{ fontSize: '0.68rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                Shift: 45°
              </span>
            )}
          </>
        )}

        {/* ===================================================================
            6. SELECT TOOL EMPTY STATE (When Move tool is active and no layer selected)
            =================================================================== */}
        {effectiveView === 'select-empty' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <MousePointer size={13} className={styles.toolBadgeIcon} />
              <span>Select</span>
            </div>
            <span className={styles.emptyNotice}>Drag marquee to select multiple objects (Shift: add)</span>
          </>
        )}

        {/* ===================================================================
            7. SELECTION TOOLS CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'selection' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              {activeTool === 'marquee-rect' && <MarqueeRectIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'marquee-ellipse' && <MarqueeEllipseIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'lasso' && <LassoIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'polygonal-lasso' && <PolygonalLassoIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'magnetic-lasso' && <MagneticLassoIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'magic-wand' && <MagicWandIcon size={13} className={styles.toolBadgeIcon} />}
              {activeTool === 'object-selection' && <ObjectSelectionIcon size={13} className={styles.toolBadgeIcon} />}
              <span>
                {activeTool === 'marquee-rect' && 'Rectangular Marquee'}
                {activeTool === 'marquee-ellipse' && 'Elliptical Marquee'}
                {activeTool === 'lasso' && 'Lasso'}
                {activeTool === 'polygonal-lasso' && 'Polygonal Lasso'}
                {activeTool === 'magnetic-lasso' && 'Magnetic Lasso'}
                {activeTool === 'magic-wand' && 'Magic Wand'}
                {activeTool === 'object-selection' && 'Object Selection'}
              </span>
            </div>

            {/* Boolean Selection Mode: New / Add / Subtract / Intersect */}
            <div className={styles.btnGroup} aria-label="Selection Mode">
              {[
                { id: 'replace', label: 'New', title: 'New Selection' },
                { id: 'add', label: '+Add', title: 'Add to Selection (Shift)' },
                { id: 'subtract', label: '-Sub', title: 'Subtract from Selection (Alt)' },
                { id: 'intersect', label: '∩Int', title: 'Intersect with Selection (Shift+Alt)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`${styles.iconBtn} ${selectionOpMode === m.id ? styles.iconBtnActive : ''}`}
                  onClick={() => onSelectionOpModeChange?.(m.id)}
                  title={m.title}
                  data-testid={`btn-sel-mode-${m.id}`}
                  style={{ width: 'auto', padding: '0 6px', fontSize: 11 }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Marquee Style (Normal / Fixed Ratio / Fixed Size) */}
            {(activeTool === 'marquee-rect' || activeTool === 'marquee-ellipse') && (
              <>
                <div className={styles.inputFieldGroup} title="Marquee Style">
                  <span className={styles.inputLabel}>Style:</span>
                  <select
                    value={marqueeStyle}
                    onChange={(e) => onMarqueeStyleChange?.(e.target.value)}
                    className={styles.selectInsideGroup}
                    data-testid="select-marquee-style"
                  >
                    <option value="normal">Normal</option>
                    <option value="fixed-ratio">Fixed Ratio</option>
                    <option value="fixed-size">Fixed Size</option>
                  </select>
                </div>
                {marqueeStyle !== 'normal' && (
                  <div className={styles.inputFieldGroup}>
                    <span className={styles.inputLabel}>W:</span>
                    <input
                      type="number"
                      min="1"
                      max="4000"
                      value={marqueeFixedW}
                      onChange={(e) => onMarqueeFixedWChange?.(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className={styles.textInput}
                      style={{ width: '44px' }}
                    />
                    <span className={styles.inputLabel}>H:</span>
                    <input
                      type="number"
                      min="1"
                      max="4000"
                      value={marqueeFixedH}
                      onChange={(e) => onMarqueeFixedHChange?.(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className={styles.textInput}
                      style={{ width: '44px' }}
                    />
                  </div>
                )}
              </>
            )}

            {/* Feather input */}
            <div className={styles.inputFieldGroup} title="Feather boundary softening in pixels">
              <span className={styles.inputLabel}>Feather:</span>
              <input
                type="number"
                min="0"
                max="50"
                value={selectionFeather}
                onChange={(e) =>
                  onSelectionFeatherChange?.(Math.max(0, parseInt(e.target.value, 10) || 0))
                }
                className={styles.textInput}
                style={{ width: '38px' }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            {/* Magnetic Lasso Options */}
            {activeTool === 'magnetic-lasso' && (
              <>
                <div className={styles.inputFieldGroup} title="Edge search width (px)">
                  <span className={styles.inputLabel}>Width:</span>
                  <input
                    type="number"
                    min="2"
                    max="40"
                    value={magneticWidth}
                    onChange={(e) => onMagneticWidthChange?.(Math.max(2, Math.min(40, parseInt(e.target.value, 10) || 12)))}
                    className={styles.textInput}
                    style={{ width: '36px' }}
                    data-testid="input-magnetic-width"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Edge contrast threshold">
                  <span className={styles.inputLabel}>Contrast:</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={magneticContrast}
                    onChange={(e) => onMagneticContrastChange?.(Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 10)))}
                    className={styles.textInput}
                    style={{ width: '36px' }}
                    data-testid="input-magnetic-contrast"
                  />
                </div>
                <div className={styles.inputFieldGroup} title="Fastening point frequency">
                  <span className={styles.inputLabel}>Freq:</span>
                  <input
                    type="number"
                    min="5"
                    max="100"
                    value={magneticFrequency}
                    onChange={(e) => onMagneticFrequencyChange?.(Math.max(5, Math.min(100, parseInt(e.target.value, 10) || 30)))}
                    className={styles.textInput}
                    style={{ width: '36px' }}
                    data-testid="input-magnetic-freq"
                  />
                </div>
              </>
            )}

            {/* Magic Wand Options */}
            {activeTool === 'magic-wand' && (
              <>
                <div className={styles.inputFieldGroup} title="Color tolerance (1 - 100)">
                  <span className={styles.inputLabel}>Tolerance:</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={selectionTolerance}
                    onChange={(e) =>
                      onSelectionToleranceChange?.(
                        Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 32))
                      )
                    }
                    className={styles.textInput}
                    style={{ width: '38px' }}
                    data-testid="input-wand-tolerance"
                  />
                </div>
                <label className={styles.inputFieldGroup} style={{ cursor: 'pointer', gap: 4 }}>
                  <input
                    type="checkbox"
                    checked={wandContiguous}
                    onChange={(e) => onWandContiguousChange?.(e.target.checked)}
                    data-testid="checkbox-wand-contiguous"
                  />
                  <span className={styles.inputLabel}>Contiguous</span>
                </label>
                <label className={styles.inputFieldGroup} style={{ cursor: 'pointer', gap: 4 }}>
                  <input
                    type="checkbox"
                    checked={wandSampleAllLayers}
                    onChange={(e) => onWandSampleAllLayersChange?.(e.target.checked)}
                    data-testid="checkbox-wand-sample-all"
                  />
                  <span className={styles.inputLabel}>Sample All Layers</span>
                </label>
              </>
            )}

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Deselect */}
            <button
              type="button"
              className={styles.presetBtn}
              onClick={onDeselect}
              disabled={!activeSelection}
              title="Deselect (Ctrl+D)"
            >
              <span>Deselect</span>
            </button>

            {/* Invert */}
            <button
              type="button"
              className={styles.presetBtn}
              onClick={onInvertSelection}
              disabled={!activeSelection}
              title="Invert Selection (Ctrl+Shift+I)"
            >
              <span>Invert</span>
            </button>

            {/* Select All */}
            <button
              type="button"
              className={styles.presetBtn}
              onClick={onSelectAll}
              title="Select All Canvas (Ctrl+A)"
            >
              <span>Select All</span>
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Delete Selected Pixels */}
            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onDeleteSelectedPixels}
              disabled={!activeSelection}
              title="Delete Selected Pixels (Delete / Backspace)"
            >
              <Trash2 size={12} />
              <span>Delete Pixels</span>
            </button>

            {/* Convert to Mask */}
            <button
              type="button"
              className={styles.presetBtn}
              onClick={onConvertSelectionToMask}
              disabled={!activeSelection}
              title="Convert Selection to Layer Mask"
            >
              <span>Make Mask</span>
            </button>
          </>
        )}

        {/* ===================================================================
            8. PEN TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'pen' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <PenTool size={13} className={styles.toolBadgeIcon} />
              <span>Pen Tool</span>
            </div>

            {/* Fill Color */}
            <div
              className={styles.colorPickerWrap}
              onClick={() => penFillColorRef.current?.click()}
              title="Shape Fill Color"
              data-testid="pen-fill-color"
            >
              <div
                className={styles.colorSwatchSquare}
                style={{
                  backgroundColor:
                    (selectedLayer?.type === 'shape' ? selectedLayer.fillColor : penFillColor) === 'transparent'
                      ? 'transparent'
                      : (selectedLayer?.type === 'shape' ? selectedLayer.fillColor : penFillColor) || '#ffffff',
                  backgroundImage:
                    (selectedLayer?.type === 'shape' ? selectedLayer.fillColor : penFillColor) === 'transparent'
                      ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                      : undefined,
                  backgroundSize: '6px 6px',
                }}
              />
              <span className={styles.inputLabel}>Fill</span>
              <input
                ref={penFillColorRef}
                type="color"
                value={
                  (selectedLayer?.type === 'shape' ? selectedLayer.fillColor : penFillColor) === 'transparent'
                    ? '#ffffff'
                    : (selectedLayer?.type === 'shape' ? selectedLayer.fillColor : penFillColor) || '#ffffff'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (selectedLayer?.type === 'shape') {
                    onUpdateLayer?.(selectedLayer.id, { fillColor: val }, true);
                  }
                  onPenFillColorChange?.(val);
                }}
                className={styles.hiddenColorInput}
              />
            </div>

            {/* Stroke Color */}
            <div
              className={styles.colorPickerWrap}
              onClick={() => penStrokeColorRef.current?.click()}
              title="Shape Stroke Color"
              data-testid="pen-stroke-color"
            >
              <div
                className={styles.colorSwatchSquare}
                style={{
                  backgroundColor:
                    (selectedLayer?.type === 'shape' ? selectedLayer.strokeColor : penStrokeColor) || '#ffffff',
                }}
              />
              <span className={styles.inputLabel}>Stroke</span>
              <input
                ref={penStrokeColorRef}
                type="color"
                value={(selectedLayer?.type === 'shape' ? selectedLayer.strokeColor : penStrokeColor) || '#ffffff'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (selectedLayer?.type === 'shape') {
                    onUpdateLayer?.(selectedLayer.id, { strokeColor: val }, true);
                  }
                  onPenStrokeColorChange?.(val);
                }}
                className={styles.hiddenColorInput}
              />
            </div>

            {/* Stroke Width Dropdown */}
            <div className={styles.inputFieldGroup} title="Stroke Width">
              <select
                value={(selectedLayer?.type === 'shape' ? selectedLayer.strokeWidth : penStrokeWidth) ?? 2}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (selectedLayer?.type === 'shape') {
                    onUpdateLayer?.(selectedLayer.id, { strokeWidth: val }, true);
                  }
                  onPenStrokeWidthChange?.(val);
                }}
                className={styles.selectInsideGroup}
                data-testid="pen-stroke-width-select"
              >
                {[0, 1, 2, 3, 4, 5, 8, 10, 15, 20].map((w) => (
                  <option key={w} value={w}>
                    {w} px
                  </option>
                ))}
              </select>
            </div>

            {/* Opacity Dropdown */}
            <div className={styles.inputFieldGroup} title="Layer Opacity">
              <span className={styles.inputLabel}>Opacity</span>
              <select
                value={selectedLayer?.opacity ?? 100}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (selectedLayer) {
                    onUpdateLayer?.(selectedLayer.id, { opacity: val }, true);
                  }
                }}
                className={styles.selectInsideGroup}
                data-testid="pen-opacity-select"
              >
                {[100, 90, 80, 70, 60, 50, 40, 30, 20, 10].map((op) => (
                  <option key={op} value={op}>
                    {op}%
                  </option>
                ))}
              </select>
            </div>

            {/* Blend Mode Dropdown */}
            <div className={styles.inputFieldGroup} title="Blend Mode">
              <span className={styles.inputLabel}>Blend</span>
              <select
                value={selectedLayer?.blendMode || 'normal'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (selectedLayer) {
                    onUpdateLayer?.(selectedLayer.id, { blendMode: val }, true);
                  }
                }}
                className={styles.selectInsideGroup}
                data-testid="pen-blend-select"
              >
                {BLEND_MODE_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.modes.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <button
              type="button"
              className={styles.presetBtn}
              onClick={onMakeSelectionFromPen}
              disabled={penPointsCount < 3 && (!selectedLayer || selectedLayer.type !== 'shape')}
              title="Convert Path or Vector Shape to Selection (Ctrl + Enter)"
              data-testid="btn-pen-make-selection"
            >
              <span>Selection</span>
            </button>

            {penPointsCount > 0 && (
              <button
                type="button"
                className={styles.actionBtnCancel}
                onClick={onClearPenPath}
                title="Clear Active Path (Esc)"
                data-testid="btn-pen-clear"
              >
                <X size={12} />
                <span>Cancel</span>
              </button>
            )}
          </>
        )}

        {/* ===================================================================
            9. PATCH TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'patch' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Bandage size={13} className={styles.toolBadgeIcon} />
              <span>Patch Tool</span>
            </div>

            {/* Mode: Source vs Destination */}
            <div className={styles.btnGroup} title="Patch Mode">
              <button
                type="button"
                className={`${styles.presetBtn} ${patchMode === 'source' ? styles.presetBtnActive : ''}`}
                onClick={() => onPatchModeChange?.('source')}
                title="Source: Drag selection to clean area to repair source"
              >
                <span>Source</span>
              </button>
              <button
                type="button"
                className={`${styles.presetBtn} ${patchMode === 'destination' ? styles.presetBtnActive : ''}`}
                onClick={() => onPatchModeChange?.('destination')}
                title="Destination: Drag clean sample to duplicate over target"
              >
                <span>Destination</span>
              </button>
            </div>

            {/* Feather radius */}
            <div className={styles.inputFieldGroup} title="Patch Edge Feather in pixels">
              <span className={styles.inputLabel}>Feather:</span>
              <input
                type="number"
                min="0"
                max="20"
                value={patchFeather}
                onChange={(e) =>
                  onPatchFeatherChange?.(Math.max(0, parseInt(e.target.value, 10) || 0))
                }
                className={styles.textInput}
                style={{ width: '38px' }}
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <button
              type="button"
              className={styles.actionBtnSuccess}
              onClick={onApplyPatch}
              disabled={!hasPatchSelection}
              title="Apply Seamless Patch Blend (Enter)"
            >
              <Check size={12} />
              <span>Apply Patch</span>
            </button>

            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onCancelPatch}
              disabled={!hasPatchSelection}
              title="Cancel Patch Selection"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
            {patchStatusMsg && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <span className={styles.emptyNotice} data-testid="patch-status-msg">
                  {patchStatusMsg}
                </span>
              </>
            )}
          </>
        )}

        {/* ===================================================================
            9B. EYEDROPPER TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'eyedropper' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Pipette size={13} className={styles.toolBadgeIcon} />
              <span>Eyedropper</span>
            </div>

            <div className={styles.inputFieldGroup} title="Sample Size">
              <span className={styles.inputLabel}>Sample Size:</span>
              <select
                value={eyedropperSampleSize}
                onChange={(e) => onEyedropperSampleSizeChange?.(e.target.value)}
                className={styles.selectInput}
                data-testid="eyedropper-sample-size"
              >
                <option value="point">Point Sample</option>
                <option value="3x3">3 × 3 Average</option>
                <option value="5x5">5 × 5 Average</option>
                <option value="11x11">11 × 11 Average</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.inputFieldGroup} title="Sample Layers">
              <span className={styles.inputLabel}>Sample:</span>
              <select
                value={eyedropperSampleMode}
                onChange={(e) => onEyedropperSampleModeChange?.(e.target.value)}
                className={styles.selectInput}
                data-testid="eyedropper-sample-mode"
              >
                <option value="all">All Layers</option>
                <option value="current">Current Layer</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.colorPickerWrap} title={`Foreground Color: ${foregroundColor}`}>
              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Foreground:</span>
              <div
                className={styles.colorSwatchSquare}
                style={{ backgroundColor: foregroundColor }}
                data-testid="eyedropper-fg-preview"
              />
              <span style={{ fontSize: '0.72rem', fontFamily: 'monospace' }}>{foregroundColor}</span>
            </div>
          </>
        )}

        {/* ===================================================================
            9C. SPOT HEALING BRUSH CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'spot-healing' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Bandage size={13} className={styles.toolBadgeIcon} />
              <span>Spot Healing</span>
            </div>

            <div className={styles.sliderGroup} title="Brush Size (pixels)">
              <span className={styles.inputLabel}>Size:</span>
              <input
                type="range"
                min="2"
                max="120"
                value={spotHealSize}
                onChange={onSpotHealSizeChange}
                className={styles.rangeSlider}
                data-testid="spot-heal-size-slider"
              />
              <span className={styles.sliderValueText}>{spotHealSize}px</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.sliderGroup} title="Brush Hardness (%)">
              <span className={styles.inputLabel}>Hardness:</span>
              <input
                type="range"
                min="0"
                max="100"
                value={spotHealHardness}
                onChange={onSpotHealHardnessChange}
                className={styles.rangeSlider}
                data-testid="spot-heal-hardness-slider"
              />
              <span className={styles.sliderValueText}>{spotHealHardness}%</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.inputFieldGroup} title="Healing Mode">
              <span className={styles.inputLabel}>Mode:</span>
              <select
                value={spotHealMode}
                onChange={(e) => onSpotHealModeChange?.(e.target.value)}
                className={styles.selectInput}
                data-testid="spot-heal-mode-select"
              >
                <option value="content-aware">Content-Aware</option>
                <option value="proximity-match">Proximity Match</option>
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.sliderGroup} title="Brush Spacing (%)">
              <span className={styles.inputLabel}>Spacing:</span>
              <input
                type="range"
                min="5"
                max="100"
                value={spotHealSpacing}
                onChange={onSpotHealSpacingChange}
                className={styles.rangeSlider}
                data-testid="spot-heal-spacing-slider"
              />
              <span className={styles.sliderValueText}>{spotHealSpacing}%</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <label className={styles.checkboxLabel} title="Sample from all visible layers">
              <input
                type="checkbox"
                checked={spotHealSampleAllLayers}
                onChange={(e) => onSpotHealSampleAllLayersChange?.(e.target.checked)}
                data-testid="spot-heal-sample-all"
              />
              <span>Sample All Layers</span>
            </label>
          </>
        )}

        {/* ===================================================================
            10. CROP TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'crop' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <CropIcon size={13} className={styles.toolBadgeIcon} />
              <span>Crop</span>
            </div>

            {/* Ratio Selector */}
            <div className={styles.inputFieldGroup} title="Aspect Ratio Preset">
              <span className={styles.inputLabel}>Ratio:</span>
              <select
                value={cropPreset}
                onChange={(e) => onSelectCropPreset?.(e.target.value)}
                className={styles.selectInput}
                data-testid="crop-ratio-select"
              >
                {CROP_RATIOS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {cropPreset === 'custom' && (
              <div className={styles.inputFieldGroup} title="Custom Ratio W:H">
                <input
                  type="number"
                  min={1}
                  value={customRatioW}
                  onChange={(e) => onCustomRatioChange?.(Math.max(1, Number(e.target.value) || 1), customRatioH)}
                  className={styles.textInput}
                  style={{ width: 38 }}
                  aria-label="Custom Ratio Width"
                />
                <span className={styles.inputSuffix}>:</span>
                <input
                  type="number"
                  min={1}
                  value={customRatioH}
                  onChange={(e) => onCustomRatioChange?.(customRatioW, Math.max(1, Number(e.target.value) || 1))}
                  className={styles.textInput}
                  style={{ width: 38 }}
                  aria-label="Custom Ratio Height"
                />
              </div>
            )}

            <button
              type="button"
              className={styles.iconBtn}
              onClick={onSwapCropOrientation}
              title="Swap Portrait / Landscape Orientation"
              data-testid="crop-swap-orientation-btn"
            >
              <ArrowRightLeft size={13} />
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Editable Width × Height */}
            <div className={styles.inputFieldGroup} title="Crop Width (px)">
              <span className={styles.inputLabel}>W:</span>
              <input
                type="number"
                min={1}
                value={Math.round(cropBox.width || 0)}
                onChange={(e) => {
                  const w = Math.max(10, Number(e.target.value) || 10);
                  onCropBoxChange?.((prev) => ({ ...prev, width: w }));
                }}
                className={styles.textInput}
                style={{ width: 50 }}
                data-testid="crop-width-input"
              />
              <span className={styles.inputLabel}>H:</span>
              <input
                type="number"
                min={1}
                value={Math.round(cropBox.height || 0)}
                onChange={(e) => {
                  const h = Math.max(10, Number(e.target.value) || 10);
                  onCropBoxChange?.((prev) => ({ ...prev, height: h }));
                }}
                className={styles.textInput}
                style={{ width: 50 }}
                data-testid="crop-height-input"
              />
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Overlay Grid Mode */}
            <div className={styles.inputFieldGroup} title="Crop Overlay Guide">
              <span className={styles.inputLabel}>Grid:</span>
              <select
                value={cropOverlayMode}
                onChange={(e) => onCropOverlayModeChange?.(e.target.value)}
                className={styles.selectInput}
                data-testid="crop-overlay-select"
              >
                <option value="thirds">Rule of Thirds</option>
                <option value="grid">Grid</option>
                <option value="diagonal">Diagonal</option>
                <option value="none">None</option>
              </select>
            </div>

            {/* Straighten Button */}
            <button
              type="button"
              className={`${styles.presetBtn} ${cropStraightenActive ? styles.presetBtnActive : ''}`}
              onClick={onToggleCropStraighten}
              title="Straighten: Drag a reference line along a tilted horizon"
              data-testid="crop-straighten-btn"
            >
              <RotateCw size={12} />
              <span>Straighten{Math.abs(cropAngle) >= 0.1 ? ` (${cropAngle}°)` : ''}</span>
            </button>

            <label
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', cursor: 'pointer', padding: '0 4px' }}
              title="Delete Cropped Pixels"
            >
              <input
                type="checkbox"
                checked={cropDeletePixels}
                onChange={(e) => onCropDeletePixelsChange?.(e.target.checked)}
                data-testid="crop-delete-pixels-checkbox"
              />
              <span>Delete Cropped</span>
            </label>

            <button
              type="button"
              className={styles.presetBtn}
              onClick={onClearCrop}
              title="Clear / Reset Crop Box"
              data-testid="crop-clear-btn"
            >
              <span>Clear</span>
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Apply & Cancel */}
            <button
              type="button"
              className={styles.actionBtnSuccess}
              onClick={onApplyCrop}
              data-testid="crop-apply-btn"
              title="Apply Crop (Enter)"
            >
              <Check size={12} />
              <span>Apply</span>
            </button>
            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onCancelCrop}
              data-testid="crop-cancel-btn"
              title="Cancel Crop (Esc)"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </>
        )}

        {/* ===================================================================
            10B. PERSPECTIVE CROP TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'perspective-crop' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <CropIcon size={13} className={styles.toolBadgeIcon} />
              <span>Perspective Crop</span>
            </div>

            <label
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem', cursor: 'pointer', padding: '0 6px' }}
              title="Toggle Perspective Grid"
            >
              <input
                type="checkbox"
                checked={perspectiveShowGrid}
                onChange={onTogglePerspectiveGrid}
                data-testid="perspective-grid-toggle"
              />
              <span>Show Grid</span>
            </label>

            <button
              type="button"
              className={styles.presetBtn}
              onClick={onResetPerspectiveCrop}
              data-testid="perspective-reset-btn"
              title="Reset 4 Perspective Corners"
            >
              <span>Reset</span>
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            <button
              type="button"
              className={styles.actionBtnSuccess}
              onClick={onApplyPerspectiveCrop}
              data-testid="perspective-apply-btn"
              title="Apply Perspective Crop (Enter)"
            >
              <Check size={12} />
              <span>Apply</span>
            </button>
            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onCancelPerspectiveCrop}
              data-testid="perspective-cancel-btn"
              title="Cancel Perspective Crop (Esc)"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </>
        )}

        {/* ===================================================================
            11. RESIZE TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'resize' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Scaling size={13} className={styles.toolBadgeIcon} />
              <span>Image Size</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <button
              type="button"
              className={styles.applyBtn}
              onClick={onOpenResizeModal}
              title="Open Image Resize Dialog (Ctrl+Alt+I)"
              data-testid="btn-open-resize-modal-from-toolbar"
            >
              <Scaling size={13} />
              <span>Image Size...</span>
            </button>

            <span style={{ fontSize: '11px', color: '#94a3b8', padding: '0 4px' }}>
              {resizeWidth} × {resizeHeight} px
            </span>
          </>
        )}

        {/* ===================================================================
            12. ROTATE & FLIP TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'rotate' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <RotateCw size={13} className={styles.toolBadgeIcon} />
              <span>Rotate</span>
            </div>

            {/* Quick 90 deg steps */}
            <div className={styles.btnGroup}>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => onAngleChange?.((rotateAngle - 90 + 360) % 360)}
                title="Rotate 90° CCW"
              >
                <RotateCcw size={12} />
                <span>-90°</span>
              </button>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => onAngleChange?.((rotateAngle + 90) % 360)}
                title="Rotate 90° CW"
              >
                <RotateCw size={12} />
                <span>+90°</span>
              </button>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => onAngleChange?.((rotateAngle + 180) % 360)}
                title="Rotate 180°"
              >
                <span>180°</span>
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Flip H / V */}
            <div className={styles.btnGroup}>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={onFlipH}
                title="Flip Horizontally"
                data-testid="btn-flip-h"
              >
                <FlipHorizontal size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={onFlipV}
                title="Flip Vertically"
                data-testid="btn-flip-v"
              >
                <FlipVertical size={13} />
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Reset & Apply */}
            <button
              type="button"
              className={styles.actionBtnCancel}
              onClick={onResetRotation}
              title="Reset Rotation"
            >
              <span>Reset</span>
            </button>
            <button
              type="button"
              className={styles.actionBtnSuccess}
              onClick={onApplyRotate}
              data-testid="btn-apply-rotate"
              title="Apply Rotation & Flip"
            >
              <Check size={12} />
              <span>Apply</span>
            </button>
          </>
        )}

        {/* ===================================================================
            13. CANVAS TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'canvas' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Layout size={13} className={styles.toolBadgeIcon} />
              <span>Canvas Size</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <button
              type="button"
              className={styles.applyBtn}
              onClick={onOpenCanvasModal}
              title="Open Canvas Size Dialog (Ctrl+Alt+C)"
              data-testid="btn-open-canvas-modal-from-toolbar"
            >
              <Layout size={13} />
              <span>Canvas Size...</span>
            </button>

            <span style={{ fontSize: '11px', color: '#94a3b8', padding: '0 4px' }}>
              {canvasWidth} × {canvasHeight} px
            </span>
          </>
        )}

        {/* ===================================================================
            13B. DEDICATED FREEHAND PENCIL & SMOOTH ARC TOOL
            =================================================================== */}
        {effectiveView === 'pencil' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <Pencil size={13} className={styles.toolBadgeIcon} />
              <span>
                {activeTool === 'smooth-arc'
                  ? 'Smooth Arc'
                  : activeTool === 'pencil-solid-line'
                    ? 'Solid Line'
                    : activeTool === 'pencil-dotted-line'
                      ? 'Dotted Line'
                      : activeTool === 'pencil-dashed-line'
                        ? 'Dashed Line'
                        : 'Pencil'}
              </span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Size: numeric input + slider + quick values */}
            <div className={styles.inputFieldGroup} title="Pencil Size (0.5 - 200 px)">
              <span className={styles.inputLabel}>Size:</span>
              <input
                type="number"
                min="0.5"
                max="200"
                step="0.5"
                value={pencilSize}
                onChange={(e) => {
                  const val = Math.max(0.5, Math.min(200, parseFloat(e.target.value) || 1));
                  onPencilSizeChange?.({ target: { value: val } });
                }}
                className={styles.textInput}
                style={{ width: '44px' }}
                data-testid="pencil-size-input"
              />
              <span className={styles.inputSuffix}>px</span>
            </div>

            <div className={styles.sliderGroup} title="Pencil Size Slider">
              <input
                type="range"
                min="0.5"
                max="40"
                step="0.5"
                value={Math.min(40, pencilSize)}
                onChange={onPencilSizeChange}
                className={styles.rangeSlider}
                style={{ width: '64px' }}
                data-testid="pencil-size-slider"
              />
              <select
                value={[1, 2, 3, 4, 5, 10, 20].includes(Number(pencilSize)) ? Number(pencilSize) : ''}
                onChange={(e) => {
                  if (!e.target.value) return;
                  onPencilSizeChange?.({ target: { value: Number(e.target.value) } });
                }}
                className={styles.selectInsideGroup}
                style={{ minWidth: '52px' }}
                title="Quick Pencil Size"
                data-testid="pencil-size-preset"
              >
                <option value="">Size</option>
                {[1, 2, 3, 4, 5, 10, 20].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} px
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Stroke Color */}
            <div
              className={styles.colorPickerWrap}
              onClick={() => pencilColorRef.current?.click()}
              title="Pencil Stroke Color"
              data-testid="pencil-stroke-color"
            >
              <span className={styles.inputLabel}>Color:</span>
              <div
                className={styles.colorSwatchSquare}
                style={{ backgroundColor: pencilColor || '#000000' }}
              />
              <input
                ref={pencilColorRef}
                type="color"
                value={pencilColor || '#000000'}
                onChange={(e) => onPencilColorChange?.(e.target.value)}
                className={styles.hiddenColorInput}
                data-testid="pencil-stroke-color-input"
              />
            </div>

            {/* Opacity */}
            <div className={styles.sliderGroup} title="Pencil Opacity (%)">
              <span className={styles.inputLabel}>Opacity:</span>
              <input
                type="range"
                min="1"
                max="100"
                value={pencilOpacity}
                onChange={onPencilOpacityChange}
                className={styles.rangeSlider}
                style={{ width: '56px' }}
                data-testid="pencil-opacity-slider"
              />
              <span className={styles.sliderValueText}>{pencilOpacity}%</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Stroke Type (Visual Preview + Custom Preset +) */}
            <StrokeStyleDropdown
              value={pencilStrokeType}
              customDash={pencilCustomDash}
              testIdPrefix="pencil"
              onChange={(patch) => {
                if (patch.strokeType) onPencilStrokeTypeChange?.(patch.strokeType);
                const normalizedPatch =
                  patch.strokeType && patch.strokeType !== 'custom-dash'
                    ? { ...patch, strokeDashLength: undefined, strokeGapLength: undefined }
                    : patch;
                if (
                  normalizedPatch.strokeCustomDash !== undefined ||
                  normalizedPatch.strokeDashLength !== undefined ||
                  (patch.strokeType && patch.strokeType !== 'custom-dash')
                ) {
                  onPencilCustomDashChange?.(normalizedPatch);
                }
                if (selectedLayer && selectedLayer.type === 'shape' && selectedLayer.shapeType === 'custom-path') {
                  onUpdateLayer?.(selectedLayer.id, normalizedPatch, true);
                }
              }}
            />

            {/* Smoothing */}
            <div className={styles.sliderGroup} title="Stroke Smoothing (0% - 100%)">
              <span className={styles.inputLabel}>Smooth:</span>
              <input
                type="range"
                min="0"
                max="100"
                value={pencilSmoothing}
                onChange={(e) => onPencilSmoothingChange?.(parseInt(e.target.value, 10) || 0)}
                className={styles.rangeSlider}
                style={{ width: '56px' }}
                data-testid="pencil-smoothing-slider"
              />
              <span className={styles.sliderValueText}>{pencilSmoothing}%</span>
            </div>

            <button
              type="button"
              className={`${styles.iconBtn} ${pencilPressure ? styles.iconBtnActive : ''}`}
              onClick={() => onPencilPressureChange?.(!pencilPressure)}
              title={pencilPressure ? 'Stylus Pressure Sensitivity: ON' : 'Stylus Pressure Sensitivity: OFF'}
              aria-pressed={pencilPressure}
              data-testid="pencil-pressure-toggle"
            >
              <PenTool size={13} />
            </button>
          </>
        )}

        {/* ===================================================================
            14. BRUSH, COLOR REPLACEMENT & ERASER CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'brush-eraser' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              {activeTool === 'eraser' ? (
                <EraserToolIcon size={14} className={styles.toolBadgeIcon} />
              ) : activeTool === 'background-eraser' ? (
                <BackgroundEraserIcon size={14} className={styles.toolBadgeIcon} />
              ) : (
                <Paintbrush size={13} className={styles.toolBadgeIcon} />
              )}
              <span>
                {activeTool === 'brush'
                  ? 'Brush'
                  : activeTool === 'pencil'
                    ? 'Pencil'
                    : activeTool === 'color-replacement'
                      ? 'Color Replace'
                      : activeTool === 'background-eraser'
                        ? 'Bg Eraser'
                        : activeMaskLayerId && selectedLayer?.id === activeMaskLayerId
                          ? 'Eraser (Mask)'
                          : 'Eraser'}
              </span>
            </div>

            {/* Size (per-tool) */}
            {activeTool === 'pencil' ? (
              <div className={styles.sliderGroup} title="Pencil Size (pixels)">
                <span className={styles.inputLabel}>Size:</span>
                <input
                  type="range"
                  min="1"
                  max="120"
                  value={pencilSize}
                  onChange={onPencilSizeChange}
                  className={styles.rangeSlider}
                  data-testid="pencil-size-slider"
                />
                <span className={styles.sliderValueText}>{pencilSize}px</span>
              </div>
            ) : activeTool === 'color-replacement' ? (
              <div className={styles.sliderGroup} title="Color Replacement Brush Size (pixels)">
                <span className={styles.inputLabel}>Size:</span>
                <input
                  type="range"
                  min="2"
                  max="150"
                  value={colorReplaceSize}
                  onChange={onColorReplaceSizeChange}
                  className={styles.rangeSlider}
                  data-testid="color-replace-size-slider"
                />
                <span className={styles.sliderValueText}>{colorReplaceSize}px</span>
              </div>
            ) : activeTool === 'eraser' ? (
              <div className={styles.sliderGroup} title="Eraser Size (pixels)">
                <span className={styles.inputLabel}>Size:</span>
                <input
                  type="range"
                  min="1"
                  max="200"
                  value={eraserSize}
                  onChange={onEraserSizeChange}
                  className={styles.rangeSlider}
                  data-testid="eraser-size-slider"
                />
                <span className={styles.sliderValueText}>{eraserSize}px</span>
              </div>
            ) : activeTool === 'background-eraser' ? (
              <div className={styles.sliderGroup} title="Background Eraser Size (pixels)">
                <span className={styles.inputLabel}>Size:</span>
                <input
                  type="range"
                  min="2"
                  max="200"
                  value={bgEraserSize}
                  onChange={onBgEraserSizeChange}
                  className={styles.rangeSlider}
                  data-testid="bg-eraser-size-slider"
                />
                <span className={styles.sliderValueText}>{bgEraserSize}px</span>
              </div>
            ) : (
              <div className={styles.sliderGroup} title="Brush Size (pixels)">
                <span className={styles.inputLabel}>Size:</span>
                <input
                  type="range"
                  min="1"
                  max="200"
                  value={brushSize}
                  onChange={onBrushSizeChange}
                  className={styles.rangeSlider}
                  data-testid="brush-size-slider"
                />
                <span className={styles.sliderValueText}>{brushSize}px</span>
              </div>
            )}

            {/* Hardness (Brush, Eraser, Background Eraser, Color Replacement — NOT Pencil) */}
            {activeTool !== 'pencil' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.sliderGroup} title="Hardness (%)">
                  <span className={styles.inputLabel}>Hardness:</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={
                      activeTool === 'color-replacement'
                        ? colorReplaceHardness
                        : activeTool === 'eraser'
                          ? eraserHardness
                          : activeTool === 'background-eraser'
                            ? bgEraserHardness
                            : brushHardness
                    }
                    onChange={
                      activeTool === 'color-replacement'
                        ? onColorReplaceHardnessChange
                        : activeTool === 'eraser'
                          ? onEraserHardnessChange
                          : activeTool === 'background-eraser'
                            ? onBgEraserHardnessChange
                            : onBrushHardnessChange
                    }
                    className={styles.rangeSlider}
                    data-testid={
                      activeTool === 'eraser'
                        ? 'eraser-hardness-slider'
                        : activeTool === 'background-eraser'
                          ? 'bg-eraser-hardness-slider'
                          : 'brush-hardness-slider'
                    }
                  />
                  <span className={styles.sliderValueText}>
                    {activeTool === 'color-replacement'
                      ? colorReplaceHardness
                      : activeTool === 'eraser'
                        ? eraserHardness
                        : activeTool === 'background-eraser'
                          ? bgEraserHardness
                          : brushHardness}
                    %
                  </span>
                </div>
              </>
            )}

            {/* Opacity (Brush, Pencil, Color Replace, Eraser — NOT Background Eraser) */}
            {activeTool !== 'background-eraser' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.sliderGroup} title="Opacity (%)">
                  <span className={styles.inputLabel}>Opacity:</span>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={
                      activeTool === 'pencil'
                        ? pencilOpacity
                        : activeTool === 'color-replacement'
                          ? colorReplaceOpacity
                          : activeTool === 'eraser'
                            ? eraserOpacity
                            : brushOpacity
                    }
                    onChange={
                      activeTool === 'pencil'
                        ? onPencilOpacityChange
                        : activeTool === 'color-replacement'
                          ? onColorReplaceOpacityChange
                          : activeTool === 'eraser'
                            ? onEraserOpacityChange
                            : onBrushOpacityChange
                    }
                    className={styles.rangeSlider}
                    data-testid={activeTool === 'eraser' ? 'eraser-opacity-slider' : 'brush-opacity-slider'}
                  />
                  <span className={styles.sliderValueText}>
                    {activeTool === 'pencil'
                      ? pencilOpacity
                      : activeTool === 'color-replacement'
                        ? colorReplaceOpacity
                        : activeTool === 'eraser'
                          ? eraserOpacity
                          : brushOpacity}
                    %
                  </span>
                </div>
              </>
            )}

            {/* Brush-specific: Flow & Blend Mode */}
            {activeTool === 'brush' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.sliderGroup} title="Brush Flow (%)">
                  <span className={styles.inputLabel}>Flow:</span>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={brushFlow}
                    onChange={onBrushFlowChange}
                    className={styles.rangeSlider}
                    data-testid="brush-flow-slider"
                  />
                  <span className={styles.sliderValueText}>{brushFlow}%</span>
                </div>

                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.inputFieldGroup} title="Brush Blend Mode">
                  <span className={styles.inputLabel}>Mode:</span>
                  <select
                    value={brushBlendMode}
                    onChange={(e) => onBrushBlendModeChange?.(e.target.value)}
                    className={styles.selectInput}
                    data-testid="brush-blend-select"
                  >
                    <option value="normal">Normal</option>
                    <option value="multiply">Multiply</option>
                    <option value="screen">Screen</option>
                    <option value="overlay">Overlay</option>
                    <option value="darken">Darken</option>
                    <option value="lighten">Lighten</option>
                  </select>
                </div>
              </>
            )}

            {/* Color Replacement specific: Tolerance, Sampling, Limits */}
            {activeTool === 'color-replacement' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.sliderGroup} title="Color Tolerance (%)">
                  <span className={styles.inputLabel}>Tol:</span>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={colorReplaceTolerance}
                    onChange={onColorReplaceToleranceChange}
                    className={styles.rangeSlider}
                    data-testid="color-replace-tolerance-slider"
                  />
                  <span className={styles.sliderValueText}>{colorReplaceTolerance}%</span>
                </div>

                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.inputFieldGroup} title="Sampling Mode">
                  <span className={styles.inputLabel}>Sample:</span>
                  <select
                    value={colorReplaceSampling}
                    onChange={(e) => onColorReplaceSamplingChange?.(e.target.value)}
                    className={styles.selectInput}
                    data-testid="color-replace-sampling-select"
                  >
                    <option value="continuous">Continuous</option>
                    <option value="once">Once</option>
                    <option value="background">Background</option>
                  </select>
                </div>

                <div className={styles.inputFieldGroup} title="Limits">
                  <span className={styles.inputLabel}>Limits:</span>
                  <select
                    value={colorReplaceLimits}
                    onChange={(e) => onColorReplaceLimitsChange?.(e.target.value)}
                    className={styles.selectInput}
                    data-testid="color-replace-limits-select"
                  >
                    <option value="contiguous">Contiguous</option>
                    <option value="discontiguous">Discontiguous</option>
                  </select>
                </div>
              </>
            )}

            {/* Background Eraser specific: Tolerance, Sampling, Limits, Protect FG */}
            {activeTool === 'background-eraser' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.sliderGroup} title="Background Color Tolerance (%)">
                  <span className={styles.inputLabel}>Tol:</span>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={bgEraserTolerance}
                    onChange={onBgEraserToleranceChange}
                    className={styles.rangeSlider}
                    data-testid="bg-eraser-tolerance-slider"
                  />
                  <span className={styles.sliderValueText}>{bgEraserTolerance}%</span>
                </div>

                <div className={styles.vDivider} aria-hidden="true" />
                <div className={styles.inputFieldGroup} title="Sampling Mode">
                  <span className={styles.inputLabel}>Sample:</span>
                  <select
                    value={bgEraserSampling}
                    onChange={(e) => onBgEraserSamplingChange?.(e.target.value)}
                    className={styles.selectInput}
                    data-testid="bg-eraser-sampling-select"
                  >
                    <option value="continuous">Continuous</option>
                    <option value="once">Once</option>
                    <option value="background">Background Swatch</option>
                  </select>
                </div>

                <div className={styles.inputFieldGroup} title="Edge Limits">
                  <span className={styles.inputLabel}>Limits:</span>
                  <select
                    value={bgEraserLimits}
                    onChange={(e) => onBgEraserLimitsChange?.(e.target.value)}
                    className={styles.selectInput}
                    data-testid="bg-eraser-limits-select"
                  >
                    <option value="contiguous">Contiguous</option>
                    <option value="discontiguous">Discontiguous</option>
                    <option value="find-edges">Find Edges</option>
                  </select>
                </div>

                <label className={styles.checkboxLabel} title="Protect Foreground Swatch Color">
                  <input
                    type="checkbox"
                    checked={bgEraserProtectFg}
                    onChange={(e) => onBgEraserProtectFgChange?.(e.target.checked)}
                    data-testid="bg-eraser-protect-fg"
                  />
                  <span>Protect FG</span>
                </label>
              </>
            )}

            {/* Foreground Color Swatch (Brush, Pencil, Color Replacement) */}
            {activeTool !== 'eraser' && activeTool !== 'background-eraser' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <div
                  className={styles.colorPickerWrap}
                  onClick={() => brushColorRef.current?.click()}
                  title="Foreground Paint Color"
                >
                  <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Color:</span>
                  <div
                    className={styles.colorSwatchSquare}
                    style={{ backgroundColor: foregroundColor }}
                  />
                  <input
                    ref={brushColorRef}
                    type="color"
                    value={foregroundColor}
                    onChange={(e) => onForegroundColorChange?.(e.target.value)}
                    className={styles.hiddenColorInput}
                  />
                </div>
              </>
            )}

            {/* Clear Eraser (if eraser) */}
            {activeTool === 'eraser' && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <button
                  type="button"
                  className={styles.actionBtnCancel}
                  onClick={onClearEraser}
                  title="Clear Eraser Changes"
                >
                  <RotateCcw size={12} />
                  <span>Reset Eraser</span>
                </button>
              </>
            )}
          </>
        )}

        {/* ===================================================================
            14b. MAGIC ERASER CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'magic-eraser' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <MagicEraserIcon size={14} className={styles.toolBadgeIcon} />
              <span>Magic Eraser</span>
            </div>

            <div className={styles.sliderGroup} title="Color Tolerance (%)">
              <span className={styles.inputLabel}>Tolerance:</span>
              <input
                type="range"
                min="1"
                max="100"
                value={magicEraserTolerance}
                onChange={onMagicEraserToleranceChange}
                className={styles.rangeSlider}
                data-testid="magic-eraser-tolerance-slider"
              />
              <span className={styles.sliderValueText}>{magicEraserTolerance}%</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.sliderGroup} title="Eraser Opacity (%)">
              <span className={styles.inputLabel}>Opacity:</span>
              <input
                type="range"
                min="1"
                max="100"
                value={magicEraserOpacity}
                onChange={onMagicEraserOpacityChange}
                className={styles.rangeSlider}
                data-testid="magic-eraser-opacity-slider"
              />
              <span className={styles.sliderValueText}>{magicEraserOpacity}%</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.sliderGroup} title="Edge Feather (px)">
              <span className={styles.inputLabel}>Feather:</span>
              <input
                type="range"
                min="0"
                max="20"
                value={magicEraserFeather}
                onChange={onMagicEraserFeatherChange}
                className={styles.rangeSlider}
                data-testid="magic-eraser-feather-slider"
              />
              <span className={styles.sliderValueText}>{magicEraserFeather}px</span>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <label className={styles.checkboxLabel} title="Erase only adjacent pixels of similar color">
              <input
                type="checkbox"
                checked={magicEraserContiguous}
                onChange={(e) => onMagicEraserContiguousChange?.(e.target.checked)}
                data-testid="magic-eraser-contiguous"
              />
              <span>Contiguous</span>
            </label>

            <label className={styles.checkboxLabel} title="Smooth anti-aliased boundary edges">
              <input
                type="checkbox"
                checked={magicEraserAntiAlias}
                onChange={(e) => onMagicEraserAntiAliasChange?.(e.target.checked)}
                data-testid="magic-eraser-antialias"
              />
              <span>Anti-Alias</span>
            </label>

            <label className={styles.checkboxLabel} title="Sample colors across all visible layers">
              <input
                type="checkbox"
                checked={magicEraserSampleAllLayers}
                onChange={(e) => onMagicEraserSampleAllLayersChange?.(e.target.checked)}
                data-testid="magic-eraser-sample-all"
              />
              <span>All Layers</span>
            </label>
          </>
        )}

        {/* ===================================================================
            14c. SMART BACKGROUND REMOVER CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'smart-bg-remover' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <SmartBgRemoveIcon size={14} className={styles.toolBadgeIcon} />
              <span>Smart BG Remover</span>
            </div>

            <button
              type="button"
              className={styles.applyBtn}
              disabled={smartBgProcessing || !selectedLayer || selectedLayer.type !== 'image' || selectedLayer.locked}
              onClick={onRunSmartBgRemove}
              title="Detect subject and create non-destructive background removal mask"
              data-testid="smart-bg-run-btn"
            >
              <span>{smartBgProcessing ? 'Processing...' : selectedLayer?.mask ? 'Re-run Cutout' : 'Remove Background'}</span>
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.sliderGroup} title="Edge Refinement (Guided Filter Strength)">
              <span className={styles.inputLabel}>Edge Refine:</span>
              <input
                type="range"
                min="0"
                max="100"
                value={smartBgEdgeRefine}
                onChange={onSmartBgEdgeRefineChange}
                className={styles.rangeSlider}
                data-testid="smart-bg-refine-slider"
              />
              <span className={styles.sliderValueText}>{smartBgEdgeRefine}%</span>
            </div>

            {selectedLayer?.mask && (
              <>
                <div className={styles.vDivider} aria-hidden="true" />
                <button
                  type="button"
                  className={styles.actionBtnCancel}
                  onClick={onToggleLayerMaskEnabled}
                  data-testid="smart-bg-toggle-mask-btn"
                >
                  <span>{selectedLayer.mask.enabled ? 'Compare Original' : 'Enable Mask'}</span>
                </button>
                <button
                  type="button"
                  className={styles.actionBtnCancel}
                  onClick={onInvertLayerMask}
                  data-testid="smart-bg-invert-mask-btn"
                >
                  <span>Invert Mask</span>
                </button>
                <button
                  type="button"
                  className={styles.actionBtnCancel}
                  onClick={onApplyLayerMask}
                  data-testid="smart-bg-apply-mask-btn"
                >
                  <span>Apply Mask</span>
                </button>
                <button
                  type="button"
                  className={styles.actionBtnCancel}
                  onClick={() => onDeleteLayerMask?.(selectedLayer.id)}
                  data-testid="smart-bg-restore-btn"
                >
                  <RotateCcw size={12} />
                  <span>Restore Bg</span>
                </button>
              </>
            )}
          </>
        )}

        {/* ===================================================================
            14B. PAINT BUCKET TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'fill' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <PaintBucket size={14} className={styles.toolBadgeIcon} />
              <span>Paint Bucket</span>
            </div>

            <div
              className={styles.colorPickerWrap}
              onClick={() => bucketColorRef.current?.click()}
              title="Foreground Fill Color"
              data-testid="contextual-fill-color-btn"
              style={{ flexShrink: 0 }}
            >
              <span className={styles.inputLabel}>Color:</span>
              <div
                className={styles.colorSwatchSquare}
                style={{ backgroundColor: foregroundColor || '#000000' }}
              />
              <input
                ref={bucketColorRef}
                type="color"
                value={foregroundColor || '#000000'}
                onChange={(e) => onForegroundColorChange?.(e.target.value)}
                className={styles.hiddenColorInput}
                data-testid="contextual-fill-color-input"
              />
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div className={styles.premiumOpacityGroup} title="Color similarity tolerance (0-255)">
              <span className={styles.inputLabel}>Tolerance:</span>
              <div className={styles.inputFieldGroup}>
                <input
                  type="number"
                  min="0"
                  max="255"
                  value={fillTolerance}
                  onChange={(e) =>
                    onFillToleranceChange?.(Math.max(0, Math.min(255, parseInt(e.target.value, 10) || 0)))
                  }
                  className={styles.textInput}
                  style={{ width: '40px' }}
                  data-testid="contextual-fill-tolerance"
                />
              </div>
            </div>

            <div className={styles.premiumOpacityGroup} title="Fill opacity (1-100%)">
              <span className={styles.inputLabel}>Opacity:</span>
              <div className={styles.inputFieldGroup}>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={fillOpacity}
                  onChange={(e) =>
                    onFillOpacityChange?.(Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 100)))
                  }
                  className={styles.textInput}
                  style={{ width: '36px' }}
                  data-testid="contextual-fill-opacity"
                />
                <span className={styles.inputUnit}>%</span>
              </div>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
              <label className={styles.checkboxLabel} title="Fill only connected matching pixels">
                <input
                  type="checkbox"
                  checked={Boolean(fillContiguous)}
                  onChange={(e) => onFillContiguousChange?.(e.target.checked)}
                  data-testid="contextual-fill-contiguous"
                />
                <span>Contiguous</span>
              </label>

              <label className={styles.checkboxLabel} title="Smooth edges of the filled region">
                <input
                  type="checkbox"
                  checked={Boolean(fillAntiAlias)}
                  onChange={(e) => onFillAntiAliasChange?.(e.target.checked)}
                  data-testid="contextual-fill-antialias"
                />
                <span>Anti-alias</span>
              </label>

              <label className={styles.checkboxLabel} title="Sample composite pixels from all visible layers">
                <input
                  type="checkbox"
                  checked={Boolean(fillSampleAllLayers)}
                  onChange={(e) => onFillSampleAllLayersChange?.(e.target.checked)}
                  data-testid="contextual-fill-sample-all"
                />
                <span>All Layers</span>
              </label>
            </div>
          </>
        )}

        {/* ===================================================================
            15. GRADIENT TOOL CONTEXTUAL CONTROLS
            =================================================================== */}
        {effectiveView === 'gradient' && (
          <>
            <div className={styles.toolBadge} data-testid="contextual-tool-badge">
              <GradientToolIcon size={14} className={styles.toolBadgeIcon} />
              <span>Gradient</span>
            </div>

            <button
              type="button"
              className={styles.gradientPreviewBtn}
              onClick={onToggleGradientEditor}
              title="Click to open/close Gradient Editor"
              data-testid="contextual-gradient-preview-btn"
            >
              <div
                className={styles.gradientPreviewBar}
                style={{
                  background: `linear-gradient(90deg, ${buildStopsCss(gradientState?.stops, gradientState?.reverse)})`,
                }}
              />
              <ChevronDown size={13} style={{ color: '#64748b' }} />
            </button>

            <button
              type="button"
              className={`${styles.gradientStyleBtn} ${gradientState?.presetId === 'fg-to-bg' ? styles.gradientStyleBtnActive : ''}`}
              onClick={() =>
                onGradientChange?.({
                  ...gradientState,
                  presetId: 'fg-to-bg',
                  stops: [
                    { id: 'stop-0', offset: 0, color: foregroundColor || '#000000' },
                    { id: 'stop-1', offset: 1, color: backgroundColor || '#ffffff' },
                  ],
                })
              }
              title="Foreground to Background"
              data-testid="gradient-preset-fg-bg"
            >
              <span>FG→BG</span>
            </button>

            <button
              type="button"
              className={`${styles.gradientStyleBtn} ${gradientState?.presetId === 'fg-to-transparent' ? styles.gradientStyleBtnActive : ''}`}
              onClick={() =>
                onGradientChange?.({
                  ...gradientState,
                  presetId: 'fg-to-transparent',
                  transparency: true,
                  stops: [
                    { id: 'stop-0', offset: 0, color: foregroundColor || '#000000', opacity: 100 },
                    { id: 'stop-1', offset: 1, color: foregroundColor || '#000000', opacity: 0 },
                  ],
                })
              }
              title="Foreground to Transparent"
              data-testid="gradient-preset-fg-trans"
            >
              <span>FG→Trans</span>
            </button>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* 5 Gradient Styles: Linear, Radial, Angle, Reflected, Diamond */}
            <div className={styles.gradientStylesGroup}>
              <button
                type="button"
                className={`${styles.gradientStyleBtn} ${(gradientState?.type || 'linear') === 'linear' ? styles.gradientStyleBtnActive : ''}`}
                onClick={() => onGradientChange?.({ ...gradientState, type: 'linear' })}
                title="Linear Gradient"
                data-testid="gradient-style-linear"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="2" y="7" width="20" height="10" rx="2" />
                  <line x1="6" y1="12" x2="18" y2="12" />
                </svg>
                <span>Linear</span>
              </button>

              <button
                type="button"
                className={`${styles.gradientStyleBtn} ${gradientState?.type === 'radial' ? styles.gradientStyleBtnActive : ''}`}
                onClick={() => onGradientChange?.({ ...gradientState, type: 'radial' })}
                title="Radial Gradient"
                data-testid="gradient-style-radial"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
                <span>Radial</span>
              </button>

              <button
                type="button"
                className={`${styles.gradientStyleBtn} ${gradientState?.type === 'angle' ? styles.gradientStyleBtnActive : ''}`}
                onClick={() => onGradientChange?.({ ...gradientState, type: 'angle' })}
                title="Angle Gradient (Conic)"
                data-testid="gradient-style-angle"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="12" x2="20" y2="7" />
                </svg>
                <span>Angle</span>
              </button>

              <button
                type="button"
                className={`${styles.gradientStyleBtn} ${gradientState?.type === 'reflected' ? styles.gradientStyleBtnActive : ''}`}
                onClick={() => onGradientChange?.({ ...gradientState, type: 'reflected' })}
                title="Reflected Gradient"
                data-testid="gradient-style-reflected"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" strokeDasharray="2 2" opacity="0.6" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
                <span>Reflected</span>
              </button>

              <button
                type="button"
                className={`${styles.gradientStyleBtn} ${gradientState?.type === 'diamond' ? styles.gradientStyleBtnActive : ''}`}
                onClick={() => onGradientChange?.({ ...gradientState, type: 'diamond' })}
                title="Diamond Gradient"
                data-testid="gradient-style-diamond"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 2 L22 12 L12 22 L2 12 Z" />
                </svg>
                <span>Diamond</span>
              </button>
            </div>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Checkboxes: Reverse & Dither */}
            <label className={styles.gradientCheckbox}>
              <input
                type="checkbox"
                checked={Boolean(gradientState?.reverse)}
                onChange={(e) => onGradientChange?.({ ...gradientState, reverse: e.target.checked })}
                data-testid="contextual-gradient-reverse"
              />
              <span>Reverse</span>
            </label>

            <label className={styles.gradientCheckbox}>
              <input
                type="checkbox"
                checked={gradientState?.dither ?? true}
                onChange={(e) => onGradientChange?.({ ...gradientState, dither: e.target.checked })}
                data-testid="contextual-gradient-dither"
              />
              <span>Dither</span>
            </label>

            <label className={styles.gradientCheckbox}>
              <input
                type="checkbox"
                checked={gradientState?.transparency ?? true}
                onChange={(e) => onGradientChange?.({ ...gradientState, transparency: e.target.checked })}
                data-testid="contextual-gradient-transparency"
              />
              <span>Transparency</span>
            </label>

            <div className={styles.vDivider} aria-hidden="true" />

            {/* Opacity */}
            <div className={styles.premiumOpacityGroup}>
              <span className={styles.inputLabel}>Opacity:</span>
              <div className={styles.inputFieldGroup}>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={gradientState?.opacity ?? 100}
                  onChange={(e) =>
                    onGradientChange?.({
                      ...gradientState,
                      opacity: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)),
                    })
                  }
                  className={styles.textInput}
                  style={{ width: '38px' }}
                  data-testid="contextual-gradient-opacity"
                />
                <span className={styles.inputUnit}>%</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ContextualToolbar;
