import { useState, useEffect, useMemo } from 'react';
import {
  LayoutGrid,
  Star,
  Spline,
  Waves,
  Box,
  Layers,
  Sparkles,
  RotateCcw,
  Check,
  PenTool,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import {
  modalStyles,
  ModalHeader,
  useDraggableModal,
  useModalBehavior,
} from './ModalSystem';
import {
  WARP_STYLES,
  generateParametricPathPoints,
  computePathTextLayout,
  computeWarpedTextLayout,
} from '../utils/typographyEngine';
import { generateSvgPath } from '../utils/vectorPathUtils';
import { BLEND_MODE_GROUPS } from '../utils/layerEffectsCompositor';
import styles from './TextStylesModal.module.css';

const DEFAULT_WARP = {
  style: 'none',
  orientation: 'horizontal',
  bend: 50,
  hDistortion: 0,
  vDistortion: 0,
  hScale: 100,
  vScale: 100,
  rotation: 0,
  curveIntensity: 50,
};

const DEFAULT_EXTRUSION = {
  enabled: false,
  depth: 24,
  angle: 135,
  perspective: 30,
  bevelSize: 8,
  color: '#3b0764',
  highlightColor: '#fef08a',
  shadowColor: '#0f172a',
  lightAngle: 135,
  lightIntensity: 85,
  material: 'gold',
};

const SIX_TABS = [
  { id: 'presets', label: 'Presets', icon: Star },
  { id: 'path', label: 'Path Text', icon: Spline },
  { id: 'warp', label: 'Warp', icon: Waves },
  { id: '3d', label: '3D & Depth', icon: Box },
  { id: 'effects', label: 'Effects', icon: Layers },
  { id: 'creative', label: 'Creative', icon: Sparkles },
];

const PRESET_FILTERS = [
  { id: 'all', label: 'All Presets' },
  { id: 'logo', label: 'Logo & Branding' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'badge', label: 'Badge & Emblem' },
  { id: 'ribbon', label: 'Ribbon & Banner' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimal' },
];

const PRESET_CARDS = [
  {
    id: 'luxury-collection',
    label: 'LUXURY',
    sub: 'COLLECTION',
    filter: 'luxury',
    previewStyle: {
      background: 'linear-gradient(180deg, #fef08a 0%, #f59e0b 55%, #92400e 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      fontFamily: 'Georgia, serif',
      fontWeight: 800,
      letterSpacing: '2px',
    },
    patch: {
      textStyleId: 'luxury-collection',
      fontWeight: '800',
      letterSpacing: 3,
      extrusion3D: { ...DEFAULT_EXTRUSION, enabled: true, depth: 6, angle: 135, color: '#78350f', material: 'gold' },
      styles: { bevelEmboss: { enabled: true, style: 'inner-bevel', size: 4, depth: 150, angle: 135 } },
    },
  },
  {
    id: 'driving-school',
    label: 'Driving',
    sub: 'School',
    filter: 'logo',
    previewStyle: {
      color: '#ffffff',
      fontStyle: 'italic',
      fontWeight: 800,
      textShadow: '0 3px 0 #dc2626',
    },
    patch: {
      textStyleId: 'driving-school',
      fontWeight: '800',
      fontStyle: 'italic',
      color: '#ffffff',
      warp: { ...DEFAULT_WARP, style: 'rise', bend: 25 },
      styles: { dropShadow: { enabled: true, blendMode: 'normal', color: '#dc2626', opacity: 95, angle: 135, distance: 6, spread: 0, blur: 0 } },
    },
  },
  {
    id: 'certified-badge',
    label: 'CERTIFIED',
    sub: 'DRIVING',
    filter: 'badge',
    previewStyle: {
      color: '#fef08a',
      fontWeight: 900,
      border: '2px solid #dc2626',
      background: '#7f1d1d',
      padding: '3px 10px',
      borderRadius: '999px',
    },
    patch: {
      textStyleId: 'certified-badge',
      fontWeight: '900',
      letterSpacing: 2,
      color: '#fef08a',
      strokeWidth: 2,
      strokeColor: '#dc2626',
      warp: { ...DEFAULT_WARP, style: 'none', bend: 0 },
      styles: { dropShadow: { enabled: true, blendMode: 'multiply', color: '#000000', opacity: 75, angle: 135, distance: 6, spread: 0, blur: 8 } },
    },
  },
  {
    id: 'premium-brand',
    label: 'PREMIUM',
    sub: 'BRAND',
    filter: 'logo',
    previewStyle: {
      background: 'linear-gradient(180deg, #fde68a 0%, #d97706 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      fontWeight: 900,
      letterSpacing: '1.5px',
    },
    patch: {
      textStyleId: 'premium-brand',
      fontWeight: '900',
      letterSpacing: 2,
      extrusion3D: { ...DEFAULT_EXTRUSION, enabled: true, depth: 8, angle: 135, color: '#451a03', material: 'gold' },
    },
  },
  {
    id: 'vintage-est',
    label: 'Vintage',
    sub: 'EST. 1990',
    filter: 'ribbon',
    previewStyle: {
      color: '#fde68a',
      fontFamily: 'Georgia, serif',
      fontStyle: 'italic',
      fontWeight: 800,
      textShadow: '2px 2px 0 #78350f',
    },
    patch: {
      textStyleId: 'vintage-est',
      fontWeight: '800',
      color: '#fde68a',
      warp: { ...DEFAULT_WARP, style: 'arc', bend: 20 },
      styles: { dropShadow: { enabled: true, blendMode: 'multiply', color: '#451a03', opacity: 85, angle: 135, distance: 5, spread: 0, blur: 0 } },
    },
  },
  {
    id: 'creative-neon',
    label: 'Creative',
    sub: 'NEON',
    filter: 'editorial',
    previewStyle: {
      color: '#fdf4ff',
      fontStyle: 'italic',
      fontWeight: 800,
      textShadow: '0 0 8px #d946ef, 0 0 18px #38bdf8',
    },
    patch: {
      textStyleId: 'creative-neon',
      color: '#fdf4ff',
      styles: {
        outerGlow: { enabled: true, blendMode: 'screen', color: '#d946ef', opacity: 95, spread: 8, blur: 20 },
        innerGlow: { enabled: true, blendMode: 'screen', color: '#ffffff', opacity: 75, blur: 6 },
      },
    },
  },
  {
    id: 'gold-edition',
    label: 'GOLD',
    sub: 'EDITION',
    filter: 'luxury',
    previewStyle: {
      background: 'linear-gradient(180deg, #fef9c3 0%, #f59e0b 55%, #b45309 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      fontWeight: 900,
    },
    patch: {
      textStyleId: 'gold-edition',
      fontWeight: '900',
      extrusion3D: { ...DEFAULT_EXTRUSION, enabled: true, depth: 12, angle: 135, color: '#78350f', material: 'gold' },
      styles: { bevelEmboss: { enabled: true, style: 'inner-bevel', size: 5, depth: 160, angle: 135 } },
    },
  },
  {
    id: 'modern-type',
    label: 'MODERN',
    sub: 'TYPE',
    filter: 'minimal',
    previewStyle: {
      color: '#ffffff',
      fontWeight: 800,
      letterSpacing: '2px',
    },
    patch: {
      textStyleId: 'modern-type',
      fontWeight: '800',
      letterSpacing: 3,
      extrusion3D: { ...DEFAULT_EXTRUSION, enabled: false },
      warp: { ...DEFAULT_WARP, style: 'none', bend: 0 },
      styles: {},
    },
  },
];

const PATH_TYPES = [
  { id: 'circle', label: 'Circle', glyph: '◯' },
  { id: 'ellipse', label: 'Ellipse', glyph: '⬭' },
  { id: 'arc', label: 'Arc', glyph: '⌒' },
  { id: 'custom', label: 'Custom Path', glyph: '∿' },
  { id: 'shape', label: 'From Shape', glyph: '□' },
];

const WARP_CARDS = [
  { id: 'arc', label: 'Arc' },
  { id: 'arch', label: 'Arch' },
  { id: 'bulge', label: 'Bulge' },
  { id: 'shell-upper', label: 'Shell' },
  { id: 'wave', label: 'Wave' },
  { id: 'flag', label: 'Flag' },
  { id: 'rise', label: 'Rise' },
  { id: 'fish', label: 'Fish' },
  { id: 'twist', label: 'Twist' },
  { id: 'inflate', label: 'Inflate' },
  { id: 'squeeze', label: 'Squeeze' },
  { id: 'custom-curve', label: 'Custom' },
];

const STYLE_3D_CARDS = [
  { id: 'extrude', label: 'Extrude', material: 'standard', depth: 20, sampleStyle: { color: '#f8fafc', textShadow: '2px 2px 0 #7c3aed, 4px 4px 0 #4c1d95' } },
  { id: 'bevel', label: 'Bevel', material: 'standard', depth: 6, bevel: true, sampleStyle: { color: '#e2e8f0', textShadow: '-1px -1px 0 #fff, 2px 2px 3px #000' } },
  { id: 'emboss', label: 'Emboss', material: 'standard', depth: 4, emboss: true, sampleStyle: { color: '#cbd5e1', textShadow: '-1px -1px 0 #fff, 1px 1px 2px #0f172a' } },
  { id: 'metal', label: 'Metal', material: 'metallic', depth: 12, sampleStyle: { background: 'linear-gradient(180deg, #e2e8f0, #64748b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' } },
  { id: 'chrome', label: 'Chrome', material: 'chrome', depth: 14, sampleStyle: { background: 'linear-gradient(180deg, #fff 0%, #94a3b8 48%, #1e293b 52%, #e2e8f0 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' } },
  { id: 'gold', label: 'Gold', material: 'gold', depth: 24, sampleStyle: { background: 'linear-gradient(180deg, #fef08a, #f59e0b, #92400e)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' } },
  { id: 'silver', label: 'Silver', material: 'silver', depth: 10, sampleStyle: { background: 'linear-gradient(180deg, #f8fafc, #cbd5e1, #475569)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' } },
  { id: 'stone', label: 'Stone', material: 'stone', depth: 8, sampleStyle: { color: '#94a3b8', textShadow: '1px 1px 0 #1e293b' } },
  { id: 'plastic', label: 'Plastic', material: 'plastic', depth: 12, sampleStyle: { color: '#c084fc', textShadow: '0 2px 4px rgba(0,0,0,0.6)' } },
];

const EFFECT_CARDS = [
  { id: 'gradientOverlay', label: 'Gradient', sampleStyle: { background: 'linear-gradient(90deg, #873bfa, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' } },
  { id: 'outline', label: 'Outline', sampleStyle: { color: 'transparent', WebkitTextStroke: '1.5px #ffffff' } },
  { id: 'outerGlow', label: 'Glow', sampleStyle: { color: '#fdf4ff', textShadow: '0 0 10px #d946ef' } },
  { id: 'dropShadow', label: 'Shadow', sampleStyle: { color: '#ffffff', textShadow: '3px 3px 6px rgba(0,0,0,0.95)' } },
  { id: 'innerGlow', label: 'Inner Glow', sampleStyle: { color: '#e0f2fe', textShadow: '0 0 6px #38bdf8' } },
  { id: 'stroke', label: 'Stroke', sampleStyle: { color: '#ffffff', WebkitTextStroke: '1.5px #873bfa' } },
];

const CREATIVE_CARDS = [
  { id: 'badge', label: 'Badge', groupTemplate: 'circular-badge', pathAction: 'circle', sample: '✪' },
  { id: 'ribbon', label: 'Ribbon', groupTemplate: 'curved-ribbon', warpStyle: 'arc', sample: '▬' },
  { id: 'emblem', label: 'Emblem', groupTemplate: 'circular-badge', pathAction: 'circle', sample: '⛨' },
  { id: 'vintage', label: 'Vintage', groupTemplate: 'vintage-stamp', pathAction: 'circle', sample: '◎' },
  { id: 'luxury', label: 'Luxury', material: 'gold', sample: '♛' },
  { id: 'layered', label: 'Layered', layered: true, sample: '❐' },
];

export function TextStylesModal({
  isOpen,
  layer,
  shapeLayers = [],
  onPreviewStyle,
  onApplyStyle,
  onSelectPathType,
  onApplyGroupPreset,
  onStartCustomPath,
  onCancel,
}) {
  const [activeTab, setActiveTab] = useState('presets');
  const [presetFilter, setPresetFilter] = useState('all');
  const [selectedPresetId, setSelectedPresetId] = useState('luxury-collection');
  const [selected3DId, setSelected3DId] = useState('gold');
  const [selectedEffectId, setSelectedEffectId] = useState('gradientOverlay');
  const [selectedCreativeId, setSelectedCreativeId] = useState('ribbon');
  const [ribbonColor, setRibbonColor] = useState('#b91c1c');
  const [ribbonCurve, setRibbonCurve] = useState(35);
  const [livePreview, setLivePreview] = useState(true);

  const [draftState, setDraftState] = useState(() => ({
    textMode: layer?.textMode || 'horizontal',
    pathType: layer?.pathType || 'circle',
    pathLayerId: layer?.pathLayerId || '',
    pathPlacement: layer?.pathPlacement || 'above',
    radius: layer?.radius ?? 140,
    radiusY: layer?.radiusY ?? 90,
    startAngle: layer?.startAngle ?? 0,
    endAngle: layer?.endAngle ?? 360,
    pathBaselineShift: layer?.pathBaselineShift ?? 0,
    pathSpacingPct: layer?.pathSpacingPct ?? 0,
    flipSide: Boolean(layer?.flipSide),
    reverseDirection: Boolean(layer?.reverseDirection),
    align: layer?.align || 'center',
    warp: { ...DEFAULT_WARP, ...(layer?.warp || {}) },
    extrusion3D: { ...DEFAULT_EXTRUSION, ...(layer?.extrusion3D || {}) },
    styles: layer?.styles || {},
    blendMode: layer?.blendMode || 'normal',
    opacity: layer?.opacity ?? 100,
    color: layer?.color || '#ffffff',
  }));

  const { modalRef, position, dragHandleProps } = useDraggableModal({
    isOpen,
    defaultWidth: 780,
    defaultHeight: 540,
    persistKey: 'text-styles-6tab-v1',
  });

  useEffect(() => {
    if (isOpen && layer) {
      setDraftState({
        textMode: layer.textMode || 'horizontal',
        pathType: layer.pathType || 'circle',
        pathLayerId: layer.pathLayerId || '',
        pathPlacement: layer.pathPlacement || 'above',
        radius: layer.radius ?? 140,
        radiusY: layer.radiusY ?? 90,
        startAngle: layer.startAngle ?? 0,
        endAngle: layer.endAngle ?? 360,
        pathBaselineShift: layer.pathBaselineShift ?? 0,
        pathSpacingPct: layer.pathSpacingPct ?? 0,
        flipSide: Boolean(layer.flipSide),
        reverseDirection: Boolean(layer.reverseDirection),
        align: layer.align || 'center',
        warp: { ...DEFAULT_WARP, ...(layer.warp || {}) },
        extrusion3D: { ...DEFAULT_EXTRUSION, ...(layer.extrusion3D || {}) },
        styles: layer.styles || {},
        blendMode: layer.blendMode || 'normal',
        opacity: layer.opacity ?? 100,
        color: layer.color || '#ffffff',
      });
      setSelectedPresetId(layer.textStyleId || 'luxury-collection');
      if (layer.textMode === 'path') setActiveTab('path');
      else if (layer.extrusion3D?.enabled) setActiveTab('3d');
      else if (layer.warp?.style && layer.warp.style !== 'none') setActiveTab('warp');
      else setActiveTab('presets');
      setLivePreview(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useModalBehavior({
    isOpen,
    dialogRef: modalRef,
    trapFocus: false,
    preventEscapeClose: false,
    onEscape: onCancel,
    capture: false,
  });

  const canvasTextPreview = String(layer?.text || 'Text').trim() || 'Text';

  const pathMiniPreview = useMemo(() => {
    if (activeTab !== 'path') return null;
    const param = generateParametricPathPoints(
      {
        pathType: draftState.pathType === 'custom' || draftState.pathType === 'shape' ? 'arc' : draftState.pathType,
        radius: 64,
        radiusY: 42,
        startAngle: draftState.startAngle,
        endAngle: draftState.endAngle,
      },
      115,
      90
    );
    const layout = computePathTextLayout(canvasTextPreview.slice(0, 22), param.points, param.closed, {
      ...layer,
      ...draftState,
      fontSize: 12,
    });
    return { d: generateSvgPath(param.points, param.closed), glyphs: layout.glyphs };
  }, [activeTab, draftState, canvasTextPreview, layer]);

  const warpMiniPreview = useMemo(() => {
    if (activeTab !== 'warp') return null;
    const layout = computeWarpedTextLayout(canvasTextPreview.slice(0, 14), {
      ...layer,
      fontSize: 22,
      width: 210,
      height: 110,
      align: 'center',
      warp: draftState.warp,
    });
    return layout.glyphs;
  }, [activeTab, draftState.warp, canvasTextPreview, layer]);

  const filteredPresets = useMemo(() => {
    if (presetFilter === 'all') return PRESET_CARDS;
    return PRESET_CARDS.filter((p) => p.filter === presetFilter);
  }, [presetFilter]);

  if (!isOpen || !layer) return null;

  const emitPreview = (nextState) => {
    if (livePreview) {
      onPreviewStyle?.(nextState);
    }
  };

  const patchDraft = (patch) => {
    const next = { ...draftState, ...patch };
    setDraftState(next);
    emitPreview(next);
  };

  const handleSelectPreset = (preset) => {
    setSelectedPresetId(preset.id);
    const next = {
      ...draftState,
      textMode: 'horizontal',
      orientation: 'horizontal',
      pathType: 'circle',
      pathLayerId: '',
      pathClosed: false,
      strokeWidth: 0,
      ...preset.patch,
      warp: preset.patch.warp ? { ...DEFAULT_WARP, ...preset.patch.warp } : { ...DEFAULT_WARP, style: 'none', bend: 0 },
      extrusion3D: preset.patch.extrusion3D ? { ...DEFAULT_EXTRUSION, ...preset.patch.extrusion3D } : { ...DEFAULT_EXTRUSION, enabled: false },
      styles: preset.patch.styles !== undefined ? preset.patch.styles : {},
    };
    setDraftState(next);
    emitPreview(next);
  };

  const handleChoosePathType = (ptId) => {
    const nextPatch = {
      textMode: 'path',
      pathType: ptId,
      ...(ptId === 'circle' || ptId === 'ellipse' ? { startAngle: 0, endAngle: 360 } : {}),
      ...(ptId === 'arc' ? { startAngle: -155, endAngle: -25 } : {}),
    };
    const next = { ...draftState, ...nextPatch };
    setDraftState(next);
    if (ptId !== 'shape' && onSelectPathType) {
      const createdId = onSelectPathType(layer.id, ptId, next);
      if (createdId) {
        next.pathLayerId = createdId;
        setDraftState(next);
      }
    }
    emitPreview(next);
  };

  const handleSelect3DCard = (card) => {
    setSelected3DId(card.id);
    const nextExt = {
      ...draftState.extrusion3D,
      enabled: true,
      material: card.material,
      depth: card.depth,
    };
    const nextStyles = { ...(draftState.styles || {}) };
    if (card.bevel || card.emboss) {
      nextStyles.bevelEmboss = {
        enabled: true,
        style: card.emboss ? 'emboss' : 'inner-bevel',
        size: 5,
        depth: 150,
        angle: 135,
      };
    }
    patchDraft({ textStyleId: `3d-${card.id}`, extrusion3D: nextExt, styles: nextStyles });
  };

  const handleSelectEffectCard = (card) => {
    setSelectedEffectId(card.id);
    const nextStyles = { ...(draftState.styles || {}) };
    if (card.id === 'outline') {
      patchDraft({ strokeWidth: 2, strokeColor: '#ffffff' });
      return;
    }
    if (card.id === 'gradientOverlay') {
      nextStyles.gradientOverlay = { enabled: true, color1: '#873bfa', color2: '#ec4899', angle: 45, opacity: 100, blendMode: 'normal' };
    } else if (card.id === 'outerGlow') {
      nextStyles.outerGlow = { enabled: true, color: '#d946ef', opacity: 90, blur: 18, blendMode: 'screen' };
    } else if (card.id === 'innerGlow') {
      nextStyles.innerGlow = { enabled: true, color: '#38bdf8', opacity: 80, blur: 10, blendMode: 'screen' };
    } else if (card.id === 'dropShadow') {
      nextStyles.dropShadow = { enabled: true, color: '#000000', opacity: 75, distance: 10, blur: 14, angle: 135, blendMode: 'multiply' };
    } else if (card.id === 'stroke') {
      nextStyles.stroke = { enabled: true, color: '#873bfa', size: 3, position: 'outside', opacity: 100, blendMode: 'normal' };
    }
    patchDraft({ styles: nextStyles });
  };

  const handleSelectCreativeCard = (card) => {
    setSelectedCreativeId(card.id);
    if (card.pathAction && onSelectPathType) {
      onSelectPathType(layer.id, card.pathAction, draftState);
    }
    if (card.warpStyle) {
      patchDraft({
        textStyleId: `creative-${card.id}`,
        textMode: 'horizontal',
        orientation: 'horizontal',
        pathLayerId: '',
        pathClosed: false,
        warp: { ...DEFAULT_WARP, style: card.warpStyle, bend: ribbonCurve },
      });
    } else if (card.material) {
      patchDraft({
        textStyleId: `creative-${card.id}`,
        textMode: 'horizontal',
        orientation: 'horizontal',
        pathLayerId: '',
        pathClosed: false,
        extrusion3D: { ...DEFAULT_EXTRUSION, enabled: true, material: card.material, depth: 12 },
      });
    } else if (card.layered) {
      patchDraft({
        textStyleId: 'creative-layered',
        textMode: 'horizontal',
        orientation: 'horizontal',
        pathLayerId: '',
        pathClosed: false,
        extrusion3D: { ...DEFAULT_EXTRUSION, enabled: true, depth: 12, color: '#873bfa', material: 'standard' },
        styles: { dropShadow: { enabled: true, color: '#ec4899', opacity: 90, distance: 8, blur: 0, angle: 135 } },
      });
    } else {
      patchDraft({ textStyleId: `creative-${card.id}`, textMode: 'path', pathType: 'circle' });
    }
  };

  const handleToggleLivePreview = () => {
    const nextLive = !livePreview;
    setLivePreview(nextLive);
    onPreviewStyle?.(nextLive ? draftState : null);
  };

  const handleReset = () => {
    const resetPatch = {
      textStyleId: 'normal',
      textMode: 'horizontal',
      orientation: 'horizontal',
      pathLayerId: '',
      warp: { ...DEFAULT_WARP, style: 'none', bend: 0 },
      extrusion3D: { ...DEFAULT_EXTRUSION, enabled: false },
      strokeWidth: 0,
      shadowBlur: 0,
      styles: {},
    };
    setDraftState((prev) => ({ ...prev, ...resetPatch }));
    emitPreview(resetPatch);
  };

  const handleApply = () => {
    if (activeTab === 'creative') {
      const card = CREATIVE_CARDS.find((c) => c.id === selectedCreativeId);
      if (card?.groupTemplate && onApplyGroupPreset) {
        onApplyGroupPreset({ id: `creative-${card.id}`, label: card.label, groupTemplate: card.groupTemplate, accentColor: ribbonColor }, draftState);
        return;
      }
    }
    onApplyStyle?.({ ...draftState, textStyleId: selectedPresetId });
  };

  const updateStyleEffect = (effectId, patch) => {
    const nextStyles = {
      ...(draftState.styles || {}),
      [effectId]: {
        ...(draftState.styles?.[effectId] || {}),
        ...patch,
      },
    };
    patchDraft({ styles: nextStyles });
  };

  return (
    <div className={modalStyles.floatingLayer} data-testid="text-styles-modal-backdrop">
      <div
        ref={modalRef}
        className={`${modalStyles.floatingCard} ${styles.studioWindow}`}
        style={{ left: `${position.x}px`, top: `${position.y}px` }}
        data-testid="text-styles-modal"
        role="dialog"
        aria-label="Text Styles Studio"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ModalHeader
          icon={LayoutGrid}
          title="Text Styles"
          subtitle="Professional typography, path text & advanced effects"
          onClose={onCancel}
          closeTestId="btn-text-styles-close"
          dragHandleProps={dragHandleProps}
        />

        {/* 6 Main Tabs */}
        <div className={styles.topTabsBar} role="tablist">
          {SIX_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`${styles.topTabBtn} ${activeTab === tab.id ? styles.topTabBtnActive : ''}`}
                onClick={() => {
                  if (tab.id === 'presets' && activeTab === 'path') {
                    onPreviewStyle?.(null);
                    setDraftState((prev) => ({
                      ...prev,
                      textMode: layer?.textMode || 'horizontal',
                      pathType: layer?.pathType || 'circle',
                      pathLayerId: layer?.pathLayerId || '',
                    }));
                  }
                  setActiveTab(tab.id);
                }}
                data-testid={`ts-tab-${tab.id}`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.workspaceBody}>
          {/* 1. PRESETS TAB */}
          {activeTab === 'presets' && (
            <div className={styles.presetsSplit}>
              <aside className={styles.presetsFilterSidebar}>
                {PRESET_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`${styles.filterItem} ${presetFilter === f.id ? styles.filterItemActive : ''}`}
                    onClick={() => setPresetFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </aside>
              <div className={styles.presetsGrid}>
                {filteredPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`${styles.presetCard} ${selectedPresetId === p.id ? styles.cardActive : ''}`}
                    onClick={() => handleSelectPreset(p)}
                    data-testid={`text-style-card-${p.id}`}
                  >
                    <span className={styles.presetTitle} style={p.previewStyle}>
                      {p.label}
                    </span>
                    <span className={styles.presetSub}>{p.sub}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. PATH TEXT TAB */}
          {activeTab === 'path' && (
            <div className={styles.threeColBody}>
              <div className={styles.previewStagePane}>
                {pathMiniPreview && (
                  <svg width="230" height="180" viewBox="0 0 230 180">
                    <path d={pathMiniPreview.d} fill="none" stroke="rgba(167, 139, 250, 0.55)" strokeWidth="1.5" strokeDasharray="4 3" />
                    {pathMiniPreview.glyphs.map((g, i) => (
                      <text
                        key={i}
                        x={0}
                        y={0}
                        fill="#ffffff"
                        fontSize="12"
                        fontWeight="700"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`translate(${g.x}, ${g.y}) rotate(${g.angleDeg})`}
                      >
                        {g.char}
                      </text>
                    ))}
                  </svg>
                )}
              </div>

              <div className={styles.middleCardsPane}>
                <div className={styles.paneTitle}>Path Type</div>
                <div className={styles.miniCardsGrid2}>
                  {PATH_TYPES.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      className={`${styles.miniCard} ${draftState.pathType === pt.id && draftState.textMode === 'path' ? styles.cardActive : ''}`}
                      onClick={() => handleChoosePathType(pt.id)}
                      data-testid={`ts-path-card-${pt.id}`}
                    >
                      <span className={styles.miniGlyph}>{pt.glyph}</span>
                      <span className={styles.miniLabel}>{pt.label}</span>
                    </button>
                  ))}
                </div>

                {draftState.pathType === 'custom' && onStartCustomPath && (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => onStartCustomPath(layer.id)}
                    data-testid="ts-btn-draw-custom-path"
                  >
                    <PenTool size={12} />
                    <span>Edit Bezier Path on Canvas</span>
                  </button>
                )}

                {draftState.pathType === 'shape' && (
                  <select
                    className={styles.select}
                    value={draftState.pathLayerId || shapeLayers[0]?.id || ''}
                    onChange={(e) => patchDraft({ textMode: 'path', pathLayerId: e.target.value })}
                    data-testid="ts-path-shape-select"
                  >
                    {shapeLayers.length === 0 ? (
                      <option value="">No shape layers</option>
                    ) : (
                      shapeLayers.map((sl) => (
                        <option key={sl.id} value={sl.id}>
                          {sl.name || 'Shape Layer'}
                        </option>
                      ))
                    )}
                  </select>
                )}

                <div className={styles.paneTitle}>Placement</div>
                <div className={styles.segGroup}>
                  {[
                    { id: 'above', label: 'Outside' },
                    { id: 'below', label: 'Inside' },
                    { id: 'center', label: 'On Path' },
                  ].map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      className={`${styles.segBtn} ${draftState.pathPlacement === pl.id ? styles.segBtnActive : ''}`}
                      onClick={() => patchDraft({ pathPlacement: pl.id, textMode: 'path' })}
                      data-testid={`ts-path-place-${pl.id}`}
                    >
                      {pl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.rightSettingsPane}>
                <div className={styles.paneTitle}>Path Text Settings</div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>Radius</span>
                    <span>{draftState.radius} px</span>
                  </div>
                  <input
                    type="range"
                    min="40"
                    max="450"
                    value={draftState.radius}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      const next = { ...draftState, radius: r, textMode: 'path' };
                      setDraftState(next);
                      if (onSelectPathType && (draftState.pathType === 'circle' || draftState.pathType === 'ellipse')) {
                        onSelectPathType(layer.id, draftState.pathType, next);
                      }
                      emitPreview(next);
                    }}
                    className={modalStyles.rangeInput}
                    data-testid="ts-path-radius"
                  />
                </div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>Start Angle</span>
                    <span>{draftState.startAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="360"
                    value={draftState.startAngle}
                    onChange={(e) => patchDraft({ startAngle: Number(e.target.value), textMode: 'path' })}
                    className={modalStyles.rangeInput}
                  />
                </div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>End Angle</span>
                    <span>{draftState.endAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="360"
                    value={draftState.endAngle}
                    onChange={(e) => patchDraft({ endAngle: Number(e.target.value), textMode: 'path' })}
                    className={modalStyles.rangeInput}
                  />
                </div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>Distance (Offset)</span>
                    <span>{draftState.pathBaselineShift} px</span>
                  </div>
                  <input
                    type="range"
                    min="-60"
                    max="60"
                    value={draftState.pathBaselineShift}
                    onChange={(e) => patchDraft({ pathBaselineShift: Number(e.target.value), textMode: 'path' })}
                    className={modalStyles.rangeInput}
                  />
                </div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>Letter Spacing</span>
                    <span>{draftState.pathSpacingPct}%</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="200"
                    value={draftState.pathSpacingPct}
                    onChange={(e) => patchDraft({ pathSpacingPct: Number(e.target.value), textMode: 'path' })}
                    className={modalStyles.rangeInput}
                  />
                </div>
                <div className={styles.segGroup}>
                  {[
                    { id: 'left', icon: AlignLeft },
                    { id: 'center', icon: AlignCenter },
                    { id: 'right', icon: AlignRight },
                  ].map((al) => {
                    const Icon = al.icon;
                    return (
                      <button
                        key={al.id}
                        type="button"
                        className={`${styles.segBtn} ${draftState.align === al.id ? styles.segBtnActive : ''}`}
                        onClick={() => patchDraft({ align: al.id, textMode: 'path' })}
                      >
                        <Icon size={12} />
                      </button>
                    );
                  })}
                </div>
                <div className={styles.segGroup}>
                  <button
                    type="button"
                    className={`${styles.segBtn} ${!draftState.reverseDirection ? styles.segBtnActive : ''}`}
                    onClick={() => patchDraft({ reverseDirection: false, textMode: 'path' })}
                  >
                    Clockwise
                  </button>
                  <button
                    type="button"
                    className={`${styles.segBtn} ${draftState.reverseDirection ? styles.segBtnActive : ''}`}
                    onClick={() => patchDraft({ reverseDirection: true, textMode: 'path' })}
                    data-testid="ts-path-reverse"
                  >
                    Counterclockwise
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. WARP TAB */}
          {activeTab === 'warp' && (
            <div className={styles.threeColBody}>
              <div className={styles.previewStagePane}>
                <svg width="210" height="110" viewBox="0 0 210 110">
                  {(warpMiniPreview || []).map((g, i) => (
                    <text
                      key={i}
                      x={0}
                      y={0}
                      fill="#e9d5ff"
                      fontSize={g.fontSize}
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="alphabetic"
                      transform={`translate(${g.x}, ${g.y}) rotate(${g.angleDeg}) scale(${g.scaleX}, ${g.scaleY})`}
                    >
                      {g.char}
                    </text>
                  ))}
                </svg>
              </div>

              <div className={styles.middleCardsPane}>
                <div className={styles.paneTitle}>Warp Styles</div>
                <div className={styles.miniCardsGrid3}>
                  {WARP_CARDS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className={`${styles.miniCard} ${draftState.warp?.style === w.id ? styles.cardActive : ''}`}
                      onClick={() =>
                        patchDraft({
                          textMode: 'horizontal',
                          warp: { ...draftState.warp, style: w.id },
                        })
                      }
                      data-testid={`text-style-card-warp-${w.id}`}
                    >
                      <span className={styles.miniLabel}>{w.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.rightSettingsPane}>
                <div className={styles.paneTitle}>Warp Settings</div>
                {[
                  { key: 'bend', label: 'Bend', suffix: '%' },
                  { key: 'hDistortion', label: 'Horizontal Distortion', suffix: '%' },
                  { key: 'vDistortion', label: 'Vertical Distortion', suffix: '%' },
                ].map((ctrl) => (
                  <div key={ctrl.key} className={styles.sliderRow}>
                    <div className={styles.sliderTop}>
                      <span>{ctrl.label}</span>
                      <span>{draftState.warp?.[ctrl.key] ?? 0}{ctrl.suffix}</span>
                    </div>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={draftState.warp?.[ctrl.key] ?? 0}
                      onChange={(e) =>
                        patchDraft({ warp: { ...draftState.warp, [ctrl.key]: Number(e.target.value) } })
                      }
                      className={modalStyles.rangeInput}
                    />
                  </div>
                ))}
                <label className={styles.fieldRow}>
                  <span className={styles.fieldLabel}>Style</span>
                  <select
                    className={styles.select}
                    value={draftState.warp?.style || 'none'}
                    onChange={(e) =>
                      patchDraft({ textMode: 'horizontal', warp: { ...draftState.warp, style: e.target.value } })
                    }
                    data-testid="select-warp-style"
                  >
                    {WARP_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* 4. 3D & DEPTH TAB */}
          {activeTab === '3d' && (
            <div className={styles.threeColBody}>
              <div className={styles.previewStagePane}>
                <div
                  className={styles.liveTextBadgePreview}
                  style={{
                    ...(STYLE_3D_CARDS.find((c) => c.id === selected3DId)?.sampleStyle || {}),
                    fontSize: '1.65rem',
                    fontWeight: 900,
                  }}
                >
                  {canvasTextPreview.slice(0, 12)}
                </div>
              </div>

              <div className={styles.middleCardsPane}>
                <div className={styles.paneTitle}>3D Style</div>
                <div className={styles.miniCardsGrid3}>
                  {STYLE_3D_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className={`${styles.miniCard} ${selected3DId === card.id ? styles.cardActive : ''}`}
                      onClick={() => handleSelect3DCard(card)}
                      data-testid={`text-style-card-3d-${card.id}`}
                    >
                      <span className={styles.miniGlyph} style={card.sampleStyle}>Aa</span>
                      <span className={styles.miniLabel}>{card.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.rightSettingsPane}>
                <div className={styles.paneTitle}>3D Settings</div>
                {[
                  { key: 'depth', label: 'Extrusion Depth', min: 1, max: 36, suffix: ' px' },
                  { key: 'angle', label: 'Extrusion Angle', min: 0, max: 360, suffix: '°' },
                  { key: 'perspective', label: 'Perspective', min: 0, max: 100, suffix: '%' },
                  { key: 'bevelSize', label: 'Bevel Size', min: 0, max: 20, suffix: ' px' },
                  { key: 'lightAngle', label: 'Light Direction', min: 0, max: 360, suffix: '°' },
                ].map((ctrl) => (
                  <div key={ctrl.key} className={styles.sliderRow}>
                    <div className={styles.sliderTop}>
                      <span>{ctrl.label}</span>
                      <span>{draftState.extrusion3D?.[ctrl.key] ?? 0}{ctrl.suffix}</span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={draftState.extrusion3D?.[ctrl.key] ?? 0}
                      onChange={(e) =>
                        patchDraft({
                          extrusion3D: { ...draftState.extrusion3D, enabled: true, [ctrl.key]: Number(e.target.value) },
                        })
                      }
                      className={modalStyles.rangeInput}
                    />
                  </div>
                ))}
                <label className={styles.fieldRow}>
                  <span className={styles.fieldLabel}>Surface Material</span>
                  <select
                    className={styles.select}
                    value={draftState.extrusion3D?.material || 'gold'}
                    onChange={(e) =>
                      patchDraft({ extrusion3D: { ...draftState.extrusion3D, enabled: true, material: e.target.value } })
                    }
                    data-testid="ts-3d-material"
                  >
                    <option value="standard">Standard</option>
                    <option value="metallic">Metal</option>
                    <option value="chrome">Chrome</option>
                    <option value="gold">Gold</option>
                    <option value="silver">Silver</option>
                    <option value="stone">Stone</option>
                    <option value="plastic">Plastic</option>
                  </select>
                </label>
                <div className={styles.twoColInputs}>
                  <label className={styles.fieldRow}>
                    <span className={styles.fieldLabel}>Highlight</span>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.extrusion3D?.highlightColor || '#fef08a'}
                      onChange={(e) =>
                        patchDraft({ extrusion3D: { ...draftState.extrusion3D, enabled: true, highlightColor: e.target.value } })
                      }
                    />
                  </label>
                  <label className={styles.fieldRow}>
                    <span className={styles.fieldLabel}>Shadow</span>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.extrusion3D?.color || '#3b0764'}
                      onChange={(e) =>
                        patchDraft({ extrusion3D: { ...draftState.extrusion3D, enabled: true, color: e.target.value } })
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 5. EFFECTS TAB */}
          {activeTab === 'effects' && (
            <div className={styles.threeColBody}>
              <div className={styles.previewStagePane}>
                <div
                  className={styles.liveTextBadgePreview}
                  style={{
                    ...(EFFECT_CARDS.find((c) => c.id === selectedEffectId)?.sampleStyle || {}),
                    fontSize: '1.6rem',
                    fontWeight: 800,
                  }}
                >
                  {canvasTextPreview.slice(0, 12)}
                </div>
              </div>

              <div className={styles.middleCardsPane}>
                <div className={styles.paneTitle}>Effect Type</div>
                <div className={styles.miniCardsGrid3}>
                  {EFFECT_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className={`${styles.miniCard} ${selectedEffectId === card.id ? styles.cardActive : ''}`}
                      onClick={() => handleSelectEffectCard(card)}
                      data-testid={`text-style-card-eff-${card.id}`}
                    >
                      <span className={styles.miniGlyph} style={card.sampleStyle}>Aa</span>
                      <span className={styles.miniLabel}>{card.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.rightSettingsPane}>
                <div className={styles.paneTitle}>Effect Settings</div>
                {selectedEffectId === 'gradientOverlay' && (
                  <>
                    <div className={styles.twoColInputs}>
                      <input
                        type="color"
                        className={styles.colorPicker}
                        value={draftState.styles?.gradientOverlay?.color1 || '#873bfa'}
                        onChange={(e) => updateStyleEffect('gradientOverlay', { enabled: true, color1: e.target.value })}
                      />
                      <input
                        type="color"
                        className={styles.colorPicker}
                        value={draftState.styles?.gradientOverlay?.color2 || '#ec4899'}
                        onChange={(e) => updateStyleEffect('gradientOverlay', { enabled: true, color2: e.target.value })}
                      />
                    </div>
                    <div className={styles.sliderRow}>
                      <div className={styles.sliderTop}>
                        <span>Angle</span>
                        <span>{draftState.styles?.gradientOverlay?.angle ?? 45}°</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="360"
                        value={draftState.styles?.gradientOverlay?.angle ?? 45}
                        onChange={(e) => updateStyleEffect('gradientOverlay', { enabled: true, angle: Number(e.target.value) })}
                        className={modalStyles.rangeInput}
                      />
                    </div>
                  </>
                )}

                {(selectedEffectId === 'outerGlow' || selectedEffectId === 'innerGlow') && (
                  <>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.styles?.[selectedEffectId]?.color || '#d946ef'}
                      onChange={(e) => updateStyleEffect(selectedEffectId, { enabled: true, color: e.target.value })}
                    />
                    <div className={styles.sliderRow}>
                      <div className={styles.sliderTop}>
                        <span>Radius</span>
                        <span>{draftState.styles?.[selectedEffectId]?.blur ?? 16} px</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="60"
                        value={draftState.styles?.[selectedEffectId]?.blur ?? 16}
                        onChange={(e) => updateStyleEffect(selectedEffectId, { enabled: true, blur: Number(e.target.value) })}
                        className={modalStyles.rangeInput}
                      />
                    </div>
                  </>
                )}

                {selectedEffectId === 'dropShadow' && (
                  <>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.styles?.dropShadow?.color || '#000000'}
                      onChange={(e) => updateStyleEffect('dropShadow', { enabled: true, color: e.target.value })}
                    />
                    <div className={styles.sliderRow}>
                      <div className={styles.sliderTop}>
                        <span>Blur</span>
                        <span>{draftState.styles?.dropShadow?.blur ?? 12} px</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="60"
                        value={draftState.styles?.dropShadow?.blur ?? 12}
                        onChange={(e) => updateStyleEffect('dropShadow', { enabled: true, blur: Number(e.target.value) })}
                        className={modalStyles.rangeInput}
                      />
                    </div>
                  </>
                )}

                {(selectedEffectId === 'stroke' || selectedEffectId === 'outline') && (
                  <div className={styles.twoColInputs}>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.styles?.stroke?.color || '#873bfa'}
                      onChange={(e) => updateStyleEffect('stroke', { enabled: true, color: e.target.value })}
                    />
                    <input
                      type="number"
                      min="1"
                      max="30"
                      className={styles.numInput}
                      value={draftState.styles?.stroke?.size ?? 3}
                      onChange={(e) => updateStyleEffect('stroke', { enabled: true, size: Number(e.target.value) || 3 })}
                    />
                  </div>
                )}

                <label className={styles.fieldRow}>
                  <span className={styles.fieldLabel}>Opacity ({draftState.opacity}%)</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={draftState.opacity}
                    onChange={(e) => patchDraft({ opacity: Number(e.target.value) })}
                    className={modalStyles.rangeInput}
                  />
                </label>

                <label className={styles.fieldRow}>
                  <span className={styles.fieldLabel}>Blend Mode</span>
                  <select
                    className={styles.select}
                    value={draftState.blendMode || 'normal'}
                    onChange={(e) => patchDraft({ blendMode: e.target.value })}
                  >
                    {BLEND_MODE_GROUPS.map((g) => (
                      <optgroup key={g.group} label={g.group}>
                        {g.modes.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* 6. CREATIVE TAB */}
          {activeTab === 'creative' && (
            <div className={styles.threeColBody}>
              <div className={styles.previewStagePane}>
                <div
                  className={styles.creativeBadgePreview}
                  style={{ borderColor: ribbonColor }}
                >
                  <span style={{ color: draftState.color || '#ffffff', fontWeight: 800 }}>
                    {canvasTextPreview.slice(0, 14)}
                  </span>
                </div>
              </div>

              <div className={styles.middleCardsPane}>
                <div className={styles.paneTitle}>Creative Styles</div>
                <div className={styles.miniCardsGrid3}>
                  {CREATIVE_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className={`${styles.miniCard} ${selectedCreativeId === card.id ? styles.cardActive : ''}`}
                      onClick={() => handleSelectCreativeCard(card)}
                      data-testid={`text-style-card-creative-${card.id}`}
                    >
                      <span className={styles.miniGlyph}>{card.sample}</span>
                      <span className={styles.miniLabel}>{card.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.rightSettingsPane}>
                <div className={styles.paneTitle}>Composition Settings</div>
                <div className={styles.sliderRow}>
                  <div className={styles.sliderTop}>
                    <span>Curve</span>
                    <span>{ribbonCurve}%</span>
                  </div>
                  <input
                    type="range"
                    min="-80"
                    max="80"
                    value={ribbonCurve}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRibbonCurve(val);
                      patchDraft({ warp: { ...draftState.warp, style: 'arc', bend: val } });
                    }}
                    className={modalStyles.rangeInput}
                  />
                </div>
                <div className={styles.twoColInputs}>
                  <label className={styles.fieldRow}>
                    <span className={styles.fieldLabel}>Shape Color</span>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={ribbonColor}
                      onChange={(e) => setRibbonColor(e.target.value)}
                    />
                  </label>
                  <label className={styles.fieldRow}>
                    <span className={styles.fieldLabel}>Text Color</span>
                    <input
                      type="color"
                      className={styles.colorPicker}
                      value={draftState.color || '#ffffff'}
                      onChange={(e) => patchDraft({ color: e.target.value })}
                    />
                  </label>
                </div>
                <p className={styles.hintNote}>
                  Decorative vector elements and your editable text remain independent layers on the canvas.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Footer */}
        <div className={styles.studioFooter}>
          <div className={styles.footerLeft}>
            <label className={styles.livePreviewToggle}>
              <span>Live Preview</span>
              <input
                type="checkbox"
                checked={livePreview}
                onChange={handleToggleLivePreview}
                data-testid="ts-live-preview-toggle"
              />
            </label>
            <button
              type="button"
              className={styles.resetBtn}
              onClick={handleReset}
              data-testid="btn-text-styles-reset"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          </div>
          <div className={styles.footerRight}>
            <button
              type="button"
              className={modalStyles.btnSecondary}
              onClick={onCancel}
              data-testid="btn-text-styles-cancel"
            >
              Cancel
            </button>
            <button
              type="button"
              className={modalStyles.btnPrimary}
              onClick={handleApply}
              data-testid="btn-text-styles-apply"
            >
              <Check size={14} />
              <span>Apply</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
