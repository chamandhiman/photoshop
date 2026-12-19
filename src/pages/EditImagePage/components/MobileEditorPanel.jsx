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
  Square,
  Circle,
  Triangle,
  Star,
  Hexagon,
  SlidersHorizontal,
  Sparkles,
  Aperture,
  Layers,
  AlignCenterHorizontal,
  Columns3,
  Maximize2,
  Ruler,
  Grid3x3,
  LayoutGrid,
  FolderPlus,
  FolderMinus,
  Unlock,
  Palette,
  Scissors,
  Wand2,
  Undo2,
  Redo2,
  Trash2,
} from 'lucide-react';
import { AI_IMAGE_TOOLS } from '../utils/aiToolsCatalog';
import { SearchableFontSelect } from './SearchableFontSelect';
import { NumericInput } from './NumericInput';
import { applyFilter } from '../utils/filterUtils';
import { isProtectedBackgroundLayer } from '../utils/documentManager';
import styles from './MobileEditorPanel.module.css';

const ESSENTIAL_TOOLS = [
  { id: 'move', label: 'Move', icon: MousePointer },
  { id: 'brush', label: 'Brush', icon: Paintbrush },
  { id: 'rect', label: 'Shapes', icon: Shapes },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'marquee-rect', label: 'Select', icon: SquareDashed },
  { id: 'pencil', label: 'Pencil', icon: Pencil },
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

export function MobileTopToolsBar({
  activeTool = 'move',
  onSelectTool,
  onSelectMobileBottomCategory,
  onOpenMobilePanel,
  onEnterRotateMode,
  onFlipH,
  onAlignLayers,
  onDistributeLayers,
  onOpenCanvasModal,
  showRulers = false,
  onToggleRulers,
  showGuides = false,
  onToggleGuides,
  onRemoveBackground,
  isRemovingBg = false,
  onStartObjectRemoval,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const wrapRef = useRef(null);
  const isShapeActive = ['rect', 'rounded-rect', 'circle', 'ellipse', 'triangle', 'star', 'polygon', 'line', 'arrow', 'custom-shape'].includes(activeTool);
  const isSelectActive = ['marquee-rect', 'marquee-ellipse', 'lasso', 'polygonal-lasso', 'magic-wand', 'quick-select'].includes(activeTool);
  const isPencilActive = ['pencil', 'pencil-solid-line', 'pencil-dotted-line', 'pencil-dashed-line'].includes(activeTool);

  useEffect(() => {
    if (!moreOpen && !aiPanelOpen) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setMoreOpen(false);
        setAiPanelOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    return () => document.removeEventListener('pointerdown', handleOutside, true);
  }, [moreOpen, aiPanelOpen]);

  const MORE_GRID_ITEMS = [
    {
      id: 'image',
      label: 'Image',
      icon: ImageIcon,
      onRun: () => onSelectMobileBottomCategory?.('image'),
    },
    {
      id: 'adjust',
      label: 'Adjust',
      icon: SlidersHorizontal,
      onRun: () => onSelectMobileBottomCategory?.('adjust'),
    },
    {
      id: 'effects',
      label: 'Effects',
      icon: Sparkles,
      onRun: () => onSelectMobileBottomCategory?.('effects'),
    },
    {
      id: 'filters',
      label: 'Filters',
      icon: Aperture,
      onRun: () => onSelectMobileBottomCategory?.('filters'),
    },
    {
      id: 'resize',
      label: 'Resize',
      icon: Scaling,
      onRun: () => onSelectMobileBottomCategory?.('resize'),
    },
    {
      id: 'crop',
      label: 'Crop',
      icon: Crop,
      active: activeTool === 'crop',
      onRun: () => onSelectTool?.('crop'),
    },
    {
      id: 'rotate',
      label: 'Rotate',
      icon: RotateCw,
      onRun: () => onEnterRotateMode?.(),
    },
    {
      id: 'flip',
      label: 'Flip',
      icon: FlipHorizontal2,
      onRun: () => onFlipH?.(),
    },
    {
      id: 'layer',
      label: 'Layer',
      icon: Layers,
      onRun: () => onOpenMobilePanel?.('layers'),
    },
    {
      id: 'align',
      label: 'Align',
      icon: AlignCenterHorizontal,
      onRun: () => onAlignLayers?.('center-h'),
    },
    {
      id: 'distribute',
      label: 'Distribute',
      icon: Columns3,
      onRun: () => onDistributeLayers?.('horizontal'),
    },
    {
      id: 'canvas',
      label: 'Canvas',
      icon: Maximize2,
      onRun: () => onOpenCanvasModal?.(),
    },
    {
      id: 'rulers',
      label: 'Rulers',
      icon: Ruler,
      active: Boolean(showRulers),
      onRun: () => onToggleRulers?.(),
    },
    {
      id: 'guides',
      label: 'Guides',
      icon: Grid3x3,
      active: Boolean(showGuides),
      onRun: () => onToggleGuides?.(),
    },
    {
      id: 'eraser',
      label: 'Eraser',
      icon: Eraser,
      active: activeTool === 'eraser',
      onRun: () => onSelectTool?.('eraser'),
    },
    {
      id: 'eyedropper',
      label: 'Eyedropper',
      icon: Pipette,
      active: activeTool === 'eyedropper',
      onRun: () => onSelectTool?.('eyedropper'),
    },
    {
      id: 'remove-bg',
      label: isRemovingBg ? 'Removing…' : 'Remove BG',
      icon: Sparkles,
      disabled: isRemovingBg,
      onRun: () => onRemoveBackground?.(),
    },
    {
      id: 'ai-tools',
      label: 'AI Tools',
      icon: Wand2,
      active: aiPanelOpen,
      onRun: () => setAiPanelOpen(true),
    },
  ];

  return (
    <div ref={wrapRef} className={styles.topToolsWrap} data-testid="mobile-essential-tools">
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
          <LayoutGrid size={16} />
          <span>More</span>
        </button>
      </div>

      {moreOpen && (
        <div className={styles.moreToolsPopover} role="menu" data-testid="mobile-more-tools-menu">
          {MORE_GRID_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                disabled={Boolean(item.disabled)}
                className={`${styles.moreGridBtn} ${item.active ? styles.moreGridBtnActive : ''}`}
                onClick={() => {
                  item.onRun?.();
                  setMoreOpen(false);
                }}
                data-testid={`mobile-more-tool-${item.id}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {aiPanelOpen && (
        <div
          className={styles.mobileAiToolsPopover}
          role="dialog"
          aria-label="AI Image Tools"
          data-testid="mobile-ai-tools-panel"
        >
          <div className={styles.mobileAiHeader}>
            <div className={styles.mobileAiTitleWrap}>
              <Sparkles size={13} />
              <span>AI Image Tools</span>
            </div>
            <button
              type="button"
              className={styles.mobileAiCloseBtn}
              aria-label="Close AI Tools"
              data-testid="mobile-ai-tools-close"
              onClick={() => setAiPanelOpen(false)}
            >
              <X size={14} />
            </button>
          </div>
          <div className={styles.mobileAiList}>
            {AI_IMAGE_TOOLS.map((tool) => {
              const Icon =
                tool.id === 'remove-background'
                  ? Scissors
                  : tool.id === 'object-removal'
                    ? Eraser
                    : tool.id === 'image-extender'
                      ? Maximize2
                      : Wand2;
              const isInteractive = tool.available || tool.id === 'object-removal';
              const isDisabled = !isInteractive || (tool.id === 'remove-background' && isRemovingBg);
              const badgeClass =
                tool.status === 'Available'
                  ? styles.mobileAiBadgeAvailable
                  : tool.status === 'API Required'
                    ? styles.mobileAiBadgeApiRequired
                    : styles.mobileAiBadgeComingSoon;

              return (
                <button
                  key={tool.id}
                  type="button"
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                  className={styles.mobileAiCard}
                  data-testid={`mobile-ai-tool-${tool.id}`}
                  onClick={() => {
                    if (isDisabled) return;
                    if (tool.id === 'remove-background') {
                      setAiPanelOpen(false);
                      onRemoveBackground?.();
                    } else if (tool.id === 'object-removal') {
                      setAiPanelOpen(false);
                      onStartObjectRemoval?.();
                    }
                  }}
                >
                  <div className={`${styles.mobileAiIconBox} ${!tool.available ? styles.mobileAiIconBoxMuted : ''}`}>
                    <Icon size={15} />
                  </div>
                  <div className={styles.mobileAiCardBody}>
                    <div className={styles.mobileAiCardTop}>
                      <span className={styles.mobileAiCardName}>
                        {tool.id === 'remove-background' && isRemovingBg ? 'Removing Background…' : tool.name}
                      </span>
                      <span className={`${styles.mobileAiBadge} ${badgeClass}`}>{tool.status}</span>
                    </div>
                    <span className={styles.mobileAiCardDesc}>{tool.description}</span>
                  </div>
                </button>
              );
            })}
          </div>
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
  // Image ops
  onSelectTool,
  onRotate90CW,
  onFlipH,
  onFlipV,
  onFreeTransform,
  isShapeRotationMode = false,
  onEnterShapeRotationMode,
  onCommitShapeRotation,
  onCancelShapeRotation,
  selectedLayerIds = [],
  onAlignLayers,
  onDistributeLayers,
  onGroupLayers,
  onUngroupLayers,
  isShapeSheetDismissed = false,
  onCloseShapeSheet,
  onOpenCanvasBgModal,
  onUnlockBackground,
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
  const [expandedStyleEffect, setExpandedStyleEffect] = useState(null);
  const [isShapeSheetCollapsed, setIsShapeSheetCollapsed] = useState(false);

  // Adjustment / Effect / Filter / Blur / Noise live preview state
  const backupRef = useRef(null);
  const previewSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const [showBefore, setShowBefore] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      previewSeqRef.current += 1;
    };
  }, []);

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
  const [shapeTab, setShapeTab] = useState('properties');

  useEffect(() => {
    setShapeTab('properties');
    setExpandedStyleEffect(null);
    setIsShapeSheetCollapsed(false);
  }, [selectedLayer?.id]);

  const getTargetRasterLayer = () => {
    if (selectedLayer && (selectedLayer.type === 'image' || selectedLayer.id === 'background')) {
      return selectedLayer;
    }
    return layers.find((l) => l.type === 'image' || l.id === 'background') || layers[0] || null;
  };

  const ensureBackup = () => {
    const target = getTargetRasterLayer();
    if (!target) return null;
    if (backupRef.current) {
      if (backupRef.current.layerId === target.id) return backupRef.current;
      restoreBackup();
    }
    const dataUrl = target.dataUrl || (target.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) return null;
    backupRef.current = { layerId: target.id, dataUrl };
    return backupRef.current;
  };

  const restoreBackup = () => {
    previewSeqRef.current += 1;
    const b = backupRef.current;
    if (b && b.dataUrl) {
      onUpdateLayer?.(b.layerId, { dataUrl: b.dataUrl }, false);
    }
    backupRef.current = null;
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
    if (!b || !b.dataUrl) return;
    const seq = ++previewSeqRef.current;
    const outUrl = await applyFilter(b.dataUrl, opType, value);
    if (
      !mountedRef.current ||
      seq !== previewSeqRef.current ||
      !outUrl ||
      typeof outUrl !== 'string' ||
      (!outUrl.startsWith('data:image/') && !outUrl.startsWith('blob:'))
    ) {
      return;
    }
    onUpdateLayer?.(b.layerId, { dataUrl: outUrl }, false);
  };

  const handleApplyPixelChanges = (label) => {
    previewSeqRef.current += 1;
    const b = backupRef.current;
    const target = b
      ? layers.find((l) => l.id === b.layerId) || getTargetRasterLayer()
      : getTargetRasterLayer();
    const candidateUrl =
      target?.dataUrl && typeof target.dataUrl === 'string' && target.dataUrl.length > 0
        ? target.dataUrl
        : b?.dataUrl;
    if (b && candidateUrl) {
      onCommitProcessedLayer?.(b.layerId, candidateUrl, label);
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
  const isBgCtx = !isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && isProtectedBackgroundLayer(selectedLayer);
  const isImageCtx = !isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && !isBgCtx && (selectedLayer?.type === 'image' || selectedLayer?.type === 'blank');

  if ((!isTextCtx && !isBrushCtx && !isPencilCtx && !isShapeCtx && !isBgCtx && !isImageCtx) || (isShapeCtx && !isTextCtx && !isBrushCtx && !isPencilCtx && isShapeSheetDismissed && !isShapeRotationMode)) {
    return null;
  }

  const signedRotationDeg = (() => {
    const raw = selectedLayer?.rotation ?? 0;
    const norm = ((raw % 360) + 360) % 360;
    const signed = norm > 180 ? norm - 360 : norm;
    return Math.round(signed * 10) / 10;
  })();

  const applySignedRotation = (deg) => {
    if (!selectedLayer) return;
    const clamped = Math.max(-180, Math.min(180, Number(deg) || 0));
    const norm = ((clamped % 360) + 360) % 360;
    onUpdateLayer?.(selectedLayer.id, { rotation: Math.round(norm * 10) / 10 }, false);
  };

  return (
    <section className={styles.contextualStrip} aria-label="Contextual Controls" data-testid="mobile-contextual-panel">
      {isShapeRotationMode && selectedLayer && selectedLayer.type !== 'shape' ? (
        <div className={styles.ctxStack} data-testid="mobile-shape-rotation-controls">
          <div className={styles.shapeHeaderRow}>
            <span className={styles.shapePanelTitle} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <RotateCw size={14} />
              <span>Rotate</span>
            </span>
            <div className={styles.shapeRotateHeaderActions}>
              <span className={styles.valueBadge} data-testid="mobile-rotate-angle-display">
                {signedRotationDeg}°
              </span>
              <button
                type="button"
                className={styles.catPill}
                onClick={onCancelShapeRotation}
                aria-label="Cancel Rotation"
                data-testid="mobile-rotate-cancel-btn"
              >
                <X size={13} /> Cancel
              </button>
              <button
                type="button"
                className={styles.applyBtn}
                onClick={onCommitShapeRotation}
                aria-label="Apply Rotation"
                data-testid="mobile-rotate-done-btn"
              >
                <Check size={13} /> Apply
              </button>
            </div>
          </div>

          <div className={styles.sliderRow}>
            <span className={styles.valueBadge}>-180°</span>
            <input
              type="range"
              min={-180}
              max={180}
              step={0.5}
              value={signedRotationDeg}
              onChange={(e) => applySignedRotation(parseFloat(e.target.value))}
              className={styles.rangeInput}
              style={{ touchAction: 'none' }}
              aria-label="Rotation Angle Slider"
              data-testid="mobile-rotate-slider"
            />
            <span className={styles.valueBadge}>180°</span>
          </div>

          <div className={styles.shapeSizeRow}>
            <label className={styles.shapeDimLabel}>
              <NumericInput
                min={-180}
                max={180}
                step={1}
                shiftStep={15}
                allowNegative
                value={signedRotationDeg}
                onValueChange={(v) => applySignedRotation(v)}
                className={styles.shapeNumInput}
                aria-label="Rotation angle in degrees"
                data-testid="mobile-rotate-angle-input"
              />
              <span>°</span>
            </label>
            <div className={styles.chipRow}>
              <button
                type="button"
                className={styles.catPill}
                onClick={() => applySignedRotation(signedRotationDeg - 90)}
                data-testid="mobile-rotate-left-90"
              >
                <RotateCcw size={12} /> -90°
              </button>
              <button
                type="button"
                className={styles.catPill}
                onClick={() => applySignedRotation(signedRotationDeg + 90)}
                data-testid="mobile-rotate-right-90"
              >
                <RotateCw size={12} /> +90°
              </button>
              <button
                type="button"
                className={styles.catPill}
                onClick={() => applySignedRotation(0)}
                data-testid="mobile-rotate-reset"
              >
                0°
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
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

      {isShapeCtx && (() => {
        const isShapeSelected = selectedLayer?.type === 'shape';
        const curX = Math.round(selectedLayer?.x ?? 0);
        const curY = Math.round(selectedLayer?.y ?? 0);
        const curW = Math.round(selectedLayer?.width ?? 100);
        const curH = Math.round(selectedLayer?.height ?? 100);
        const curOpacity = Math.round(selectedLayer?.opacity ?? 100);
        const isRatioLocked = Boolean(selectedLayer?.lockAspect) && !selectedLayer?.freeTransform;
        const isFreeTransform = Boolean(selectedLayer?.freeTransform);
        const curStrokeW = selectedLayer?.strokeWidth ?? shapeToolOptions?.strokeWidth ?? 0;
        const curStrokeType = selectedLayer?.strokeType || shapeToolOptions?.strokeType || 'solid';
        const maxRadius = Math.max(0, Math.floor(Math.min(curW, curH) / 2));
        const rawRadius = selectedLayer?.borderRadius ?? selectedLayer?.cornerRadii?.tl ?? shapeToolOptions?.borderRadius ?? 0;
        const curRadius = Math.max(0, Math.min(maxRadius, Math.round(Number(rawRadius) || 0)));
        const curStyles = selectedLayer?.styles || {};
        const ds = curStyles.dropShadow || {};
        const ins = curStyles.innerShadow || {};
        const og = curStyles.outerGlow || {};
        const curBlur = selectedLayer?.blur ?? selectedLayer?.filters?.blur ?? 0;
        const curNoise = selectedLayer?.noise ?? selectedLayer?.filters?.noise ?? 0;
        const canGroup = Array.isArray(selectedLayerIds) && selectedLayerIds.length >= 2;
        const canUngroup = Boolean(selectedLayer?.parentId || selectedLayer?.groupId);

        const applyCornerRadius = (rawVal, commit = false) => {
          const clamped = Math.max(0, Math.min(maxRadius, Math.round(Number(rawVal) || 0)));
          if (isShapeSelected) {
            onUpdateLayer?.(
              selectedLayer.id,
              {
                borderRadius: clamped,
                cornerRadii: { tl: clamped, tr: clamped, br: clamped, bl: clamped },
              },
              commit
            );
          } else {
            onUpdateShapeToolOptions?.({ borderRadius: clamped, roundedRectRadius: clamped });
          }
        };

        const SHAPE_PRESET_BTNS = [
          { id: 'rect', label: 'Rectangle', icon: Square },
          { id: 'rounded-rect', label: 'Rounded Rectangle', icon: SquareDashed },
          { id: 'circle', label: 'Circle', icon: Circle },
          { id: 'triangle', label: 'Triangle', icon: Triangle },
          { id: 'star', label: 'Star', icon: Star },
          { id: 'polygon', label: 'Polygon', icon: Hexagon },
        ];

        const handleShapeWChange = (raw) => {
          const newW = Math.max(5, Math.min(8000, parseInt(raw, 10) || 5));
          if (!isShapeSelected) return;
          const ratio = curW / Math.max(1, curH);
          const newH = isRatioLocked ? Math.max(5, Math.round(newW / ratio)) : curH;
          onUpdateLayer?.(selectedLayer.id, { width: newW, height: newH }, true);
        };

        const handleShapeHChange = (raw) => {
          const newH = Math.max(5, Math.min(8000, parseInt(raw, 10) || 5));
          if (!isShapeSelected) return;
          const ratio = curW / Math.max(1, curH);
          const newW = isRatioLocked ? Math.max(5, Math.round(newH * ratio)) : curW;
          onUpdateLayer?.(selectedLayer.id, { width: newW, height: newH }, true);
        };

        const updateShapeStyleEffect = (effectKey, patch, commit = false) => {
          if (!isShapeSelected) return;
          const nextStyles = {
            ...curStyles,
            [effectKey]: {
              ...(curStyles[effectKey] || {}),
              ...patch,
            },
          };
          onUpdateLayer?.(selectedLayer.id, { styles: nextStyles }, commit);
        };

        const activeTab = isShapeRotationMode ? 'rotate' : shapeTab;

        return (
          <div className={styles.ctxStack} data-testid="mobile-shape-panel">
            <div
              className={styles.shapeSheetHandle}
              onClick={() => setIsShapeSheetCollapsed((p) => !p)}
              title={isShapeSheetCollapsed ? 'Expand Shape Properties' : 'Collapse Shape Properties'}
              data-testid="mobile-shape-collapse-handle"
            />
            <div className={styles.shapeHeaderRow}>
              <span className={styles.shapePanelTitle} data-testid="mobile-shape-title">
                {isShapeSelected ? (selectedLayer.name || 'Shape') : 'Shape'}
              </span>
              <button
                type="button"
                className={styles.closeIconBtn}
                onClick={() => {
                  if (isShapeRotationMode) {
                    onCancelShapeRotation?.();
                  }
                  onCloseShapeSheet?.();
                }}
                aria-label="Close Shape Properties"
                data-testid="mobile-shape-close-btn"
              >
                <X size={15} />
              </button>
            </div>

            {!isShapeSheetCollapsed && (
              <>
                <div className={styles.shapeNavRow} role="tablist" aria-label="Shape Sections">
                  {[
                    { id: 'properties', label: 'Properties' },
                    { id: 'transform', label: 'Transform' },
                    { id: 'rotate', label: 'Rotate' },
                    { id: 'style', label: 'Style' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === t.id}
                      className={`${styles.shapeNavBtn} ${activeTab === t.id ? styles.shapeNavBtnActive : ''}`}
                      onClick={() => {
                        if (t.id === 'rotate') {
                          setShapeTab('rotate');
                          if (isShapeSelected && !isShapeRotationMode) {
                            onEnterShapeRotationMode?.();
                          }
                        } else {
                          if (isShapeRotationMode) {
                            onCancelShapeRotation?.();
                          }
                          setShapeTab(t.id);
                        }
                      }}
                      data-testid={`mobile-shape-tab-${t.id}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className={styles.shapeScrollBody} data-testid="mobile-shape-scroll-body">
                {activeTab === 'properties' && (
                  <div className={styles.ctxStack} data-testid="mobile-shape-properties-tab">
                    {isShapeSelected && (
                      <div className={styles.shapeSizeRow}>
                        <span className={styles.sliderLabel}>Size (px)</span>
                        <div className={styles.shapeDimGroup}>
                          <label className={styles.shapeDimLabel}>
                            <span>W</span>
                            <input
                              type="number"
                              min={5}
                              max={8000}
                              value={curW}
                              onChange={(e) => handleShapeWChange(e.target.value)}
                              className={styles.shapeNumInput}
                              aria-label="Shape Width"
                              data-testid="mobile-shape-width-input"
                            />
                          </label>
                          <button
                            type="button"
                            className={`${styles.shapeLockBtn} ${isRatioLocked ? styles.shapeLockBtnActive : ''}`}
                            onClick={() =>
                              onUpdateLayer?.(
                                selectedLayer.id,
                                {
                                  lockAspect: !selectedLayer.lockAspect,
                                  freeTransform: selectedLayer.lockAspect ? selectedLayer.freeTransform : false,
                                },
                                true
                              )
                            }
                            aria-label={isRatioLocked ? 'Unlock Aspect Ratio' : 'Lock Aspect Ratio'}
                            data-testid="mobile-shape-lock-aspect-btn"
                          >
                            {isRatioLocked ? <Link2 size={14} /> : <Unlink2 size={14} />}
                          </button>
                          <label className={styles.shapeDimLabel}>
                            <span>H</span>
                            <input
                              type="number"
                              min={5}
                              max={8000}
                              value={curH}
                              onChange={(e) => handleShapeHChange(e.target.value)}
                              className={styles.shapeNumInput}
                              aria-label="Shape Height"
                              data-testid="mobile-shape-height-input"
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          className={`${styles.transformFreeBtn} ${isFreeTransform ? styles.transformFreeBtnActive : ''}`}
                          onClick={() => {
                            const nextFree = !isFreeTransform;
                            onUpdateLayer?.(
                              selectedLayer.id,
                              {
                                freeTransform: nextFree,
                                lockAspect: nextFree ? false : selectedLayer.lockAspect,
                              },
                              true
                            );
                          }}
                          aria-pressed={isFreeTransform}
                          data-testid="mobile-shape-transform-free-btn"
                        >
                          <SquareDashed size={13} />
                          <span>Transform Free</span>
                        </button>
                      </div>
                    )}

                    <div className={styles.ctxRow}>
                      <span className={styles.sliderLabel}>Fill</span>
                      <input
                        type="color"
                        value={selectedLayer?.fillColor && selectedLayer.fillColor !== 'transparent' ? selectedLayer.fillColor : foregroundColor}
                        onChange={(e) => {
                          if (isShapeSelected) {
                            onUpdateLayer?.(selectedLayer.id, { fillColor: e.target.value }, true);
                          } else {
                            onForegroundColorChange?.(e.target.value);
                          }
                        }}
                        className={styles.colorInput}
                        aria-label="Shape fill"
                        data-testid="mobile-shape-fill-input"
                      />
                      <span className={styles.sliderLabel}>Stroke</span>
                      <input
                        type="color"
                        value={selectedLayer?.strokeColor || shapeToolOptions?.strokeColor || '#ffffff'}
                        onChange={(e) => {
                          if (isShapeSelected) {
                            onUpdateLayer?.(selectedLayer.id, { strokeColor: e.target.value }, true);
                          } else {
                            onUpdateShapeToolOptions?.({ strokeColor: e.target.value });
                          }
                        }}
                        className={styles.colorInput}
                        aria-label="Shape stroke"
                        data-testid="mobile-shape-stroke-input"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={curStrokeW}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
                          if (isShapeSelected) {
                            onUpdateLayer?.(selectedLayer.id, { strokeWidth: val }, true);
                          } else {
                            onUpdateShapeToolOptions?.({ strokeWidth: val });
                          }
                        }}
                        className={styles.shapeNumInput}
                        aria-label="Shape stroke width"
                        data-testid="mobile-shape-stroke-width-input"
                      />
                      <span className={styles.valueBadge}>px</span>
                    </div>

                    <div className={styles.ctxRow}>
                      <span className={styles.sliderLabel}>Radius</span>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1, maxRadius)}
                        value={curRadius}
                        onChange={(e) => applyCornerRadius(e.target.value, false)}
                        className={styles.rangeInput}
                        aria-label="Corner Radius"
                        data-testid="mobile-shape-radius-slider"
                      />
                      <input
                        type="number"
                        min={0}
                        max={maxRadius}
                        value={curRadius}
                        onChange={(e) => applyCornerRadius(e.target.value, true)}
                        className={styles.shapeNumInput}
                        aria-label="Corner Radius Value"
                        data-testid="mobile-shape-radius-input"
                      />
                    </div>

                    {isShapeSelected && (
                      <div className={styles.ctxRow}>
                        <span className={styles.sliderLabel}>Opacity</span>
                        <input
                          type="range"
                          min={5}
                          max={100}
                          value={curOpacity}
                          onChange={(e) =>
                            onUpdateLayer?.(selectedLayer.id, { opacity: Number(e.target.value) }, false)
                          }
                          className={styles.rangeInput}
                          aria-label="Shape Opacity"
                          data-testid="mobile-shape-opacity-slider"
                        />
                        <span className={styles.valueBadge}>{curOpacity}%</span>
                      </div>
                    )}

                    <div className={styles.shapePresetsRow}>
                      <span className={styles.sliderLabel}>Preset</span>
                      <div className={styles.shapePresetIcons}>
                        {SHAPE_PRESET_BTNS.map((st) => {
                          const Icon = st.icon;
                          const isActive = (isShapeSelected ? selectedLayer.shapeType : activeTool) === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              className={`${styles.shapePresetIconBtn} ${isActive ? styles.shapePresetIconBtnActive : ''}`}
                              onClick={() => {
                                if (isShapeSelected) {
                                  onUpdateLayer?.(selectedLayer.id, { shapeType: st.id }, true);
                                } else {
                                  onSelectTool?.(st.id);
                                }
                              }}
                              title={st.label}
                              aria-label={st.label}
                              data-testid={`mobile-shape-preset-${st.id}`}
                            >
                              <Icon size={15} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'transform' && (
                  <div className={styles.ctxStack} data-testid="mobile-shape-transform-tab">
                    {isShapeSelected && (
                      <>
                        <div className={styles.shapeSizeRow}>
                          <span className={styles.sliderLabel}>Pos (px)</span>
                          <div className={styles.shapeDimGroup}>
                            <label className={styles.shapeDimLabel}>
                              <span>X</span>
                              <input
                                type="number"
                                min={-8000}
                                max={8000}
                                value={curX}
                                onChange={(e) =>
                                  onUpdateLayer?.(selectedLayer.id, { x: parseInt(e.target.value, 10) || 0 }, true)
                                }
                                className={styles.shapeNumInput}
                                aria-label="Position X"
                                data-testid="mobile-shape-x-input"
                              />
                            </label>
                            <label className={styles.shapeDimLabel}>
                              <span>Y</span>
                              <input
                                type="number"
                                min={-8000}
                                max={8000}
                                value={curY}
                                onChange={(e) =>
                                  onUpdateLayer?.(selectedLayer.id, { y: parseInt(e.target.value, 10) || 0 }, true)
                                }
                                className={styles.shapeNumInput}
                                aria-label="Position Y"
                                data-testid="mobile-shape-y-input"
                              />
                            </label>
                          </div>
                        </div>

                        <div className={styles.shapeSizeRow}>
                          <span className={styles.sliderLabel}>Size (px)</span>
                          <div className={styles.shapeDimGroup}>
                            <label className={styles.shapeDimLabel}>
                              <span>W</span>
                              <input
                                type="number"
                                min={5}
                                max={8000}
                                value={curW}
                                onChange={(e) => handleShapeWChange(e.target.value)}
                                className={styles.shapeNumInput}
                              />
                            </label>
                            <button
                              type="button"
                              className={`${styles.shapeLockBtn} ${isRatioLocked ? styles.shapeLockBtnActive : ''}`}
                              onClick={() =>
                                onUpdateLayer?.(
                                  selectedLayer.id,
                                  {
                                    lockAspect: !selectedLayer.lockAspect,
                                    freeTransform: selectedLayer.lockAspect ? selectedLayer.freeTransform : false,
                                  },
                                  true
                                )
                              }
                              aria-label="Toggle Aspect Lock"
                            >
                              {isRatioLocked ? <Link2 size={14} /> : <Unlink2 size={14} />}
                            </button>
                            <label className={styles.shapeDimLabel}>
                              <span>H</span>
                              <input
                                type="number"
                                min={5}
                                max={8000}
                                value={curH}
                                onChange={(e) => handleShapeHChange(e.target.value)}
                                className={styles.shapeNumInput}
                              />
                            </label>
                          </div>
                        </div>
                      </>
                    )}

                    <div className={styles.chipRow}>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => {
                          setShapeTab('rotate');
                          onEnterShapeRotationMode?.();
                        }}
                        data-testid="mobile-shape-enter-rotate-btn"
                      >
                        <RotateCw size={12} /> Rotate
                      </button>
                      <button type="button" className={styles.catPill} onClick={onFlipH} data-testid="mobile-shape-flip-h">
                        <FlipHorizontal2 size={12} /> Flip H
                      </button>
                      <button type="button" className={styles.catPill} onClick={onFlipV} data-testid="mobile-shape-flip-v">
                        <FlipVertical2 size={12} /> Flip V
                      </button>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => onAlignLayers?.('center-h')}
                        data-testid="mobile-shape-align-h"
                      >
                        <AlignCenterHorizontal size={12} /> Align H
                      </button>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => onAlignLayers?.('middle-v')}
                        data-testid="mobile-shape-align-v"
                      >
                        <AlignCenterHorizontal size={12} /> Align V
                      </button>
                      {selectedLayerIds.length >= 3 && (
                        <button
                          type="button"
                          className={styles.catPill}
                          onClick={() => onDistributeLayers?.('horizontal')}
                          data-testid="mobile-shape-distribute"
                        >
                          <Columns3 size={12} /> Distribute
                        </button>
                      )}
                      {canGroup && (
                        <button
                          type="button"
                          className={styles.catPill}
                          onClick={() => onGroupLayers?.()}
                          data-testid="mobile-shape-group"
                        >
                          <FolderPlus size={12} /> Group
                        </button>
                      )}
                      {canUngroup && (
                        <button
                          type="button"
                          className={styles.catPill}
                          onClick={() => onUngroupLayers?.()}
                          data-testid="mobile-shape-ungroup"
                        >
                          <FolderMinus size={12} /> Ungroup
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'rotate' && isShapeSelected && (
                  <div className={styles.ctxStack} data-testid="mobile-shape-rotation-controls">
                    <div className={styles.rotateSliderRow}>
                      <span className={styles.rotateBoundLabel}>-180°</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={0.5}
                        value={signedRotationDeg}
                        onChange={(e) => applySignedRotation(parseFloat(e.target.value))}
                        className={`${styles.rangeInput} ${styles.rotateRangeInput}`}
                        aria-label="Rotation angle slider"
                        data-testid="mobile-rotate-slider"
                      />
                      <span className={styles.rotateBoundLabel}>180°</span>
                      <span className={styles.valueBadge} data-testid="mobile-rotate-angle-display">
                        {signedRotationDeg}°
                      </span>
                    </div>

                    <div className={styles.rotateActionsRow}>
                      <NumericInput
                        min={-180}
                        max={180}
                        step={1}
                        shiftStep={15}
                        precision={1}
                        allowNegative
                        value={signedRotationDeg}
                        onValueChange={(v) => applySignedRotation(v)}
                        className={styles.shapeNumInput}
                        aria-label="Rotation angle in degrees"
                        data-testid="mobile-rotate-angle-input"
                      />
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => {
                          const next = Math.max(-180, Math.min(180, signedRotationDeg - 90));
                          applySignedRotation(next);
                        }}
                        data-testid="mobile-rotate-left-90"
                      >
                        <RotateCcw size={12} /> -90°
                      </button>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => {
                          const next = Math.max(-180, Math.min(180, signedRotationDeg + 90));
                          applySignedRotation(next);
                        }}
                        data-testid="mobile-rotate-right-90"
                      >
                        <RotateCw size={12} /> +90°
                      </button>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => applySignedRotation(0)}
                        data-testid="mobile-rotate-reset"
                      >
                        0°
                      </button>
                      <button
                        type="button"
                        className={styles.catPill}
                        onClick={() => {
                          onCancelShapeRotation?.();
                          setShapeTab('properties');
                        }}
                        data-testid="mobile-rotate-cancel-btn"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={styles.applyBtn}
                        onClick={() => {
                          onCommitShapeRotation?.();
                          setShapeTab('properties');
                        }}
                        data-testid="mobile-rotate-done-btn"
                      >
                        <Check size={13} /> Apply
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'style' && (
                  <div className={styles.shapeAccordionList} data-testid="mobile-shape-style-tab">
                    {/* 1. Drop Shadow */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'shadow' ? null : 'shadow'))}
                          data-testid="mobile-shape-style-shadow-toggle"
                        >
                          {expandedStyleEffect === 'shadow' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Shadow</span>
                        </button>
                        {isShapeSelected && (
                          <button
                            type="button"
                            className={`${styles.effectToggleBtn} ${ds.enabled ? styles.effectToggleBtnOn : ''}`}
                            onClick={() => updateShapeStyleEffect('dropShadow', { enabled: !ds.enabled }, true)}
                          >
                            {ds.enabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                      </div>
                      {expandedStyleEffect === 'shadow' && isShapeSelected && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Blur</span>
                            <input
                              type="range"
                              min={0}
                              max={80}
                              value={ds.blur ?? 20}
                              onChange={(e) => updateShapeStyleEffect('dropShadow', { enabled: true, blur: Number(e.target.value) })}
                              className={styles.rangeInput}
                            />
                            <span className={styles.valueBadge}>{ds.blur ?? 20}px</span>
                          </div>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Distance</span>
                            <input
                              type="range"
                              min={0}
                              max={60}
                              value={ds.distance ?? 10}
                              onChange={(e) => updateShapeStyleEffect('dropShadow', { enabled: true, distance: Number(e.target.value) })}
                              className={styles.rangeInput}
                            />
                            <input
                              type="color"
                              value={ds.color || '#000000'}
                              onChange={(e) => updateShapeStyleEffect('dropShadow', { enabled: true, color: e.target.value }, true)}
                              className={styles.colorInput}
                              aria-label="Shadow color"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. Inner Shadow */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'innerShadow' ? null : 'innerShadow'))}
                          data-testid="mobile-shape-style-inner-shadow-toggle"
                        >
                          {expandedStyleEffect === 'innerShadow' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Inner Shadow</span>
                        </button>
                        {isShapeSelected && (
                          <button
                            type="button"
                            className={`${styles.effectToggleBtn} ${ins.enabled ? styles.effectToggleBtnOn : ''}`}
                            onClick={() => updateShapeStyleEffect('innerShadow', { enabled: !ins.enabled }, true)}
                          >
                            {ins.enabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                      </div>
                      {expandedStyleEffect === 'innerShadow' && isShapeSelected && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Blur</span>
                            <input
                              type="range"
                              min={0}
                              max={60}
                              value={ins.blur ?? 8}
                              onChange={(e) => updateShapeStyleEffect('innerShadow', { enabled: true, blur: Number(e.target.value) })}
                              className={styles.rangeInput}
                            />
                            <span className={styles.valueBadge}>{ins.blur ?? 8}px</span>
                          </div>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Distance</span>
                            <input
                              type="range"
                              min={0}
                              max={40}
                              value={ins.distance ?? 5}
                              onChange={(e) => updateShapeStyleEffect('innerShadow', { enabled: true, distance: Number(e.target.value) })}
                              className={styles.rangeInput}
                            />
                            <input
                              type="color"
                              value={ins.color || '#000000'}
                              onChange={(e) => updateShapeStyleEffect('innerShadow', { enabled: true, color: e.target.value }, true)}
                              className={styles.colorInput}
                              aria-label="Inner shadow color"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 3. Outer Glow */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'outerGlow' ? null : 'outerGlow'))}
                          data-testid="mobile-shape-style-glow-toggle"
                        >
                          {expandedStyleEffect === 'outerGlow' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Outer Glow</span>
                        </button>
                        {isShapeSelected && (
                          <button
                            type="button"
                            className={`${styles.effectToggleBtn} ${og.enabled ? styles.effectToggleBtnOn : ''}`}
                            onClick={() => updateShapeStyleEffect('outerGlow', { enabled: !og.enabled }, true)}
                          >
                            {og.enabled ? 'ON' : 'OFF'}
                          </button>
                        )}
                      </div>
                      {expandedStyleEffect === 'outerGlow' && isShapeSelected && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Blur</span>
                            <input
                              type="range"
                              min={0}
                              max={80}
                              value={og.blur ?? 16}
                              onChange={(e) => updateShapeStyleEffect('outerGlow', { enabled: true, blur: Number(e.target.value) })}
                              className={styles.rangeInput}
                            />
                            <input
                              type="color"
                              value={og.color || '#a855f7'}
                              onChange={(e) => updateShapeStyleEffect('outerGlow', { enabled: true, color: e.target.value }, true)}
                              className={styles.colorInput}
                              aria-label="Outer glow color"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 4. Blur */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'blur' ? null : 'blur'))}
                          data-testid="mobile-shape-style-blur-toggle"
                        >
                          {expandedStyleEffect === 'blur' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Blur</span>
                        </button>
                        <span className={styles.valueBadge}>{curBlur}px</span>
                      </div>
                      {expandedStyleEffect === 'blur' && isShapeSelected && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Radius</span>
                            <input
                              type="range"
                              min={0}
                              max={50}
                              value={curBlur}
                              onChange={(e) =>
                                onUpdateLayer?.(selectedLayer.id, { blur: Number(e.target.value) }, false)
                              }
                              className={styles.rangeInput}
                            />
                            <span className={styles.valueBadge}>{curBlur}px</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 5. Noise */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'noise' ? null : 'noise'))}
                          data-testid="mobile-shape-style-noise-toggle"
                        >
                          {expandedStyleEffect === 'noise' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Noise</span>
                        </button>
                        <span className={styles.valueBadge}>{curNoise}%</span>
                      </div>
                      {expandedStyleEffect === 'noise' && isShapeSelected && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Amount</span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={curNoise}
                              onChange={(e) =>
                                onUpdateLayer?.(selectedLayer.id, { noise: Number(e.target.value) }, false)
                              }
                              className={styles.rangeInput}
                              data-testid="mobile-shape-style-noise-slider"
                            />
                            <span className={styles.valueBadge}>{curNoise}%</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 6. Stroke Styles */}
                    <div className={styles.shapeAccordionCard}>
                      <div className={styles.shapeAccordionHeader}>
                        <button
                          type="button"
                          className={styles.shapeAccordionTrigger}
                          onClick={() => setExpandedStyleEffect((p) => (p === 'stroke' ? null : 'stroke'))}
                          data-testid="mobile-shape-style-stroke-toggle"
                        >
                          {expandedStyleEffect === 'stroke' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>Stroke Styles</span>
                        </button>
                        <span className={styles.valueBadge}>{curStrokeType}</span>
                      </div>
                      {expandedStyleEffect === 'stroke' && (
                        <div className={styles.shapeAccordionBody}>
                          <div className={styles.chipRow}>
                            {['solid', 'dashed', 'dotted'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                className={`${styles.catPill} ${curStrokeType === st ? styles.catPillActive : ''}`}
                                onClick={() => {
                                  if (isShapeSelected) onUpdateLayer?.(selectedLayer.id, { strokeType: st }, true);
                                  else onUpdateShapeToolOptions?.({ strokeType: st });
                                }}
                              >
                                {st.charAt(0).toUpperCase() + st.slice(1)}
                              </button>
                            ))}
                          </div>
                          <div className={styles.ctxRow}>
                            <span className={styles.sliderLabel}>Width</span>
                            <input
                              type="range"
                              min={0}
                              max={50}
                              value={curStrokeW}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (isShapeSelected) onUpdateLayer?.(selectedLayer.id, { strokeWidth: val }, false);
                                else onUpdateShapeToolOptions?.({ strokeWidth: val });
                              }}
                              className={styles.rangeInput}
                            />
                            <span className={styles.valueBadge}>{curStrokeW}px</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                </div>
              </>
            )}
          </div>
        );
      })()}

      {isBgCtx && (
        <div className={styles.ctxStack} data-testid="mobile-background-panel">
          <div className={styles.shapeHeaderRow}>
            <span className={styles.shapePanelTitle}>{selectedLayer?.name || 'Background'}</span>
            <div className={styles.chipRow}>
              <button
                type="button"
                className={styles.catPill}
                onClick={() => onOpenCanvasBgModal?.()}
                data-testid="mobile-bg-color-btn"
              >
                <Palette size={12} /> Background Color
              </button>
              <button
                type="button"
                className={styles.catPill}
                onClick={() => onUnlockBackground?.()}
                data-testid="mobile-bg-unlock-btn"
              >
                <Unlock size={12} /> Unlock
              </button>
            </div>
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
              aria-label="Background Opacity"
              data-testid="mobile-bg-opacity-slider"
            />
            <span className={styles.valueBadge}>{selectedLayer?.opacity ?? 100}%</span>
          </div>
        </div>
      )}

      {isImageCtx && (
        <div className={styles.ctxStack}>
          <div className={styles.chipRow}>
            <button type="button" className={styles.catPill} onClick={() => onSelectTool?.('crop')}>
              <Crop size={12} /> Crop
            </button>
            <button
              type="button"
              className={styles.catPill}
              onClick={onEnterShapeRotationMode || onRotate90CW}
              data-testid="mobile-image-enter-rotate-btn"
            >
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
        </>
      )}
    </section>
  );
}

export function MobileObjectRemovalBar({
  objectRemovalState,
  onToolChange,
  onBrushSizeChange,
  onUndo,
  onRedo,
  onClear,
  onCancel,
  onExecute,
}) {
  if (!objectRemovalState?.active) return null;

  return (
    <div
      className={styles.mobileObjRemovalBar}
      data-testid="mobile-object-removal-bar"
      role="toolbar"
      aria-label="Object Removal Mask Controls"
    >
      <div className={styles.mobileObjRemovalRow}>
        <button
          type="button"
          className={`${styles.mobileObjRemovalBtn} ${objectRemovalState.tool === 'brush' ? styles.mobileObjRemovalBtnActive : ''}`}
          disabled={Boolean(objectRemovalState.isProcessing)}
          onClick={() => onToolChange?.('brush')}
          data-testid="mobile-object-removal-brush-btn"
        >
          <Paintbrush size={13} />
          <span>Brush</span>
        </button>
        <button
          type="button"
          className={`${styles.mobileObjRemovalBtn} ${objectRemovalState.tool === 'eraser' ? styles.mobileObjRemovalBtnActive : ''}`}
          disabled={Boolean(objectRemovalState.isProcessing)}
          onClick={() => onToolChange?.('eraser')}
          data-testid="mobile-object-removal-eraser-btn"
        >
          <Eraser size={13} />
          <span>Eraser</span>
        </button>
        <button
          type="button"
          className={styles.mobileObjRemovalBtn}
          disabled={!objectRemovalState.canUndo || Boolean(objectRemovalState.isProcessing)}
          onClick={() => onUndo?.()}
          data-testid="mobile-object-removal-undo-btn"
          aria-label="Undo Mask Stroke"
        >
          <Undo2 size={13} />
        </button>
        <button
          type="button"
          className={styles.mobileObjRemovalBtn}
          disabled={!objectRemovalState.canRedo || Boolean(objectRemovalState.isProcessing)}
          onClick={() => onRedo?.()}
          data-testid="mobile-object-removal-redo-btn"
          aria-label="Redo Mask Stroke"
        >
          <Redo2 size={13} />
        </button>
        <button
          type="button"
          className={styles.mobileObjRemovalBtn}
          disabled={!objectRemovalState.hasMask || Boolean(objectRemovalState.isProcessing)}
          onClick={() => onClear?.()}
          data-testid="mobile-object-removal-clear-btn"
          aria-label="Clear Selection"
        >
          <Trash2 size={13} />
        </button>
        <button
          type="button"
          className={styles.mobileObjRemovalBtn}
          onClick={() => onCancel?.()}
          data-testid="mobile-object-removal-cancel-btn"
        >
          <X size={13} />
          <span>Cancel</span>
        </button>
      </div>
      <div className={styles.mobileObjRemovalRow}>
        <label className={styles.mobileObjRemovalSliderWrap}>
          <span>Size</span>
          <input
            type="range"
            min={4}
            max={120}
            disabled={Boolean(objectRemovalState.isProcessing)}
            value={objectRemovalState.brushSize ?? 32}
            onChange={(e) => onBrushSizeChange?.(Number(e.target.value))}
            className={styles.mobileObjRemovalSlider}
            style={{
              '--slider-pct': `${Math.round((((objectRemovalState.brushSize ?? 32) - 4) / (120 - 4)) * 100)}%`,
            }}
            data-testid="mobile-object-removal-size-slider"
          />
          <span className={styles.mobileObjRemovalSizeValue} data-testid="mobile-object-removal-size-value">
            {objectRemovalState.brushSize ?? 32} px
          </span>
        </label>
        <button
          type="button"
          className={styles.mobileObjRemovalPrimaryBtn}
          disabled={!objectRemovalState.hasMask || Boolean(objectRemovalState.isProcessing)}
          onClick={() => onExecute?.()}
          data-testid="mobile-object-removal-execute-btn"
        >
          <Sparkles size={13} />
          <span>{objectRemovalState.isProcessing ? 'Removing…' : 'Remove Object'}</span>
        </button>
      </div>
    </div>
  );
}
