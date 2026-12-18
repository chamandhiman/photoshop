import { useState, useRef, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, RotateCw } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { loadCloudProject, saveCloudProject } from '@/services/dashboardService';
import CloudStatusBadge from '@/components/common/CloudStatusBadge';
import { serializeProject, deserializeProject, buildTemplateJsonFilename } from './utils/projectSerializer';
import {
  listRecoverableDocuments,
  markLocalRecoverySynced,
  saveLocalRecoveryRecord,
} from '@/utils/localRecoveryStore';
import ToolPageLayout from '@/components/layout/ToolPageLayout';
import {
  downloadBlob,
  ACCEPT_STRING,
  ACCEPTED_INPUT_TYPES,
  MAX_CANVAS_DIMENSION,
  MAX_CANVAS_PIXELS,
} from '@/utils/imageProcessor';
import { consumePendingToolInput } from '@/utils/toolStateBridge';
import { trackImageUpload, trackImageConvert, trackImageDownload } from '@/utils/analytics';
import { trackActivityEvent } from '@/utils/firstPartyAnalytics';
import { isExternalFileDrag, extractFilesFromEvent } from '@/utils/dragDropHelpers';
import { ApplicationMenuBar } from './components/ApplicationMenuBar';
import { LeftToolPanel } from './components/LeftToolPanel';
import { UnsavedChangesModal } from './components/UnsavedChangesModal';
import { DuplicateIntoModal } from './components/DuplicateIntoModal';
import {
  generateDocId,
  generateLayerId,
  createUniqueLayerId,
  ensureUniqueLayerIds,
  cloneLayerData,
  createDocumentModel,
  transferLayerToDocument,
  copyLayersToClipboard,
  pasteClipboardIntoDocument,
  computeDocumentContentSignature,
} from './utils/documentManager';
import { EditorTopBar } from './components/EditorTopBar';
import { CanvasRulers } from './components/CanvasRulers';
import { ContextualToolbar } from './components/ContextualToolbar';
import { RightWorkspace } from './components/RightWorkspace';
import { PreferencesModal } from './components/PreferencesModal';
import { loadTypeToolPreferences } from './utils/typeToolPreferences';
import {
  MobileTopToolsBar,
  MobileBottomEditingPanel,
  MobileImagePickerSheet,
} from './components/MobileEditorPanel';
import {
  createInitialPanelManagerState,
  isPanelOpen,
  openOrFocusPanel,
  closePanel,
} from './components/DockablePanels/panelManagerState';
import { BottomStatusBar } from './components/BottomStatusBar';
import { EditorStartScreen, CanvasSetupModal } from './components/EditorStartScreen';
import { renderTemplateBackgroundToCanvas } from './utils/editableTemplates';
import {
  parsePsdFile,
  createPsdDocumentModel,
  isPsdFile,
  isPsdSignature,
  isSupportedImageFile,
} from './utils/psdImporter';
import { calculateTextDimensions, computeTextWrapLines } from './utils/textLayout';
import { warpPerspectiveCanvas, getPerspectiveOutputSize } from './utils/perspectiveTransform';
import {
  computeVerticalTextLayout,
  computePathTextLayout,
  computeShapeTextLayout,
  computeWarpedTextLayout,
  generateParametricPathPoints,
  getShapeDocPoints,
  buildCanvasFont,
} from './utils/typographyEngine';
import { VectorTextRenderer } from './components/VectorTextRenderer';
import { TextStylesModal } from './components/TextStylesModal';
import {
  RichTextDisplay,
  RichTextEditable,
  restorePlainTextSelection,
} from './components/RichTextRenderer';
import {
  hasRichTextFormatting,
  applyStyleToRange,
  applyParagraphStyleToSelection,
  syncRunsWithText,
  splitRunsByParagraph,
  extractBaseCharStyle,
  extractBaseParagraphStyle,
  PARAGRAPH_STYLE_KEYS,
} from './utils/richTextUtils';
import { LayerStyleSvgDefs, hasSvgLayerEffects } from './components/LayerStyleSvgDefs';
import { TextClippedLayerCanvas } from './components/TextClippedLayerCanvas';
import { ShapeImageFillCanvas } from './components/ShapeImageFillCanvas';
import { hasShapeImageFill, renderShapeImageFillOnCanvas, normalizeImageFill } from './utils/shapeImageFill';
import {
  getTextClipTarget,
  isTargetOfTextClip,
  toggleTextClippingMaskOnLayers,
  compositeTextClippedPairOnDocument,
} from './utils/textClippingMask';
import {
  isEditableElementActive,
  extractImageFileFromClipboardData,
  readImageBlobDetails,
  readSystemClipboardImage,
  writeImageDataUrlToSystemClipboard,
} from './utils/clipboardUtils';
import { floodFillImageData, renderGradientToCanvas } from './utils/paintAndGradient';
import {
  parseHexColor,
  stampBrushDab,
  drawBrushSegment,
  stampPencilDab,
  drawPencilSegment,
  sampleImageDataColor,
  applyColorReplacementDab,
} from './utils/paintEngine';
import { useEraserAndSmartBg } from './hooks/useEraserAndSmartBg';
import { SmartBgRemoveIcon } from './components/LeftToolPanel';
import { loadGoogleFont, loadAllProjectFonts } from './utils/googleFonts';
import {
  getDefaultFontForLanguage,
  isFontCompatibleWithLanguage,
  isRtlLanguage,
  hasRtlCharacters,
} from './utils/transliterationEngine';
import { useTransliterationInput } from './hooks/useTransliterationInput';
import { TransliterationPopup } from './components/TransliterationPopup';
import { BlendingOptionsModal } from './components/BlendingOptionsModal';
import { GradientEditorWindow } from './components/GradientEditorWindow';
import {
  getEffectiveMixBlendMode,
  getCanvasCompositeOperation,
  getLayerStylesFilter,
  getLayerInsetBoxShadow,
  getPatternDataUrl,
  hexToRgba,
  applyLayerEffectsToCanvas,
  BLEND_MODE_GROUPS,
  ALL_BLEND_MODES,
} from './utils/layerEffectsCompositor';
import { FilterDialog } from './components/FilterDialog';
import { applyFilter } from './utils/filterUtils';
import {
  deletePixelsInsideSelection,
  extractPixelsFromSelection,
  magicWandSelect,
  combineSelections,
  maskToContourPath,
  computeEdgeGradientMap,
  snapToNearestEdge,
  objectSelectInRect,
  modifySelectionByPixels,
  getSelectionBounds,
  transformSelectionByBox,
} from './utils/selectionUtils';
import { applyPatchBlend } from './utils/patchUtils';
import {
  sampleContextColor,
  renderCompositeRegion,
  stampMaskCircle,
  applySpotHealingToImageData,
} from './utils/retouchEngine';
import { exportDocumentAsPsd, triggerFileDownload } from './utils/psdExporter';
import { SaveProjectModal } from './components/SaveProjectModal';
import { ExportAsModal } from './components/ExportAsModal';
import {
  ImageInfoModal,
  ImageResolutionModal,
  CanvasBackgroundModal,
} from './components/ImageOperationsModals';
import { CanvasSizeModal, ImageResizeModal } from './components/CanvasResizeModals';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { VectorPathOverlay } from './components/VectorPathOverlay';
import {
  generateSvgPath,
  samplePolygonFromPoints,
  findClosestSegment,
  convertShapeLayerToVectorPoints,
  insertPointOnSegment,
  splitBezierSegment,
  isPointInPolygon,
  simplifyAndSmoothFreehandPoints,
  normalizeShapeBoundsFromPoints,
} from './utils/vectorPathUtils';
import { FileImportLoadingModal } from './components/FileImportLoadingModal/FileImportLoadingModal';
import { CanvasContextMenu } from './components/CanvasContextMenu';
import { TransformOverlay } from './components/TransformOverlay';
import { SelectionOverlay } from './components/SelectionOverlay';
import { SelectionActionsBar } from './components/SelectionActionsBar';
import { computeResizedBounds } from './utils/layerTransformUtils';
import { MultiTransformOverlay } from './components/MultiTransformOverlay';
import { AssetsOverlay } from './components/AssetsOverlay';
import { TemplatesModal } from './components/WelcomeScreen/TemplatesModal';
import { trackPhotoDownload, recordRecentAsset } from './utils/assetsService';
import {
  getMatrix3dCss,
  getRoundedRectPath,
  getLayerCornerRadii,
  drawTransformedImageToCanvas,
  getLayerCorners,
} from './utils/transformMatrix';
import {
  getLayerLocalGeometryBounds,
  getLayerTightDisplayBox,
  hitTestVectorShapeLocal,
} from './utils/layerBounds';
import { getEffectiveBg, getContrastingCaretColor } from './utils/colorContrastUtils';
import {
  SHAPE_TOOL_IDS,
  getCustomShapePreset,
  scaleNormalizedSvgPath,
  buildPolygonGeometry,
  buildStarGeometry,
  computeLineBoxAndEndpoints,
  getLineEndpointsInLayer,
  buildArrowGeometry,
  drawExtendedShapeOnCanvas2D,
  generateNextShapeLayerName,
  generateNextLayerName,
  generateDuplicateLayerName,
} from './utils/shapeGeometry';
import {
  executeShapeBooleanOperation,
  isBooleanCompatibleShapeLayer,
} from './utils/shapeBoolean';
import {
  resolveStrokeConfig,
  buildShapePathD,
  drawAdvancedShapeStrokeCanvas2D,
  buildDocumentSvgString,
} from './utils/strokeRenderer';
import './theme.css';
import styles from './EditImagePage.module.css';

/**
 * Shared SVG element renderer used by both the stage vector layers and live drag preview.
 */
function renderVectorShapeSvg(shape, effectiveFill) {
  const w = Math.max(1, Number(shape?.width) || 1);
  const h = Math.max(1, Number(shape?.height) || 1);
  const st = shape?.shapeType || 'rect';
  const fill = effectiveFill ?? (shape?.fillColor === 'transparent' || shape?.fillColor === 'none' ? 'none' : shape?.fillColor || '#ffffff');
  const cfg = resolveStrokeConfig(shape);
  const stroke = cfg.enabled ? cfg.color : 'none';
  const strokeWidth = cfg.enabled ? cfg.width : 0;

  const needsAdvancedPathRender =
    st !== 'svg-asset' &&
    st !== 'line' &&
    st !== 'arrow' &&
    cfg.enabled &&
    (cfg.type !== 'solid' ||
      cfg.align !== 'center' ||
      cfg.opacity < 1 ||
      cfg.linecap !== 'butt' ||
      cfg.linejoin !== 'round');

  if (needsAdvancedPathRender) {
    const d = buildShapePathD(shape, w, h);
    const sx = st === 'custom-path' && shape.pathWidth > 0 ? w / shape.pathWidth : 1;
    const sy = st === 'custom-path' && shape.pathHeight > 0 ? h / shape.pathHeight : 1;
    const scaleTransform =
      Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4 ? `scale(${sx}, ${sy})` : undefined;
    const uid = String(shape.id || 'preview').replace(/[^a-zA-Z0-9_-]/g, '_');
    const gradId = `stroke-grad-${uid}`;
    const patId = `stroke-pat-${uid}`;
    const clipId = `stroke-clip-${uid}`;
    const maskId = `stroke-out-mask-${uid}`;
    let strokePaint = cfg.color;
    if (cfg.type === 'gradient') strokePaint = `url(#${gradId})`;
    else if (cfg.type === 'pattern') strokePaint = `url(#${patId})`;

    const dashStr = cfg.dashArray ? cfg.dashArray.join(' ') : undefined;
    const renderStrokeEl = (lw, extraProps = {}) => (
      <path
        d={d}
        fill="none"
        stroke={strokePaint}
        strokeWidth={lw}
        strokeOpacity={cfg.opacity}
        strokeLinecap={cfg.linecap}
        strokeLinejoin={cfg.linejoin}
        strokeDasharray={dashStr}
        strokeDashoffset={cfg.dashOffset}
        transform={scaleTransform}
        {...extraProps}
      />
    );

    return (
      <g>
        <defs>
          {cfg.type === 'gradient' && cfg.gradient.type === 'radial' && (
            <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
              {[...cfg.gradient.stops].sort((a, b) => a.offset - b.offset).map((s, idx) => (
                <stop key={idx} offset={`${s.offset}%`} stopColor={s.color} />
              ))}
            </radialGradient>
          )}
          {cfg.type === 'gradient' && cfg.gradient.type !== 'radial' && (() => {
            const rad = ((cfg.gradient.angle ?? 90) * Math.PI) / 180;
            const x1 = Math.round(50 - Math.cos(rad) * 50);
            const y1 = Math.round(50 - Math.sin(rad) * 50);
            const x2 = Math.round(50 + Math.cos(rad) * 50);
            const y2 = Math.round(50 + Math.sin(rad) * 50);
            return (
              <linearGradient id={gradId} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
                {[...cfg.gradient.stops].sort((a, b) => a.offset - b.offset).map((s, idx) => (
                  <stop key={idx} offset={`${s.offset}%`} stopColor={s.color} />
                ))}
              </linearGradient>
            );
          })()}
          {cfg.type === 'pattern' && (() => {
            const pSize = Math.max(6, Math.round((14 + (cfg.pattern.spacing || 0)) * (Math.max(20, cfg.pattern.scale || 100) / 100)));
            const pHalf = pSize / 2;
            const pOp = Math.max(0.05, Math.min(1, (cfg.pattern.opacity ?? 100) / 100));
            return (
              <pattern
                id={patId}
                width={pSize}
                height={pSize}
                patternUnits="userSpaceOnUse"
                patternTransform={cfg.pattern.rotation ? `rotate(${cfg.pattern.rotation})` : undefined}
              >
                {cfg.pattern.pattern === 'stripes' ? (
                  <rect x="0" y="0" width={Math.max(1, pHalf * 0.65)} height={pSize} fill={cfg.color} fillOpacity={pOp} />
                ) : cfg.pattern.pattern === 'diagonal' ? (
                  <path d={`M0 ${pSize} L${pSize} 0`} stroke={cfg.color} strokeWidth={Math.max(1, pSize * 0.14)} strokeOpacity={pOp} />
                ) : cfg.pattern.pattern === 'grid' ? (
                  <rect x="0.5" y="0.5" width={pSize - 1} height={pSize - 1} fill="none" stroke={cfg.color} strokeWidth="1" strokeOpacity={pOp} />
                ) : cfg.pattern.pattern === 'checkerboard' ? (
                  <>
                    <rect width={pHalf} height={pHalf} fill={cfg.color} fillOpacity={pOp} />
                    <rect x={pHalf} y={pHalf} width={pHalf} height={pHalf} fill={cfg.color} fillOpacity={pOp} />
                  </>
                ) : (
                  <circle cx={pHalf} cy={pHalf} r={Math.max(1.5, pHalf * 0.42)} fill={cfg.color} fillOpacity={pOp} />
                )}
              </pattern>
            );
          })()}
          {cfg.align === 'inside' && shape.closed !== false && (
            <clipPath id={clipId}>
              <path d={d} transform={scaleTransform} clipRule={shape.fillRule || 'nonzero'} />
            </clipPath>
          )}
          {cfg.align === 'outside' && shape.closed !== false && (
            <mask id={maskId}>
              <rect x={-cfg.width - 10} y={-cfg.width - 10} width={w + cfg.width * 2 + 20} height={h + cfg.width * 2 + 20} fill="#ffffff" />
              <path d={d} transform={scaleTransform} fill="#000000" fillRule={shape.fillRule || 'nonzero'} />
            </mask>
          )}
        </defs>
        {cfg.align === 'outside' && shape.closed !== false && (
          <g mask={`url(#${maskId})`}>{renderStrokeEl(cfg.width * 2)}</g>
        )}
        <path d={d} fill={fill} fillRule={shape.fillRule || 'nonzero'} stroke="none" transform={scaleTransform} />
        {(cfg.align === 'center' || shape.closed === false) && renderStrokeEl(cfg.width)}
        {cfg.align === 'inside' && shape.closed !== false && (
          <g clipPath={`url(#${clipId})`}>{renderStrokeEl(cfg.width * 2)}</g>
        )}
      </g>
    );
  }

  if (st === 'rect') {
    return (
      <rect
        x="0"
        y="0"
        width={w}
        height={h}
        rx={0}
        ry={0}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (st === 'rounded-rect') {
    const radii = getLayerCornerRadii(shape);
    const hasCustomCorners =
      radii.tl !== radii.tr || radii.tl !== radii.br || radii.tl !== radii.bl;
    if (hasCustomCorners) {
      return (
        <path
          d={getRoundedRectPath(w, h, radii)}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      );
    }
    const r = Math.min(w / 2, h / 2, radii.tl);
    return (
      <rect
        x="0"
        y="0"
        width={w}
        height={h}
        rx={r}
        ry={r}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (st === 'circle') {
    return (
      <circle
        cx={w / 2}
        cy={h / 2}
        r={Math.max(1, Math.min(w, h) / 2 - (strokeWidth || 0) / 2)}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (st === 'ellipse') {
    return (
      <ellipse
        cx={w / 2}
        cy={h / 2}
        rx={Math.max(1, w / 2 - (strokeWidth || 0) / 2)}
        ry={Math.max(1, h / 2 - (strokeWidth || 0) / 2)}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (st === 'triangle') {
    return (
      <polygon
        points={`${w / 2},0 ${w},${h} 0,${h}`}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'polygon') {
    const { pathData } = buildPolygonGeometry(
      w,
      h,
      shape.sides ?? shape.polygonSides ?? 6,
      shape.cornerRadius ?? 0,
      0,
      0
    );
    return (
      <path
        d={pathData}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'star') {
    const { pointsAttr } = buildStarGeometry(
      w,
      h,
      shape.starPoints ?? 5,
      shape.innerRadius ?? 45,
      shape.outerRadius ?? 100,
      0,
      0
    );
    return (
      <polygon
        points={pointsAttr}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'line') {
    const ep = getLineEndpointsInLayer(shape, w, h);
    const lineColor = stroke && stroke !== 'transparent' ? stroke : (fill !== 'none' ? fill : '#ffffff');
    return (
      <line
        x1={ep.x1}
        y1={ep.y1}
        x2={ep.x2}
        y2={ep.y2}
        stroke={lineColor}
        strokeWidth={strokeWidth ?? 0}
        strokeLinecap="round"
      />
    );
  }
  if (st === 'arrow') {
    const geom = buildArrowGeometry(shape, w, h);
    const arrowColor = stroke && stroke !== 'transparent' ? stroke : (fill !== 'none' ? fill : '#ffffff');
    return (
      <g>
        {geom.length >= 1 && (
          <line
            x1={geom.shaftX1}
            y1={geom.shaftY1}
            x2={geom.shaftX2}
            y2={geom.shaftY2}
            stroke={arrowColor}
            strokeWidth={strokeWidth ?? 0}
            strokeLinecap="round"
          />
        )}
        {geom.startHeadAttr && <polygon points={geom.startHeadAttr} fill={arrowColor} />}
        {geom.endHeadAttr && <polygon points={geom.endHeadAttr} fill={arrowColor} />}
      </g>
    );
  }
  if (st === 'custom-shape') {
    const template =
      shape.customPathTemplate || getCustomShapePreset(shape.customShapeId).pathTemplate;
    const d = scaleNormalizedSvgPath(template, w, h, 0, 0);
    return (
      <path
        d={d}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'custom-path') {
    const customD =
      shape.pathData ||
      (Array.isArray(shape.points) && shape.points.length >= 2
        ? generateSvgPath(shape.points, shape.closed !== false)
        : null);
    if (customD) {
      const sx = shape.pathWidth > 0 ? w / shape.pathWidth : 1;
      const sy = shape.pathHeight > 0 ? h / shape.pathHeight : 1;
      const scaleTransform =
        Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4
          ? `scale(${sx}, ${sy})`
          : undefined;
      return (
        <path
          d={customD}
          fill={fill}
          fillRule={shape.fillRule || 'nonzero'}
          stroke={stroke}
          strokeWidth={strokeWidth ?? 0}
          strokeLinecap="round"
          strokeLinejoin="round"
          transform={scaleTransform}
        />
      );
    }
  }
  if (st === 'diamond') {
    return (
      <polygon
        points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'speech-bubble') {
    const r = Math.min(12, w * 0.12, h * 0.12);
    const bodyH = h * 0.8;
    const d = `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${bodyH - r} A ${r} ${r} 0 0 1 ${w - r} ${bodyH} H ${w * 0.4} L ${w * 0.2} ${h} V ${bodyH} H ${r} A ${r} ${r} 0 0 1 0 ${bodyH - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
    return (
      <path
        d={d}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (st === 'svg-asset' && Array.isArray(shape.svgElements)) {
    const vb = (shape.svgViewBox || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
    const vbX = vb[0] || 0;
    const vbY = vb[1] || 0;
    const vbW = vb[2] > 0 ? vb[2] : 24;
    const vbH = vb[3] > 0 ? vb[3] : 24;
    const sx = w / vbW;
    const sy = h / vbH;
    const useCustomFill = !shape.preserveMultiColor || (fill && fill !== 'original');
    const hasCustomStroke = (strokeWidth || 0) > 0 && stroke && stroke !== 'transparent';
    return (
      <g transform={`scale(${sx} ${sy}) translate(${-vbX} ${-vbY})`}>
        {shape.svgElements.map((el, idx) => {
          const Tag = el.tag;
          const a = el.attrs || {};
          const elFill = useCustomFill
            ? (a.fill === 'none' ? 'none' : fill)
            : (a.fill || '#0f172a');
          const elStroke = hasCustomStroke ? stroke : a.stroke;
          const elStrokeW = hasCustomStroke
            ? strokeWidth / Math.max(0.01, sx)
            : a['stroke-width'];
          return (
            <Tag
              key={idx}
              {...a}
              fill={elFill}
              stroke={elStroke}
              strokeWidth={elStrokeW}
            />
          );
        })}
      </g>
    );
  }
  return null;
}

export const CROP_PRESETS = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'original', label: 'Original Ratio', ratio: 'original' },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: 'custom', label: 'Custom', ratio: 'custom' },
];

// Supported Type Tool family members shown in the flyout
const TYPE_FAMILY_TOOLS = [
  'text',
  'text-vertical',
  'text-mask-h',
];

// Supported Eraser & AI Background Removal family members shown in slot-eraser flyout
const ERASER_FAMILY_TOOLS = [
  'eraser',
  'background-eraser',
  'magic-eraser',
  'smart-bg-remover',
];

export const PEN_CURSORS = {
  pen: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M1 1 L3 7.5 C3.5 10 5.5 12 8 13 L12.5 13.5 L13.5 12.5 L13 8 C12 5.5 10 3.5 7.5 3 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3Cpath d='M8 13 L13.5 18.5 L17.5 14.5 L12 9 Z' fill='%23000000' stroke='%23000000' stroke-width='1' stroke-linejoin='round'/%3E%3Cline x1='1.5' y1='1.5' x2='7' y2='7' stroke='%23000000' stroke-width='1.5'/%3E%3Ccircle cx='7' cy='7' r='1.2' fill='%23000000'/%3E%3C/g%3E%3C/svg%3E") 1 1, crosshair`,

  add: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M1 1 L3 7.5 C3.5 10 5.5 12 8 13 L12.5 13.5 L13.5 12.5 L13 8 C12 5.5 10 3.5 7.5 3 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3Cpath d='M8 13 L13.5 18.5 L17.5 14.5 L12 9 Z' fill='%23000000' stroke='%23000000' stroke-width='1' stroke-linejoin='round'/%3E%3Cline x1='1.5' y1='1.5' x2='7' y2='7' stroke='%23000000' stroke-width='1.5'/%3E%3Ccircle cx='7' cy='7' r='1.2' fill='%23000000'/%3E%3Cpath d='M21 4 V14 M16 9 H26' stroke='%23ffffff' stroke-width='4' stroke-linecap='square'/%3E%3Cpath d='M21 4 V14 M16 9 H26' stroke='%23000000' stroke-width='2' stroke-linecap='square'/%3E%3C/g%3E%3C/svg%3E") 1 1, crosshair`,

  'move-anchor': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M1 1 L3 7.5 C3.5 10 5.5 12 8 13 L12.5 13.5 L13.5 12.5 L13 8 C12 5.5 10 3.5 7.5 3 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3Cpath d='M8 13 L13.5 18.5 L17.5 14.5 L12 9 Z' fill='%23000000' stroke='%23000000' stroke-width='1' stroke-linejoin='round'/%3E%3Cline x1='1.5' y1='1.5' x2='7' y2='7' stroke='%23000000' stroke-width='1.5'/%3E%3Ccircle cx='7' cy='7' r='1.2' fill='%23000000'/%3E%3Cpath d='M21 4 V14 M16 9 H26 M19 6.5 L21 4 L23 6.5 M19 11.5 L21 14 L23 11.5 M18.5 7 L16 9 L18.5 11 M23.5 7 L26 9 L23.5 11' fill='none' stroke='%23ffffff' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M21 4 V14 M16 9 H26 M19 6.5 L21 4 L23 6.5 M19 11.5 L21 14 L23 11.5 M18.5 7 L16 9 L18.5 11 M23.5 7 L26 9 L23.5 11' fill='none' stroke='%23000000' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/g%3E%3C/svg%3E") 1 1, move`,

  delete: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M1 1 L3 7.5 C3.5 10 5.5 12 8 13 L12.5 13.5 L13.5 12.5 L13 8 C12 5.5 10 3.5 7.5 3 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3Cpath d='M8 13 L13.5 18.5 L17.5 14.5 L12 9 Z' fill='%23000000' stroke='%23000000' stroke-width='1' stroke-linejoin='round'/%3E%3Cline x1='1.5' y1='1.5' x2='7' y2='7' stroke='%23000000' stroke-width='1.5'/%3E%3Ccircle cx='7' cy='7' r='1.2' fill='%23000000'/%3E%3Cpath d='M16 9 H26' stroke='%23ffffff' stroke-width='4' stroke-linecap='square'/%3E%3Cpath d='M16 9 H26' stroke='%23000000' stroke-width='2' stroke-linecap='square'/%3E%3C/g%3E%3C/svg%3E") 1 1, crosshair`,

  close: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M1 1 L3 7.5 C3.5 10 5.5 12 8 13 L12.5 13.5 L13.5 12.5 L13 8 C12 5.5 10 3.5 7.5 3 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3Cpath d='M8 13 L13.5 18.5 L17.5 14.5 L12 9 Z' fill='%23000000' stroke='%23000000' stroke-width='1' stroke-linejoin='round'/%3E%3Cline x1='1.5' y1='1.5' x2='7' y2='7' stroke='%23000000' stroke-width='1.5'/%3E%3Ccircle cx='7' cy='7' r='1.2' fill='%23000000'/%3E%3Ccircle cx='21' cy='9' r='4' fill='none' stroke='%23ffffff' stroke-width='3'/%3E%3Ccircle cx='21' cy='9' r='4' fill='none' stroke='%23000000' stroke-width='1.5'/%3E%3C/g%3E%3C/svg%3E") 1 1, crosshair`,

  'direct-selection': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M1 1 L1 17 L5.5 13.5 L9.5 22 L12.5 20.5 L8.5 12 L14 12 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.5' stroke-linejoin='round'/%3E%3C/svg%3E") 1 1, default`,

  'path-selection': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M1 1 L1 17 L5.5 13.5 L9.5 22 L12.5 20.5 L8.5 12 L14 12 Z' fill='%23000000' stroke='%23ffffff' stroke-width='1' stroke-linejoin='round'/%3E%3C/svg%3E") 1 1, default`,

  'convert-point': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M3 15 L9 3 L15 15' fill='none' stroke='%23ffffff' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M3 15 L9 3 L15 15' fill='none' stroke='%23000000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") 9 3, crosshair`,
};

const PAINT_BUCKET_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cg%3E%3Cpath d='M6 21 C4 23 4 26 6 26 C8 26 8 23 6 21 Z' fill='%238b5cf6' stroke='%23ffffff' stroke-width='1.2'/%3E%3Cpath d='M9 13 L17 5 L25 13 L17 21 Z' fill='%23ffffff' stroke='%23000000' stroke-width='1.6' stroke-linejoin='round'/%3E%3Cpath d='M13 9 L19 3' stroke='%23000000' stroke-width='1.8' stroke-linecap='round'/%3E%3Cpath d='M10 14 L17 21 L23 15 L10 14 Z' fill='%238b5cf6' opacity='0.85'/%3E%3C/g%3E%3C/svg%3E") 5 25, crosshair`;

const GRADIENT_TOOL_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='0'%3E%3Cstop offset='0%25' stop-color='%23000000'/%3E%3Cstop offset='100%25' stop-color='%23ffffff'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cg%3E%3Cpath d='M9 2 V16 M2 9 H16' stroke='%23ffffff' stroke-width='3' stroke-linecap='round'/%3E%3Cpath d='M9 2 V16 M2 9 H16' stroke='%23000000' stroke-width='1.4' stroke-linecap='round'/%3E%3Crect x='14' y='16' width='15' height='9' rx='1.5' fill='url(%23g)' stroke='%23000000' stroke-width='1.2'/%3E%3C/g%3E%3C/svg%3E") 9 9, crosshair`;

function GradientLivePreview({
  width,
  height,
  dragLine,
  gradState,
  fgColor,
  bgColor,
  activeSelection,
  zoom,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !dragLine) return;
    if (Math.hypot((dragLine.currentX ?? dragLine.startX) - dragLine.startX, (dragLine.currentY ?? dragLine.startY) - dragLine.startY) < 2) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const selMask = activeSelection ? selectionToMask(activeSelection, width, height) : null;
    const rendered = renderGradientToCanvas(
      width,
      height,
      dragLine.startX,
      dragLine.startY,
      dragLine.currentX ?? dragLine.startX,
      dragLine.currentY ?? dragLine.startY,
      gradState,
      fgColor,
      bgColor,
      selMask
    );
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(rendered, 0, 0);
  }, [width, height, dragLine, gradState, fgColor, bgColor, activeSelection]);

  if (!dragLine) return null;
  const effZoom = zoom || 1;

  return (
    <div
      data-testid="gradient-live-preview"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 42 }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}
      >
        <line
          x1={dragLine.startX}
          y1={dragLine.startY}
          x2={dragLine.currentX}
          y2={dragLine.currentY}
          stroke="#ffffff"
          strokeWidth={2.5 / effZoom}
          strokeLinecap="round"
        />
        <line
          x1={dragLine.startX}
          y1={dragLine.startY}
          x2={dragLine.currentX}
          y2={dragLine.currentY}
          stroke="#0f172a"
          strokeWidth={1.25 / effZoom}
          strokeDasharray={`${5 / effZoom} ${4 / effZoom}`}
          strokeLinecap="round"
        />
        <circle
          cx={dragLine.startX}
          cy={dragLine.startY}
          r={4 / effZoom}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth={1.5 / effZoom}
        />
        <circle
          cx={dragLine.currentX}
          cy={dragLine.currentY}
          r={4 / effZoom}
          fill="#8b5cf6"
          stroke="#ffffff"
          strokeWidth={1.5 / effZoom}
        />
      </svg>
    </div>
  );
}

export const PENCIL_FAMILY_TOOLS = [
  'smooth-arc',
  'pencil',
  'pencil-solid-line',
  'pencil-dotted-line',
  'pencil-dashed-line',
];

const PENCIL_DRAW_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z' fill='%23ffffff' stroke='%230f172a' stroke-width='1.7' stroke-linejoin='round'/%3E%3C/svg%3E") 2 22, crosshair`;

export const PEN_FAMILY_TOOLS = [
  'pen',
  'path-curve',
  'freeform-pen',
  'curvature-pen',
  'add-anchor-point',
  'delete-anchor-point',
  'convert-point',
];

export const VECTOR_PATH_TOOLS = [
  ...PEN_FAMILY_TOOLS,
  'direct-selection',
  'path-selection',
];

// Layer hierarchy helper functions
export function getDescendantIds(parentId, allLayers) {
  const result = [];
  const queue = [parentId];
  while (queue.length > 0) {
    const curId = queue.shift();
    const children = allLayers.filter((l) => l.parentId === curId || (!l.parentId && l.groupId === curId));
    children.forEach((c) => {
      result.push(c.id);
      if (c.type === 'group' || c.isGroup) {
        queue.push(c.id);
      }
    });
  }
  return result;
}

export function isHiddenByAncestor(layer, allLayers) {
  let cur = layer;
  while (cur && cur.parentId) {
    const parent = allLayers.find((l) => l.id === cur.parentId);
    if (!parent) break;
    if (parent.hidden) return true;
    cur = parent;
  }
  return false;
}

export function isLayerEffectivelyHidden(layer, allLayers) {
  if (!layer) return true;
  if (layer.hidden) return true;
  return isHiddenByAncestor(layer, allLayers);
}

export function isLockedByAncestor(layer, allLayers) {
  let cur = layer;
  while (cur && cur.parentId) {
    const parent = allLayers.find((l) => l.id === cur.parentId);
    if (!parent) break;
    if (parent.locked) return true;
    cur = parent;
  }
  return false;
}

export function getAncestorOpacity(layer, allLayers) {
  let mult = 1.0;
  let cur = layer;
  while (cur && cur.parentId) {
    const parent = allLayers.find((l) => l.id === cur.parentId);
    if (!parent) break;
    mult *= (parent.opacity ?? 100) / 100;
    cur = parent;
  }
  return mult;
}

export function renderClippingShape(layer, baseClipLayer, displayWidth, displayHeight) {
  if (!layer || !baseClipLayer) return null;
  const bw = baseClipLayer.width || displayWidth || 100;
  const bh = baseClipLayer.height || displayHeight || 100;
  const lw = layer.width || displayWidth || 100;
  const lh = layer.height || displayHeight || 100;
  const offsetX = (baseClipLayer.x || 0) - (layer.x || 0);
  const offsetY = (baseClipLayer.y || 0) - (layer.y || 0);
  const layerRot = layer.rotation || 0;
  const baseRot = baseClipLayer.rotation || 0;

  let transformString = '';
  if (layerRot) {
    transformString += `rotate(${-layerRot} ${lw / 2} ${lh / 2}) `;
  }
  transformString += `translate(${offsetX} ${offsetY})`;
  if (baseRot) {
    transformString += ` rotate(${baseRot} ${bw / 2} ${bh / 2})`;
  }
  transformString = transformString.trim();

  if (baseClipLayer.type === 'shape') {
    const shapeType = baseClipLayer.shapeType || 'rect';
    if (shapeType === 'rect') {
      const rx = baseClipLayer.borderRadius || 0;
      return <rect x={0} y={0} width={bw} height={bh} rx={rx} ry={rx} transform={transformString} />;
    }
    if (shapeType === 'rounded-rect') {
      const radii = typeof getLayerCornerRadii === 'function' ? getLayerCornerRadii(baseClipLayer) : null;
      if (radii && (radii.topLeft !== radii.topRight || radii.topLeft !== radii.bottomLeft || radii.topLeft !== radii.bottomRight)) {
        const pathData = typeof getRoundedRectPath === 'function' ? getRoundedRectPath(bw, bh, radii) : null;
        if (pathData) {
          return <path d={pathData} transform={transformString} />;
        }
      }
      const rx = baseClipLayer.borderRadius ?? 16;
      return <rect x={0} y={0} width={bw} height={bh} rx={rx} ry={rx} transform={transformString} />;
    }
    if (shapeType === 'circle' || shapeType === 'ellipse') {
      return <ellipse cx={bw / 2} cy={bh / 2} rx={bw / 2} ry={bh / 2} transform={transformString} />;
    }
    if (shapeType === 'triangle') {
      return <polygon points={`${bw / 2},0 ${bw},${bh} 0,${bh}`} transform={transformString} />;
    }
    if (shapeType === 'polygon') {
      if (baseClipLayer.points && typeof baseClipLayer.points === 'string') {
        return <polygon points={baseClipLayer.points} transform={transformString} />;
      }
      const { pathData } = buildPolygonGeometry(
        bw,
        bh,
        baseClipLayer.sides ?? baseClipLayer.polygonSides ?? 6,
        baseClipLayer.cornerRadius ?? 0,
        0,
        0
      );
      return <path d={pathData} transform={transformString} />;
    }
    if (shapeType === 'diamond') {
      return <polygon points={`${bw / 2},0 ${bw},${bh / 2} ${bw / 2},${bh} 0,${bh / 2}`} transform={transformString} />;
    }
    if (shapeType === 'star') {
      const { pointsAttr } = buildStarGeometry(
        bw,
        bh,
        baseClipLayer.starPoints ?? 5,
        baseClipLayer.innerRadius ?? 45,
        baseClipLayer.outerRadius ?? 100,
        0,
        0
      );
      return <polygon points={pointsAttr} transform={transformString} />;
    }
    if (shapeType === 'custom-shape') {
      const template =
        baseClipLayer.customPathTemplate ||
        getCustomShapePreset(baseClipLayer.customShapeId).pathTemplate;
      return <path d={scaleNormalizedSvgPath(template, bw, bh, 0, 0)} transform={transformString} />;
    }
    if (shapeType === 'speech-bubble') {
      const r = Math.min(12, bw * 0.12, bh * 0.12);
      const bodyH = bh * 0.8;
      const d = `M ${r} 0 H ${bw - r} A ${r} ${r} 0 0 1 ${bw} ${r} V ${bodyH - r} A ${r} ${r} 0 0 1 ${bw - r} ${bodyH} H ${bw * 0.4} L ${bw * 0.2} ${bh} V ${bodyH} H ${r} A ${r} ${r} 0 0 1 0 ${bodyH - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      return <path d={d} transform={transformString} />;
    }
    if (shapeType === 'svg-asset' && Array.isArray(baseClipLayer.svgElements)) {
      const vb = (baseClipLayer.svgViewBox || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
      const vbX = vb[0] || 0;
      const vbY = vb[1] || 0;
      const vbW = vb[2] > 0 ? vb[2] : 24;
      const vbH = vb[3] > 0 ? vb[3] : 24;
      const sx = bw / vbW;
      const sy = bh / vbH;
      return (
        <g transform={`${transformString} scale(${sx} ${sy}) translate(${-vbX} ${-vbY})`}>
          {baseClipLayer.svgElements.map((el, idx) => {
            const Tag = el.tag;
            return <Tag key={idx} {...el.attrs} />;
          })}
        </g>
      );
    }
    if (shapeType === 'custom-path' && (baseClipLayer.pathData || baseClipLayer.d)) {
      return <path d={baseClipLayer.pathData || baseClipLayer.d} transform={transformString} />;
    }
    if (baseClipLayer.pathData) {
      return <path d={baseClipLayer.pathData} transform={transformString} />;
    }
    return <rect x={0} y={0} width={bw} height={bh} transform={transformString} />;
  }

  if (baseClipLayer.type === 'text') {
    const fontSize = baseClipLayer.fontSize || 36;
    const fontFamily = baseClipLayer.fontFamily || 'Inter, sans-serif';
    const fontWeight = baseClipLayer.fontWeight || 'bold';
    return (
      <text
        x={0}
        y={fontSize}
        fontSize={fontSize}
        fontFamily={fontFamily}
        fontWeight={fontWeight}
        transform={transformString}
      >
        {baseClipLayer.text || ''}
      </text>
    );
  }

  const rx = baseClipLayer.borderRadius || 0;
  return <rect x={0} y={0} width={bw} height={bh} rx={rx} ry={rx} transform={transformString} />;
}

const layerAlphaCache = new Map();

function warmLayerAlphaCache(dataUrl) {
  if (!dataUrl || layerAlphaCache.has(dataUrl)) return;
  layerAlphaCache.set(dataUrl, { status: 'loading' });
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const w = Math.max(1, Math.min(512, img.naturalWidth || img.width || 1));
      const h = Math.max(1, Math.min(512, img.naturalHeight || img.height || 1));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const d = imageData.data;
      let minPx = w;
      let minPy = h;
      let maxPx = -1;
      let maxPy = -1;
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          if (d[(py * w + px) * 4 + 3] > 8) {
            if (px < minPx) minPx = px;
            if (px > maxPx) maxPx = px;
            if (py < minPy) minPy = py;
            if (py > maxPy) maxPy = py;
          }
        }
      }
      const alphaBounds =
        maxPx >= minPx && maxPy >= minPy
          ? {
            minU: minPx / w,
            minV: minPy / h,
            maxU: (maxPx + 1) / w,
            maxV: (maxPy + 1) / h,
          }
          : null;
      layerAlphaCache.set(dataUrl, { status: 'ready', width: w, height: h, data: d, alphaBounds });
    } catch {
      layerAlphaCache.set(dataUrl, { status: 'error' });
    }
  };
  img.onerror = () => layerAlphaCache.set(dataUrl, { status: 'error' });
  img.src = dataUrl;
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-6) return false;
  const inv = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * inv;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function isPointInsideLayerGeometry(clickX, clickY, layer) {
  const lx = layer.x ?? 0;
  const ly = layer.y ?? 0;
  const lw = layer.width ?? 0;
  const lh = layer.height ?? 0;
  if (lw <= 0 || lh <= 0) return false;

  let px = clickX;
  let py = clickY;
  const rot = layer.rotation || 0;
  if (rot) {
    const cx = lx + lw / 2;
    const cy = ly + lh / 2;
    const rad = (-rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = clickX - cx;
    const dy = clickY - cy;
    px = cx + dx * cos - dy * sin;
    py = cy + dx * sin + dy * cos;
  }

  const localBounds = getLayerLocalGeometryBounds(layer, layerAlphaCache);
  const hitPad = layer.type === 'shape' ? Math.max(6, ((layer.strokeWidth || 0) / 2) + 4) : 0;
  if (
    px < lx + localBounds.minX - hitPad ||
    px > lx + localBounds.maxX + hitPad ||
    py < ly + localBounds.minY - hitPad ||
    py > ly + localBounds.maxY + hitPad
  ) {
    return false;
  }

  if (layer.type === 'shape') {
    const st = layer.shapeType || 'rect';
    if (st === 'circle' || st === 'ellipse') {
      const rx = lw / 2;
      const ry = lh / 2;
      const nx = (px - (lx + rx)) / Math.max(1, rx);
      const ny = (py - (ly + ry)) / Math.max(1, ry);
      return nx * nx + ny * ny <= 1.02;
    }
    if (st === 'diamond') {
      const rx = lw / 2;
      const ry = lh / 2;
      return Math.abs(px - (lx + rx)) / Math.max(1, rx) + Math.abs(py - (ly + ry)) / Math.max(1, ry) <= 1.02;
    }
    if (st === 'triangle') {
      return pointInTriangle(px, py, lx + lw / 2, ly, lx + lw, ly + lh, lx, ly + lh);
    }
    if (st === 'line' || st === 'arrow') {
      const ep = getLineEndpointsInLayer(layer, lw, lh);
      return (
        distToSegment(px, py, lx + ep.x1, ly + ep.y1, lx + ep.x2, ly + ep.y2) <=
        Math.max(12, (layer.strokeWidth || 3) + 6)
      );
    }
    if (st === 'custom-path' || st === 'polygon' || st === 'star') {
      return hitTestVectorShapeLocal(px - lx, py - ly, layer);
    }
    return true;
  }

  if (layer.type === 'image' && layer.dataUrl) {
    const cached = layerAlphaCache.get(layer.dataUrl);
    if (!cached) {
      warmLayerAlphaCache(layer.dataUrl);
      return true;
    }
    if (cached.status === 'ready') {
      const u = Math.floor(((px - lx) / lw) * cached.width);
      const v = Math.floor(((py - ly) / lh) * cached.height);
      const radius = 3;
      for (let dv = -radius; dv <= radius; dv++) {
        const sy = v + dv;
        if (sy < 0 || sy >= cached.height) continue;
        for (let du = -radius; du <= radius; du++) {
          const sx = u + du;
          if (sx < 0 || sx >= cached.width) continue;
          const alpha = cached.data[(sy * cached.width + sx) * 4 + 3];
          if (alpha > 8) return true;
        }
      }
      return false;
    }
  }

  return true;
}

function findHitLayersAtPoint(clickX, clickY, layers, selectedLayerId, selectedLayerIds = []) {
  const hits = [];
  const reversed = [...layers].reverse();
  for (const l of reversed) {
    if (isLayerEffectivelyHidden(l, layers) || l.locked) continue;
    if (l.id === 'background' || l.type === 'group' || l.isGroup) continue;
    if (
      l.type === 'shape' &&
      (!l.fillColor || l.fillColor === 'transparent') &&
      (!l.strokeColor || l.strokeColor === 'transparent') &&
      !l.styles?.stroke?.enabled
    ) {
      continue;
    }

    if (l.clippingMask) {
      const lIdx = layers.findIndex((x) => x.id === l.id);
      const base = layers.slice(0, lIdx).reverse().find((x) => !x.clippingMask);
      if (!base) continue;
      if (!isPointInsideLayerGeometry(clickX, clickY, base)) continue;
      if (selectedLayerId === l.id || selectedLayerIds.includes(l.id)) {
        hits.push(l);
      }
      continue;
    }

    if (isPointInsideLayerGeometry(clickX, clickY, l)) {
      hits.push(l);
    }
  }
  return hits;
}

function resolveSelectionTargetId(layerId, allLayers, mode = 'layer') {
  if (!layerId || mode !== 'group') return layerId;
  const layer = allLayers.find((l) => l.id === layerId);
  if (!layer) return layerId;
  const parentGroupId = layer.parentId || layer.groupId;
  if (!parentGroupId) return layerId;
  const parentGroup = allLayers.find(
    (g) => g.id === parentGroupId && (g.type === 'group' || g.isGroup) && !g.locked && !isLayerEffectivelyHidden(g, allLayers)
  );
  return parentGroup ? parentGroup.id : layerId;
}

export const DEFAULT_TEXT_STYLE = {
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
  strokeColor: '#000000',
  strokeWidth: 0,
  opacity: 100,
};

function getCaretOffsetFromPoint(layerId, clientX, clientY) {
  if (clientX === undefined || clientY === undefined) return null;
  const textEl = document.querySelector(`[data-layer-id="${layerId}"] [data-text-content="true"]`);
  if (!textEl) return null;
  const overlays = Array.from(document.querySelectorAll('[data-transform-box="true"], [data-text-frame="true"]'));
  const prevPE = overlays.map((el) => el.style.pointerEvents);
  overlays.forEach((el) => {
    el.style.pointerEvents = 'none';
  });
  let offset = null;
  try {
    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(clientX, clientY);
      if (range && textEl.contains(range.startContainer)) {
        offset = range.startOffset;
      }
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(clientX, clientY);
      if (pos && textEl.contains(pos.offsetNode)) {
        offset = pos.offset;
      }
    }
  } catch {
    offset = null;
  } finally {
    overlays.forEach((el, idx) => {
      el.style.pointerEvents = prevPE[idx];
    });
  }
  return offset;
}

export function EditImagePage({ embedded, embeddedOnly }) {
  useDocumentTitle('Photoshop Studio — Online Photo & Image Editor', { withSuffix: false });

  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const isSavingCloudRef = useRef(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState(null);
  const [cloudSyncBanner, setCloudSyncBanner] = useState(null);
  const validTabs = ['resize', 'crop', 'rotate', 'canvas', 'text', 'erase', 'shapes'];
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    initialTab && validTabs.includes(initialTab) ? initialTab : null
  );

  // Active Left Toolbar tool (null in empty state)
  const [activeTool, setActiveTool] = useState(null);
  const [penHoverMode, setPenHoverMode] = useState('pen');
  const activePenCursor = (() => {
    if (activeTool === 'direct-selection') {
      return PEN_CURSORS['direct-selection'];
    }
    if (activeTool === 'path-selection') {
      return PEN_CURSORS['path-selection'];
    }
    if (activeTool === 'convert-point') {
      return PEN_CURSORS['convert-point'];
    }
    if (activeTool === 'add-anchor-point') {
      return penHoverMode === 'move-anchor' ? PEN_CURSORS['move-anchor'] : PEN_CURSORS.add;
    }
    if (activeTool === 'delete-anchor-point') {
      return PEN_CURSORS.delete;
    }
    return PEN_CURSORS[penHoverMode] || PEN_CURSORS.pen;
  })();
  const penCursor = activePenCursor;
  const [foregroundColor, setForegroundColor] = useState('#000000');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const foregroundColorRef = useRef(foregroundColor);
  foregroundColorRef.current = foregroundColor;
  const backgroundColorRef = useRef(backgroundColor);
  backgroundColorRef.current = backgroundColor;
  const [isPanActive, setIsPanActive] = useState(false);
  const [warpModalLayerId, setWarpModalLayerId] = useState(null);
  const warpPreviewBackupRef = useRef(null);
  const editorMainAreaRef = useRef(null);
  const [panelState, setPanelState] = useState(() => createInitialPanelManagerState());
  const showFontSettingsModal = isPanelOpen(panelState, 'character');
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [isAssetsOpen, setIsAssetsOpen] = useState(false);
  const toggleDockablePanel = useCallback((panelId, forceOpen = null) => {
    const el = editorMainAreaRef.current;
    const wsRect = el
      ? el.getBoundingClientRect()
      : { width: window.innerWidth - 50, height: window.innerHeight - 90 };
    setPanelState((prev) => {
      const currentlyOpen = isPanelOpen(prev, panelId);
      if (forceOpen === true) return openOrFocusPanel(prev, panelId, wsRect);
      if (forceOpen === false) return closePanel(prev, panelId);
      return currentlyOpen ? closePanel(prev, panelId) : openOrFocusPanel(prev, panelId, wsRect);
    });
  }, []);
  const setShowFontSettingsModal = useCallback(
    (valOrUpdater) => {
      if (typeof valOrUpdater === 'function') {
        setPanelState((prev) => {
          const nextOpen = valOrUpdater(isPanelOpen(prev, 'character'));
          const el = editorMainAreaRef.current;
          const wsRect = el
            ? el.getBoundingClientRect()
            : { width: window.innerWidth - 50, height: window.innerHeight - 90 };
          return nextOpen ? openOrFocusPanel(prev, 'character', wsRect) : closePanel(prev, 'character');
        });
      } else {
        toggleDockablePanel('character', Boolean(valOrUpdater));
      }
    },
    [toggleDockablePanel]
  );
  const [textSelection, setTextSelection] = useState({ start: 0, end: 0 });
  const textSelectionRef = useRef({ start: 0, end: 0 });
  const [mobilePanelTab, setMobilePanelTab] = useState(null);
  const [mobileBottomCategory, setMobileBottomCategory] = useState(null);
  const [isMobileImagePickerOpen, setIsMobileImagePickerOpen] = useState(false);
  const activePointersRef = useRef(new Map());
  const pinchStateRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const [showRulers, setShowRulers] = useState(true);

  const handleResetColors = useCallback(() => {
    setForegroundColor('#000000');
    setBackgroundColor('#FFFFFF');
  }, []);

  // Photoshop Draggable Canvas Guides state
  const [guides, setGuides] = useState([]);
  const [selectedGuideId, setSelectedGuideId] = useState(null);
  const [showGuides, setShowGuides] = useState(true);

  const handleAddGuide = useCallback((newGuide) => {
    setGuides((prev) => [...prev, newGuide]);
    setSelectedGuideId(newGuide.id);
  }, []);

  const handleUpdateGuide = useCallback((guideId, updates) => {
    setGuides((prev) =>
      prev.map((g) => (g.id === guideId ? { ...g, ...updates } : g))
    );
  }, []);

  const handleDeleteGuide = useCallback((guideId) => {
    setGuides((prev) => prev.filter((g) => g.id !== guideId));
    setSelectedGuideId((cur) => (cur === guideId ? null : cur));
  }, []);

  const handleClearGuides = useCallback(() => {
    setGuides([]);
    setSelectedGuideId(null);
  }, []);

  // Shape drawing state and refs
  const [shapeToolOptions, setShapeToolOptions] = useState({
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
  });
  const [drawingShapePreview, setDrawingShapePreview] = useState(null);
  const drawingShapePreviewRef = useRef(null);
  drawingShapePreviewRef.current = drawingShapePreview;
  const shapeDrawRef = useRef({ active: false });
  const cropDrawRef = useRef(null);
  const penDragRef = useRef(null);
  const textDrawRef = useRef(null);
  const [textDragBox, setTextDragBox] = useState(null);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSidePanelTab('properties');
    setSearchParams({ tab });
    if (tab === 'crop') {
      setActiveTool('crop');
      const boxW = activeCanvas?.width || currentWidth || 800;
      const boxH = activeCanvas?.height || currentHeight || 600;
      setCropBox({
        x: 0,
        y: 0,
        width: boxW,
        height: boxH,
      });
      setCropPreset('free');
    } else if (tab === 'resize') {
      setActiveTool('resize');
    } else if (tab === 'rotate') {
      setActiveTool('rotate');
    } else if (tab === 'canvas') {
      setActiveTool('canvas');
    } else if (tab === 'text') {
      setActiveTool('text');
    } else if (tab === 'shapes') {
      setActiveTool('rect');
    } else if (tab === 'brush') {
      setActiveTool('brush');
    } else if (tab === 'erase') {
      setActiveTool('eraser');
    } else if (tab === 'move') {
      setActiveTool('move');
    }
  };

  const handleToolSelect = (toolId) => {
    if (toolId === 'pencil-solid-line') setPencilStrokeType('solid');
    else if (toolId === 'pencil-dotted-line') setPencilStrokeType('dotted');
    else if (toolId === 'pencil-dashed-line') setPencilStrokeType('dashed');
    if (activeTransformMode && toolId !== 'move') {
      handleCommitTransform(true);
    }
    if (!TYPE_FAMILY_TOOLS.includes(toolId)) {
      commitOrDiscardDraftRef.current?.();
      finishEditingTextRef.current?.();
    }
    if (toolId === 'canvas') {
      setShowCanvasSizeModal(true);
      return;
    }
    if (toolId === 'resize') {
      setShowImageResizeModal(true);
      return;
    }
    if (toolId === 'gradient') {
      setActiveTool('gradient');
      return;
    }
    setActiveTool(toolId);
    if (toolId === 'crop') {
      setActiveTab('crop');
      setSidePanelTab('properties');
      const boxW = activeCanvas?.width || currentWidth || 800;
      const boxH = activeCanvas?.height || currentHeight || 600;
      setCropBox({
        x: 0,
        y: 0,
        width: boxW,
        height: boxH,
      });
      setCropAngle(0);
      setCropStraightenActive(false);
      setStraightenLine(null);
      setCropPreset('free');
    } else if (toolId === 'perspective-crop') {
      setActiveTab('perspective-crop');
      setSidePanelTab('properties');
      setPerspectivePoints(getPerspectiveInitialPoints());
      setTimeout(() => handleFitScreen?.(), 0);
    } else if (TYPE_FAMILY_TOOLS.includes(toolId)) {
      setActiveTab('text');
      setPanelState((prev) => openOrFocusPanel(prev, 'character', editorMainAreaRef.current?.getBoundingClientRect()));
    } else if (toolId === 'rotate') {
      setActiveTab(toolId);
      setSidePanelTab('properties');
    } else if ([...SHAPE_TOOL_IDS, 'shapes'].includes(toolId)) {
      setActiveTab('shapes');
      setSidePanelTab('properties');
    } else if (toolId === 'brush') {
      setActiveTab('brush');
      setSidePanelTab('properties');
    } else if (toolId === 'eraser' || toolId === 'background-eraser' || toolId === 'magic-eraser') {
      setActiveTab('erase');
      setSidePanelTab('properties');
    } else if (toolId === 'smart-bg-remover') {
      setActiveTab('smart-bg-remover');
      setSidePanelTab('properties');
      const curSelId = selectedLayerIdRef.current;
      const curSel = (layersRef.current || []).find((l) => l.id === curSelId);
      if (
        curSel &&
        curSel.type === 'image' &&
        !curSel.locked &&
        !curSel.hidden &&
        curSel.dataUrl &&
        (curSel.id !== 'background' || (layersRef.current || []).length === 1)
      ) {
        setTimeout(() => {
          handleRunSmartBgRemoveRef.current?.(curSel.id);
        }, 0);
      }
    } else if (toolId === 'move') {
      setActiveTab('move');
      setSidePanelTab('properties');
    } else {
      setActiveTab(toolId);
    }
    if (toolId !== 'patch') {
      patchDrawRef.current = null;
      patchDragRef.current = null;
      setPatchPreviewUrl(null);
      setPatchStatusMsg('');
    } else {
      setPatchStatusMsg('Draw a freehand selection around the unwanted area');
    }
  };

  const handleSwapColors = useCallback(() => {
    const prevFg = foregroundColorRef.current;
    const prevBg = backgroundColorRef.current;
    setForegroundColor(prevBg);
    setBackgroundColor(prevFg);
  }, []);

  // ===========================================================================
  // MULTI-DOCUMENT WORKSPACE STATE
  // ===========================================================================
  const [documents, setDocuments] = useState([]);
  const [activeDocumentId, setActiveDocumentId] = useState(null);
  const activeDocumentIdRef = useRef(activeDocumentId);
  activeDocumentIdRef.current = activeDocumentId;
  const documentStoreRef = useRef(new Map());
  const clipboardRef = useRef(null);
  const [hasClipboardContent, setHasClipboardContent] = useState(false);
  const [showStandalonePaste, setShowStandalonePaste] = useState(false);
  const [pendingCloseDoc, setPendingCloseDoc] = useState(null);
  const [duplicateIntoTargetLayer, setDuplicateIntoTargetLayer] = useState(null);
  const [isDraggingLayerOverCanvas, setIsDraggingLayerOverCanvas] = useState(false);

  // Original file state
  const [originalFile, setOriginalFile] = useState(null);
  const [origWidth, setOrigWidth] = useState(0);
  const [origHeight, setOrigHeight] = useState(0);
  const [origSize, setOrigSize] = useState(0);

  // Non-destructive History Stack:
  // Each entry stores { canvas, width, height, layers, label, timestamp }
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Active document data URL
  const [currentDataUrl, setCurrentDataUrl] = useState('');

  // Overlay Layers: Array of TextLayer | ShapeLayer
  const [layers, setLayers] = useState([]);
  const [selectedLayerId, setSelectedLayerId] = useState(null);
  const selectedLayerIdRef = useRef(null);
  selectedLayerIdRef.current = selectedLayerId;
  const [selectedLayerIds, setSelectedLayerIds] = useState([]);
  const selectedLayerIdsRef = useRef([]);
  selectedLayerIdsRef.current = selectedLayerIds;
  const justDraggedLayerRef = useRef(false);
  const [activeMaskLayerId, setActiveMaskLayerId] = useState(null);
  const [adjustingShapeImageId, setAdjustingShapeImageId] = useState(null);

  const applyLayerSelection = useCallback(
    (rawIds, preferredPrimaryId = null, validLayers = layersRef.current) => {
      const incoming = Array.isArray(rawIds) ? rawIds : rawIds ? [rawIds] : [];
      const validSet = Array.isArray(validLayers)
        ? new Set(validLayers.map((l) => l?.id).filter(Boolean))
        : null;
      const uniqueIds = Array.from(new Set(incoming.filter(Boolean))).filter(
        (id) => !validSet || validSet.has(id)
      );
      const nextPrimary =
        preferredPrimaryId && uniqueIds.includes(preferredPrimaryId)
          ? preferredPrimaryId
          : uniqueIds[uniqueIds.length - 1] || null;
      selectedLayerIdsRef.current = uniqueIds;
      selectedLayerIdRef.current = nextPrimary;
      setSelectedLayerIds(uniqueIds);
      setSelectedLayerId(nextPrimary);
    },
    []
  );

  // Selection tools state
  const [activeSelection, setActiveSelection] = useState(null);
  const activeSelectionRef = useRef(null);
  activeSelectionRef.current = activeSelection;
  const [selectionTransformBox, setSelectionTransformBox] = useState(null);
  const selectionTransformBoxRef = useRef(null);
  selectionTransformBoxRef.current = selectionTransformBox;
  const selectionTransformOriginRef = useRef(null);
  const handleUpdateSelectionTransformRef = useRef(null);
  const selectionOverlayRef = useRef(null);
  const [selectionFeather, setSelectionFeather] = useState(0);
  const [selectionTolerance, setSelectionTolerance] = useState(32);
  const [selectionOpMode, setSelectionOpMode] = useState('replace'); // replace | add | subtract | intersect
  const selectionOpModeRef = useRef('replace');
  selectionOpModeRef.current = selectionOpMode;
  const [marqueeStyle, setMarqueeStyle] = useState('normal'); // normal | fixed-ratio | fixed-size
  const [marqueeFixedW, setMarqueeFixedW] = useState(100);
  const [marqueeFixedH, setMarqueeFixedH] = useState(100);
  const [wandContiguous, setWandContiguous] = useState(true);
  const [wandSampleAllLayers, setWandSampleAllLayers] = useState(true);
  const [magneticWidth, setMagneticWidth] = useState(12);
  const [magneticContrast, setMagneticContrast] = useState(10);
  const [magneticFrequency, setMagneticFrequency] = useState(30);
  const [polyLassoPreview, setPolyLassoPreview] = useState(null);
  const magneticEdgeMapRef = useRef(null);
  const selectionDrawRef = useRef(null);
  const selectionMoveRef = useRef(null);

  useEffect(() => {
    const handleWindowBlur = () => {
      if (selectionDrawRef.current?.active) {
        const prevSel = selectionDrawRef.current.prevSelection ?? null;
        selectionDrawRef.current = null;
        selectionOverlayRef.current?.clearPreview();
        setActiveSelection(prevSel);
      }
      if (selectionMoveRef.current?.active) {
        selectionMoveRef.current = null;
      }
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => window.removeEventListener('blur', handleWindowBlur);
  }, []);
  const [showImageInfoModal, setShowImageInfoModal] = useState(false);
  const [showResolutionModal, setShowResolutionModal] = useState(false);
  const [showCanvasBgModal, setShowCanvasBgModal] = useState(false);
  const [documentResolution, setDocumentResolution] = useState(72);

  // Pen Tool & Vector Selection state
  const [penPath, setPenPath] = useState(null);
  const [selectedVectorNodeIndices, setSelectedVectorNodeIndices] = useState([]);
  const selectedVectorNodeIndex = selectedVectorNodeIndices.length > 0 ? selectedVectorNodeIndices[0] : null;
  const setSelectedVectorNodeIndex = useCallback((val) => {
    if (val === null || val === undefined) {
      setSelectedVectorNodeIndices([]);
    } else if (Array.isArray(val)) {
      setSelectedVectorNodeIndices(val);
    } else {
      setSelectedVectorNodeIndices([val]);
    }
  }, []);
  const [penCursorPos, setPenCursorPos] = useState(null);
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [penFillColor, setPenFillColor] = useState('transparent');
  const [penStrokeColor, setPenStrokeColor] = useState('#000000');
  const [penStrokeWidth, setPenStrokeWidth] = useState(2);

  // Patch Tool state
  const [patchState, setPatchState] = useState({
    selection: null,
    sourceOffset: { x: 0, y: 0 },
    isDragging: false,
  });
  const [patchMode, setPatchMode] = useState('source');
  const [patchFeather, setPatchFeather] = useState(4);
  const patchDrawRef = useRef(null);
  const patchDragRef = useRef(null);

  // Canvas marquee box (drag on empty canvas stage in move tool)
  const [canvasMarquee, setCanvasMarquee] = useState(null);
  const canvasMarqueeRef = useRef(null);
  const [marqueeSelectionMode, setMarqueeSelectionMode] = useState('intersect'); // 'intersect' | 'contained'
  const marqueeSelectionModeRef = useRef('intersect');
  marqueeSelectionModeRef.current = marqueeSelectionMode;
  const lastMarqueeDragEndTimeRef = useRef(0);
  const stagePointerUpRef = useRef(null);
  const stagePointerMoveRef = useRef(null);

  // Filter dialog state
  const [activeFilterDialog, setActiveFilterDialog] = useState(null);
  const filterOriginalBackupRef = useRef(null);
  const filterPreviewSeqRef = useRef(0);

  // Blending Options modal state
  const [activeBlendingLayer, setActiveBlendingLayer] = useState(null);
  const blendingOriginalLayersRef = useRef(null);

  // Gradient Tool & Floating Gradient Editor Window state
  const [gradientToolState, setGradientToolState] = useState({
    isOpen: false,
    presetId: 'preset-purple-pink',
    stops: [
      { id: 'p0', offset: 0, color: '#ffffff' },
      { id: 'p1', offset: 1, color: '#ec4899' },
    ],
    type: 'linear',
    angle: 90,
    reverse: false,
    dither: true,
    opacity: 100,
  });
  const gradientToolStateRef = useRef(gradientToolState);
  gradientToolStateRef.current = gradientToolState;
  const gradientLayerBackupRef = useRef(null);
  const gradientDragRef = useRef(null);
  const [gradientDragLine, setGradientDragLine] = useState(null);

  // Photoshop-Style Canvas Context Menu & Free Transform State
  const [canvasContextMenu, setCanvasContextMenu] = useState(null);
  const [activeTransformMode, setActiveTransformMode] = useState(null);
  const [resizeDimensionHud, setResizeDimensionHud] = useState(null);
  const transformBackupRef = useRef(null);
  const handleStartTransformRef = useRef(null);

  const [editingTextLayerId, setEditingTextLayerId] = useState(null);
  const editingTextLayerIdRef = useRef(null);
  editingTextLayerIdRef.current = editingTextLayerId;
  const editingOriginalTextRef = useRef({});
  const editingStartedAtRef = useRef(0);
  const justCreatedTextIdRef = useRef(null);
  const layerPointerDownTimeRef = useRef(0);
  const lastPointerDownTsRef = useRef(0);
  const pendingTextCaretOffsetRef = useRef(null);
  const pendingTextFocusRef = useRef(false);
  const textEditorRef = useRef(null);
  const [activeTextDraft, setActiveTextDraft] = useState(null);
  const activeTextDraftRef = useRef(null);
  activeTextDraftRef.current = activeTextDraft;
  const commitOrDiscardDraftRef = useRef(null);
  const finishEditingTextRef = useRef(null);
  const handleGroupSelectedLayersRef = useRef(null);
  const handleUngroupSelectedRef = useRef(null);
  const [textSettings, setTextSettings] = useState({ ...DEFAULT_TEXT_STYLE });
  const [inputLanguage, setInputLanguage] = useState('en');
  const [rotatingLayerId, setRotatingLayerId] = useState(null);
  const [rotatingAngle, setRotatingAngle] = useState(null);
  const [mobileShapeRotationState, setMobileShapeRotationState] = useState(null);
  const mobileShapeRotationStateRef = useRef(null);
  mobileShapeRotationStateRef.current = mobileShapeRotationState;

  // Side Panel Tab: 'properties' | 'layers'
  const [sidePanelTab, setSidePanelTab] = useState('properties');

  // Layers panel inline rename & drag reorder states
  const [renamingLayerId, setRenamingLayerId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [draggedLayerIndex, setDraggedLayerIndex] = useState(null);
  const [dragOverLayerIndex, setDragOverLayerIndex] = useState(null);
  const touchDragStartRef = useRef(null);

  // Viewport Zoom & Pan
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const isSpacePressedRef = useRef(false);
  const [isSpaceHandActive, setIsSpaceHandActive] = useState(false);
  const prevToolBeforeSpaceRef = useRef(null);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const viewportRef = useRef(null);
  const stageRef = useRef(null);

  // Floating Photoshop-Style Modals for Canvas Size & Image Resize
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [showImageResizeModal, setShowImageResizeModal] = useState(false);

  // Keep ref to layers & zoom for window pointer event handlers
  const layersRef = useRef(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // ---------------------------------------------------------------------------
  // TAB 1: RESIZE CONTROLS STATE
  // ---------------------------------------------------------------------------
  const [resizeWidth, setResizeWidth] = useState('');
  const [resizeHeight, setResizeHeight] = useState('');
  const [lockAspectRatio, setLockAspectRatio] = useState(true);

  // ---------------------------------------------------------------------------
  // TAB 2: CROP CONTROLS STATE
  // ---------------------------------------------------------------------------
  const [cropPreset, setCropPreset] = useState('free');
  const [customRatioW, setCustomRatioW] = useState(1);
  const [customRatioH, setCustomRatioH] = useState(1);
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [cropAngle, setCropAngle] = useState(0);
  const [cropOverlayMode, setCropOverlayMode] = useState('thirds');
  const [cropDeletePixels, setCropDeletePixels] = useState(true);
  const [cropResolution, setCropResolution] = useState(72);
  const [cropStraightenActive, setCropStraightenActive] = useState(false);
  const [straightenLine, setStraightenLine] = useState(null);
  const cropDragRef = useRef(null);

  const [perspectivePoints, setPerspectivePoints] = useState(null);
  const [perspectivePreview, setPerspectivePreview] = useState(null);
  const perspectiveProxyRef = useRef(null);
  const [perspectiveShowGrid, setPerspectiveShowGrid] = useState(true);
  const perspectiveDragRef = useRef(null);
  const [selectionMode, setSelectionMode] = useState('layer');
  const selectionModeRef = useRef('layer');
  useEffect(() => {
    selectionModeRef.current = selectionMode;
  }, [selectionMode]);

  // ---------------------------------------------------------------------------
  // TAB 3: ROTATE CONTROLS STATE
  // ---------------------------------------------------------------------------
  const [rotateAngle, setRotateAngle] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // ---------------------------------------------------------------------------
  // TAB 4: CANVAS CONTROLS STATE
  // ---------------------------------------------------------------------------
  const [canvasWidth, setCanvasWidth] = useState('');
  const [canvasHeight, setCanvasHeight] = useState('');
  const [canvasAnchor, setCanvasAnchor] = useState('mc');
  const [canvasBgOption, setCanvasBgOption] = useState('transparent');
  const [canvasCustomColor, setCanvasCustomColor] = useState('#222222');

  // ---------------------------------------------------------------------------
  // TAB 6: PAINT & ERASER FAMILY CONTROLS STATE
  // ---------------------------------------------------------------------------
  const [brushSize, setBrushSize] = useState(36);
  const [brushHardness, setBrushHardness] = useState(80);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [eraserSize, setEraserSize] = useState(36);
  const [eraserHardness, setEraserHardness] = useState(80);
  const [eraserOpacity, setEraserOpacity] = useState(100);
  const [bgEraserSize, setBgEraserSize] = useState(40);
  const [bgEraserHardness, setBgEraserHardness] = useState(75);
  const [bgEraserTolerance, setBgEraserTolerance] = useState(32);
  const [bgEraserSampling, setBgEraserSampling] = useState('continuous');
  const [bgEraserLimits, setBgEraserLimits] = useState('contiguous');
  const [bgEraserProtectFg, setBgEraserProtectFg] = useState(false);
  const [magicEraserTolerance, setMagicEraserTolerance] = useState(32);
  const [magicEraserContiguous, setMagicEraserContiguous] = useState(true);
  const [magicEraserAntiAlias, setMagicEraserAntiAlias] = useState(true);
  const [magicEraserFeather, setMagicEraserFeather] = useState(0);
  const [magicEraserOpacity, setMagicEraserOpacity] = useState(100);
  const [magicEraserSampleAllLayers, setMagicEraserSampleAllLayers] = useState(false);
  const [smartBgEdgeRefine, setSmartBgEdgeRefine] = useState(75);
  const [smartBgStatus, setSmartBgStatus] = useState({
    active: false,
    progress: 0,
    message: '',
    layerId: null,
  });
  const [brushFlow, setBrushFlow] = useState(100);
  const [brushBlendMode, setBrushBlendMode] = useState('normal');
  const [pencilSize, setPencilSize] = useState(10);
  const [fillTolerance, setFillTolerance] = useState(32);
  const [fillContiguous, setFillContiguous] = useState(true);
  const [fillAntiAlias, setFillAntiAlias] = useState(true);
  const [fillSampleAllLayers, setFillSampleAllLayers] = useState(false);
  const [fillOpacity, setFillOpacity] = useState(100);
  const [anchorContextMenu, setAnchorContextMenu] = useState(null);
  const [editingShapePathLayerId, setEditingShapePathLayerId] = useState(null);
  const [pencilOpacity, setPencilOpacity] = useState(100);
  const [pencilColor, setPencilColor] = useState('#000000');
  const [pencilStrokeType, setPencilStrokeType] = useState('solid');
  const [pencilDashConfig, setPencilDashConfig] = useState({ strokeDashLength: undefined, strokeGapLength: undefined, strokeCustomDash: '' });
  const [pencilSmoothing, setPencilSmoothing] = useState(35);
  const [pencilPressure, setPencilPressure] = useState(true);
  const [pencilLivePreview, setPencilLivePreview] = useState(null);
  const pencilDrawRef = useRef(null);
  const pencilRafRef = useRef(null);
  const [colorReplaceSize, setColorReplaceSize] = useState(30);
  const [colorReplaceHardness, setColorReplaceHardness] = useState(80);
  const [colorReplaceTolerance, setColorReplaceTolerance] = useState(32);
  const [colorReplaceOpacity, setColorReplaceOpacity] = useState(100);
  const [colorReplaceSampling, setColorReplaceSampling] = useState('continuous');
  const [colorReplaceLimits, setColorReplaceLimits] = useState('contiguous');
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0, visible: false });
  const handleRunSmartBgRemoveRef = useRef(null);
  const paintStrokeRef = useRef(null);
  const paintRafRef = useRef(null);

  // Eyedropper & Spot Healing Brush state
  const [eyedropperSampleSize, setEyedropperSampleSize] = useState('point');
  const [eyedropperSampleMode, setEyedropperSampleMode] = useState('all');
  const [eyedropperPreview, setEyedropperPreview] = useState({ x: 0, y: 0, color: '#000000', visible: false });
  const [spotHealSize, setSpotHealSize] = useState(24);
  const [spotHealHardness, setSpotHealHardness] = useState(80);
  const [spotHealMode, setSpotHealMode] = useState('content-aware');
  const [spotHealSampleAllLayers, setSpotHealSampleAllLayers] = useState(false);
  const [spotHealSpacing, setSpotHealSpacing] = useState(25);
  const [spotHealPreview, setSpotHealPreview] = useState(null);
  const spotHealStrokeRef = useRef(null);
  const [patchPreviewUrl, setPatchPreviewUrl] = useState(null);
  const [patchStatusMsg, setPatchStatusMsg] = useState('');
  const patchStateRef = useRef(patchState);
  patchStateRef.current = patchState;
  const patchRafRef = useRef(null);

  // Global UI state (compact toast notifications replace intrusive workspace error banner)
  const [toastNotification, setToastNotification] = useState(null);
  const toastTimerRef = useRef(null);
  const lastToastRef = useRef({ message: '', time: 0 });
  const error = toastNotification?.message || '';
  const setError = useCallback((msg) => {
    if (!msg) {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setToastNotification(null);
      return;
    }
    const now = Date.now();
    if (lastToastRef.current.message === msg && now - lastToastRef.current.time < 2500) {
      return;
    }
    lastToastRef.current = { message: msg, time: now };
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastNotification({ id: now, message: msg });
    toastTimerRef.current = setTimeout(() => {
      setToastNotification(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isBlankModalOpen, setIsBlankModalOpen] = useState(false);
  const [clipboardNewDocPreset, setClipboardNewDocPreset] = useState(null);
  const lastCopiedImageMetaRef = useRef(null);
  const [isImportingPsd, setIsImportingPsd] = useState(false);
  const [psdImportStatus, setPsdImportStatus] = useState('');
  const [importLoading, setImportLoading] = useState(null);
  const cancelImportRef = useRef(false);

  const handleCancelImport = useCallback(() => {
    cancelImportRef.current = true;
    setImportLoading(null);
    setIsImportingPsd(false);
    setPsdImportStatus('');
  }, []);

  const [isSaveProjectModalOpen, setIsSaveProjectModalOpen] = useState(false);
  const [isSavingPsd, setIsSavingPsd] = useState(false);
  const [psdSaveError, setPsdSaveError] = useState(null);
  const [saveToast, setSaveToast] = useState(null);
  const isSavingPsdRef = useRef(false);
  const saveToastTimerRef = useRef(null);
  const handleSaveProjectRef = useRef(null);
  const handleSaveProjectAsRef = useRef(null);

  const showSaveToast = useCallback((text, mode = 'saved') => {
    setSaveToast({ text, mode });
    if (saveToastTimerRef.current) clearTimeout(saveToastTimerRef.current);
    saveToastTimerRef.current = setTimeout(() => setSaveToast(null), 2600);
  }, []);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const exportPreviewCanvasCacheRef = useRef({ key: null, transparent: null, opaque: null });
  const handleOpenExportAsRef = useRef(null);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const fileInputRef = useRef(null);
  const layerImageInputRef = useRef(null);

  // Upload trigger helpers
  const handleTriggerUpload = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }, []);

  // Active Canvas from History (Protected against index out of bounds)
  const safeHistoryIndex =
    history.length > 0
      ? Math.max(0, Math.min(history.length - 1, historyIndex >= 0 ? historyIndex : 0))
      : -1;
  const activeCanvas = safeHistoryIndex >= 0 ? history[safeHistoryIndex]?.canvas || null : null;
  const currentWidth = safeHistoryIndex >= 0 ? history[safeHistoryIndex]?.width || 0 : 0;
  const currentHeight = safeHistoryIndex >= 0 ? history[safeHistoryIndex]?.height || 0 : 0;
  const hasImage = Boolean(activeCanvas);

  const historyRef = useRef(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const historyIndexRef = useRef(historyIndex);
  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Ensure Crop Box is initialized when switching into Crop Tool
  useEffect(() => {
    if (activeTool === 'crop' && !cropDrawRef.current?.active) {
      setCropBox((prev) => {
        if (prev.width === 0 || prev.height === 0) {
          const w = activeCanvas?.width || currentWidth || 800;
          const h = activeCanvas?.height || currentHeight || 600;
          if (w > 0 && h > 0) {
            return { x: 0, y: 0, width: w, height: h };
          }
        }
        return prev;
      });
    }
  }, [activeTool, activeCanvas, currentWidth, currentHeight]);

  // Live Display Dimensions for Canvas Stage
  const displayWidth = currentWidth;
  const displayHeight = currentHeight;

  // Selected Layer
  const selectedLayer = useMemo(() => {
    return layers.find((l) => l.id === selectedLayerId) || null;
  }, [layers, selectedLayerId]);

  const selectedLayersList = useMemo(() => {
    if (selectedLayerIds.length <= 1) return [];
    return layers.filter((l) => selectedLayerIds.includes(l.id));
  }, [layers, selectedLayerIds]);

  const multiSelectBounds = useMemo(() => {
    if (selectedLayersList.length <= 1) return null;
    const minX = Math.min(...selectedLayersList.map((l) => l.x || 0));
    const minY = Math.min(...selectedLayersList.map((l) => l.y || 0));
    const maxX = Math.max(...selectedLayersList.map((l) => (l.x || 0) + (l.width || 0)));
    const maxY = Math.max(...selectedLayersList.map((l) => (l.y || 0) + (l.height || 0)));
    return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
  }, [selectedLayersList]);

  // Sync controls whenever active history entry changes
  useEffect(() => {
    if (!activeCanvas) return;

    // Convert canvas to displayable data URL
    const dataUrl = activeCanvas.toDataURL('image/png');
    setCurrentDataUrl(dataUrl);

    // Sync dimensions for Resize & Canvas tabs
    setResizeWidth(activeCanvas.width);
    setResizeHeight(activeCanvas.height);
    setCanvasWidth(activeCanvas.width);
    setCanvasHeight(activeCanvas.height);

    // Sync document store dimensions
    if (activeDocumentId) {
      const existing = documentStoreRef.current.get(activeDocumentId);
      if (existing) {
        existing.width = activeCanvas.width;
        existing.height = activeCanvas.height;
        documentStoreRef.current.set(activeDocumentId, existing);
      }
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === activeDocumentId
            ? { ...d, width: activeCanvas.width, height: activeCanvas.height }
            : d
        )
      );
    }

    // Sync layers from history snapshot
    const entry = history[historyIndex];
    const entryLayers = entry?.layers;
    if (entryLayers) {
      const normalized = ensureUniqueLayerIds(entryLayers.map((l) => ({ ...l })));
      setLayers(normalized);
      layersRef.current = normalized;
      applyLayerSelection(selectedLayerIdsRef.current, selectedLayerIdRef.current, normalized);
    }
    if (entry?.hasSelectionSnapshot) {
      setActiveSelection(entry.selectionSnapshot);
    }
  }, [activeCanvas, historyIndex, activeDocumentId, applyLayerSelection]);

  // Calculate optimal zoom to fit an image inside the visible canvas workspace
  const calculateFitZoom = useCallback((imgWidth, imgHeight) => {
    if (!imgWidth || !imgHeight) return 1;
    const vp = viewportRef.current;
    const rulerOffset = (hasImage && showRulers) ? 19 : 0;
    const margin = 48; // comfortable margin around canvas stage
    const availW = Math.max(100, (vp?.clientWidth || (window.innerWidth - 370)) - rulerOffset - margin);
    const availH = Math.max(100, (vp?.clientHeight || (window.innerHeight - 110)) - rulerOffset - margin);

    const scale = Math.min(availW / imgWidth, availH / imgHeight, 1);
    return Math.max(0.05, Math.min(1, Math.round(scale * 100) / 100));
  }, []);

  // Mark current active document as dirty (unsaved modifications)
  const markActiveDocDirty = useCallback(() => {
    if (!activeDocumentId) return;
    const existing = documentStoreRef.current.get(activeDocumentId);
    if (existing && !existing.isDirty) {
      existing.isDirty = true;
      documentStoreRef.current.set(activeDocumentId, existing);
      setDocuments((prev) =>
        prev.map((d) => (d.id === activeDocumentId ? { ...d, isDirty: true } : d))
      );
    }
  }, [activeDocumentId]);

  // Synchronize active document's dirty state by comparing editable content against saved baseline
  useEffect(() => {
    if (!activeDocumentId) return;
    const existing = documentStoreRef.current.get(activeDocumentId);
    if (!existing) return;

    if (existing.savedContentSignature === undefined) {
      existing.savedContentSignature = computeDocumentContentSignature({
        layers,
        width: currentWidth,
        height: currentHeight,
        canvasBgOption,
        canvasCustomColor,
        resolution: documentResolution,
        canvas: activeCanvas,
      });
      documentStoreRef.current.set(activeDocumentId, existing);
    }

    const nextDirty =
      existing.savedContentSignature === null
        ? true
        : computeDocumentContentSignature({
          layers,
          width: currentWidth,
          height: currentHeight,
          canvasBgOption,
          canvasCustomColor,
          resolution: documentResolution,
          canvas: activeCanvas,
        }) !== existing.savedContentSignature;

    if (Boolean(existing.isDirty) !== nextDirty) {
      existing.isDirty = nextDirty;
      documentStoreRef.current.set(activeDocumentId, existing);
      setDocuments((prev) =>
        prev.map((d) => (d.id === activeDocumentId ? { ...d, isDirty: nextDirty } : d))
      );
    }
  }, [
    activeDocumentId,
    layers,
    currentWidth,
    currentHeight,
    canvasBgOption,
    canvasCustomColor,
    documentResolution,
    activeCanvas,
    historyIndex,
  ]);

  // Push new state to History Stack
  const pushHistory = useCallback(
    (newCanvas, newLayers = null, label = 'Edit', selectionOverride = undefined) => {
      const targetCanvas = newCanvas || activeCanvas;
      const targetLayers = newLayers !== null ? newLayers : layersRef.current;
      if (!targetCanvas) return;

      const entry = {
        canvas: targetCanvas,
        width: targetCanvas.width,
        height: targetCanvas.height,
        layers: targetLayers.map((l) => ({
          ...l,
          points: l.points
            ? l.points.map((p) => ({
              ...p,
              cp1: p.cp1 ? { ...p.cp1 } : undefined,
              cp2: p.cp2 ? { ...p.cp2 } : undefined,
            }))
            : undefined,
        })),
        ...(selectionOverride !== undefined
          ? { hasSelectionSnapshot: true, selectionSnapshot: selectionOverride }
          : {}),
        label,
        timestamp: Date.now(),
      };

      const curIdx = historyIndexRef.current;
      const curHistory = historyRef.current;
      const sliced = curHistory.slice(0, Math.max(0, curIdx + 1));
      const nextHistory = [...sliced, entry];
      const nextIndex = nextHistory.length - 1;

      historyRef.current = nextHistory;
      historyIndexRef.current = nextIndex;
      setHistory(nextHistory);
      setHistoryIndex(nextIndex);
      setError('');
      markActiveDocDirty();
    },
    [activeCanvas, markActiveDocDirty]
  );

  const enterMobileShapeRotationMode = useCallback((layerId) => {
    if (!layerId) return;
    const layer = (layersRef.current || []).find(
      (l) => l.id === layerId && ['shape', 'image', 'text', 'blank'].includes(l.type)
    );
    if (!layer || layer.locked) return;
    setActiveTool('move');
    setMobileShapeRotationState({
      layerId: layer.id,
      initialRotation: layer.rotation ?? 0,
    });
  }, []);

  const commitMobileShapeRotation = useCallback(() => {
    const rotState = mobileShapeRotationStateRef.current;
    if (!rotState) return;
    const layer = (layersRef.current || []).find((l) => l.id === rotState.layerId);
    if (layer && Math.abs((layer.rotation ?? 0) - rotState.initialRotation) > 0.001) {
      markActiveDocDirty();
      pushHistory(null, layersRef.current, 'Rotate Shape');
    }
    setMobileShapeRotationState(null);
  }, [markActiveDocDirty, pushHistory]);

  const cancelMobileShapeRotation = useCallback(() => {
    const rotState = mobileShapeRotationStateRef.current;
    if (!rotState) return;
    const nextLayers = (layersRef.current || []).map((l) =>
      l.id === rotState.layerId ? { ...l, rotation: rotState.initialRotation } : l
    );
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    setMobileShapeRotationState(null);
  }, []);

  useEffect(() => {
    if (mobileShapeRotationState && mobileShapeRotationState.layerId !== selectedLayerId) {
      setMobileShapeRotationState(null);
    }
  }, [selectedLayerId, mobileShapeRotationState]);

  // Snapshot active document's full editor state into documentStore
  const saveActiveDocumentToStore = useCallback(() => {
    if (!activeDocumentId) return;
    const existing = documentStoreRef.current.get(activeDocumentId);
    if (!existing) return;

    const snapshot = {
      ...existing,
      layers: (layersRef.current || []).map((l) => ({ ...l })),
      selectedLayerId,
      selectedLayerIds: [...selectedLayerIds],
      activeMaskLayerId,
      activeTool,
      zoom: zoomRef.current,
      pan: { ...pan },
      activeSelection: activeSelection ? { ...activeSelection } : null,
      selectionFeather,
      selectionTolerance,
      penPath,
      patchState,
      guides: [...guides],
      selectedGuideId,
      showGuides,
      resizeWidth,
      resizeHeight,
      cropPreset,
      cropBox: { ...cropBox },
      rotateAngle,
      flipH,
      flipV,
      canvasWidth,
      canvasHeight,
      canvasBgOption,
      canvasCustomColor,
      history: (historyRef.current || []).map((h) => ({ ...h })),
      historyIndex: historyIndexRef.current,
      width: currentWidth,
      height: currentHeight,
      resolution: documentResolution,
      originalFile,
      origWidth,
      origHeight,
      origSize,
    };
    if (existing.savedContentSignature !== undefined) {
      snapshot.isDirty =
        existing.savedContentSignature === null
          ? true
          : computeDocumentContentSignature({
            layers: snapshot.layers,
            width: currentWidth,
            height: currentHeight,
            canvasBgOption,
            canvasCustomColor,
            resolution: documentResolution,
            canvas: activeCanvas,
          }) !== existing.savedContentSignature;
    }
    documentStoreRef.current.set(activeDocumentId, snapshot);
  }, [
    activeDocumentId,
    selectedLayerId,
    selectedLayerIds,
    activeMaskLayerId,
    activeTool,
    pan,
    activeSelection,
    selectionFeather,
    selectionTolerance,
    penPath,
    patchState,
    guides,
    selectedGuideId,
    showGuides,
    resizeWidth,
    resizeHeight,
    cropPreset,
    cropBox,
    rotateAngle,
    flipH,
    flipV,
    canvasWidth,
    canvasHeight,
    canvasBgOption,
    canvasCustomColor,
    currentWidth,
    currentHeight,
    documentResolution,
    originalFile,
    origWidth,
    origHeight,
    origSize,
  ]);

  // Load a document from store into active editor states
  const loadDocumentFromStore = useCallback((targetDocId) => {
    const doc = documentStoreRef.current.get(targetDocId);
    if (!doc) return;

    const docLayers = ensureUniqueLayerIds((doc.layers || []).map((l) => ({ ...l })));
    loadAllProjectFonts(docLayers);
    setLayers(docLayers);
    layersRef.current = docLayers;
    const initialIds = doc.selectedLayerIds?.length
      ? doc.selectedLayerIds
      : doc.selectedLayerId
        ? [doc.selectedLayerId]
        : docLayers[0]
          ? [docLayers[0].id]
          : [];
    applyLayerSelection(initialIds, doc.selectedLayerId || null, docLayers);
    setActiveMaskLayerId(doc.activeMaskLayerId || null);
    setActiveTool(doc.activeTool || 'move');
    setZoom(doc.zoom || 1);
    zoomRef.current = doc.zoom || 1;
    setPan(doc.pan || { x: 0, y: 0 });
    setActiveSelection(doc.activeSelection || null);
    setGuides(doc.guides || []);
    setSelectedGuideId(doc.selectedGuideId || null);
    setShowGuides(doc.showGuides !== undefined ? doc.showGuides : true);
    setResizeWidth(doc.resizeWidth || '');
    setResizeHeight(doc.resizeHeight || '');
    setCropPreset(doc.cropPreset || 'free');
    setCropBox(doc.cropBox || { x: 0, y: 0, width: 0, height: 0 });
    setRotateAngle(doc.rotateAngle || 0);
    setFlipH(doc.flipH || false);
    setFlipV(doc.flipV || false);
    setCanvasWidth(doc.canvasWidth || '');
    setCanvasHeight(doc.canvasHeight || '');
    setCanvasBgOption(doc.canvasBgOption || (doc.isTransparent ? 'transparent' : 'white'));
    setCanvasCustomColor(doc.canvasCustomColor || '#222222');
    setOriginalFile(doc.originalFile || null);
    setDocumentResolution(doc.resolution || 72);
    setOrigWidth(doc.origWidth || doc.width || 800);
    setOrigHeight(doc.origHeight || doc.height || 600);
    setOrigSize(doc.origSize || 0);
    const docHistory = (doc.history || []).map((h) => ({ ...h }));
    setHistory(docHistory);
    historyRef.current = docHistory;
    const nextIdx = doc.historyIndex >= 0 ? doc.historyIndex : Math.max(0, docHistory.length - 1);
    setHistoryIndex(nextIdx);
    historyIndexRef.current = nextIdx;
    if (docHistory[nextIdx]?.canvas) {
      setCurrentDataUrl(docHistory[nextIdx].canvas.toDataURL('image/png'));
    }
  }, []);

  // Switch between open document tabs
  const handleSwitchDocument = useCallback(
    (targetDocId) => {
      if (!targetDocId || targetDocId === activeDocumentId) return;
      saveActiveDocumentToStore();
      setActiveDocumentId(targetDocId);
      loadDocumentFromStore(targetDocId);
    },
    [activeDocumentId, saveActiveDocumentToStore, loadDocumentFromStore]
  );

  // Reorder tabs
  const handleReorderDocuments = useCallback((fromIndex, toIndex) => {
    setDocuments((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleApplyTextPreset = useCallback(
    (preset) => {
      if (!preset) return;
      const effWidth = Math.min(
        Math.max(120, preset.autoWidth ? 320 : 450),
        Math.max(120, (currentWidth || 800) - 40)
      );
      const effHeight = preset.autoWidth ? Math.round(preset.fontSize * 1.5) : 140;

      // If an existing text layer is currently selected, apply typography to it non-destructively
      const curSelected = layersRef.current.find((l) => l.id === selectedLayerId);
      if (curSelected && curSelected.type === 'text') {
        const updated = {
          fontSize: preset.fontSize,
          fontWeight: preset.fontWeight,
          lineHeight: preset.lineHeight,
          letterSpacing: preset.letterSpacing,
          align: preset.align || curSelected.align || 'left',
          autoWidth: Boolean(preset.autoWidth),
          text: preset.sampleText || curSelected.text,
          width: effWidth,
          height: effHeight,
        };
        handleUpdateLayer(curSelected.id, updated, true);
        setEditingTextLayerId(curSelected.id);
        return;
      }

      // Otherwise create a new text layer with preset values
      const newId = createUniqueLayerId('text', layersRef.current);
      const newLayer = {
        id: newId,
        name: preset.label || 'Text Layer',
        type: 'text',
        text: preset.sampleText || 'Lorem Ipsum Dolor Sit Amet',
        placeholder: 'Type your text here',
        x: Math.max(20, Math.round(((currentWidth || 800) - effWidth) / 2)),
        y: Math.max(20, Math.round(((currentHeight || 600) - effHeight) / 2)),
        width: effWidth,
        height: effHeight,
        autoWidth: Boolean(preset.autoWidth),
        fontSize: preset.fontSize,
        fontFamily: DEFAULT_TEXT_STYLE.fontFamily,
        fontWeight: preset.fontWeight,
        fontStyle: 'normal',
        underline: false,
        color: '#000000',
        align: preset.align || 'left',
        bgColor: 'transparent',
        strokeColor: '#000000',
        strokeWidth: 0,
        shadowColor: 'rgba(0,0,0,0.5)',
        shadowBlur: 0,
        shadowOffsetX: 2,
        shadowOffsetY: 2,
        opacity: 100,
        rotation: 0,
        letterSpacing: preset.letterSpacing,
        lineHeight: preset.lineHeight,
        hidden: false,
        locked: false,
      };

      const nextLayers = [...layersRef.current, newLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newId], newId, nextLayers);
      setEditingTextLayerId(newId);
      pushHistory(null, nextLayers, `Apply Preset (${preset.label})`);
    },
    [currentWidth, currentHeight, selectedLayerId, textSettings, foregroundColor, handleUpdateLayer, applyLayerSelection, pushHistory]
  );

  // ---------------------------------------------------------------------------
  // TAB 7: SHAPES ENGINE
  // ---------------------------------------------------------------------------
  const handleAddShape = (shapeType, initialProps = {}) => {
    const cW = currentWidth || 1000;
    const cH = currentHeight || 800;
    const { assetLabel, ...restInitialProps } = initialProps;

    const customPreset =
      shapeType === 'custom-shape'
        ? getCustomShapePreset(restInitialProps.customShapeId || shapeToolOptions.customShapeId)
        : null;
    const baseDim = Math.max(60, Math.round(Math.min(cW, cH) * 0.22));
    const isStrokeOnly = shapeType === 'line' || shapeType === 'arrow';
    const strokeW = Math.max(0, Number(shapeToolOptions.strokeWidth ?? 0));

    const extraGeometry = {};
    if (shapeType === 'polygon') {
      extraGeometry.sides = shapeToolOptions.polygonSides ?? 6;
      extraGeometry.cornerRadius = shapeToolOptions.polygonCornerRadius ?? 0;
    } else if (shapeType === 'star') {
      extraGeometry.starPoints = shapeToolOptions.starPoints ?? 5;
      extraGeometry.innerRadius = shapeToolOptions.starInnerRadius ?? 45;
      extraGeometry.outerRadius = shapeToolOptions.starOuterRadius ?? 100;
    } else if (shapeType === 'line') {
      extraGeometry.lineX1 = 0;
      extraGeometry.lineY1 = 0.5;
      extraGeometry.lineX2 = 1;
      extraGeometry.lineY2 = 0.5;
    } else if (shapeType === 'arrow') {
      extraGeometry.lineX1 = 0;
      extraGeometry.lineY1 = 0.5;
      extraGeometry.lineX2 = 1;
      extraGeometry.lineY2 = 0.5;
      extraGeometry.arrowStart = Boolean(shapeToolOptions.arrowStart);
      extraGeometry.arrowEnd = shapeToolOptions.arrowEnd !== false;
      extraGeometry.arrowHeadSize = shapeToolOptions.arrowHeadSize ?? 16;
      extraGeometry.baseArrowLength = Math.round(baseDim * 1.5);
    } else if (shapeType === 'custom-shape') {
      extraGeometry.customShapeId = customPreset?.id || 'heart';
      extraGeometry.customPathTemplate = customPreset?.pathTemplate;
    }

    const currentLayers = layersRef.current || [];
    const autoName = generateNextShapeLayerName(
      shapeType,
      currentLayers,
      shapeType === 'custom-shape' ? extraGeometry.customShapeId : assetLabel
    );

    const newShape = {
      id: createUniqueLayerId('shape', currentLayers),
      name: autoName,
      type: 'shape',
      shapeType,
      x: Math.max(20, Math.round((cW - (isStrokeOnly ? Math.round(baseDim * 1.5) : baseDim)) / 2)),
      y: Math.max(20, Math.round((cH - (isStrokeOnly ? 28 : baseDim)) / 2)),
      width: isStrokeOnly ? Math.round(baseDim * 1.5) : baseDim,
      height: isStrokeOnly ? 28 : baseDim,
      fillColor: isStrokeOnly
        ? 'transparent'
        : shapeToolOptions.fillEnabled === false
          ? 'transparent'
          : foregroundColor || '#ffffff',
      strokeColor: isStrokeOnly ? (foregroundColor || '#ffffff') : (backgroundColor || '#FFFFFF'),
      strokeWidth: strokeW,
      borderRadius: shapeType === 'rounded-rect' ? (shapeToolOptions.roundedRectRadius ?? 16) : 0,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
      ...extraGeometry,
      ...restInitialProps,
    };

    const nextLayers = [...currentLayers, newShape];
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    applyLayerSelection([newShape.id], newShape.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Add ${autoName}`);
  };

  useEffect(() => {
    window.__editorAddShape = handleAddShape;
    window.__editorUpdateLayer = handleUpdateLayer;
    window.__editorGetLayers = () => layersRef.current;
    window.__editorAddLayer = (newLayer) => {
      const nextLayers = [...layersRef.current, newLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
      pushHistory(null, nextLayers, `Add ${newLayer.name || 'Layer'}`);
    };
    window.__editorToggleClippingMask = (layerId) => handleToggleClippingMask(layerId);
    window.__editorMoveLayer = (layerId, direction) => handleMoveLayer(layerId, direction);
    window.__editorSelectLayer = (layerId) => {
      selectedLayerIdRef.current = layerId;
      handleSelectLayer(layerId, false, false);
    };
    window.__editorSetTool = (t) => handleToolSelect(t);
    window.__editorGetActiveTool = () => activeTool;
    window.__editorGetGradientState = () => gradientToolStateRef.current;
    window.__editorSetGradientState = (s) => handleGradientChange(s);
    window.__editorApplyGradient = () => handleApplyGradient();
    window.__editorCancelGradient = () => handleCancelGradient();
    window.__editorStartTransform = (mode) => handleStartTransform(mode);
    window.__editorCommitTransform = () => handleCommitTransform(true);
    window.__editorCancelTransform = () => handleCancelTransform();
    window.__editorGetTransformMode = () => activeTransformMode;
    window.__editorStartEditingText = (layerId) => startEditingText(layerId);
    window.__editorFinishEditingText = (layerId) => finishEditingText(layerId);
    window.__editorCommitDraft = () => commitOrDiscardDraft();
    window.__editorSetDraftText = (text) => handleUpdateDraftText(text);
    window.__editorOpenContextMenu = (x, y, layerId) => {
      const l = layerId
        ? layersRef.current.find((item) => item.id === layerId)
        : layersRef.current.find((item) => item.id === selectedLayerIdRef.current);
      if (l) {
        setCanvasContextMenu({ x: x || 400, y: y || 300, layer: l });
      }
    };
    window.__editorGetLayerCorners = (layerId) => {
      const id = layerId || selectedLayerId;
      const l = layersRef.current.find((item) => item.id === id);
      return l ? getLayerCorners(l) : null;
    };
    window.__editorUpdateLayerCorners = (arg1, arg2) => {
      const layerId = typeof arg1 === 'string' ? arg1 : selectedLayerId;
      const nextCorners = typeof arg1 === 'string' ? arg2 : arg1;
      if (layerId) handleUpdateLayer(layerId, { corners: nextCorners }, true);
    };
    window.__editorSetCornerRadii = (arg1, arg2) => {
      const layerId = typeof arg1 === 'string' ? arg1 : selectedLayerId;
      const radiiObj = typeof arg1 === 'string' ? arg2 : arg1;
      if (layerId) handleUpdateLayer(layerId, { cornerRadii: radiiObj, borderRadius: radiiObj?.tl || 16 }, true);
    };
    window.__editorRasterizeLayer = (layerId) => handleRasterizeLayer(layerId);
    window.__editorConvertToSmartObject = (layerId) => handleConvertToSmartObject(layerId);
    window.__editorSelectLayers = (ids) => {
      applyLayerSelection(ids);
    };
    window.__editorGetSelectedIds = () => selectedLayerIdsRef.current;
    window.__editorSetPenPath = (p) => { setPenPath(p); penPathRef.current = p; };
    window.__editorClosePenPath = (pts, isClosed) => handleClosePenPath(pts, isClosed);
    window.__editorGetPenHoverMode = () => penHoverMode;
    window.__editorSetZoom = (z) => { setZoom(z); zoomRef.current = z; };
    window.__editorSetLayers = (l) => { setLayers(l); layersRef.current = l; };
    // Test helper: add anchor node directly on the currently selected vector shape
    window.__editorAddAnchorNode = (docX, docY) => {
      const curLayer = layersRef.current.find((l) => l.id === selectedLayerId && l.type === 'shape');
      if (!curLayer || !curLayer.points) return false;
      const shapePoints = [...curLayer.points];
      const ox = curLayer.x || 0;
      const oy = curLayer.y || 0;
      const docPoints = shapePoints.map((p) => ({
        x: ox + p.x, y: oy + p.y,
        cp1: p.cp1 ? { x: ox + p.cp1.x, y: oy + p.cp1.y } : undefined,
        cp2: p.cp2 ? { x: ox + p.cp2.x, y: oy + p.cp2.y } : undefined,
      }));
      const seg = findClosestSegment(docPoints, docX, docY, true, 9999);
      if (!seg) return false;
      const localProjX = seg.projectedX - ox;
      const localProjY = seg.projectedY - oy;
      shapePoints.splice(seg.insertIndex, 0, { x: localProjX, y: localProjY, type: 'corner' });
      const pathData = generateSvgPath(shapePoints, true);
      const updated = { ...curLayer, points: shapePoints, pathData };
      const nextLayers = layersRef.current.map((l) => (l.id === curLayer.id ? updated : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      setSelectedVectorNodeIndex(seg.insertIndex);
      return true;
    };
    return () => {
      delete window.__editorAddShape;
      delete window.__editorUpdateLayer;
      delete window.__editorGetLayers;
      delete window.__editorAddLayer;
      delete window.__editorToggleClippingMask;
      delete window.__editorMoveLayer;
      delete window.__editorSelectLayer;
      delete window.__editorAddAnchorNode;
      delete window.__editorDeleteAnchorNode;
      delete window.__editorConvertNodeType;
      delete window.__editorMoveAnchorNode;
      delete window.__editorGetSelectedNodeIndex;
      delete window.__editorSetSelectedNodeIndex;
      delete window.__editorGetPenPath;
      delete window.__editorSetPenPath;
      delete window.__editorSetTool;
      delete window.__editorGetGradientState;
      delete window.__editorSetGradientState;
      delete window.__editorApplyGradient;
      delete window.__editorCancelGradient;
      delete window.__editorStartTransform;
      delete window.__editorCommitTransform;
      delete window.__editorCancelTransform;
      delete window.__editorGetTransformMode;
      delete window.__editorOpenContextMenu;
      delete window.__editorGetLayerCorners;
      delete window.__editorUpdateLayerCorners;
      delete window.__editorSetCornerRadii;
      delete window.__editorRasterizeLayer;
      delete window.__editorConvertToSmartObject;
      delete window.__editorSelectLayers;
      delete window.__editorGetSelectedIds;
      delete window.__editorSetMarqueeMode;
    };
  }, [handleAddShape, handleUpdateLayer, selectedLayerId]);

  // ---------------------------------------------------------------------------
  // INTERACTIVE PHOTOSHOP-STYLE SHAPE DRAWING (Pointer Down, Drag, Up)
  // ---------------------------------------------------------------------------
  const isShapeDrawingTool = Boolean(
    hasImage && SHAPE_TOOL_IDS.includes(activeTool)
  );

  const handleShapeDrawStart = (e) => {
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      handleMouseDownViewport(e);
      return;
    }
    if (!stageRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.preventDefault();
    e.stopPropagation();

    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const rawX = Math.round((e.clientX - rect.left) / effZoom);
    const rawY = Math.round((e.clientY - rect.top) / effZoom);

    const startX = Math.max(0, Math.min(displayWidth, rawX));
    const startY = Math.max(0, Math.min(displayHeight, rawY));

    const isStrokeOnly = activeTool === 'line' || activeTool === 'arrow';
    const customPreset =
      activeTool === 'custom-shape'
        ? getCustomShapePreset(shapeToolOptions.customShapeId)
        : null;
    const startFillColor = isStrokeOnly
      ? 'transparent'
      : shapeToolOptions.fillEnabled === false
        ? 'transparent'
        : foregroundColor || '#ffffff';
    const startStrokeColor = isStrokeOnly
      ? foregroundColor || '#ffffff'
      : backgroundColor || '#FFFFFF';
    const startStrokeWidth = Math.max(0, Number(shapeToolOptions.strokeWidth ?? 0));

    const toolGeom = {
      borderRadius: activeTool === 'rounded-rect' ? (shapeToolOptions.roundedRectRadius ?? 16) : 0,
      sides: shapeToolOptions.polygonSides ?? 6,
      cornerRadius: shapeToolOptions.polygonCornerRadius ?? 0,
      starPoints: shapeToolOptions.starPoints ?? 5,
      innerRadius: shapeToolOptions.starInnerRadius ?? 45,
      outerRadius: shapeToolOptions.starOuterRadius ?? 100,
      arrowStart: Boolean(shapeToolOptions.arrowStart),
      arrowEnd: shapeToolOptions.arrowEnd !== false,
      arrowHeadSize: shapeToolOptions.arrowHeadSize ?? 16,
      customShapeId: customPreset?.id || 'heart',
      customPathTemplate: customPreset?.pathTemplate,
      fillColor: startFillColor,
      strokeColor: startStrokeColor,
      strokeWidth: startStrokeWidth,
    };

    shapeDrawRef.current = {
      active: true,
      startX,
      startY,
      shapeType: activeTool,
      pointerId: e.pointerId,
      ...toolGeom,
    };

    if (e.currentTarget?.setPointerCapture && e.pointerId !== undefined) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch { }
    }

    setDrawingShapePreview({
      active: true,
      shapeType: activeTool,
      left: startX,
      top: startY,
      width: 0,
      height: 0,
      startX,
      startY,
      endX: startX,
      endY: startY,
      lineX1: 0,
      lineY1: 0.5,
      lineX2: 1,
      lineY2: 0.5,
      ...toolGeom,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const handleShapeDrawMove = (e) => {
    if (!shapeDrawRef.current?.active || !stageRef.current) return;
    e.preventDefault();

    const {
      startX,
      startY,
      shapeType,
      borderRadius: startBorderRadius,
      sides,
      cornerRadius,
      starPoints,
      innerRadius,
      outerRadius,
      arrowStart,
      arrowEnd,
      arrowHeadSize,
      customShapeId,
      customPathTemplate,
      fillColor: startFillColor,
      strokeColor: startStrokeColor,
      strokeWidth: startStrokeWidth,
    } = shapeDrawRef.current;

    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const rawX = Math.round((e.clientX - rect.left) / effZoom);
    const rawY = Math.round((e.clientY - rect.top) / effZoom);
    const curX = Math.max(0, Math.min(displayWidth, rawX));
    const curY = Math.max(0, Math.min(displayHeight, rawY));
    const shiftKey = Boolean(e.shiftKey);
    const altKey = Boolean(e.altKey);

    if (shapeType === 'line' || shapeType === 'arrow') {
      let endX = curX;
      let endY = curY;
      if (shiftKey) {
        const dxRaw = endX - startX;
        const dyRaw = endY - startY;
        const lenRaw = Math.hypot(dxRaw, dyRaw);
        const angle = Math.round(Math.atan2(dyRaw, dxRaw) / (Math.PI / 4)) * (Math.PI / 4);
        endX = Math.max(0, Math.min(displayWidth, Math.round(startX + Math.cos(angle) * lenRaw)));
        endY = Math.max(0, Math.min(displayHeight, Math.round(startY + Math.sin(angle) * lenRaw)));
      }
      const dx = endX - startX;
      const dy = endY - startY;
      const length = Math.hypot(dx, dy);
      const left = Math.min(startX, endX);
      const top = Math.min(startY, endY);
      const width = Math.max(1, Math.abs(dx));
      const height = Math.max(1, Math.abs(dy));
      const previewObj = {
        active: true,
        shapeType,
        left,
        top,
        width,
        height,
        length,
        startX,
        startY,
        endX,
        endY,
        lineX1: (startX - left) / width,
        lineY1: (startY - top) / height,
        lineX2: (endX - left) / width,
        lineY2: (endY - top) / height,
        arrowStart,
        arrowEnd,
        arrowHeadSize,
        fillColor: startFillColor || 'transparent',
        strokeColor: startStrokeColor || '#000000',
        strokeWidth: startStrokeWidth ?? 0,
        shiftKey,
        altKey,
        clientX: e.clientX,
        clientY: e.clientY,
      };
      shapeDrawRef.current.preview = previewObj;
      setDrawingShapePreview(previewObj);
      return;
    }

    let dx = curX - startX;
    let dy = curY - startY;
    const lockSquareDraw = shiftKey || (e.pointerType === 'touch' && shapeType !== 'ellipse');
    if (lockSquareDraw) {
      const size = Math.max(Math.abs(dx), Math.abs(dy));
      dx = dx < 0 ? -size : size;
      dy = dy < 0 ? -size : size;
    }

    let left;
    let top;
    let width;
    let height;
    if (altKey) {
      left = startX - Math.abs(dx);
      top = startY - Math.abs(dy);
      width = Math.abs(dx) * 2;
      height = Math.abs(dy) * 2;
    } else {
      left = dx < 0 ? startX + dx : startX;
      top = dy < 0 ? startY + dy : startY;
      width = Math.abs(dx);
      height = Math.abs(dy);
    }

    if (left < 0) { width += left; left = 0; }
    if (top < 0) { height += top; top = 0; }
    if (left + width > displayWidth) width = displayWidth - left;
    if (top + height > displayHeight) height = displayHeight - top;
    if (lockSquareDraw && !altKey) {
      const sq = Math.max(0, Math.min(width, height));
      left = dx < 0 ? startX - sq : startX;
      top = dy < 0 ? startY - sq : startY;
      width = sq;
      height = sq;
    }

    const previewObj = {
      active: true,
      shapeType,
      left,
      top,
      width: Math.max(0, width),
      height: Math.max(0, height),
      fillColor: startFillColor || foregroundColor || '#ffffff',
      strokeColor: startStrokeColor || '#000000',
      strokeWidth: startStrokeWidth ?? 0,
      borderRadius: startBorderRadius,
      sides,
      cornerRadius,
      starPoints,
      innerRadius,
      outerRadius,
      customShapeId,
      customPathTemplate,
      shiftKey,
      altKey,
      clientX: e.clientX,
      clientY: e.clientY,
    };
    shapeDrawRef.current.preview = previewObj;
    setDrawingShapePreview(previewObj);
  };

  const handleShapeDrawEnd = () => {
    if (!shapeDrawRef.current?.active) return;
    const preview = shapeDrawRef.current.preview;
    shapeDrawRef.current = null;
    setDrawingShapePreview(null);
    if (!preview) return;

    const shapeType = preview.shapeType || 'rect';
    const isStrokeOnly = shapeType === 'line' || shapeType === 'arrow';
    // Ignore accidental clicks that produce near-zero segments/shapes (< 5px)
    if (isStrokeOnly ? (preview.length || 0) < 5 : preview.width < 5 && preview.height < 5) {
      return;
    }

    const customPreset =
      shapeType === 'custom-shape'
        ? getCustomShapePreset(preview.customShapeId)
        : null;
    const currentLayers = layersRef.current || [];
    const shapeName = generateNextShapeLayerName(
      shapeType,
      currentLayers,
      shapeType === 'custom-shape' ? customPreset?.id : null
    );

    const extraProps = {};
    if (shapeType === 'polygon') {
      extraProps.sides = preview.sides ?? 6;
      extraProps.cornerRadius = preview.cornerRadius ?? 0;
    } else if (shapeType === 'star') {
      extraProps.starPoints = preview.starPoints ?? 5;
      extraProps.innerRadius = preview.innerRadius ?? 45;
      extraProps.outerRadius = preview.outerRadius ?? 100;
    } else if (shapeType === 'line') {
      extraProps.lineX1 = preview.lineX1 ?? 0;
      extraProps.lineY1 = preview.lineY1 ?? 0.5;
      extraProps.lineX2 = preview.lineX2 ?? 1;
      extraProps.lineY2 = preview.lineY2 ?? 0.5;
    } else if (shapeType === 'arrow') {
      extraProps.lineX1 = preview.lineX1 ?? 0;
      extraProps.lineY1 = preview.lineY1 ?? 0.5;
      extraProps.lineX2 = preview.lineX2 ?? 1;
      extraProps.lineY2 = preview.lineY2 ?? 0.5;
      extraProps.arrowStart = Boolean(preview.arrowStart);
      extraProps.arrowEnd = preview.arrowEnd !== false;
      extraProps.arrowHeadSize = preview.arrowHeadSize ?? 16;
      extraProps.baseArrowLength = Math.max(10, Math.round(preview.length || preview.width || 100));
    } else if (shapeType === 'custom-shape') {
      extraProps.customShapeId = customPreset?.id || 'heart';
      extraProps.customPathTemplate = preview.customPathTemplate || customPreset?.pathTemplate;
    }

    const newShape = {
      id: createUniqueLayerId('shape', currentLayers),
      name: shapeName,
      type: 'shape',
      shapeType,
      x: preview.left,
      y: preview.top,
      width: Math.max(10, preview.width),
      height: Math.max(10, preview.height),
      fillColor: isStrokeOnly ? 'transparent' : preview.fillColor,
      strokeColor: preview.strokeColor,
      strokeWidth: preview.strokeWidth,
      borderRadius:
        shapeType === 'rounded-rect'
          ? (preview.borderRadius ?? shapeToolOptions.roundedRectRadius ?? 16)
          : 0,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
      ...extraProps,
    };

    const nextLayers = [...currentLayers, newShape];
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newShape.id], newShape.id, nextLayers);
    pushHistory(null, nextLayers, `Draw ${shapeName}`);

    // Switch to move tool so user can immediately transform / position the shape
    setActiveTool('move');
    setActiveTab('shapes');
  };

  const handleCancelShapeDraw = () => {
    if (shapeDrawRef.current?.active) {
      shapeDrawRef.current = { active: false };
      setDrawingShapePreview(null);
    }
  };

  // ---------------------------------------------------------------------------
  // INTERACTIVE OBJECT (TEXT & SHAPE) DRAG, RESIZE & ROTATE (Mouse + Touch)
  // ---------------------------------------------------------------------------
  const activeLayerDragCleanupRef = useRef(null);

  const handleLayerPointerDown = (e, layerId, action = 'move') => {
    const now = Date.now();
    if (e.type === 'pointerdown') {
      lastPointerDownTsRef.current = now;
    } else if (
      (e.type === 'mousedown' || e.type === 'touchstart') &&
      (activeLayerDragCleanupRef.current || now - lastPointerDownTsRef.current < 500)
    ) {
      e.stopPropagation();
      return;
    }
    layerPointerDownTimeRef.current = now;
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      handleMouseDownViewport(e);
      return;
    }
    if (activeTool === 'crop' || activeTab === 'crop' || activeTool === 'perspective-crop') return;
    if (TYPE_FAMILY_TOOLS.includes(activeTool)) {
      const layer = layersRef.current.find((l) => l.id === layerId);
      if (layer && layer.type === 'text' && activeTool !== 'text-mask-h') {
        e.stopPropagation();
        if (activeTextDraftRef.current) {
          commitOrDiscardDraft();
        }
        if (editingTextLayerId && editingTextLayerId !== layerId) {
          finishEditingText(editingTextLayerId);
        }
        startEditingText(layerId, e);
        return;
      }
      // Clicked on a non-text layer with Text tool: let event bubble to stage to create new text layer
      return;
    }
    if (activeTab === 'erase') return;
    if (editingTextLayerId === layerId && action === 'move') return;

    const layer = layersRef.current.find((l) => l.id === layerId);
    if (!layer || layer.hidden || layer.locked || (layer.id === 'background' && layersRef.current.length > 1)) return;

    e.stopPropagation();
    if (e.cancelable !== false && e.preventDefault) {
      e.preventDefault();
    }

    justDraggedLayerRef.current = false;
    const currentSelectedIds = selectedLayerIdsRef.current || [];
    const isAlreadySelected = currentSelectedIds.includes(layerId);
    const isMultiModifier = Boolean(e.ctrlKey || e.metaKey || e.shiftKey);

    if (action === 'move') {
      if (isMultiModifier) {
        handleSelectLayer(layerId, true, false);
      } else if (!isAlreadySelected) {
        handleSelectLayer(layerId, false, false);
      }
    } else {
      if (!isAlreadySelected && selectedLayerIdRef.current !== layerId) {
        handleSelectLayer(layerId, false, false);
      }
    }

    const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
    const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
    if (clientX === undefined || clientY === undefined) return;

    const startX = clientX;
    const startY = clientY;
    const startLayer = {
      ...layer,
      points: layer.points ? JSON.parse(JSON.stringify(layer.points)) : null,
    };
    const effZoom = zoomRef.current || 1;

    const isSelectedGroup = layer.type === 'group' || layer.isGroup;
    const isGroupMove =
      action === 'move' &&
      !isMultiModifier &&
      (isSelectedGroup || (currentSelectedIds.length > 1 && isAlreadySelected));

    let startGroupPositions = [];
    if (isGroupMove) {
      const moveTargetIds = new Set();
      const baseIds = isSelectedGroup && !isAlreadySelected ? [layerId] : currentSelectedIds;
      baseIds.forEach((id) => {
        const target = layersRef.current.find((l) => l.id === id);
        if (!target || target.locked || isLayerEffectivelyHidden(target, layersRef.current)) return;
        if (target.type === 'group' || target.isGroup) {
          getDescendantIds(target.id, layersRef.current).forEach((dId) => {
            const desc = layersRef.current.find((x) => x.id === dId);
            if (desc && desc.type !== 'group' && !desc.isGroup && !desc.locked && !isLayerEffectivelyHidden(desc, layersRef.current)) {
              moveTargetIds.add(desc.id);
            }
          });
        } else {
          moveTargetIds.add(target.id);
        }
      });
      startGroupPositions = layersRef.current
        .filter((l) => moveTargetIds.has(l.id))
        .map((l) => ({ id: l.id, x: l.x ?? 0, y: l.y ?? 0 }));
    }

    const w0 = Math.max(5, startLayer.width ?? 100);
    const h0 = Math.max(5, startLayer.height ?? 100);
    const x0 = startLayer.x ?? 0;
    const y0 = startLayer.y ?? 0;
    const startRotation = startLayer.rotation || 0;
    const rad = (startRotation * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const center0X = x0 + w0 / 2;
    const center0Y = y0 + h0 / 2;

    let centerScreenX = 0;
    let centerScreenY = 0;
    let startAngleRad = 0;

    if (action === 'rotate' && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      centerScreenX = rect.left + center0X * effZoom;
      centerScreenY = rect.top + center0Y * effZoom;
      startAngleRad = Math.atan2(startY - centerScreenY, startX - centerScreenX);

      setRotatingLayerId(layerId);
      setRotatingAngle(startRotation);
    }

    // Clean up any stale drag session before starting a new one
    if (activeLayerDragCleanupRef.current) {
      activeLayerDragCleanupRef.current();
      activeLayerDragCleanupRef.current = null;
    }

    const activePointerId = e.pointerId !== undefined ? e.pointerId : null;
    const captureTarget = e.currentTarget;
    if (activePointerId !== null && captureTarget?.setPointerCapture) {
      try {
        captureTarget.setPointerCapture(activePointerId);
      } catch {
        // Ignore capture errors on non-capturable targets
      }
    }

    let hasMoved = false;
    let rafId = null;
    let latestMoveEvt = null;

    const processPointerMove = (moveEvt) => {
      if (activePointerId !== null && moveEvt.pointerId !== undefined && moveEvt.pointerId !== activePointerId) {
        return;
      }
      if (moveEvt.buttons !== undefined && moveEvt.buttons === 0 && moveEvt.pointerType === 'mouse') {
        handlePointerUp();
        return;
      }
      const curX = moveEvt.clientX !== undefined ? moveEvt.clientX : moveEvt.touches?.[0]?.clientX;
      const curY = moveEvt.clientY !== undefined ? moveEvt.clientY : moveEvt.touches?.[0]?.clientY;
      if (curX === undefined || curY === undefined) return;

      hasMoved = true;

      const dx = (curX - startX) / effZoom;
      const dy = (curY - startY) / effZoom;

      if (action === 'move') {
        if (isGroupMove) {
          const nextLayers = layersRef.current.map((l) => {
            const orig = startGroupPositions.find((item) => item.id === l.id);
            if (orig) {
              return { ...l, x: Math.round(orig.x + dx), y: Math.round(orig.y + dy) };
            }
            return l;
          });
          setLayers(nextLayers);
          layersRef.current = nextLayers;
        } else {
          handleUpdateLayer(
            layerId,
            {
              x: Math.round(x0 + dx),
              y: Math.round(y0 + dy),
            },
            false
          );
        }
      } else if (action === 'rotate') {
        const curAngleRad = Math.atan2(curY - centerScreenY, curX - centerScreenX);
        const deltaDeg = ((curAngleRad - startAngleRad) * 180) / Math.PI;
        let newDeg = startRotation + deltaDeg;

        if (moveEvt.shiftKey) {
          newDeg = Math.round(newDeg / 15) * 15;
        } else {
          newDeg = Math.round(newDeg);
        }

        const normalized = ((newDeg % 360) + 360) % 360;
        handleUpdateLayer(layerId, { rotation: normalized }, false);
        setRotatingAngle(normalized);
      } else if (action.startsWith('resize-')) {
        const handleType = action.replace('resize-', ''); // nw, n, ne, e, se, s, sw, w
        const isCenterResize = Boolean(moveEvt.altKey);

        // Transform pointer delta into immutable start layer's unrotated local space
        const localDx = dx * cosR + dy * sinR;
        const localDy = -dx * sinR + dy * cosR;

        const tight0 = getLayerLocalGeometryBounds(startLayer, layerAlphaCache);
        const tw0 = Math.max(5, tight0.width);
        const th0 = Math.max(5, tight0.height);
        const isCorner = ['nw', 'ne', 'se', 'sw'].includes(handleType);

        const { L, R, T, B } = computeResizedBounds({
          tw0,
          th0,
          localDx,
          localDy,
          handleType,
          isCenterResize,
          shiftKey: Boolean(moveEvt.shiftKey),
          layerType: startLayer.type,
          layerId: startLayer.id,
          lockAspect: startLayer.lockAspect,
          freeTransform: Boolean(startLayer.freeTransform),
        });

        const rL = Math.round(L);
        const rR = Math.round(R);
        const rT = Math.round(T);
        const rB = Math.round(B);

        const newTightW = Math.max(5, rR - rL);
        const newTightH = Math.max(5, rB - rT);
        const scaleX = newTightW / tw0;
        const scaleY = newTightH / th0;
        const newWidth = Math.max(5, Math.round(w0 * scaleX));
        const newHeight = Math.max(5, Math.round(h0 * scaleY));

        let newX;
        let newY;
        if (Math.abs(startRotation) < 0.01) {
          newX = Math.round(x0 + tight0.minX + rL - tight0.minX * scaleX);
          newY = Math.round(y0 + tight0.minY + rT - tight0.minY * scaleY);
        } else {
          const tightCx0 = (tight0.minX + tight0.maxX) / 2;
          const tightCy0 = (tight0.minY + tight0.maxY) / 2;
          const dTightCenterX = (rL + rR - tw0) / 2;
          const dTightCenterY = (rT + rB - th0) / 2;
          const newTightLocalCx = tightCx0 * scaleX;
          const newTightLocalCy = tightCy0 * scaleY;
          const dDocCenterX =
            (tightCx0 - w0 / 2 + dTightCenterX) * cosR - (tightCy0 - h0 / 2 + dTightCenterY) * sinR;
          const dDocCenterY =
            (tightCx0 - w0 / 2 + dTightCenterX) * sinR + (tightCy0 - h0 / 2 + dTightCenterY) * cosR;
          const targetWorldTightCx = center0X + dDocCenterX;
          const targetWorldTightCy = center0Y + dDocCenterY;
          const offCx = newTightLocalCx - newWidth / 2;
          const offCy = newTightLocalCy - newHeight / 2;
          const newOrigCx = targetWorldTightCx - (offCx * cosR - offCy * sinR);
          const newOrigCy = targetWorldTightCy - (offCx * sinR + offCy * cosR);
          newX = Number((newOrigCx - newWidth / 2).toFixed(2));
          newY = Number((newOrigCy - newHeight / 2).toFixed(2));
        }
        setResizeDimensionHud({
          active: true,
          width: newTightW,
          height: newTightH,
          clientX: curX,
          clientY: curY,
        });

        const layerUpdates = {
          x: newX,
          y: newY,
          width: newWidth,
          height: newHeight,
        };

        // For non-custom-path point shapes (e.g. legacy polygons), scale points directly;
        // for custom-path Bezier shapes, SVG viewBox/pathWidth scaling renders smoothly during drag and points finalize on pointerup.
        if (startLayer.points && Array.isArray(startLayer.points) && startLayer.shapeType !== 'custom-path') {
          const scaleX = newWidth / w0;
          const scaleY = newHeight / h0;
          layerUpdates.points = startLayer.points.map((pt) => ({
            ...pt,
            x: Math.round(pt.x * scaleX),
            y: Math.round(pt.y * scaleY),
            cp1x: pt.cp1x !== undefined ? Math.round(pt.cp1x * scaleX) : undefined,
            cp1y: pt.cp1y !== undefined ? Math.round(pt.cp1y * scaleY) : undefined,
            cp2x: pt.cp2x !== undefined ? Math.round(pt.cp2x * scaleX) : undefined,
            cp2y: pt.cp2y !== undefined ? Math.round(pt.cp2y * scaleY) : undefined,
          }));
        }

        // Text layer specifics:
        // Point text scales fontSize on corner resize; Paragraph text reflows inside box without scaling fontSize.
        if (startLayer.type === 'text') {
          const isParagraphLayer = startLayer.textKind === 'paragraph' || startLayer.autoWidth === false;
          if (isCorner && !isParagraphLayer) {
            const fontScale = Math.max(0.15, newWidth / w0);
            layerUpdates.fontSize = Math.max(6, Math.min(300, Math.round((startLayer.fontSize || 32) * fontScale)));
            layerUpdates.autoWidth = false;
          } else if (handleType === 'e' || handleType === 'w') {
            layerUpdates.autoWidth = false;
          }
        }

        handleUpdateLayer(layerId, layerUpdates, false);
      }
    };

    const handlePointerMove = (moveEvt) => {
      if (activePointerId !== null && moveEvt.pointerId !== undefined && moveEvt.pointerId !== activePointerId) {
        return;
      }
      if (moveEvt.cancelable) moveEvt.preventDefault();
      processPointerMove({
        clientX: moveEvt.clientX !== undefined ? moveEvt.clientX : moveEvt.touches?.[0]?.clientX,
        clientY: moveEvt.clientY !== undefined ? moveEvt.clientY : moveEvt.touches?.[0]?.clientY,
        buttons: moveEvt.buttons,
        pointerType: moveEvt.pointerType,
        pointerId: moveEvt.pointerId,
        shiftKey: moveEvt.shiftKey,
        altKey: moveEvt.altKey,
      });
    };

    const cleanupListeners = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (activePointerId !== null && captureTarget?.releasePointerCapture) {
        try {
          captureTarget.releasePointerCapture(activePointerId);
        } catch {
          // Ignore release errors
        }
      }
      if (captureTarget?.removeEventListener) {
        captureTarget.removeEventListener('lostpointercapture', handlePointerUp);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
      window.removeEventListener('touchcancel', handlePointerUp);
      window.removeEventListener('blur', handlePointerUp);
    };

    const handlePointerUp = (upEvt) => {
      if (upEvt && activePointerId !== null && upEvt.pointerId !== undefined && upEvt.pointerId !== activePointerId) {
        return;
      }
      if (latestMoveEvt) {
        const evt = latestMoveEvt;
        latestMoveEvt = null;
        processPointerMove(evt);
      }
      cleanupListeners();
      activeLayerDragCleanupRef.current = null;

      if (action === 'rotate') {
        setRotatingLayerId(null);
        setRotatingAngle(null);
      }
      if (action.startsWith('resize-')) {
        setResizeDimensionHud(null);
      }

      justDraggedLayerRef.current = hasMoved;
      if (hasMoved) {
        if (action.startsWith('resize-') && Math.abs(startRotation) >= 0.01 && startLayer.shapeType !== 'custom-path') {
          const curFinal = (layersRef.current || []).find((l) => l.id === layerId);
          if (curFinal) {
            const roundedLayers = (layersRef.current || []).map((l) =>
              l.id === layerId ? { ...l, x: Math.round(l.x ?? 0), y: Math.round(l.y ?? 0) } : l
            );
            setLayers(roundedLayers);
            layersRef.current = roundedLayers;
          }
        }
        if (action.startsWith('resize-') && startLayer.shapeType === 'custom-path' && Array.isArray(startLayer.points)) {
          const finalLayer = (layersRef.current || []).find((l) => l.id === layerId);
          if (finalLayer) {
            const finalW = Math.max(5, finalLayer.width || w0);
            const finalH = Math.max(5, finalLayer.height || h0);
            const scaleX = finalW / w0;
            const scaleY = finalH / h0;
            const scaledPts = startLayer.points.map((pt) => ({
              ...pt,
              x: Math.round(pt.x * scaleX),
              y: Math.round(pt.y * scaleY),
              cp1: pt.cp1 ? { x: Math.round(pt.cp1.x * scaleX), y: Math.round(pt.cp1.y * scaleY) } : undefined,
              cp2: pt.cp2 ? { x: Math.round(pt.cp2.x * scaleX), y: Math.round(pt.cp2.y * scaleY) } : undefined,
            }));
            const finalized = normalizeShapeBoundsFromPoints(
              { ...finalLayer, closed: startLayer.closed !== false },
              scaledPts,
              startLayer.closed !== false
            );
            const nextLayers = (layersRef.current || []).map((l) => (l.id === layerId ? finalized : l));
            setLayers(nextLayers);
            layersRef.current = nextLayers;
          }
        }
        if (!(action === 'rotate' && mobileShapeRotationStateRef.current?.layerId === layerId)) {
          pushHistory(
            null,
            layersRef.current,
            action === 'move'
              ? isGroupMove
                ? `Move ${currentSelectedIds.length} Layers`
                : 'Move Layer'
              : action === 'rotate'
                ? 'Rotate Layer'
                : 'Resize Layer'
          );
        }
      } else if (isAlreadySelected && currentSelectedIds.length > 1 && !isMultiModifier) {
        handleSelectLayer(layerId, false, false);
      }
    };

    activeLayerDragCleanupRef.current = cleanupListeners;

    if (e.type === 'pointerdown') {
      window.addEventListener('pointermove', handlePointerMove, { passive: false });
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);

    } else if (e.type === 'touchstart') {
      window.addEventListener('touchmove', handlePointerMove, { passive: false });
      window.addEventListener('touchend', handlePointerUp);
      window.addEventListener('touchcancel', handlePointerUp);
    } else {
      window.addEventListener('mousemove', handlePointerMove);
      window.addEventListener('mouseup', handlePointerUp);
    }
    window.addEventListener('blur', handlePointerUp);
  };

  // Canvas drawing helper for Shapes
  const drawShapeOnCanvas = (ctx, shape, x, y, w, h) => {
    const { shapeType, fillColor, strokeColor, strokeWidth, borderRadius, pathData } = shape;
    const effectiveFill = shape.styles?.colorOverlay?.enabled
      ? shape.styles.colorOverlay.color
      : fillColor;

    const isCustom = shapeType === 'custom-path' || (shape.points && shape.points.length >= 3);
    const effectivePath = isCustom
      ? pathData || (shape.points ? generateSvgPath(shape.points, shape.closed !== false) : null)
      : null;

    if (effectivePath) {
      try {
        const p = new Path2D(effectivePath);
        drawAdvancedShapeStrokeCanvas2D(ctx, shape, x, y, w, h, p, effectiveFill);
        return;
      } catch (err) {
        // Fallback
      }
    }

    const strokeCfg = resolveStrokeConfig(shape);
    if (
      shapeType !== 'svg-asset' &&
      shapeType !== 'line' &&
      shapeType !== 'arrow' &&
      typeof Path2D !== 'undefined' &&
      strokeCfg.enabled &&
      (strokeCfg.type !== 'solid' || strokeCfg.align !== 'center' || strokeCfg.opacity < 1)
    ) {
      try {
        const d = buildShapePathD(shape, w, h);
        const p = new Path2D(d);
        drawAdvancedShapeStrokeCanvas2D(ctx, shape, x, y, w, h, p, effectiveFill);
        return;
      } catch {
        // Fallback
      }
    }

    if (
      drawExtendedShapeOnCanvas2D(
        ctx,
        shape,
        x,
        y,
        w,
        h,
        effectiveFill,
        strokeColor,
        strokeWidth
      )
    ) {
      return;
    }

    ctx.beginPath();

    if (shapeType === 'rect') {
      ctx.rect(x, y, w, h);
    } else if (shapeType === 'rounded-rect') {
      const radii = getLayerCornerRadii(shape);
      const hasCustomCorners =
        radii.tl !== radii.tr || radii.tl !== radii.br || radii.tl !== radii.bl;
      if (hasCustomCorners && typeof Path2D !== 'undefined') {
        const d = getRoundedRectPath(w, h, radii);
        ctx.save();
        ctx.translate(x, y);
        const p2d = new Path2D(d);
        if (effectiveFill && effectiveFill !== 'transparent') {
          ctx.fillStyle = effectiveFill;
          ctx.fill(p2d);
        }
        if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = strokeWidth;
          ctx.stroke(p2d);
        }
        ctx.restore();
        return;
      }
      const r = Math.min(radii.tl, w / 2, h / 2);
      if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    } else if (shapeType === 'circle') {
      const radius = Math.min(w, h) / 2;
      ctx.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2);
    } else if (shapeType === 'ellipse') {
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
    } else if (shapeType === 'line') {
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
    } else if (shapeType === 'arrow') {
      const arrowHeadSize = Math.max(12, strokeWidth * 3);
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w - arrowHeadSize, y + h / 2);
      ctx.moveTo(x + w - arrowHeadSize, y + h / 2 - arrowHeadSize * 0.6);
      ctx.lineTo(x + w, y + h / 2);
      ctx.lineTo(x + w - arrowHeadSize, y + h / 2 + arrowHeadSize * 0.6);
      ctx.closePath();
    } else if (shapeType === 'triangle') {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    } else if (shapeType === 'star') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const outerR = Math.min(w, h) / 2;
      const innerR = outerR * 0.45;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + r * Math.cos(angle);
        const py = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (shapeType === 'polygon') {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (shapeType === 'diamond') {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h / 2);
      ctx.lineTo(x + w / 2, y + h);
      ctx.lineTo(x, y + h / 2);
      ctx.closePath();
    } else if (shapeType === 'speech-bubble') {
      const r = Math.min(12, w * 0.12, h * 0.12);
      const bodyH = h * 0.8;
      const d = `M ${x + r} ${y} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${y + r} V ${y + bodyH - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + bodyH} H ${x + w * 0.4} L ${x + w * 0.2} ${y + h} V ${y + bodyH} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + bodyH - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
      const p = new Path2D(d);
      if (effectiveFill && effectiveFill !== 'transparent') {
        ctx.fillStyle = effectiveFill;
        ctx.fill(p);
      }
      if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.stroke(p);
      }
      return;
    } else if (shapeType === 'svg-asset' && Array.isArray(shape.svgElements)) {
      const vb = (shape.svgViewBox || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
      const vbX = vb[0] || 0;
      const vbY = vb[1] || 0;
      const vbW = vb[2] > 0 ? vb[2] : 24;
      const vbH = vb[3] > 0 ? vb[3] : 24;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(w / vbW, h / vbH);
      ctx.translate(-vbX, -vbY);
      const useCustomFill = !shape.preserveMultiColor || (effectiveFill && effectiveFill !== 'original');
      for (const el of shape.svgElements) {
        const a = el.attrs || {};
        let p = null;
        if (el.tag === 'path' && a.d) {
          p = new Path2D(a.d);
        } else if (el.tag === 'rect') {
          p = new Path2D();
          const rx = parseFloat(a.rx || 0) || 0;
          const rw = parseFloat(a.width || 0);
          const rh = parseFloat(a.height || 0);
          if (rx > 0 && p.roundRect) p.roundRect(parseFloat(a.x || 0), parseFloat(a.y || 0), rw, rh, rx);
          else p.rect(parseFloat(a.x || 0), parseFloat(a.y || 0), rw, rh);
        } else if (el.tag === 'circle') {
          p = new Path2D();
          p.arc(parseFloat(a.cx || 0), parseFloat(a.cy || 0), parseFloat(a.r || 0), 0, Math.PI * 2);
        } else if (el.tag === 'ellipse') {
          p = new Path2D();
          p.ellipse(parseFloat(a.cx || 0), parseFloat(a.cy || 0), parseFloat(a.rx || 0), parseFloat(a.ry || 0), 0, 0, Math.PI * 2);
        } else if (el.tag === 'polygon' && a.points) {
          const pts = a.points.trim().split(/[\s,]+/).map(Number);
          if (pts.length >= 4) {
            p = new Path2D();
            p.moveTo(pts[0], pts[1]);
            for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
            p.closePath();
          }
        } else if (el.tag === 'line') {
          p = new Path2D();
          p.moveTo(parseFloat(a.x1 || 0), parseFloat(a.y1 || 0));
          p.lineTo(parseFloat(a.x2 || 0), parseFloat(a.y2 || 0));
        }
        if (!p) continue;
        const elFill = useCustomFill
          ? (a.fill === 'none' ? 'none' : effectiveFill)
          : (a.fill || '#0f172a');
        if (elFill && elFill !== 'none' && elFill !== 'transparent') {
          ctx.fillStyle = elFill;
          ctx.fill(p);
        }
        const elStroke = strokeWidth > 0 && strokeColor && strokeColor !== 'transparent'
          ? strokeColor
          : (a.stroke && a.stroke !== 'none' ? a.stroke : null);
        if (elStroke) {
          ctx.strokeStyle = elStroke;
          ctx.lineWidth = strokeWidth > 0 ? strokeWidth / Math.max(0.01, w / vbW) : (parseFloat(a['stroke-width']) || 1.5);
          ctx.stroke(p);
        }
      }
      ctx.restore();
      return;
    }

    if (effectiveFill && effectiveFill !== 'transparent') {
      ctx.fillStyle = effectiveFill;
      ctx.fill();
    }

    if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
      ctx.strokeStyle = strokeCfg.color || strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = strokeCfg.linecap || 'round';
      ctx.lineJoin = strokeCfg.linejoin || 'round';
      ctx.setLineDash(strokeCfg.dashArray || []);
      ctx.lineDashOffset = strokeCfg.dashOffset || 0;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  // Canvas drawing helper for Text
  const drawTextOnCanvas = (ctx, layer, x, y, w, h) => {
    const {
      text,
      placeholder,
      fontSize,
      fontFamily,
      fontWeight,
      fontStyle,
      color,
      align,
      bgColor,
      strokeColor,
      strokeWidth,
      shadowColor,
      shadowBlur,
      shadowOffsetX,
      shadowOffsetY,
      lineHeight,
      letterSpacing,
    } = layer;

    const effectiveColor = layer.styles?.colorOverlay?.enabled
      ? layer.styles.colorOverlay.color
      : color || '#FFFFFF';

    // Optional background rect
    if (bgColor && bgColor !== 'transparent') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(x, y, w, h);
    }

    ctx.font = `${fontStyle || 'normal'} ${fontWeight || 'normal'} ${fontSize}px "${fontFamily}", sans-serif`;
    ctx.textBaseline = 'top';

    let textAnchorX = x;
    if (align === 'center') {
      ctx.textAlign = 'center';
      textAnchorX = x + w / 2;
    } else if (align === 'right') {
      ctx.textAlign = 'right';
      textAnchorX = x + w;
    } else {
      ctx.textAlign = 'left';
      textAnchorX = x;
    }

    if (shadowBlur > 0) {
      ctx.shadowColor = shadowColor || 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetX = shadowOffsetX || 2;
      ctx.shadowOffsetY = shadowOffsetY || 2;
    } else {
      ctx.shadowColor = 'transparent';
    }

    const content = text || '';
    if (!content.trim()) return;

    const tMode = layer.textMode || (layer.orientation === 'vertical' ? 'vertical' : 'horizontal');
    const hasWarp = Boolean(layer.warp?.style && layer.warp.style !== 'none');
    const hasAdv = Boolean(
      layer.allCaps ||
      layer.smallCaps ||
      layer.superscript ||
      layer.subscript ||
      layer.strikethrough ||
      (layer.horizontalScale && layer.horizontalScale !== 100) ||
      (layer.verticalScale && layer.verticalScale !== 100) ||
      (layer.baselineShift && layer.baselineShift !== 0) ||
      Boolean(layer.extrusion3D?.enabled)
    );

    // Advanced Canvas Rendering: Vertical, Path, Shape, Warped, or Advanced Styled Text
    if (tMode === 'vertical' || tMode === 'path' || tMode === 'shape' || hasWarp || hasAdv) {
      const renderGlyphList = (glyphs, offsetX = 0, offsetY = 0, baseline = 'middle') => {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = baseline;
        const ext = layer.extrusion3D?.enabled ? layer.extrusion3D : null;
        if (ext) {
          const depth = Math.max(1, Math.min(36, Math.round(ext.depth ?? 12)));
          const rad = ((ext.angle ?? 135) * Math.PI) / 180;
          const sx = Math.cos(rad) * 0.9;
          const sy = Math.sin(rad) * 0.9;
          for (let d = depth; d >= 1; d--) {
            glyphs.forEach((g) => {
              ctx.save();
              ctx.translate(x + offsetX + g.x + sx * d, y + offsetY + g.y + sy * d);
              if (g.angleDeg) ctx.rotate((g.angleDeg * Math.PI) / 180);
              if (g.scaleX !== 1 || g.scaleY !== 1) ctx.scale(g.scaleX || 1, g.scaleY || 1);
              ctx.font = buildCanvasFont(layer, g.fontSize);
              ctx.fillStyle = ext.color || '#3b0764';
              ctx.fillText(g.char, 0, 0);
              ctx.restore();
            });
          }
        }
        glyphs.forEach((g) => {
          ctx.save();
          ctx.translate(x + offsetX + g.x, y + offsetY + g.y);
          if (g.angleDeg) ctx.rotate((g.angleDeg * Math.PI) / 180);
          if (g.scaleX !== 1 || g.scaleY !== 1) ctx.scale(g.scaleX || 1, g.scaleY || 1);
          ctx.font = buildCanvasFont(layer, g.fontSize);
          if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = strokeWidth;
            ctx.strokeText(g.char, 0, 0);
          }
          ctx.fillStyle = effectiveColor;
          ctx.fillText(g.char, 0, 0);
          ctx.restore();
        });
        ctx.restore();
      };

      if (tMode === 'path') {
        const targetShape = (layersRef.current || []).find((l) => l.id === layer.pathLayerId);
        let docPts;
        let closed;
        if (targetShape) {
          docPts = getShapeDocPoints(targetShape);
          closed = layer.pathClosed !== false;
        } else if (Array.isArray(layer.pathPoints) && layer.pathPoints.length >= 2) {
          docPts = layer.pathPoints;
          closed = layer.pathClosed !== false;
        } else {
          const param = generateParametricPathPoints(layer, (layer.x || 0) + (layer.width || 220) / 2, (layer.y || 0) + (layer.height || 220) / 2);
          docPts = param.points;
          closed = param.closed;
        }
        const { glyphs } = computePathTextLayout(content, docPts, closed, layer);
        renderGlyphList(glyphs, -(layer.x || 0), -(layer.y || 0), 'middle');
        return;
      }

      if (tMode === 'shape') {
        const targetShape = (layersRef.current || []).find((l) => l.id === layer.shapeLayerId);
        const docPts = targetShape ? getShapeDocPoints(targetShape) : layer.shapePoints || [];
        const { lines } = computeShapeTextLayout(content, docPts, layer);
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = buildCanvasFont(layer);
        const ox = -(layer.x || 0);
        const oy = -(layer.y || 0);
        lines.forEach((line) => {
          if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = strokeWidth;
            ctx.strokeText(line.text, x + ox + line.x, y + oy + line.y);
          }
          ctx.fillStyle = effectiveColor;
          ctx.fillText(line.text, x + ox + line.x, y + oy + line.y);
        });
        ctx.restore();
        return;
      }

      if (tMode === 'vertical') {
        const vLayout = computeVerticalTextLayout(content, layer);
        const glyphs = hasWarp ? computeWarpedTextLayout(content, layer).glyphs : vLayout.glyphs;
        renderGlyphList(glyphs, 0, 0, 'middle');
        return;
      }

      const warped = computeWarpedTextLayout(content, layer);
      renderGlyphList(warped.glyphs, 0, 0, 'alphabetic');
      return;
    }

    if (hasRichTextFormatting(layer)) {
      const paras = splitRunsByParagraph(layer);
      const baseChar = extractBaseCharStyle(layer);
      const basePara = extractBaseParagraphStyle(layer);
      let curY = y + 4;
      paras.forEach((para, pIdx) => {
        const ps = { ...basePara, ...(para.style || {}) };
        curY += ps.spaceBefore || 0;
        const paraRuns = para.runs.length > 0 ? para.runs : [{ text: '', style: baseChar }];
        const maxParaFont = paraRuns.reduce((m, r) => Math.max(m, Number(r.style?.fontSize || fontSize)), fontSize || 32);
        const paraLineH = Math.round(maxParaFont * (ps.lineHeight || lineHeight || 1.2));
        const leftPad = 4 + (ps.leftIndent || 0) + (ps.firstLineIndent || 0);
        const rightPad = 4 + (ps.rightIndent || 0);
        const availW = Math.max(10, w - leftPad - rightPad);

        // Build display segments (with optional list marker)
        const segs = [];
        if (ps.listType === 'bullet' || ps.listType === 'number') {
          segs.push({ text: ps.listType === 'bullet' ? '• ' : `${pIdx + 1}. `, style: paraRuns[0]?.style || baseChar });
        }
        paraRuns.forEach((r) => segs.push(r));

        // Measure total paragraph line width for alignment
        let totalLineW = 0;
        const measuredSegs = segs.map((seg) => {
          const st = { ...baseChar, ...(seg.style || {}) };
          const fs = (st.fontSize || 32) * (st.superscript || st.subscript ? 0.62 : st.smallCaps ? 0.8 : 1);
          const hScale = (Number(st.horizontalScale) || 100) / 100;
          ctx.font = `${st.fontStyle || 'normal'} ${st.fontWeight || 'normal'} ${fs}px "${st.fontFamily || 'Poppins'}", sans-serif`;
          if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${st.letterSpacing || 0}px`;
          const txt = st.allCaps ? seg.text.toUpperCase() : seg.text;
          const segW = ctx.measureText(txt).width * hScale;
          totalLineW += segW;
          return { txt, st, fs, hScale, segW };
        });

        let cursorX = x + leftPad;
        if (ps.align === 'center') cursorX = x + leftPad + Math.max(0, (availW - totalLineW) / 2);
        else if (ps.align === 'right') cursorX = x + w - rightPad - totalLineW;

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const baselineY = curY + Math.round(maxParaFont * 0.85);
        measuredSegs.forEach((ms) => {
          if (!ms.txt) return;
          const { txt, st, fs, hScale, segW } = ms;
          const vScale = (Number(st.verticalScale) || 100) / 100;
          let yOff = -(Number(st.baselineShift) || 0);
          if (st.superscript) yOff -= (st.fontSize || 32) * 0.32;
          else if (st.subscript) yOff += (st.fontSize || 32) * 0.18;
          ctx.save();
          ctx.translate(cursorX, baselineY + yOff);
          if (hScale !== 1 || vScale !== 1) ctx.scale(hScale, vScale);
          ctx.font = `${st.fontStyle || 'normal'} ${st.fontWeight || 'normal'} ${fs}px "${st.fontFamily || 'Poppins'}", sans-serif`;
          if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${st.letterSpacing || 0}px`;
          const segColor = layer.styles?.colorOverlay?.enabled ? layer.styles.colorOverlay.color : (st.color || '#000000');
          if (st.strokeWidth > 0 && st.strokeColor && st.strokeColor !== 'transparent') {
            ctx.strokeStyle = st.strokeColor;
            ctx.lineWidth = st.strokeWidth;
            ctx.strokeText(txt, 0, 0);
          }
          ctx.fillStyle = segColor;
          ctx.fillText(txt, 0, 0);
          if (st.underline) {
            ctx.beginPath();
            ctx.lineWidth = Math.max(1, Math.round(fs / 16));
            ctx.strokeStyle = segColor;
            ctx.moveTo(0, 3);
            ctx.lineTo(segW / hScale, 3);
            ctx.stroke();
          }
          if (st.strikethrough) {
            ctx.beginPath();
            ctx.lineWidth = Math.max(1, Math.round(fs / 16));
            ctx.strokeStyle = segColor;
            ctx.moveTo(0, -fs * 0.3);
            ctx.lineTo(segW / hScale, -fs * 0.3);
            ctx.stroke();
          }
          ctx.restore();
          cursorX += segW;
        });
        ctx.restore();
        curY += paraLineH + (ps.spaceAfter || 0);
      });
      return;
    }

    const rawLines = content.split('\n');
    const lineH = Math.round(fontSize * (lineHeight || 1.2));
    const pad = 4;
    const maxTextW = Math.max(10, w - pad * 2);

    const wrappedLines = [];
    rawLines.forEach((raw) => {
      if (!raw) {
        wrappedLines.push('');
        return;
      }
      const words = raw.split(' ');
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const test = cur ? `${cur} ${words[i]}` : words[i];
        if (ctx.measureText(test).width <= maxTextW) {
          cur = test;
        } else {
          if (cur) wrappedLines.push(cur);
          cur = words[i];
        }
      }
      if (cur) wrappedLines.push(cur);
    });

    wrappedLines.forEach((line, idx) => {
      const lineY = y + 4 + idx * lineH;
      if (strokeWidth > 0 && strokeColor && strokeColor !== 'transparent') {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.strokeText(line, textAnchorX, lineY);
      }
      ctx.fillStyle = effectiveColor;
      ctx.fillText(line, textAnchorX, lineY);

      if (layer.underline) {
        const m = ctx.measureText(line);
        let startX = textAnchorX;
        if (align === 'center') startX = textAnchorX - m.width / 2;
        else if (align === 'right') startX = textAnchorX - m.width;
        ctx.beginPath();
        ctx.lineWidth = Math.max(1, Math.round(fontSize / 16));
        ctx.strokeStyle = effectiveColor;
        ctx.moveTo(startX, lineY + fontSize + 2);
        ctx.lineTo(startX + m.width, lineY + fontSize + 2);
        ctx.stroke();
      }
    });
  };

  // ---------------------------------------------------------------------------
  // DOWNLOAD / EXPORT ENGINE (Flattens raster base + image layers + text & shapes)
  // ---------------------------------------------------------------------------
  const renderDocumentCompositeCanvas = async (targetLayers = null, opaqueBgColor = null) => {
    const activeLayersList = targetLayers || layersRef.current || layers;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = currentWidth;
    exportCanvas.height = currentHeight;
    const ctx = exportCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (opaqueBgColor) {
      ctx.save();
      ctx.fillStyle = opaqueBgColor;
      ctx.fillRect(0, 0, currentWidth, currentHeight);
      ctx.restore();
    }

    // Pre-load all Google Fonts & image layers & layer masks
    await loadAllProjectFonts(activeLayersList);
    const loadedImageElements = await Promise.all(
      activeLayersList.map((layer) => {
        const dataUrl = layer.dataUrl || (layer.id === 'background' ? currentDataUrl : null);
        if (dataUrl && (layer.type === 'image' || layer.type === 'blank')) {
          return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve({ id: layer.id, img });
            img.onerror = () => resolve({ id: layer.id, img: null });
            img.src = dataUrl;
          });
        }
        return Promise.resolve(null);
      })
    );

    const loadedShapeFillElements = await Promise.all(
      activeLayersList.map((layer) => {
        if (hasShapeImageFill(layer)) {
          return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve({ id: `imageFill_${layer.id}`, img });
            img.onerror = () => resolve({ id: `imageFill_${layer.id}`, img: null });
            img.src = layer.imageFill.dataUrl;
          });
        }
        return Promise.resolve(null);
      })
    );

    const loadedMaskElements = await Promise.all(
      activeLayersList.map((layer) => {
        if (layer.mask?.enabled && layer.mask.dataUrl) {
          return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve({ id: `mask_${layer.id}`, img });
            img.onerror = () => resolve({ id: `mask_${layer.id}`, img: null });
            img.src = layer.mask.dataUrl;
          });
        }
        return Promise.resolve(null);
      })
    );

    const imgMap = {};
    loadedImageElements.forEach((item) => {
      if (item && item.img) imgMap[item.id] = item.img;
    });
    loadedMaskElements.forEach((item) => {
      if (item && item.img) imgMap[item.id] = item.img;
    });
    loadedShapeFillElements.forEach((item) => {
      if (item && item.img) imgMap[item.id] = item.img;
    });

    const renderLayerItem = (targetCtx, layer) => {
      if (layer.hidden || isHiddenByAncestor(layer, activeLayersList) || layer.type === 'group' || layer.isGroup) return;
      const lW = Math.max(1, layer.width || currentWidth || 50);
      const lH = Math.max(1, layer.height || currentHeight || 20);
      const pad =
        layer.type === 'shape' || layer.type === 'text'
          ? Math.max(12, Math.ceil((Number(layer.strokeWidth) || 0) * 2 + 12))
          : 0;

      const layerBuffer = document.createElement('canvas');
      layerBuffer.width = lW + pad * 2;
      layerBuffer.height = lH + pad * 2;
      const bCtx = layerBuffer.getContext('2d');
      if (!bCtx) return;

      if (layer.type === 'shape') {
        if (hasShapeImageFill(layer) && imgMap[`imageFill_${layer.id}`]) {
          renderShapeImageFillOnCanvas({
            ctx: bCtx,
            shape: layer,
            imageElement: imgMap[`imageFill_${layer.id}`],
            drawShapeFn: drawShapeOnCanvas,
            x: pad,
            y: pad,
            width: lW,
            height: lH,
          });
          if ((Number(layer.strokeWidth) || 0) > 0 && layer.strokeColor !== 'transparent' && layer.strokeType !== 'none') {
            drawShapeOnCanvas(bCtx, { ...layer, fillColor: 'transparent', styles: undefined }, pad, pad, lW, lH);
          }
        } else {
          drawShapeOnCanvas(bCtx, layer, pad, pad, lW, lH);
        }
      } else if (layer.type === 'text') {
        drawTextOnCanvas(bCtx, layer, pad, pad, lW, lH);
      } else if ((layer.type === 'image' || layer.type === 'blank') && imgMap[layer.id]) {
        if (layer.mask?.enabled && imgMap[`mask_${layer.id}`]) {
          bCtx.drawImage(imgMap[layer.id], pad, pad, lW, lH);
          bCtx.globalCompositeOperation = 'destination-in';
          bCtx.drawImage(imgMap[`mask_${layer.id}`], pad, pad, lW, lH);
        } else {
          bCtx.drawImage(imgMap[layer.id], pad, pad, lW, lH);
        }
      }

      const effLayer = {
        ...layer,
        opacity: Math.round(((layer.opacity ?? 100) * getAncestorOpacity(layer, activeLayersList))),
      };
      applyLayerEffectsToCanvas(
        targetCtx,
        effLayer,
        layerBuffer,
        (layer.x || 0) - pad,
        (layer.y || 0) - pad,
        lW + pad * 2,
        lH + pad * 2
      );
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, currentWidth, currentHeight);
    ctx.clip();

    let i = 0;
    while (i < activeLayersList.length) {
      const baseLayer = activeLayersList[i];
      if (isLayerEffectivelyHidden(baseLayer, activeLayersList)) {
        i++;
        continue;
      }

      // Skip standalone rendering of image/shape layers consumed by an ID-linked Text Clipping Mask
      if (isTargetOfTextClip(baseLayer, activeLayersList)) {
        i++;
        continue;
      }

      // Render ID-linked Text Clipping Mask (Text above Image) via alpha-channel compositing
      const textClipTarget = getTextClipTarget(baseLayer, activeLayersList);
      if (baseLayer.type === 'text' && textClipTarget) {
        if (!isLayerEffectivelyHidden(textClipTarget, activeLayersList)) {
          compositeTextClippedPairOnDocument({
            ctx,
            textLayer: baseLayer,
            targetLayer: textClipTarget,
            width: currentWidth,
            height: currentHeight,
            renderLayerFn: renderLayerItem,
          });
        }
        i++;
        continue;
      }

      const clippedChain = [];
      let j = i + 1;
      while (j < activeLayersList.length && activeLayersList[j].clippingMask && !activeLayersList[j].textClipTargetId) {
        if (!isLayerEffectivelyHidden(activeLayersList[j], activeLayersList)) clippedChain.push(activeLayersList[j]);
        j++;
      }

      if (clippedChain.length === 0) {
        renderLayerItem(ctx, baseLayer);
      } else {
        const groupCanvas = document.createElement('canvas');
        groupCanvas.width = currentWidth;
        groupCanvas.height = currentHeight;
        const gCtx = groupCanvas.getContext('2d');
        gCtx.imageSmoothingEnabled = true;
        gCtx.imageSmoothingQuality = 'high';

        const isInvisibleClipPath =
          baseLayer.type === 'shape' &&
          (!baseLayer.fillColor || baseLayer.fillColor === 'transparent') &&
          (!baseLayer.strokeColor || baseLayer.strokeColor === 'transparent');

        renderLayerItem(
          gCtx,
          isInvisibleClipPath ? { ...baseLayer, fillColor: '#000000', opacity: 100 } : baseLayer
        );

        gCtx.save();
        gCtx.globalCompositeOperation = isInvisibleClipPath ? 'source-in' : 'source-atop';
        clippedChain.forEach((cl) => {
          renderLayerItem(gCtx, cl);
        });
        gCtx.restore();

        ctx.save();
        if (baseLayer.blendMode && baseLayer.blendMode !== 'normal') {
          ctx.globalCompositeOperation = baseLayer.blendMode;
        }
        ctx.drawImage(groupCanvas, 0, 0);
        ctx.restore();
      }

      i = j;
    }
    ctx.restore();
    return exportCanvas;
  };

  const handleDownload = async (optionsOrFormat = null) => {
    if (!activeCanvas) return;

    if (activeTextDraftRef.current) {
      commitOrDiscardDraft();
    }
    if (editingTextLayerId) {
      finishEditingText(editingTextLayerId);
    }

    let targetFormat = null;
    let customQuality = 0.95;
    let customFileName = null;

    if (typeof optionsOrFormat === 'object' && optionsOrFormat !== null) {
      targetFormat = optionsOrFormat.format;
      customQuality =
        typeof optionsOrFormat.quality === 'number'
          ? Math.max(0.01, Math.min(1, optionsOrFormat.quality / 100))
          : 0.95;
      customFileName = optionsOrFormat.fileName;
    } else if (typeof optionsOrFormat === 'string') {
      targetFormat = optionsOrFormat;
    }

    const originalType = originalFile?.type || 'image/png';
    const supportedRasterTypes = ['image/png', 'image/jpeg', 'image/webp'];
    const isTransparent = canvasBgOption === 'transparent';
    let exportType = targetFormat;
    if (!exportType) {
      exportType =
        isTransparent || !supportedRasterTypes.includes(originalType) ? 'image/png' : originalType;
    }

    const opaqueBg =
      exportType === 'image/jpeg'
        ? (typeof optionsOrFormat === 'object' && optionsOrFormat?.backgroundColor) || '#ffffff'
        : null;
    const exportCanvas = await renderDocumentCompositeCanvas(layers, opaqueBg);

    await new Promise((resolve) => {
      exportCanvas.toBlob(
        (blob) => {
          if (!blob) {
            setError('Failed to generate export file.');
            setExportError('Failed to generate export file.');
            setIsExporting(false);
            resolve();
            return;
          }

          const ext =
            exportType === 'image/jpeg' ? '.jpg' : exportType === 'image/webp' ? '.webp' : '.png';

          let filename;
          if (customFileName && customFileName.trim()) {
            let base = customFileName.trim().replace(/\.(png|jpg|jpeg|webp|psd)$/i, '');
            filename = `${base}${ext}`;
          } else {
            const rawName = originalFile?.name ? originalFile.name.replace(/\.[^.]+$/, '') : 'canvas-export';
            const baseName = rawName || 'edited-image';
            filename = `${baseName}-smart-edited-${currentWidth}x${currentHeight}${ext}`;
          }

          downloadBlob(blob, filename);

          setIsExportModalOpen(false);
          setIsExporting(false);
          setExportError(null);
          exportPreviewCanvasCacheRef.current = { key: null, transparent: null, opaque: null };

          // Mark active document as saved
          if (activeDocumentId) {
            const doc = documentStoreRef.current.get(activeDocumentId);
            if (doc) {
              doc.isDirty = false;
              documentStoreRef.current.set(activeDocumentId, doc);
            }
            setDocuments((prev) =>
              prev.map((d) => (d.id === activeDocumentId ? { ...d, isDirty: false } : d))
            );
          }

          trackImageDownload({
            tool: 'edit_image',
            outputFormat: exportType,
            isBatch: false,
          });
          resolve();
        },
        exportType,
        customQuality
      );
    });
  };

  const handleGenerateExportPreview = useCallback(
    async ({ format = 'image/png', quality = 90 } = {}) => {
      if (!activeCanvas) return null;
      const exportType = ['image/png', 'image/jpeg', 'image/webp'].includes(format)
        ? format
        : 'image/png';
      const isOpaque = exportType === 'image/jpeg';
      const cacheKey = `${activeDocumentId || 'doc'}_${currentWidth}x${currentHeight}_${layers.length}`;
      if (exportPreviewCanvasCacheRef.current.key !== cacheKey) {
        exportPreviewCanvasCacheRef.current = { key: cacheKey, transparent: null, opaque: null };
      }
      const slot = isOpaque ? 'opaque' : 'transparent';
      let compositeCanvas = exportPreviewCanvasCacheRef.current[slot];
      if (!compositeCanvas) {
        compositeCanvas = await renderDocumentCompositeCanvas(
          layersRef.current || layers,
          isOpaque ? '#ffffff' : null
        );
        exportPreviewCanvasCacheRef.current[slot] = compositeCanvas;
      }
      const qualityRatio = Math.max(0.01, Math.min(1, Number(quality || 90) / 100));
      const blob = await new Promise((resolve) => {
        compositeCanvas.toBlob((b) => resolve(b || null), exportType, qualityRatio);
      });
      if (!blob) return null;
      return {
        blob,
        width: compositeCanvas.width,
        height: compositeCanvas.height,
      };
    },
    [activeCanvas, activeDocumentId, currentWidth, currentHeight, layers]
  );

  const handleExecuteExportAs = useCallback(
    async (exportOptions) => {
      setIsExporting(true);
      setExportError(null);
      try {
        await handleDownload(exportOptions);
      } catch (err) {
        console.error('[Export As Error]:', err);
        setExportError(`Export failed: ${err.message || 'Unknown error'}`);
        setIsExporting(false);
      }
    },
    [handleDownload]
  );

  const handleOpenExportAs = useCallback(() => {
    if (!activeCanvas) return;
    if (activeTextDraftRef.current) {
      commitOrDiscardDraft();
    }
    if (editingTextLayerId) {
      finishEditingText(editingTextLayerId);
    }
    exportPreviewCanvasCacheRef.current = { key: null, transparent: null, opaque: null };
    setExportError(null);
    setIsExportModalOpen(true);
  }, [activeCanvas, editingTextLayerId]);

  // ---------------------------------------------------------------------------
  // SAVE AS LAYERED PHOTOSHOP PSD
  // ---------------------------------------------------------------------------
  const executeSavePsd = useCallback(
    async (chosenNameOrPayload, { saveAs = false } = {}) => {
      if (!activeDocumentId || isSavingPsdRef.current) return;
      const targetDocId = activeDocumentId;
      const currentDoc =
        documentStoreRef.current.get(targetDocId) ||
        documents.find((d) => d.id === targetDocId);
      if (!currentDoc) return;

      const payload =
        typeof chosenNameOrPayload === 'object' && chosenNameOrPayload !== null
          ? chosenNameOrPayload
          : { fileName: chosenNameOrPayload };
      const chosenFileName = payload.fileName || currentDoc.name || 'Untitled-1.psd';
      const targetFormat = (payload.format || currentDoc.fileFormat || 'psd').toLowerCase();
      const prePickedHandle = payload.fileHandle || null;

      isSavingPsdRef.current = true;
      setIsSavingPsd(true);
      setPsdSaveError(null);

      try {
        const activeLayers = layersRef.current || [];
        let outputBlob;
        let outputFilename = chosenFileName;
        let mimeType = 'image/vnd.adobe.photoshop';
        let ext = '.psd';

        if (targetFormat === 'psd') {
          const compositeCanvas = await renderDocumentCompositeCanvas(activeLayers, null);
          const result = await exportDocumentAsPsd(
            {
              ...currentDoc,
              width: currentWidth,
              height: currentHeight,
              canvas: activeCanvas,
              canvasBgOption,
              canvasCustomColor,
            },
            activeLayers,
            { filename: chosenFileName, compositeCanvas }
          );
          outputBlob = result.blob;
          outputFilename = result.filename;
        } else {
          mimeType =
            targetFormat === 'jpg'
              ? 'image/jpeg'
              : targetFormat === 'webp'
                ? 'image/webp'
                : 'image/png';
          ext = targetFormat === 'jpg' ? '.jpg' : targetFormat === 'webp' ? '.webp' : '.png';
          const base = chosenFileName.replace(/\.[^/.]+$/, '') || 'Untitled-1';
          outputFilename = `${base}${ext}`;
          const compositeCanvas = await renderDocumentCompositeCanvas(
            activeLayers,
            targetFormat === 'jpg' ? '#ffffff' : null
          );
          outputBlob = await new Promise((resolve, reject) => {
            compositeCanvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))),
              mimeType,
              0.95
            );
          });
        }

        let nextHandle = prePickedHandle || (!saveAs ? currentDoc.fileHandle || null : null);
        let savedName = outputFilename;
        let saveStatus = 'downloaded';

        if (prePickedHandle && typeof prePickedHandle.createWritable === 'function') {
          const writable = await prePickedHandle.createWritable();
          await writable.write(outputBlob);
          await writable.close();
          savedName = prePickedHandle.name || outputFilename;
          saveStatus = 'saved';
        } else if (!saveAs && nextHandle && typeof nextHandle.createWritable === 'function') {
          const writable = await nextHandle.createWritable();
          await writable.write(outputBlob);
          await writable.close();
          savedName = nextHandle.name || outputFilename;
          saveStatus = 'saved';
        } else if (
          typeof window !== 'undefined' &&
          typeof window.showSaveFilePicker === 'function'
        ) {
          try {
            const pickedHandle = await window.showSaveFilePicker({
              suggestedName: outputFilename,
              types: [
                {
                  description:
                    targetFormat === 'psd'
                      ? 'Adobe Photoshop Document'
                      : `${targetFormat.toUpperCase()} Image`,
                  accept: { [mimeType]: [ext] },
                },
              ],
            });
            const writable = await pickedHandle.createWritable();
            await writable.write(outputBlob);
            await writable.close();
            nextHandle = pickedHandle;
            savedName = pickedHandle.name || outputFilename;
            saveStatus = 'saved';
          } catch (pickerErr) {
            if (pickerErr?.name === 'AbortError') {
              return;
            }
            triggerFileDownload(outputBlob, outputFilename);
            nextHandle = null;
            saveStatus = 'downloaded';
          }
        } else {
          triggerFileDownload(outputBlob, outputFilename);
          nextHandle = null;
          saveStatus = 'downloaded';
        }

        const savedAt = Date.now();
        const savedSignature = computeDocumentContentSignature({
          layers: activeLayers,
          width: currentWidth,
          height: currentHeight,
          canvasBgOption,
          canvasCustomColor,
          resolution: documentResolution,
          canvas: activeCanvas,
        });
        const latestDoc = documentStoreRef.current.get(targetDocId) || currentDoc;
        const updatedDocRecord = {
          ...latestDoc,
          name: savedName,
          fileHandle: nextHandle,
          fileFormat: targetFormat,
          hasBeenSaved: true,
          lastSavedAt: savedAt,
          saveStatus,
          isDirty: false,
          savedContentSignature: savedSignature,
        };
        documentStoreRef.current.set(targetDocId, updatedDocRecord);

        setDocuments((prevDocs) =>
          prevDocs.map((d) =>
            d.id === targetDocId
              ? {
                ...d,
                name: savedName,
                isDirty: false,
                saveStatus,
                lastSavedAt: savedAt,
              }
              : d
          )
        );

        setIsSaveProjectModalOpen(false);
        showSaveToast(
          saveStatus === 'saved'
            ? `Saved • ${savedName}`
            : `Downloaded copy • ${savedName}`,
          saveStatus
        );

        trackImageDownload({
          tool: 'edit_image',
          outputFormat: mimeType,
          isBatch: false,
        });
      } catch (err) {
        console.error('[Save PSD Error]:', err);
        setPsdSaveError(`Failed to save document: ${err.message || 'Unknown error'}`);
      } finally {
        isSavingPsdRef.current = false;
        setIsSavingPsd(false);
      }
    },
    [
      activeDocumentId,
      documents,
      currentWidth,
      currentHeight,
      activeCanvas,
      canvasBgOption,
      canvasCustomColor,
      showSaveToast,
    ]
  );

  const handleSaveProjectAs = useCallback(() => {
    if (!activeDocumentId) return;
    const currentDoc =
      documentStoreRef.current.get(activeDocumentId) ||
      documents.find((d) => d.id === activeDocumentId);
    if (!currentDoc) return;
    setPsdSaveError(null);
    setIsSaveProjectModalOpen(true);
  }, [activeDocumentId, documents]);

  const handleSaveProject = useCallback(() => {
    if (!activeDocumentId || isSavingPsdRef.current) return;
    const currentDoc =
      documentStoreRef.current.get(activeDocumentId) ||
      documents.find((d) => d.id === activeDocumentId);
    if (!currentDoc) return;

    const docName = (currentDoc.name || '').trim();
    const hasDestination = Boolean(currentDoc.fileHandle || currentDoc.hasBeenSaved);
    if (!hasDestination || !docName) {
      handleSaveProjectAs();
    } else {
      executeSavePsd(
        { fileName: docName, format: currentDoc.fileFormat || 'psd' },
        { saveAs: false }
      );
    }
  }, [activeDocumentId, documents, handleSaveProjectAs, executeSavePsd]);

  const handleExportPsd = useCallback(() => {
    handleSaveProjectAs();
  }, [handleSaveProjectAs]);

  const handleExportTemplateJson = useCallback(() => {
    if (!hasImage) return;
    if (activeTextDraftRef.current) {
      commitOrDiscardDraft();
    }
    if (editingTextLayerId) {
      finishEditingText(editingTextLayerId);
    }

    saveActiveDocumentToStore();
    const storedDoc = activeDocumentId ? documentStoreRef.current.get(activeDocumentId) : null;
    const rawLayers = Array.isArray(layersRef.current) && layersRef.current.length > 0
      ? layersRef.current
      : storedDoc?.layers || [];

    const exportLayers = rawLayers.map((layer) => {
      if (layer && layer.id === 'background' && !layer.dataUrl && currentDataUrl) {
        return { ...layer, dataUrl: currentDataUrl };
      }
      return layer;
    });

    const docModel = {
      ...(storedDoc || {}),
      id: activeDocumentId || storedDoc?.id,
      name: storedDoc?.name || documents.find((d) => d.id === activeDocumentId)?.name || 'Untitled-1',
      width: currentWidth || storedDoc?.width || 800,
      height: currentHeight || storedDoc?.height || 600,
      origWidth: origWidth || storedDoc?.origWidth || currentWidth || 800,
      origHeight: origHeight || storedDoc?.origHeight || currentHeight || 600,
      resolution: documentResolution || storedDoc?.resolution || 72,
      canvasBgOption: canvasBgOption || storedDoc?.canvasBgOption || 'white',
      canvasCustomColor: canvasCustomColor || storedDoc?.canvasCustomColor || '#222222',
      isTransparent: canvasBgOption === 'transparent',
      selectedLayerId: selectedLayerId || null,
      selectedLayerIds: Array.isArray(selectedLayerIds) ? selectedLayerIds : [],
      guides: Array.isArray(guides) ? guides : storedDoc?.guides || [],
      layers: exportLayers,
    };

    const serialized = serializeProject(docModel);
    const filename = buildTemplateJsonFilename(docModel.name);
    const jsonBlob = new Blob([JSON.stringify(serialized, null, 2)], {
      type: 'application/json',
    });
    downloadBlob(jsonBlob, filename);
  }, [
    hasImage,
    editingTextLayerId,
    activeDocumentId,
    documents,
    currentWidth,
    currentHeight,
    origWidth,
    origHeight,
    documentResolution,
    canvasBgOption,
    canvasCustomColor,
    currentDataUrl,
    selectedLayerId,
    selectedLayerIds,
    guides,
    saveActiveDocumentToStore,
    commitOrDiscardDraft,
    finishEditingText,
  ]);

  handleSaveProjectRef.current = handleSaveProject;
  handleSaveProjectAsRef.current = handleSaveProjectAs;
  handleOpenExportAsRef.current = handleOpenExportAs;

  // Save document and then close it
  const handleSaveAndClose = useCallback(
    async (docId) => {
      const doc = documentStoreRef.current.get(docId) || documents.find((d) => d.id === docId);
      if (!doc) {
        executeCloseDocument(docId);
        return;
      }
      try {
        const isTargetActive = docId === activeDocumentId;
        const layersToSave = isTargetActive ? layersRef.current : doc.layers || [];
        const docWidth = isTargetActive ? currentWidth : doc.width;
        const docHeight = isTargetActive ? currentHeight : doc.height;
        const docCanvas = isTargetActive ? activeCanvas : doc.canvas;
        const docBgOption = isTargetActive ? canvasBgOption : doc.canvasBgOption;
        const docCustomColor = isTargetActive ? canvasCustomColor : doc.canvasCustomColor;
        const docResolution = isTargetActive ? documentResolution : (doc.resolution || 72);

        await loadAllProjectFonts(layersToSave);
        const compositeCanvas = isTargetActive
          ? await renderDocumentCompositeCanvas(layersToSave, null)
          : undefined;
        const result = await exportDocumentAsPsd(
          {
            ...doc,
            width: docWidth,
            height: docHeight,
            canvas: docCanvas,
            canvasBgOption: docBgOption,
            canvasCustomColor: docCustomColor,
          },
          layersToSave,
          { filename: doc.name || 'Untitled-1.psd', compositeCanvas }
        );

        let nextHandle = doc.fileHandle || null;
        let savedName = result.filename;
        let saveStatus = 'downloaded';

        if (nextHandle && typeof nextHandle.createWritable === 'function') {
          const writable = await nextHandle.createWritable();
          await writable.write(result.blob);
          await writable.close();
          savedName = nextHandle.name || result.filename;
          saveStatus = 'saved';
        } else if (
          typeof window !== 'undefined' &&
          typeof window.showSaveFilePicker === 'function'
        ) {
          try {
            const pickedHandle = await window.showSaveFilePicker({
              suggestedName: result.filename,
              types: [
                {
                  description: 'Adobe Photoshop Document',
                  accept: { 'image/vnd.adobe.photoshop': ['.psd'] },
                },
              ],
            });
            const writable = await pickedHandle.createWritable();
            await writable.write(result.blob);
            await writable.close();
            nextHandle = pickedHandle;
            savedName = pickedHandle.name || result.filename;
            saveStatus = 'saved';
          } catch (pickerErr) {
            if (pickerErr?.name === 'AbortError') {
              return;
            }
            triggerFileDownload(result.blob, result.filename);
            nextHandle = null;
            saveStatus = 'downloaded';
          }
        } else {
          triggerFileDownload(result.blob, result.filename);
          nextHandle = null;
          saveStatus = 'downloaded';
        }

        const savedAt = Date.now();
        const savedSignature = computeDocumentContentSignature({
          layers: layersToSave,
          width: docWidth,
          height: docHeight,
          canvasBgOption: docBgOption,
          canvasCustomColor: docCustomColor,
          resolution: docResolution,
          canvas: docCanvas,
        });

        const updatedDoc = {
          ...doc,
          name: savedName,
          fileHandle: nextHandle,
          hasBeenSaved: true,
          lastSavedAt: savedAt,
          saveStatus,
          isDirty: false,
          savedContentSignature: savedSignature,
        };
        documentStoreRef.current.set(docId, updatedDoc);
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === docId
              ? { ...d, name: savedName, isDirty: false, saveStatus, lastSavedAt: savedAt }
              : d
          )
        );
        executeCloseDocument(docId);
      } catch (err) {
        console.error('[Save and close error]:', err);
        setError(`Failed to save project before closing: ${err.message}`);
      }
    },
    [
      activeDocumentId,
      documents,
      currentWidth,
      currentHeight,
      activeCanvas,
      canvasBgOption,
      canvasCustomColor,
      documentResolution,
      executeCloseDocument,
    ]
  );

  // ---------------------------------------------------------------------------
  // VIEWPORT ZOOM & PAN
  // ---------------------------------------------------------------------------
  const handleZoomIn = () => setZoom((z) => Math.min(4, +(z * 1.25).toFixed(2)));
  const handleZoomOut = () => setZoom((z) => Math.max(0.15, +(z / 1.25).toFixed(2)));
  const handleZoom100 = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDownViewport = (e) => {
    if (e.pointerId !== undefined) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        pinchStateRef.current = {
          startDist: Math.max(10, dist),
          startMidX: midX,
          startMidY: midY,
          startZoom: zoomRef.current || 1,
          startPan: { ...pan },
        };
        setIsPanning(false);
        return;
      }
      if (e.pointerType === 'touch' && (e.target === viewportRef.current || e.target === stageRef.current)) {
        const now = Date.now();
        const prevTap = lastTapRef.current;
        if (now - prevTap.time < 300 && Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 20) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          handleFitScreen?.();
          return;
        }
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      }
    }

    const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
    const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      e.preventDefault();
      setIsPanning(true);
      panStartRef.current = {
        startX: clientX ?? 0,
        startY: clientY ?? 0,
        panX: pan.x,
        panY: pan.y,
      };
    } else if (ERASER_FAMILY_TOOLS.includes(activeTool)) {
      // Do not deselect active layer when clicking workspace margin with an eraser tool
      return;
    } else if ((activeTool === 'move' || !activeTool) && e.target === viewportRef.current && stageRef.current) {
      if (activeTextDraftRef.current) {
        commitOrDiscardDraft();
      }
      if (editingTextLayerId) {
        finishEditingText(editingTextLayerId);
      }
      const rect = stageRef.current.getBoundingClientRect();
      const effZoom = zoomRef.current || 1;
      const clickX = Math.round(((clientX ?? 0) - rect.left) / effZoom);
      const clickY = Math.round(((clientY ?? 0) - rect.top) / effZoom);
      startCanvasMarquee(e, clickX, clickY);
    } else {
      // Clicked on empty workspace background: deselect active object focus
      if (activeTextDraftRef.current) {
        commitOrDiscardDraft();
      }
      if (editingTextLayerId) {
        finishEditingText(editingTextLayerId);
      }
      if (Date.now() - layerPointerDownTimeRef.current < 400) {
        return;
      }
      if (e.target === viewportRef.current || e.target === stageRef.current) {
        setEditingTextLayerId(null);
        setSelectedGuideId(null);
        if (
          !isPenTool &&
          !isSelectionTool &&
          !isShapeDrawingTool &&
          activeTool !== 'brush' &&
          !PENCIL_FAMILY_TOOLS.includes(activeTool) &&
          activeTool !== 'eyedropper'
        ) {
          setEditingShapePathLayerId(null);
          handleSelectLayer(null);
        }
      }
    }
  };

  const handleMouseMoveViewport = (e) => {
    if (e.pointerId !== undefined && activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const ps = pinchStateRef.current;
        const scale = dist / ps.startDist;
        const nextZoom = Math.max(0.15, Math.min(4, +(ps.startZoom * scale).toFixed(3)));
        setZoom(nextZoom);
        setPan({
          x: ps.startPan.x + (midX - ps.startMidX),
          y: ps.startPan.y + (midY - ps.startMidY),
        });
        return;
      }
    }
    if (isPanning) {
      const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
      const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
      if (clientX === undefined || clientY === undefined || !panStartRef.current) return;
      const dx = clientX - panStartRef.current.startX;
      const dy = clientY - panStartRef.current.startY;
      setPan({
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
    } else if (eraserStrokeRef.current?.active) {
      handleEraseMove(e);
    }
  };

  const handleMouseUpViewport = (e) => {
    if (e?.pointerId !== undefined) {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }
    }
    if (isPanning) setIsPanning(false);
    if (eraserStrokeRef.current?.active) handleEraseEnd();
  };

  // ---------------------------------------------------------------------------
  // CROP BOX DRAG HANDLERS
  // ---------------------------------------------------------------------------
  const getClientCoords = (evt) => {
    if (evt.touches && evt.touches.length > 0) {
      return { clientX: evt.touches[0].clientX, clientY: evt.touches[0].clientY };
    }
    if (evt.changedTouches && evt.changedTouches.length > 0) {
      return { clientX: evt.changedTouches[0].clientX, clientY: evt.changedTouches[0].clientY };
    }
    return { clientX: evt.clientX, clientY: evt.clientY };
  };

  const handleCropMouseDown = (mode, e) => {
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      handleMouseDownViewport(e);
      return;
    }
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();

    const { clientX: initX, clientY: initY } = getClientCoords(e);
    const stageRect = stageRef.current ? stageRef.current.getBoundingClientRect() : null;
    const effZoom = zoomRef.current || zoom || 1;
    const startCanvasX = stageRect
      ? Math.max(0, Math.min(currentWidth, Math.round((initX - stageRect.left) / effZoom)))
      : 0;
    const startCanvasY = stageRect
      ? Math.max(0, Math.min(currentHeight, Math.round((initY - stageRect.top) / effZoom)))
      : 0;

    if (cropStraightenActive && mode === 'move') {
      setStraightenLine({ x1: startCanvasX, y1: startCanvasY, x2: startCanvasX, y2: startCanvasY });
      const handleStraightenMove = (moveEvt) => {
        const { clientX: mx, clientY: my } = getClientCoords(moveEvt);
        const curRect = stageRef.current ? stageRef.current.getBoundingClientRect() : null;
        const curZoom = zoomRef.current || zoom || 1;
        const cx = curRect ? Math.max(0, Math.min(currentWidth, Math.round((mx - curRect.left) / curZoom))) : startCanvasX;
        const cy = curRect ? Math.max(0, Math.min(currentHeight, Math.round((my - curRect.top) / curZoom))) : startCanvasY;
        setStraightenLine({ x1: startCanvasX, y1: startCanvasY, x2: cx, y2: cy });
      };
      const handleStraightenEnd = (endEvt) => {
        const { clientX: ex, clientY: ey } = getClientCoords(endEvt);
        const curRect = stageRef.current ? stageRef.current.getBoundingClientRect() : null;
        const curZoom = zoomRef.current || zoom || 1;
        const x2 = curRect ? Math.max(0, Math.min(currentWidth, Math.round((ex - curRect.left) / curZoom))) : startCanvasX;
        const y2 = curRect ? Math.max(0, Math.min(currentHeight, Math.round((ey - curRect.top) / curZoom))) : startCanvasY;
        const dx = x2 - startCanvasX;
        const dy = y2 - startCanvasY;
        if (Math.hypot(dx, dy) >= 8) {
          let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
          // Normalize to nearest horizontal or vertical axis (-45..45)
          if (deg > 45 && deg <= 135) deg -= 90;
          else if (deg < -45 && deg >= -135) deg += 90;
          else if (deg > 135) deg -= 180;
          else if (deg < -135) deg += 180;
          setCropAngle(Number(deg.toFixed(1)));
        }
        setCropStraightenActive(false);
        setStraightenLine(null);
        window.removeEventListener('mousemove', handleStraightenMove);
        window.removeEventListener('mouseup', handleStraightenEnd);
        window.removeEventListener('touchmove', handleStraightenMove);
        window.removeEventListener('touchend', handleStraightenEnd);
      };
      window.addEventListener('mousemove', handleStraightenMove);
      window.addEventListener('mouseup', handleStraightenEnd);
      window.addEventListener('touchmove', handleStraightenMove, { passive: false });
      window.addEventListener('touchend', handleStraightenEnd);
      return;
    }

    const isFullCanvas =
      cropBox.width >= (currentWidth - 2) &&
      cropBox.height >= (currentHeight - 2);

    cropDragRef.current = {
      mode,
      startX: initX,
      startY: initY,
      startBox: { ...cropBox },
      startAngle: cropAngle,
      isFullCanvas,
      startCanvasX,
      startCanvasY,
      hasDragged: false,
    };

    const handleWindowMouseMove = (moveEvt) => {
      if (!cropDragRef.current || !currentWidth || !currentHeight) return;
      if (moveEvt.cancelable) moveEvt.preventDefault();
      const { clientX: moveX, clientY: moveY } = getClientCoords(moveEvt);
      const { mode: dragMode, startX, startY, startBox, isFullCanvas: isFull, startCanvasX: sX, startCanvasY: sY } = cropDragRef.current;
      const currentEffZoom = zoomRef.current || zoom || 1;
      const dx = (moveX - startX) / currentEffZoom;
      const dy = (moveY - startY) / currentEffZoom;

      if (dragMode === 'rotate') {
        const curRect = stageRef.current ? stageRef.current.getBoundingClientRect() : null;
        if (curRect) {
          const cx = curRect.left + (startBox.x + startBox.width / 2) * currentEffZoom;
          const cy = curRect.top + (startBox.y + startBox.height / 2) * currentEffZoom;
          const angleRad = Math.atan2(moveX - cx, -(moveY - cy));
          const angleDeg = Math.max(-45, Math.min(45, Number(((angleRad * 180) / Math.PI).toFixed(1))));
          setCropAngle(angleDeg);
        }
        return;
      }

      if (!cropDragRef.current.hasDragged && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
        cropDragRef.current.hasDragged = true;
      }

      let targetRatio = null;
      if (cropPreset === 'original') {
        targetRatio = currentWidth / Math.max(1, currentHeight);
      } else if (cropPreset === 'custom') {
        targetRatio = Math.max(1, customRatioW) / Math.max(1, customRatioH);
      } else if (cropPreset !== 'free') {
        const preset = CROP_PRESETS.find((p) => p.id === cropPreset);
        if (preset?.ratio) targetRatio = preset.ratio;
      }

      // If user starts dragging on the full canvas overlay, draw a new crop box from start click position
      if (dragMode === 'move' && isFull) {
        if (!cropDragRef.current.hasDragged) return;

        const currentStageRect = stageRef.current ? stageRef.current.getBoundingClientRect() : null;
        const curCanvasX = currentStageRect
          ? Math.max(0, Math.min(currentWidth, Math.round((moveX - currentStageRect.left) / currentEffZoom)))
          : Math.max(0, Math.min(currentWidth, sX + dx));
        const curCanvasY = currentStageRect
          ? Math.max(0, Math.min(currentHeight, Math.round((moveY - currentStageRect.top) / currentEffZoom)))
          : Math.max(0, Math.min(currentHeight, sY + dy));

        let newX = Math.min(sX, curCanvasX);
        let newY = Math.min(sY, curCanvasY);
        let newW = Math.abs(curCanvasX - sX);
        let newH = Math.abs(curCanvasY - sY);

        if (targetRatio && newW > 0) {
          newH = Math.round(newW / targetRatio);
          if (newY + newH > currentHeight) {
            newH = currentHeight - newY;
            newW = Math.round(newH * targetRatio);
          }
        }

        setCropBox({
          x: Math.max(0, Math.min(currentWidth - 10, newX)),
          y: Math.max(0, Math.min(currentHeight - 10, newY)),
          width: Math.max(10, Math.min(currentWidth - newX, newW)),
          height: Math.max(10, Math.min(currentHeight - newY, newH)),
        });
        return;
      }

      let newX = startBox.x;
      let newY = startBox.y;
      let newW = startBox.width;
      let newH = startBox.height;

      if (dragMode === 'move') {
        newX = Math.max(0, Math.min(currentWidth - startBox.width, startBox.x + dx));
        newY = Math.max(0, Math.min(currentHeight - startBox.height, startBox.y + dy));
        setCropBox({ x: newX, y: newY, width: startBox.width, height: startBox.height });
        return;
      }

      if (dragMode.includes('e')) newW = Math.max(20, Math.min(currentWidth - startBox.x, startBox.width + dx));
      if (dragMode.includes('s')) newH = Math.max(20, Math.min(currentHeight - startBox.y, startBox.height + dy));
      if (dragMode.includes('w')) {
        const potW = startBox.width - dx;
        if (potW >= 20 && startBox.x + dx >= 0) {
          newX = startBox.x + dx;
          newW = potW;
        }
      }
      if (dragMode.includes('n')) {
        const potH = startBox.height - dy;
        if (potH >= 20 && startBox.y + dy >= 0) {
          newY = startBox.y + dy;
          newH = potH;
        }
      }

      if (targetRatio && ['se', 'ne', 'sw', 'nw'].includes(dragMode)) {
        newH = Math.max(20, Math.round(newW / targetRatio));
        if (newY + newH > currentHeight) {
          newH = currentHeight - newY;
          newW = Math.max(20, Math.round(newH * targetRatio));
        }
      }

      setCropBox({
        x: Math.max(0, Math.min(currentWidth - 20, Math.round(newX))),
        y: Math.max(0, Math.min(currentHeight - 20, Math.round(newY))),
        width: Math.max(20, Math.min(currentWidth - newX, Math.round(newW))),
        height: Math.max(20, Math.min(currentHeight - newY, Math.round(newH))),
      });
    };

    const handleWindowMouseUp = () => {
      cropDragRef.current = null;
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('touchmove', handleWindowMouseMove);
      window.removeEventListener('touchend', handleWindowMouseUp);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('touchmove', handleWindowMouseMove, { passive: false });
    window.addEventListener('touchend', handleWindowMouseUp);
  };

  const handlePerspectiveCornerMouseDown = (cornerIdx, e) => {
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      handleMouseDownViewport(e);
      return;
    }
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    perspectiveDragRef.current = { cornerIdx };

    const handleMove = (moveEvt) => {
      if (!perspectiveDragRef.current || !stageRef.current) return;
      if (moveEvt.cancelable) moveEvt.preventDefault();
      const { clientX, clientY } = getClientCoords(moveEvt);
      const rect = stageRef.current.getBoundingClientRect();
      const effZoomX = (currentWidth > 0 && rect.width > 0) ? (rect.width / currentWidth) : (zoomRef.current || zoom || 1);
      const effZoomY = (currentHeight > 0 && rect.height > 0) ? (rect.height / currentHeight) : effZoomX;
      const nx = Math.max(0, Math.min(currentWidth, Math.round((clientX - rect.left) / effZoomX)));
      const ny = Math.max(0, Math.min(currentHeight, Math.round((clientY - rect.top) / effZoomY)));
      setPerspectivePoints((prev) => {
        if (!prev || prev.length !== 4) return prev;
        const next = prev.map((pt, i) => (i === cornerIdx ? { x: nx, y: ny } : pt));
        return next;
      });
    };

    const handleUp = () => {
      perspectiveDragRef.current = null;
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
  };

  const handleDragOver = (e) => {
    if (
      window.__draggedAssetPayload ||
      (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('application/x-image-convert-asset'))
    ) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      setIsDraggingAssetOverCanvas(true);
      return;
    }
    if (
      window.__draggedLayerPayload ||
      (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('application/x-image-convert-layer'))
    ) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      setIsDraggingLayerOverCanvas(true);
      return;
    }
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget && e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) {
      return;
    }
    setIsDraggingLayerOverCanvas(false);
    setIsDraggingAssetOverCanvas(false);
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    const rawAssetData = e.dataTransfer?.getData('application/x-image-convert-asset');
    let assetPayload = null;
    if (rawAssetData) {
      try {
        assetPayload = JSON.parse(rawAssetData);
      } catch {
        // ignore
      }
    }
    if (!assetPayload && window.__draggedAssetPayload) {
      assetPayload = window.__draggedAssetPayload;
    }

    if (assetPayload) {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingAssetOverCanvas(false);
      window.__draggedAssetPayload = null;

      let dropX = null;
      let dropY = null;
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const effZoom = zoomRef.current || zoom || 1;
        dropX = Math.round((e.clientX - rect.left) / effZoom);
        dropY = Math.round((e.clientY - rect.top) / effZoom);
      }

      Promise.resolve(handleInsertAsset(assetPayload, { dropX, dropY })).then(() => {
        setIsAssetsOpen(false);
      });
      return;
    }

    const rawLayerData = e.dataTransfer?.getData('application/x-image-convert-layer');
    let layerPayload = null;
    if (rawLayerData) {
      try {
        layerPayload = JSON.parse(rawLayerData);
      } catch (err) {
        // ignore JSON parse error
      }
    }
    if (!layerPayload && window.__draggedLayerPayload) {
      layerPayload = window.__draggedLayerPayload;
    }

    if (layerPayload && (layerPayload.layers || layerPayload.layer)) {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingLayerOverCanvas(false);
      window.__draggedLayerPayload = null;

      let dropX = null;
      let dropY = null;
      if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        dropX = Math.round((e.clientX - rect.left) / zoom);
        dropY = Math.round((e.clientY - rect.top) / zoom);
      }

      handleTransferLayerToActiveDoc(layerPayload.layers || layerPayload.layer, null, dropX, dropY);
      return;
    }

    setIsDraggingLayerOverCanvas(false);

    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const droppedFiles = extractFilesFromEvent(e);
    if (droppedFiles && droppedFiles.length > 0) {
      handleLoadFiles(droppedFiles);
    }
  };

  const estimatedCurrentBytes = useMemo(() => {
    if (!origSize || !origWidth || !origHeight || !currentWidth || !currentHeight) {
      return origSize || 0;
    }
    const ratio = (currentWidth * currentHeight) / (origWidth * origHeight);
    return Math.round(origSize * Math.pow(ratio, 0.9));
  }, [origSize, origWidth, origHeight, currentWidth, currentHeight]);

  // Dedicated Tool Overlay State Disambiguation
  const isCropTool = activeTool === 'crop' || activeTab === 'crop';
  const isPerspectiveCropTool = activeTool === 'perspective-crop' || activeTab === 'perspective-crop';
  const isMoveTool = !isCropTool && !isPerspectiveCropTool && (activeTool === 'move' || (!activeTool && (activeTab === 'move' || !activeTab)));
  const isTextTool = !isCropTool && !isPerspectiveCropTool && (TYPE_FAMILY_TOOLS.includes(activeTool) || activeTab === 'text');
  const isPenTool = !isCropTool && !isPerspectiveCropTool && PEN_FAMILY_TOOLS.includes(activeTool);
  const isSelectionTool = !isCropTool && !isPerspectiveCropTool && ['marquee-rect', 'marquee-ellipse', 'single-row-marquee', 'single-column-marquee', 'lasso', 'polygonal-lasso', 'magnetic-lasso', 'magic-wand', 'object-selection'].includes(activeTool);

  return (
    <ToolPageLayout embeddedOnly>
      <div
        id="tool"
        className={styles.editorRoot}
        onDragEnter={(e) => {
          if (isExternalFileDrag(e)) {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(true);
          }
        }}
        onDragOver={(e) => {
          if (isExternalFileDrag(e)) {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget && e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) {
            return;
          }
          if (isExternalFileDrag(e)) {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
          }
        }}
        onDrop={(e) => {
          if (isExternalFileDrag(e)) {
            e.preventDefault();
            e.stopPropagation();
            setIsDragOver(false);
            const droppedFiles = extractFilesFromEvent(e);
            if (droppedFiles && droppedFiles.length > 0) {
              handleLoadFiles(droppedFiles);
            }
          }
        }}
      >
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          data-testid="main-file-input"
          accept={`${ACCEPT_STRING},.svg,.avif,.bmp,.ico,.psd,image/vnd.adobe.photoshop`}
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleLoadFiles(Array.from(e.target.files));
            }
          }}
          style={{ display: 'none' }}
        />

        {/* Hidden File Input for Image Layers */}
        <input
          ref={layerImageInputRef}
          type="file"
          data-testid="layer-image-input"
          accept={`${ACCEPT_STRING},.svg,.avif,.bmp,.ico,.psd,image/vnd.adobe.photoshop`}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleAddImageLayerFile(e.target.files[0]);
            }
          }}
          style={{ display: 'none' }}
        />

        {/* Canvas Setup Modal for "New Blank Canvas" triggered from menu */}
        <CanvasSetupModal
          isOpen={isBlankModalOpen}
          onClose={() => setIsBlankModalOpen(false)}
          clipboardPreset={clipboardNewDocPreset}
          onCreateCanvas={handleCreateBlankCanvas}
        />

        {/* =================================================================
           MAIN PHOTOSHOP-INSPIRED WORKSPACE (Full Viewport Application Shell)
           ================================================================= */}
        <div className={styles.workspaceContainer}>
          {/* 2. Compact Application Menu Bar (48-52px) */}
          <ApplicationMenuBar
            hasImage={hasImage}
            onNewBlankCanvas={handleOpenNewProjectModal}
            onOpenFile={handleTriggerUpload}
            onTriggerUpload={handleTriggerUpload}
            onSaveProject={handleSaveProject}
            onSaveProjectAs={handleSaveProjectAs}
            onExportPsd={handleExportPsd}
            onExportTemplateJson={handleExportTemplateJson}
            onExportSvg={() => {
              const svgStr = buildDocumentSvgString(
                layersRef.current || [],
                currentWidth || 800,
                currentHeight || 600,
                canvasBgOption,
                canvasCustomColor
              );
              const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${(fileName || 'photoshop-studio').replace(/\.[^.]+$/, '')}.svg`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
            onOpenExportAs={handleOpenExportAs}
            onAddImageLayer={handleTriggerAddImageLayer}
            onDownload={handleDownload}
            onResetOriginal={handleResetToOriginal}
            canReset={canReset}
            onCloseDocument={handleDeleteBaseImage}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onCut={handleCutLayers}
            onCopy={handleCopyLayers}
            onCopyMerged={handleCopyMerged}
            onPaste={handlePasteLayers}
            canCopy={Boolean(selectedLayerId || selectedLayerIds.length > 0)}
            canPaste={Boolean(clipboardRef.current && (clipboardRef.current.layers || clipboardRef.current.type === 'pixel-selection'))}
            zoom={zoom}
            onZoomChange={setZoom}
            onFitScreen={handleFitScreen}
            isPanActive={isPanActive}
            onTogglePan={() => setIsPanActive((p) => !p)}
            theme={editorTheme}
            onToggleTheme={() => setEditorTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onSelectSidePanelTab={setSidePanelTab}
            onToggleAssets={() => setIsAssetsOpen((p) => !p)}
            isAssetsOpen={isAssetsOpen}
            onOpenTemplates={() => setIsTemplatesModalOpen((p) => !p)}
            isTemplatesOpen={isTemplatesModalOpen}
            onToolSelect={handleToolSelect}
            onAddBlankLayer={handleAddBlankLayer}
            onAddTextLayer={handleAddTextLayer}
            onAddShapeLayer={handleAddShapeLayer}
            onDuplicateLayer={handleDuplicateLayer}
            onDeleteLayer={handleDeleteLayer}
            onBringToFront={handleBringToFront}
            onMoveUp={handleMoveLayer}
            onMoveDown={handleMoveLayer}
            onSendToBack={handleSendToBack}
            onToggleClippingMask={handleToggleClippingMask}
            isCurrentLayerClipped={Boolean(layers.find((l) => l.id === selectedLayerId)?.clippingMask)}
            onAddLayerMask={handleAddLayerMask}
            onOpenBlendingOptions={handleOpenBlendingOptions}
            onGroupSelected={handleGroupSelectedLayers}
            onUngroup={handleUngroupSelected}
            onMergeLayers={handleMergeLayers}
            activeSelection={activeSelection}
            onSelectAll={handleSelectAll}
            onSelectAllLayers={handleSelectAllLayers}
            onDeselect={handleDeselect}
            onDeselectLayers={handleDeselectLayers}
            selectedLayerIds={selectedLayerIds}
            selectedLayerId={selectedLayerId}
            onInvertSelection={handleInvertSelection}
            onModifySelection={handleModifySelection}
            onTransformSelection={handleStartTransformSelection}
            onDeleteSelectedPixels={handleDeleteSelectedPixels}
            onOpenPreferences={() => setIsPreferencesOpen(true)}
            onConvertSelectionToMask={handleConvertSelectionToMask}
            onOpenFilter={handleOpenFilter}
            showRulers={showRulers}
            onToggleRulers={() => setShowRulers((p) => !p)}
            showGuides={showGuides}
            onToggleGuides={() => setShowGuides((p) => !p)}
            onFreeTransform={() => handleStartTransform('free')}
            onRotate90CW={handleRotateRight90}
            onRotate90CCW={handleRotateLeft90}
            onRotate180={handleRotate180}
            onFlipH={handleFlipH}
            onFlipV={handleFlipV}
            // Canvas operations
            onCanvasBackground={() => setShowCanvasBgModal(true)}
            onFlipCanvasH={handleFlipH}
            onFlipCanvasV={handleFlipV}
            onFitCanvasToContent={handleFitCanvasToContent}
            // Image operations
            onImageResolution={() => setShowResolutionModal(true)}
            // Processing operations
            onTrimTransparent={handleTrimTransparent}
            onTrimWhite={handleTrimWhite}
            onTrimTopLeft={handleTrimTopLeft}
            onCropToSelection={handleCropToSelection}
            onCropToDocumentBounds={handleCropToDocumentBounds}
            // Adjustments
            onOpenAdjustment={handleOpenAdjustment}
            // Other operations
            onShowImageInfo={() => setShowImageInfoModal(true)}
            activeDocumentName={
              documents.find((d) => d.id === activeDocumentId)?.name ||
              originalFile?.name ||
              'Untitled Document'
            }
            isLayersOpen={mobilePanelTab === 'layers'}
            onToggleLayers={() => setMobilePanelTab((p) => (p === 'layers' ? null : 'layers'))}
            onDuplicateDocument={handleDuplicateDocument}
            onFlattenImage={handleFlattenImage}
            onOpenShortcutsModal={() => setIsShortcutsModalOpen(true)}
          />

          {hasImage && (
            <MobileTopToolsBar
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
            />
          )}

          {/* 3. Horizontal Contextual Options Toolbar directly below ApplicationMenuBar */}
          {hasImage && (
            <ContextualToolbar
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
              selectionMode={selectionMode}
              onSelectionModeChange={(nextMode) => {
                setSelectionMode(nextMode);
                selectionModeRef.current = nextMode;
              }}
              selectedLayer={activeTextDraft ? { ...activeTextDraft, id: 'draft', type: 'text' } : selectedLayer}
              selectedLayerIds={selectedLayerIds}
              selectedLayerId={selectedLayerId}
              onUpdateLayer={handleUpdateLayer}
              onOpenWarpText={handleOpenWarpModal}
              onOpenTextStyles={handleOpenWarpModal}
              onOpenFontSettings={() => setShowFontSettingsModal((p) => !p)}
              isFontSettingsOpen={showFontSettingsModal}
              onOpenPreferences={() => setIsPreferencesOpen(true)}
              textSelection={textSelection}
              onUpdateTextFormatting={handleUpdateTextFormatting}
              currentWidth={currentWidth}
              currentHeight={currentHeight}
              zoom={zoom}
              lockAspectRatio={lockAspectRatio}
              onToggleLockAspect={() => setLockAspectRatio((p) => !p)}
              onAlignLayers={handleAlignSelectedLayers}
              onDistributeLayers={handleDistributeSelectedLayers}
              canCombineShapes={(() => {
                const activeIds = selectedLayerIds.length > 1 ? selectedLayerIds : [];
                if (activeIds.length < 2) return false;
                const sel = layers.filter((l) => activeIds.includes(l.id));
                return sel.length >= 2 && sel.every(isBooleanCompatibleShapeLayer);
              })()}
              onShapeBooleanOp={handleShapeBooleanOperation}
              onMergeLayers={handleMergeLayers}
              onFreeTransform={(layer) => {
                if (layer?.id && layer.id !== selectedLayerId) {
                  handleSelectLayer(layer.id);
                }
                handleStartTransform('free');
              }}
              activeTransformMode={activeTransformMode}
              onCommitTransform={() => handleCommitTransform(true)}
              onCancelTransform={handleCancelTransform}
              onRasterizeLayer={handleRasterizeLayer}
              onConvertToSmartObject={handleConvertToSmartObject}
              onDeleteSelectedLayers={handleDeleteSelectedLayers}
              marqueeSelectionMode={marqueeSelectionMode}
              onMarqueeSelectionModeChange={setMarqueeSelectionMode}
              activeSelection={activeSelection}
              selectionFeather={selectionFeather}
              onSelectionFeatherChange={setSelectionFeather}
              selectionTolerance={selectionTolerance}
              onSelectionToleranceChange={setSelectionTolerance}
              selectionOpMode={selectionOpMode}
              onSelectionOpModeChange={setSelectionOpMode}
              marqueeStyle={marqueeStyle}
              onMarqueeStyleChange={setMarqueeStyle}
              marqueeFixedW={marqueeFixedW}
              onMarqueeFixedWChange={setMarqueeFixedW}
              marqueeFixedH={marqueeFixedH}
              onMarqueeFixedHChange={setMarqueeFixedH}
              wandContiguous={wandContiguous}
              onWandContiguousChange={setWandContiguous}
              wandSampleAllLayers={wandSampleAllLayers}
              onWandSampleAllLayersChange={setWandSampleAllLayers}
              magneticWidth={magneticWidth}
              onMagneticWidthChange={setMagneticWidth}
              magneticContrast={magneticContrast}
              onMagneticContrastChange={setMagneticContrast}
              magneticFrequency={magneticFrequency}
              onMagneticFrequencyChange={setMagneticFrequency}
              onDeselect={handleDeselect}
              onInvertSelection={handleInvertSelection}
              onSelectAll={handleSelectAll}
              onDeleteSelectedPixels={handleDeleteSelectedPixels}
            onOpenPreferences={() => setIsPreferencesOpen(true)}
              onConvertSelectionToMask={handleConvertSelectionToMask}
              penPath={penPath}
              penFillColor={penFillColor}
              onPenFillColorChange={setPenFillColor}
              penStrokeColor={penStrokeColor}
              onPenStrokeColorChange={setPenStrokeColor}
              penStrokeWidth={penStrokeWidth}
              onPenStrokeWidthChange={setPenStrokeWidth}
              onMakeSelectionFromPen={handleMakeSelectionFromPen}
              onMakeShapeFromPen={handleMakeShapeFromPen}
              onMakeMaskFromPen={handleMakeMaskFromPen}
              onStrokePenPath={handleStrokePenPath}
              onFillPenPath={handleFillPenPath}
              onClearPenPath={handleClearPenPath}
              patchMode={patchMode}
              onPatchModeChange={setPatchMode}
              onOpenWarpText={handleOpenWarpModal}
              patchFeather={patchFeather}
              onPatchFeatherChange={setPatchFeather}
              hasPatchSelection={Boolean(patchState?.selection)}
              patchStatusMsg={patchStatusMsg}
              onApplyPatch={handleApplyPatch}
              onCancelPatch={handleCancelPatch}
              cropPreset={cropPreset}
              onSelectCropPreset={handleSelectCropPreset}
              cropBox={cropBox}
              onCropBoxChange={setCropBox}
              cropAngle={cropAngle}
              onCropAngleChange={setCropAngle}
              cropOverlayMode={cropOverlayMode}
              onCropOverlayModeChange={setCropOverlayMode}
              cropDeletePixels={cropDeletePixels}
              onCropDeletePixelsChange={setCropDeletePixels}
              cropResolution={cropResolution}
              onCropResolutionChange={setCropResolution}
              cropStraightenActive={cropStraightenActive}
              onToggleCropStraighten={() => setCropStraightenActive((p) => !p)}
              onSwapCropOrientation={handleSwapCropOrientation}
              onClearCrop={handleClearCrop}
              customRatioW={customRatioW}
              customRatioH={customRatioH}
              onCustomRatioChange={(w, h) => {
                setCustomRatioW(w);
                setCustomRatioH(h);
              }}
              onApplyCrop={handleApplyCrop}
              onCancelCrop={handleCancelCrop}
              perspectivePoints={perspectivePoints}
              perspectiveShowGrid={perspectiveShowGrid}
              onTogglePerspectiveGrid={() => setPerspectiveShowGrid((p) => !p)}
              onResetPerspectiveCrop={handleResetPerspectiveCrop}
              onResetPerspectiveCrop={handleResetPerspectiveCrop}
              onApplyPerspectiveCrop={handleApplyPerspectiveCrop}
              onCancelPerspectiveCrop={handleCancelPerspectiveCrop}
              resizeWidth={resizeWidth}
              resizeHeight={resizeHeight}
              onResizeWidthChange={handleResizeWidthChange}
              onResizeHeightChange={handleResizeHeightChange}
              onScalePreset={handleScalePreset}
              onApplyResize={handleApplyResize}
              rotateAngle={rotateAngle}
              onAngleChange={setRotateAngle}
              onFlipH={handleFlipH}
              onFlipV={handleFlipV}
              onResetRotation={handleResetRotation}
              onApplyRotate={handleApplyRotate}
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              onCanvasWidthChange={setCanvasWidth}
              onCanvasHeightChange={setCanvasHeight}
              canvasBgOption={canvasBgOption}
              onCanvasBgOptionChange={setCanvasBgOption}
              canvasCustomColor={canvasCustomColor}
              onCanvasCustomColorChange={setCanvasCustomColor}
              onApplyCanvas={handleApplyCanvas}
              textSettings={textSettings}
              onUpdateTextSettings={handleUpdateTextSettings}
              onApplyTextPreset={handleApplyTextPreset}
              inputLanguage={inputLanguage}
              onInputLanguageChange={handleChangeInputLanguage}
              inputLanguage={inputLanguage}
              onInputLanguageChange={handleChangeInputLanguage}
              activeShapeType={
                SHAPE_TOOL_IDS.includes(activeTool) ? activeTool : 'rect'
              }
              onSelectShapeType={(shapeId) => {
                setActiveTool(shapeId);
                setActiveTab('shapes');
              }}
              shapeToolOptions={shapeToolOptions}
              onUpdateShapeToolOptions={(patch) =>
                setShapeToolOptions((prev) => ({ ...prev, ...patch }))
              }
              foregroundColor={foregroundColor}
              onForegroundColorChange={setForegroundColor}
              backgroundColor={backgroundColor}
              onBackgroundColorChange={setBackgroundColor}
              onSwapColors={handleSwapColors}
              brushSize={brushSize}
              onBrushSizeChange={(valOrEvt) =>
                setBrushSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              brushHardness={brushHardness}
              onBrushHardnessChange={(valOrEvt) =>
                setBrushHardness(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              brushOpacity={brushOpacity}
              onBrushOpacityChange={(valOrEvt) =>
                setBrushOpacity(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              brushFlow={brushFlow}
              onBrushFlowChange={(valOrEvt) =>
                setBrushFlow(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              brushBlendMode={brushBlendMode}
              onBrushBlendModeChange={setBrushBlendMode}
              pencilSize={pencilSize}
              onPencilSizeChange={(valOrEvt) =>
                setPencilSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              pencilOpacity={pencilOpacity}
              onPencilOpacityChange={(valOrEvt) =>
                setPencilOpacity(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              pencilColor={pencilColor}
              onPencilColorChange={setPencilColor}
              pencilStrokeType={pencilStrokeType}
              onPencilStrokeTypeChange={setPencilStrokeType}
              pencilCustomDash={pencilDashConfig.strokeCustomDash || ''}
              onPencilCustomDashChange={(patch) => setPencilDashConfig((prev) => ({ ...prev, ...patch }))}
              pencilSmoothing={pencilSmoothing}
              onPencilSmoothingChange={setPencilSmoothing}
              pencilPressure={pencilPressure}
              onPencilPressureChange={setPencilPressure}
              colorReplaceSize={colorReplaceSize}
              onColorReplaceSizeChange={(valOrEvt) =>
                setColorReplaceSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              colorReplaceHardness={colorReplaceHardness}
              onColorReplaceHardnessChange={(valOrEvt) =>
                setColorReplaceHardness(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              colorReplaceTolerance={colorReplaceTolerance}
              onColorReplaceToleranceChange={(valOrEvt) =>
                setColorReplaceTolerance(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              colorReplaceOpacity={colorReplaceOpacity}
              onColorReplaceOpacityChange={(valOrEvt) =>
                setColorReplaceOpacity(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              colorReplaceSampling={colorReplaceSampling}
              onColorReplaceSamplingChange={setColorReplaceSampling}
              colorReplaceLimits={colorReplaceLimits}
              onColorReplaceLimitsChange={setColorReplaceLimits}
              eyedropperSampleSize={eyedropperSampleSize}
              onEyedropperSampleSizeChange={setEyedropperSampleSize}
              eyedropperSampleMode={eyedropperSampleMode}
              onEyedropperSampleModeChange={setEyedropperSampleMode}
              spotHealSize={spotHealSize}
              onSpotHealSizeChange={(valOrEvt) =>
                setSpotHealSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              spotHealHardness={spotHealHardness}
              onSpotHealHardnessChange={(valOrEvt) =>
                setSpotHealHardness(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              spotHealMode={spotHealMode}
              onSpotHealModeChange={setSpotHealMode}
              spotHealSampleAllLayers={spotHealSampleAllLayers}
              onSpotHealSampleAllLayersChange={setSpotHealSampleAllLayers}
              spotHealSpacing={spotHealSpacing}
              onSpotHealSpacingChange={(valOrEvt) =>
                setSpotHealSpacing(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              eraserSize={eraserSize}
              onEraserSizeChange={(valOrEvt) =>
                setEraserSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              eraserHardness={eraserHardness}
              onEraserHardnessChange={(valOrEvt) =>
                setEraserHardness(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              eraserOpacity={eraserOpacity}
              onEraserOpacityChange={(valOrEvt) =>
                setEraserOpacity(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              bgEraserSize={bgEraserSize}
              onBgEraserSizeChange={(valOrEvt) =>
                setBgEraserSize(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              bgEraserHardness={bgEraserHardness}
              onBgEraserHardnessChange={(valOrEvt) =>
                setBgEraserHardness(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              bgEraserTolerance={bgEraserTolerance}
              onBgEraserToleranceChange={(valOrEvt) =>
                setBgEraserTolerance(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              bgEraserSampling={bgEraserSampling}
              onBgEraserSamplingChange={setBgEraserSampling}
              bgEraserLimits={bgEraserLimits}
              onBgEraserLimitsChange={setBgEraserLimits}
              bgEraserProtectFg={bgEraserProtectFg}
              onBgEraserProtectFgChange={setBgEraserProtectFg}
              magicEraserTolerance={magicEraserTolerance}
              onMagicEraserToleranceChange={(valOrEvt) =>
                setMagicEraserTolerance(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              magicEraserContiguous={magicEraserContiguous}
              onMagicEraserContiguousChange={setMagicEraserContiguous}
              magicEraserAntiAlias={magicEraserAntiAlias}
              onMagicEraserAntiAliasChange={setMagicEraserAntiAlias}
              magicEraserFeather={magicEraserFeather}
              onMagicEraserFeatherChange={(valOrEvt) =>
                setMagicEraserFeather(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              magicEraserOpacity={magicEraserOpacity}
              onMagicEraserOpacityChange={(valOrEvt) =>
                setMagicEraserOpacity(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              magicEraserSampleAllLayers={magicEraserSampleAllLayers}
              onMagicEraserSampleAllLayersChange={setMagicEraserSampleAllLayers}
              smartBgEdgeRefine={smartBgEdgeRefine}
              onSmartBgEdgeRefineChange={(valOrEvt) =>
                setSmartBgEdgeRefine(Number(valOrEvt?.target ? valOrEvt.target.value : valOrEvt))
              }
              smartBgProcessing={smartBgStatus.active}
              onRunSmartBgRemove={() => handleRunSmartBgRemove()}
              onToggleLayerMaskEnabled={() => handleToggleLayerMaskEnabled()}
              onInvertLayerMask={() => handleInvertLayerMask()}
              onApplyLayerMask={() => handleApplyLayerMask()}
              onDeleteLayerMask={handleDeleteLayerMask}
              activeMaskLayerId={activeMaskLayerId}
              onClearEraser={handleClearEraserChanges}
              gradientState={gradientToolState}
              onGradientChange={handleGradientChange}
              onToggleGradientEditor={() => setGradientToolState((p) => ({ ...p, isOpen: !p.isOpen }))}
              isGradientEditorOpen={gradientToolState.isOpen}
              fillTolerance={fillTolerance}
              onFillToleranceChange={setFillTolerance}
              fillContiguous={fillContiguous}
              onFillContiguousChange={setFillContiguous}
              fillAntiAlias={fillAntiAlias}
              onFillAntiAliasChange={setFillAntiAlias}
              fillSampleAllLayers={fillSampleAllLayers}
              onFillSampleAllLayersChange={setFillSampleAllLayers}
              fillOpacity={fillOpacity}
              onFillOpacityChange={setFillOpacity}
              onCommitText={() => {
                if (editingTextLayerId) finishEditingText(editingTextLayerId);
                else commitOrDiscardDraft();
              }}
              onCancelText={() => {
                if (editingTextLayerId) cancelEditingText(editingTextLayerId);
                else discardDraft();
              }}
            />
          )}



          {/* Compact Floating Toast Notification */}
          {toastNotification && (
            <div
              role="status"
              aria-live="polite"
              data-testid="editor-toast"
              style={{
                position: 'fixed',
                bottom: 40,
                right: 20,
                zIndex: 9998,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                maxWidth: 340,
                padding: '8px 12px',
                borderRadius: 7,
                background: 'rgba(24, 24, 38, 0.94)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                color: '#f1f5f9',
                fontSize: 12,
                lineHeight: 1.35,
                pointerEvents: 'auto',
              }}
            >
              <AlertCircle size={14} style={{ color: '#fbbf24', flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{toastNotification.message}</span>
              <button
                type="button"
                onClick={() => setError('')}
                data-testid="toast-close-btn"
                aria-label="Dismiss notification"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0 2px',
                  fontSize: 12,
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>
          )}

          {/* -------------------------------------------------------------
              MAIN BODY: Left Tools Panel + Central Viewport + Right Workspace
              ------------------------------------------------------------- */}
          <div className={styles.editorMainArea} ref={editorMainAreaRef}>
            {/* 4. Left Vertical Tools Panel (Photoshop style) */}
            <LeftToolPanel
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
              onToolSelect={handleToolSelect}
              foregroundColor={foregroundColor}
              backgroundColor={backgroundColor}
              onForegroundColorChange={setForegroundColor}
              onBackgroundColorChange={setBackgroundColor}
              onSwapColors={handleSwapColors}
              hasImage={hasImage}
              onResetColors={handleResetColors}
              isAssetsOpen={isAssetsOpen}
              onToggleAssets={() => setIsAssetsOpen((prev) => !prev)}
            />

            {/* Central Canvas Viewport */}
            <div
              ref={viewportRef}
              data-testid="canvas-viewport"
              className={`${styles.canvasViewport} ${activeTab === 'erase' ? styles.viewportEraser : ''
                } ${isPanActive || activeTool === 'hand' || isSpaceHandActive ? (isPanning ? styles.viewportPanning : styles.viewportPan) : ''}`}
              onPointerDown={handleMouseDownViewport}
              onPointerMove={handleMouseMoveViewport}
              onPointerUp={handleMouseUpViewport}
              onPointerCancel={handleMouseUpViewport}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {/* Dragged Layer Visual Overlay Feedback */}
              {(isDraggingLayerOverCanvas || isDraggingAssetOverCanvas) && (
                <div className={styles.canvasLayerDropOverlay} data-testid="canvas-asset-drop-indicator">
                  <div className={styles.canvasLayerDropBadge}>
                    {isDraggingAssetOverCanvas ? 'Drop asset onto canvas' : 'Drop layer to transfer to canvas'}
                  </div>
                </div>
              )}

              {/* Pixel Coordinate Rulers with Draggable Guides (Toggleable via View Menu, Document Only) */}
              {hasImage && (showRulers || showGuides) && (
                <CanvasRulers
                  width={currentWidth || 1200}
                  height={currentHeight || 800}
                  zoom={hasImage ? zoom : 1}
                  pan={hasImage ? pan : { x: 0, y: 0 }}
                  guides={guides}
                  selectedGuideId={selectedGuideId}
                  showRulers={showRulers}
                  showGuides={showGuides}
                  onAddGuide={handleAddGuide}
                  onUpdateGuide={handleUpdateGuide}
                  onDeleteGuide={handleDeleteGuide}
                  onSelectGuide={setSelectedGuideId}
                  viewportRef={viewportRef}
                  stageRef={stageRef}
                  theme={editorTheme}
                />
              )}

              {/* Floating Shape Draw / Resize Dimension Label (Viewport-clamped, unscaled, unclipped) */}
              {(drawingShapePreview?.active || resizeDimensionHud?.active) && (() => {
                const activeHud = drawingShapePreview?.active ? drawingShapePreview : resizeDimensionHud;
                const vpEl = viewportRef.current;
                const vpRect = vpEl ? vpEl.getBoundingClientRect() : null;
                const badgeW = 128;
                const badgeH = 28;
                const margin = 8;
                let leftPos = 16;
                let topPos = 16;
                if (vpRect && activeHud.clientX !== undefined && activeHud.clientY !== undefined) {
                  const relX = activeHud.clientX - vpRect.left;
                  const relY = activeHud.clientY - vpRect.top;
                  leftPos = relX + 16;
                  topPos = relY + 20;
                  if (leftPos + badgeW > vpRect.width - margin) {
                    leftPos = relX - badgeW - 14;
                  }
                  if (topPos + badgeH > vpRect.height - margin) {
                    topPos = relY - badgeH - 14;
                  }
                  leftPos = Math.max(margin, Math.min(leftPos, Math.max(margin, vpRect.width - badgeW - margin)));
                  topPos = Math.max(margin, Math.min(topPos, Math.max(margin, vpRect.height - badgeH - margin)));
                }
                return (
                  <div
                    className={styles.shapeDimensionBadge}
                    data-shape-dimension-badge="true"
                    style={{ left: leftPos, top: topPos }}
                  >
                    {Math.round(activeHud.width)} × {Math.round(activeHud.height)} px
                    {activeHud.shiftKey
                      ? activeHud.shapeType === 'line' || activeHud.shapeType === 'arrow'
                        ? ' (45°)'
                        : ' (1:1)'
                      : ''}
                    {activeHud.altKey ? ' (Center)' : ''}
                  </div>
                );
              })()}

              {!hasImage ? (
                /* Empty Initial Start Screen: Create Blank Canvas or Open Image */
                <EditorStartScreen
                  onOpenFile={handleTriggerUpload}
                  onOpenImage={handleTriggerUpload}
                  onCreateBlankCanvas={handleCreateBlankCanvas}
                  onOpenTemplate={handleOpenEditableTemplate}
                  onLoadFiles={handleLoadFiles}
                  onImportPsdResult={handleImportPsdResult}
                  isDragOver={isDragOver}
                />
              ) : (
                /* Loaded State — Active Canvas Stage */
                <div
                  ref={stageRef}
                  data-canvas-stage="true"
                  className={`${styles.imageStage} ${activeTool === 'text' ? styles.stageTextTool : ''
                    } ${isShapeDrawingTool ? styles.stageShapeTool : ''} ${isPenTool ? styles.stagePenTool : ''}`}
                  style={{
                    width: displayWidth,
                    height: displayHeight,
                    minWidth: displayWidth,
                    minHeight: displayHeight,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    flexShrink: 0,
                    flexGrow: 0,
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    overflow: 'visible',
                    cursor: isPenTool
                      ? penCursor
                      : PENCIL_FAMILY_TOOLS.includes(activeTool)
                        ? PENCIL_DRAW_CURSOR
                        : ['brush', 'spot-healing', 'eraser', 'background-eraser'].includes(activeTool)
                          ? (selectedLayer && (
                            selectedLayer.locked ||
                            selectedLayer.hidden ||
                            (['text', 'shape', 'group'].includes(selectedLayer.type) &&
                              !(activeTool === 'eraser' && activeMaskLayerId === selectedLayer.id && selectedLayer.mask))
                          )
                            ? 'not-allowed'
                            : 'none')
                          : activeTool === 'magic-eraser'
                            ? (selectedLayer && (selectedLayer.locked || selectedLayer.hidden || ['text', 'shape', 'group'].includes(selectedLayer.type))
                              ? 'not-allowed'
                              : 'crosshair')
                            : activeTool === 'fill'
                              ? ((selectedLayer?.locked && selectedLayer.id !== 'background' && !selectedLayer.isBackground) ? 'not-allowed' : PAINT_BUCKET_CURSOR)
                              : activeTool === 'gradient'
                                ? GRADIENT_TOOL_CURSOR
                                : activeTool === 'smart-bg-remover'
                                  ? (smartBgStatus.active ? 'wait' : 'pointer')
                                  : activeTool === 'eyedropper' || activeTool === 'patch'
                                    ? (activeTool === 'patch' && patchState?.isDragging ? 'grabbing' : 'crosshair')
                                    : (isSelectionTool || isCropTool)
                                      ? 'crosshair'
                                      : (activeTool === 'text' || activeTool === 'text-vertical')
                                        ? 'text'
                                        : isMoveTool
                                          ? 'default'
                                          : undefined,
                  }}
                  onClick={handleStageClick}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  onPointerLeave={() => {
                    setCursorPos((p) => (p.visible ? { ...p, visible: false } : p));
                    setEyedropperPreview((p) => (p.visible ? { ...p, visible: false } : p));
                  }}
                  onContextMenu={(e) => handleCanvasContextMenu(e)}
                >
                  {/* =========================================================
                      LAYER 1: Document Viewport (Fixed Document Clipping Boundary)
                      ========================================================= */}
                  <div
                    className={styles.documentViewport}
                    data-testid="document-viewport"
                    data-document-viewport="true"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      overflow: 'hidden',
                      backgroundColor: (() => {
                        const bgObj = layers.find((l) => l && (l.id === 'background' || l.isBackground));
                        const hasVisibleBgLayer = Boolean(bgObj && !bgObj.hidden && bgObj.visible !== false);
                        if (!hasVisibleBgLayer || canvasBgOption === 'transparent') return undefined;
                        return canvasBgOption === 'white'
                          ? '#ffffff'
                          : canvasBgOption === 'black'
                            ? '#000000'
                            : canvasBgOption === 'custom' || canvasBgOption === 'color'
                              ? canvasCustomColor
                              : undefined;
                      })(),
                      backgroundImage: (() => {
                        const bgObj = layers.find((l) => l && (l.id === 'background' || l.isBackground));
                        const hasVisibleBgLayer = Boolean(bgObj && !bgObj.hidden && bgObj.visible !== false);
                        return hasVisibleBgLayer && canvasBgOption !== 'transparent' ? 'none' : undefined;
                      })(),
                      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                      pointerEvents: 'auto',
                    }}
                  >
                    {/* SVG ClipPaths and Style Gradients */}
                    <svg style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }} aria-hidden="true">
                      <defs>
                        {layers.map((l, idx) => {
                          const isLegacyClip = l.clippingMask && !l.textClipTargetId;
                          const baseShape =
                            isLegacyClip && idx > 0
                              ? layers.slice(0, idx).reverse().find((x) => !x.clippingMask)
                              : null;
                          const clipShape = isLegacyClip ? baseShape : l;
                          const clipTx = isLegacyClip && baseShape ? (baseShape.x || 0) - (l.x || 0) : (l.x || 0);
                          const clipTy = isLegacyClip && baseShape ? (baseShape.y || 0) - (l.y || 0) : (l.y || 0);
                          const clipScaleSuffix =
                            clipShape?.shapeType === 'custom-path' && clipShape.pathWidth > 0 && clipShape.pathHeight > 0
                              ? ` scale(${(clipShape.width || clipShape.pathWidth) / clipShape.pathWidth}, ${(clipShape.height || clipShape.pathHeight) / clipShape.pathHeight})`
                              : '';
                          return (
                            <g key={`styles-defs-${l.id}`}>
                              {clipShape && clipShape.type === 'shape' && (
                                <clipPath id={`clip-${l.id}`} clipPathUnits="userSpaceOnUse">
                                  {clipShape.shapeType === 'rect' && (
                                    <rect x={clipTx} y={clipTy} width={clipShape.width || 100} height={clipShape.height || 100} />
                                  )}
                                  {clipShape.shapeType === 'rounded-rect' && (
                                    <rect
                                      x={clipTx}
                                      y={clipTy}
                                      width={clipShape.width || 100}
                                      height={clipShape.height || 100}
                                      rx={clipShape.borderRadius || 16}
                                    />
                                  )}
                                  {clipShape.shapeType === 'circle' && (
                                    <circle
                                      cx={clipTx + (clipShape.width || 100) / 2}
                                      cy={clipTy + (clipShape.height || 100) / 2}
                                      r={Math.min(clipShape.width || 100, clipShape.height || 100) / 2}
                                    />
                                  )}
                                  {clipShape.shapeType === 'ellipse' && (
                                    <ellipse
                                      cx={clipTx + (clipShape.width || 100) / 2}
                                      cy={clipTy + (clipShape.height || 100) / 2}
                                      rx={(clipShape.width || 100) / 2}
                                      ry={(clipShape.height || 100) / 2}
                                    />
                                  )}
                                  {clipShape.shapeType === 'triangle' && (
                                    <polygon
                                      points={`${clipTx + (clipShape.width || 100) / 2},${clipTy} ${clipTx + (clipShape.width || 100)},${clipTy + (clipShape.height || 100)} ${clipTx},${clipTy + (clipShape.height || 100)}`}
                                    />
                                  )}
                                  {clipShape.shapeType === 'polygon' && (
                                    <path
                                      d={
                                        buildPolygonGeometry(
                                          clipShape.width || 100,
                                          clipShape.height || 100,
                                          clipShape.sides ?? clipShape.polygonSides ?? 6,
                                          clipShape.cornerRadius ?? 0,
                                          clipTx,
                                          clipTy
                                        ).pathData
                                      }
                                    />
                                  )}
                                  {clipShape.shapeType === 'star' && (
                                    <polygon
                                      points={
                                        buildStarGeometry(
                                          clipShape.width || 100,
                                          clipShape.height || 100,
                                          clipShape.starPoints ?? 5,
                                          clipShape.innerRadius ?? 45,
                                          clipShape.outerRadius ?? 100,
                                          clipTx,
                                          clipTy
                                        ).pointsAttr
                                      }
                                    />
                                  )}
                                  {clipShape.shapeType === 'custom-shape' && (
                                    <path
                                      d={scaleNormalizedSvgPath(
                                        clipShape.customPathTemplate || getCustomShapePreset(clipShape.customShapeId).pathTemplate,
                                        clipShape.width || 100,
                                        clipShape.height || 100,
                                        clipTx,
                                        clipTy
                                      )}
                                    />
                                  )}
                                  {clipShape.shapeType === 'custom-path' &&
                                    (clipShape.pathData || (Array.isArray(clipShape.points) && clipShape.points.length >= 2)) && (
                                      <path
                                        d={clipShape.pathData || generateSvgPath(clipShape.points, clipShape.closed !== false)}
                                        transform={`translate(${clipTx}, ${clipTy})${clipScaleSuffix}`}
                                      />
                                    )}
                                </clipPath>
                              )}
                              {l.styles?.gradientOverlay?.enabled && (
                                <linearGradient
                                  id={`grad-style-${l.id}`}
                                  gradientTransform={`rotate(${l.styles.gradientOverlay.angle ?? 90} 0.5 0.5)`}
                                >
                                  <stop offset="0%" stopColor={l.styles.gradientOverlay.color1 || '#ffffff'} />
                                  <stop offset="100%" stopColor={l.styles.gradientOverlay.color2 || '#ec4899'} />
                                </linearGradient>
                              )}
                            </g>
                          );
                        })}
                      </defs>
                    </svg>
                    <LayerStyleSvgDefs layers={layers} />

                    {/* =======================================================
                      Unified Layers Stack (Rendered in Natural Bottom-to-Top Order)
                      ======================================================= */}
                    {layers.map((layer, index) => {
                      if (isLayerEffectivelyHidden(layer, layers)) return null;
                      const isSelected = selectedLayerIds.includes(layer.id) || layer.id === selectedLayerId;
                      const isLegacyClip = Boolean(layer.clippingMask && !layer.textClipTargetId);
                      const baseClipLayer =
                        isLegacyClip && index > 0
                          ? layers.slice(0, index).reverse().find((l) => !l.clippingMask)
                          : null;
                      const textClipTarget = getTextClipTarget(layer, layers);
                      const isConsumedByTextClip = isTargetOfTextClip(layer, layers);

                      const effectiveFilter = hasSvgLayerEffects(layer.styles)
                        ? `url(#layer-fx-${layer.id})`
                        : undefined;

                      return (
                        <div
                          key={layer.id}
                          data-layer-id={layer.id}
                          data-layer-type={layer.type}
                          data-layer-selected={isSelected ? 'true' : 'false'}
                          className={`${styles.stageLayerWrapper} ${isSelected && isMoveTool ? styles.stageLayerSelected : ''} ${layer.locked ? styles.stageLayerLocked : ''}`}
                          style={{
                            left: layer.x ?? 0,
                            top: layer.y ?? 0,
                            width: layer.width ?? displayWidth,
                            height: layer.height ?? displayHeight,
                            transform:
                              activeTab === 'rotate' && layer.id === 'background'
                                ? `rotate(${rotateAngle}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`
                                : layer.rotation
                                  ? `rotate(${layer.rotation}deg)`
                                  : 'none',
                            opacity: (layer.opacity || 100) / 100,
                            mixBlendMode: layer.blendMode && layer.blendMode !== 'normal' ? layer.blendMode : undefined,
                            filter: effectiveFilter,
                            maskImage: layer.mask?.enabled && layer.mask.dataUrl ? `url(${layer.mask.dataUrl})` : undefined,
                            WebkitMaskImage: layer.mask?.enabled && layer.mask.dataUrl ? `url(${layer.mask.dataUrl})` : undefined,
                            maskSize: '100% 100%',
                            WebkitMaskSize: '100% 100%',
                            clipPath: isLegacyClip && baseClipLayer ? `url(#clip-${layer.id})` : undefined,
                            WebkitClipPath: isLegacyClip && baseClipLayer ? `url(#clip-${layer.id})` : undefined,
                            cursor: (activeTab === 'erase' || activeTool === 'eraser' || activeTool === 'background-eraser')
                              ? 'none'
                              : (activeTool === 'magic-eraser' || activeTool === 'fill' || activeTool === 'gradient')
                                ? 'crosshair'
                                : activeTool === 'smart-bg-remover'
                                  ? (smartBgStatus.active ? 'wait' : 'pointer')
                                  : isCropTool
                                    ? 'crosshair'
                                    : isPenTool
                                      ? penCursor
                                      : isSelectionTool
                                        ? 'crosshair'
                                        : layer.locked
                                          ? 'default'
                                          : 'move',
                            pointerEvents: (layer.locked || layer.type === 'group' || layer.isGroup || (layer.id === 'background' && layers.length > 1) || activeTab === 'erase' || ['brush', 'pencil', 'eraser', 'background-eraser', 'magic-eraser', 'smart-bg-remover', 'eyedropper', 'patch', 'spot-healing', 'fill', 'gradient'].includes(activeTool) || isCropTool || isPenTool || isSelectionTool) ? 'none' : 'auto',
                          }}
                          onClick={(e) => {
                            if (layer.locked || layer.type === 'group' || layer.isGroup || (layer.id === 'background' && layers.length > 1) || Date.now() - lastMarqueeDragEndTimeRef.current < 250) return;
                            if (isCropTool || isSpacePressedRef.current || isSpaceHandActive || activeTool === 'hand' || isPanning) return;
                            if (justCreatedTextIdRef.current) {
                              e.stopPropagation();
                              return;
                            }
                            if (TYPE_FAMILY_TOOLS.includes(activeTool)) {
                              if (layer.type === 'text' && activeTool !== 'text-mask-h') {
                                e.stopPropagation();
                                if (activeTextDraftRef.current) {
                                  commitOrDiscardDraft();
                                }
                                if (editingTextLayerId && editingTextLayerId !== layer.id) {
                                  finishEditingText(editingTextLayerId);
                                }
                                if (editingTextLayerId !== layer.id) {
                                  startEditingText(layer.id, e);
                                }
                              }
                              return;
                            }
                            if (activeTextDraftRef.current) {
                              commitOrDiscardDraft();
                            }
                            if (activeTransformMode) {
                              e.preventDefault();
                              handleCancelTransform();
                              return;
                            }
                            if (canvasContextMenu) {
                              e.preventDefault();
                              setCanvasContextMenu(null);
                              return;
                            }
                            if (editingTextLayerId) {
                              if (editingTextLayerId !== layer.id) {
                                finishEditingText(editingTextLayerId);
                              }
                              return;
                            }
                            e.stopPropagation();
                            if (e.ctrlKey || e.metaKey || e.shiftKey || justDraggedLayerRef.current) {
                              justDraggedLayerRef.current = false;
                              return;
                            }
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleSelectLayer(targetId, false, false);
                          }}
                          onDoubleClick={(e) => {
                            if (layer.type === 'text') {
                              e.stopPropagation();
                              if (activeTextDraftRef.current) {
                                commitOrDiscardDraft();
                              }
                              startEditingText(layer.id, e);
                            }
                          }}
                          onPointerDown={(e) => {
                            if (isCropTool || isPenTool || isSelectionTool) return;
                            if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                            if (isTextTool && layer.type !== 'text') return;
                            e.stopPropagation();
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleLayerPointerDown(e, targetId, 'move');
                          }}
                          onMouseDown={(e) => {
                            if (isCropTool || isPenTool || isSelectionTool) return;
                            if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                            if (isTextTool && layer.type !== 'text') return;
                            e.stopPropagation();
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleLayerPointerDown(e, targetId, 'move');
                          }}
                          onTouchStart={(e) => {
                            if (isCropTool || isPenTool || isSelectionTool) return;
                            if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive) return;
                            if (isTextTool && layer.type !== 'text') return;
                            e.stopPropagation();
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleLayerPointerDown(e, targetId, 'move');
                          }}
                        >
                          {/* Layer Visual Content (Strictly Clipped by Document Viewport) */}
                          <div
                            className={styles.layerVisualContent}
                            style={{
                              width: '100%',
                              height: '100%',
                              position: 'relative',
                              opacity: isConsumedByTextClip ? 0 : undefined,
                            }}
                          >
                            {/* Render Image or filled Blank Layer */}
                            {(layer.type === 'image' || (layer.type === 'blank' && layer.dataUrl)) && (
                              <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                                <img
                                  src={
                                    isPerspectiveCropTool && perspectivePreview?.dataUrl && perspectivePreview.targetLayerId === layer.id
                                      ? perspectivePreview.dataUrl
                                      : (layer.dataUrl || (layer.id === 'background' ? currentDataUrl : ''))
                                  }
                                  alt={layer.name || 'Layer'}
                                  draggable={false}
                                  style={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'fill',
                                    pointerEvents: 'none',
                                    display: 'block',
                                    userSelect: 'none',
                                  }}
                                />
                                {layer.styles?.colorOverlay?.enabled && (
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      backgroundColor: layer.styles.colorOverlay.color || '#873bfa',
                                      opacity: (layer.styles.colorOverlay.opacity ?? 80) / 100,
                                      mixBlendMode: layer.styles.colorOverlay.blendMode || 'normal',
                                      maskImage: `url(${layer.dataUrl || (layer.id === 'background' ? currentDataUrl : '')})`,
                                      WebkitMaskImage: `url(${layer.dataUrl || (layer.id === 'background' ? currentDataUrl : '')})`,
                                      maskSize: '100% 100%',
                                      WebkitMaskSize: '100% 100%',
                                      pointerEvents: 'none',
                                    }}
                                  />
                                )}
                                {layer.styles?.gradientOverlay?.enabled && (
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      background: `linear-gradient(${layer.styles.gradientOverlay.angle ?? 90}deg, ${layer.styles.gradientOverlay.color1 || '#873bfa'}, ${layer.styles.gradientOverlay.color2 || '#ec4899'})`,
                                      opacity: (layer.styles.gradientOverlay.opacity ?? 85) / 100,
                                      mixBlendMode: layer.styles.gradientOverlay.blendMode || 'normal',
                                      maskImage: `url(${layer.dataUrl || (layer.id === 'background' ? currentDataUrl : '')})`,
                                      WebkitMaskImage: `url(${layer.dataUrl || (layer.id === 'background' ? currentDataUrl : '')})`,
                                      maskSize: '100% 100%',
                                      WebkitMaskSize: '100% 100%',
                                      pointerEvents: 'none',
                                    }}
                                  />
                                )}
                              </div>
                            )}
                            {/* Render Shape */}
                            {layer.type === 'shape' && (() => {
                              const isImgFill = hasShapeImageFill(layer);
                              const effectiveShapeFill = isImgFill
                                ? 'none'
                                : layer.styles?.colorOverlay?.enabled
                                  ? layer.styles.colorOverlay.color
                                  : layer.styles?.gradientOverlay?.enabled
                                    ? `url(#grad-style-${layer.id})`
                                    : layer.fillColor === 'transparent' ? 'none' : layer.fillColor;
                              return (
                                <>
                                  {isImgFill && (
                                    <ShapeImageFillCanvas
                                      layer={layer}
                                      zoom={zoom}
                                      drawShapeOnCanvas={drawShapeOnCanvas}
                                    />
                                  )}
                                  <svg
                                    width="100%"
                                    height="100%"
                                    viewBox={`0 0 ${Math.max(1, layer.width || 1)} ${Math.max(1, layer.height || 1)}`}
                                    style={{ position: 'relative', overflow: 'visible', pointerEvents: 'none' }}
                                  >
                                    {renderVectorShapeSvg(layer, effectiveShapeFill)}
                                  </svg>
                                </>
                              );
                            })()}

                            {/* Render Text */}
                            {layer.type === 'text' && (() => {
                              if (textClipTarget && editingTextLayerId !== layer.id) {
                                return (
                                  <TextClippedLayerCanvas
                                    layer={layer}
                                    targetLayer={textClipTarget}
                                    currentDataUrl={currentDataUrl}
                                    drawTextOnCanvas={drawTextOnCanvas}
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      startEditingText(layer.id, e);
                                    }}
                                  />
                                );
                              }
                              const tMode = layer.textMode || (layer.orientation === 'vertical' ? 'vertical' : 'horizontal');
                              const hasWarp = Boolean(layer.warp?.style && layer.warp.style !== 'none');
                              const hasAdv = Boolean(
                                layer.allCaps ||
                                layer.smallCaps ||
                                layer.superscript ||
                                layer.subscript ||
                                layer.strikethrough ||
                                (layer.horizontalScale && layer.horizontalScale !== 100) ||
                                (layer.verticalScale && layer.verticalScale !== 100) ||
                                (layer.baselineShift && layer.baselineShift !== 0) ||
                                Boolean(layer.extrusion3D?.enabled)
                              );
                              if (tMode === 'vertical' || tMode === 'path' || tMode === 'shape' || hasWarp || hasAdv) {
                                return (
                                  <VectorTextRenderer
                                    layer={layer}
                                    allLayers={layers}
                                    isEditing={editingTextLayerId === layer.id}
                                    isSelected={selectedLayerId === layer.id || selectedLayerIds.includes(layer.id)}
                                    onStartEdit={(e) => startEditingText(layer.id, e)}
                                    onChangeText={(val) =>
                                      handleUpdateLayer(layer.id, {
                                        text: val,
                                        name: val.trim() ? val.slice(0, 30) : 'Text Layer',
                                      })
                                    }
                                    onFinishEdit={() => finishEditingText(layer.id)}
                                    onCancelEdit={() => cancelEditingText(layer.id)}
                                    canvasWidth={currentWidth}
                                    canvasHeight={currentHeight}
                                    inputLanguage={inputLanguage}
                                  />
                                );
                              }
                              if (hasRichTextFormatting(layer) || (editingTextLayerId === layer.id && inputLanguage === 'en')) {
                                return editingTextLayerId === layer.id ? (
                                  <RichTextEditable
                                    layer={layer}
                                    selectionRef={textSelectionRef}
                                    onSelectionChange={setTextSelection}
                                    onChangeText={(val) =>
                                      handleUpdateLayer(layer.id, {
                                        text: val,
                                        name: val.trim() ? val.slice(0, 30) : 'Text Layer',
                                      })
                                    }
                                    onFinishEdit={() => finishEditingText(layer.id)}
                                    onCancelEdit={() => cancelEditingText(layer.id)}
                                    editorRef={textEditorRef}
                                    className={styles.inlineEditTextarea}
                                  />
                                ) : (
                                  <RichTextDisplay
                                    layer={layer}
                                    className={styles.stageTextContent}
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      startEditingText(layer.id, e);
                                    }}
                                  />
                                );
                              }
                              return editingTextLayerId === layer.id ? (
                                <textarea
                                  ref={(el) => {
                                    textEditorRef.current = el;
                                  }}
                                  autoFocus
                                  data-text-editor="true"
                                  data-testid="inline-text-editor"
                                  dir={isRtlLanguage(inputLanguage) ? 'rtl' : 'ltr'}
                                  value={layer.text || ''}
                                  placeholder=""
                                  onChange={inlineTranslit.handleChangeWithTransliteration}
                                  onCompositionStart={inlineTranslit.handleCompositionStart}
                                  onCompositionEnd={inlineTranslit.handleCompositionEnd}
                                  onSelect={(e) => {
                                    const sel = { start: e.target.selectionStart ?? 0, end: e.target.selectionEnd ?? 0 };
                                    textSelectionRef.current = sel;
                                    setTextSelection(sel);
                                    inlineTranslit.handleSelectOrClickCaret(e);
                                  }}
                                  onKeyUp={(e) => {
                                    const sel = { start: e.target.selectionStart ?? 0, end: e.target.selectionEnd ?? 0 };
                                    textSelectionRef.current = sel;
                                    setTextSelection(sel);
                                  }}
                                  onMouseUp={(e) => {
                                    const sel = { start: e.target.selectionStart ?? 0, end: e.target.selectionEnd ?? 0 };
                                    textSelectionRef.current = sel;
                                    setTextSelection(sel);
                                  }}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const sel = { start: e.target.selectionStart ?? 0, end: e.target.selectionEnd ?? 0 };
                                    textSelectionRef.current = sel;
                                    setTextSelection(sel);
                                    inlineTranslit.handleSelectOrClickCaret(e);
                                  }}
                                  onBlur={(e) => {
                                    if (Date.now() - editingStartedAtRef.current < 300) {
                                      textEditorRef.current?.focus();
                                      return;
                                    }
                                    const rel = e.relatedTarget;
                                    if (
                                      rel &&
                                      (rel.closest('[data-testid="contextual-toolbar"]') ||
                                        rel.closest('[data-testid="properties-panel"]') ||
                                        rel.closest('[data-testid="dockable-panel-host"]') ||
                                        rel.closest('[data-panel-group="true"]') ||
                                        rel.closest('[data-panel-id]') ||
                                        rel.closest('[data-testid="font-settings-modal"]') ||
                                        rel.closest('[data-testid="text-styles-modal"]') ||
                                        rel.closest('[data-testid="transliteration-popup"]') ||
                                        rel.closest('[class*="contextualToolbar"]') ||
                                        rel.closest('[class*="propertiesPanel"]'))
                                    ) {
                                      return;
                                    }
                                    inlineTranslit.clearSuggestions();
                                    finishEditingText(layer.id);
                                  }}
                                  onKeyDown={(e) => {
                                    e.stopPropagation();
                                    if (inlineTranslit.handleKeyDownWithTransliteration(e)) {
                                      return;
                                    }
                                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                      e.preventDefault();
                                      e.nativeEvent?.stopImmediatePropagation?.();
                                      inlineTranslit.clearSuggestions();
                                      finishEditingText(layer.id);
                                      return;
                                    }
                                    if (e.key === 'Escape') {
                                      e.preventDefault();
                                      e.nativeEvent?.stopImmediatePropagation?.();
                                      inlineTranslit.clearSuggestions();
                                      cancelEditingText(layer.id);
                                      return;
                                    }
                                    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) {
                                      e.preventDefault();
                                      e.nativeEvent?.stopImmediatePropagation?.();
                                      e.currentTarget.select();
                                      return;
                                    }
                                  }}
                                  className={styles.inlineEditTextarea}
                                  style={{
                                    fontFamily: layer.fontFamily ? `"${layer.fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif` : 'sans-serif',
                                    fontSize: `${layer.fontSize}px`,
                                    fontWeight: layer.fontWeight,
                                    fontStyle: layer.fontStyle,
                                    color: layer.styles?.colorOverlay?.enabled ? layer.styles.colorOverlay.color : layer.color,
                                    textAlign: layer.align,
                                    backgroundColor:
                                      layer.bgColor && layer.bgColor !== 'transparent'
                                        ? layer.bgColor
                                        : 'transparent',
                                    letterSpacing: `${layer.letterSpacing || 0}px`,
                                    lineHeight: layer.lineHeight || 1.2,
                                    wordBreak: layer.autoWidth ? 'normal' : 'break-word',
                                    overflowWrap: layer.autoWidth ? 'normal' : 'break-word',
                                    whiteSpace: layer.autoWidth ? 'pre' : 'pre-wrap',
                                    width: '100%',
                                    height: '100%',
                                    overflow: 'hidden',
                                    boxSizing: 'border-box',
                                    outline: 'none',
                                    border: 'none',
                                    boxShadow: 'none',
                                    borderRadius: 0,
                                    padding: '2px',
                                    margin: 0,
                                    caretColor: layer.styles?.colorOverlay?.enabled ? layer.styles.colorOverlay.color : (layer.color || '#000000'),
                                  }}
                                />
                              ) : (
                                <div
                                  data-text-content="true"
                                  dir={hasRtlCharacters(layer.text) ? 'rtl' : 'ltr'}
                                  className={styles.stageTextContent}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    startEditingText(layer.id, e);
                                  }}
                                  style={{
                                    fontFamily: layer.fontFamily ? `"${layer.fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif` : 'sans-serif',
                                    fontSize: `${layer.fontSize}px`,
                                    fontWeight: layer.fontWeight,
                                    fontStyle: layer.fontStyle,
                                    color: layer.styles?.colorOverlay?.enabled ? layer.styles.colorOverlay.color : layer.color,
                                    textAlign: layer.align,
                                    backgroundColor:
                                      layer.bgColor && layer.bgColor !== 'transparent'
                                        ? layer.bgColor
                                        : 'transparent',
                                    WebkitTextStroke:
                                      layer.strokeWidth > 0
                                        ? `${layer.strokeWidth}px ${layer.strokeColor}`
                                        : 'none',
                                    textShadow:
                                      layer.shadowBlur > 0
                                        ? `${layer.shadowOffsetX}px ${layer.shadowOffsetY}px ${layer.shadowBlur}px ${layer.shadowColor}`
                                        : 'none',
                                    textDecoration: layer.underline ? 'underline' : 'none',
                                    letterSpacing: `${layer.letterSpacing || 0}px`,
                                    lineHeight: layer.lineHeight || 1.2,
                                    whiteSpace: layer.autoWidth ? 'pre' : 'pre-wrap',
                                    wordBreak: layer.autoWidth ? 'normal' : 'break-word',
                                    overflowWrap: layer.autoWidth ? 'normal' : 'break-word',
                                    userSelect: 'none',
                                    ...(layer.styles?.gradientOverlay?.enabled ? {
                                      background: `linear-gradient(${layer.styles.gradientOverlay.angle ?? 90}deg, ${layer.styles.gradientOverlay.color1 || '#ffffff'}, ${layer.styles.gradientOverlay.color2 || '#ec4899'})`,
                                      WebkitBackgroundClip: 'text',
                                      WebkitTextFillColor: 'transparent',
                                    } : {}),
                                  }}
                                >
                                  {layer.text || ''}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}

                    {/* Active Text Draft - Created on canvas click without polluting layers until text is typed */}
                    {activeTextDraft && (
                      <div
                        data-text-draft-container="true"
                        data-testid="text-draft-container"
                        style={{
                          position: 'absolute',
                          left: activeTextDraft.x ?? 0,
                          top: activeTextDraft.y ?? 0,
                          width: activeTextDraft.width ?? 200,
                          height: activeTextDraft.height ?? 40,
                          border: 'none',
                          borderRadius: 0,
                          boxShadow: 'none',
                          background: 'transparent',
                          zIndex: 60,
                          boxSizing: 'border-box',
                          padding: 0,
                          display: 'flex',
                        }}
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        {activeTextDraft.textMode === 'vertical' ||
                          activeTextDraft.textMode === 'path' ||
                          activeTextDraft.textMode === 'shape' ? (
                          <VectorTextRenderer
                            layer={activeTextDraft}
                            allLayers={layers}
                            isEditing={true}
                            isSelected={true}
                            onChangeText={(val) => handleUpdateDraftText(val)}
                            onFinishEdit={commitOrDiscardDraft}
                            onCancelEdit={discardDraft}
                            canvasWidth={currentWidth}
                            canvasHeight={currentHeight}
                            inputLanguage={inputLanguage}
                          />
                        ) : (
                          <textarea
                            ref={(el) => {
                              textEditorRef.current = el;
                            }}
                            autoFocus
                            data-text-editor="true"
                            data-testid="inline-text-editor"
                            data-text-draft-editor="true"
                            dir={isRtlLanguage(inputLanguage) ? 'rtl' : 'ltr'}
                            value={activeTextDraft.text || ''}
                            placeholder=""
                            onChange={inlineTranslit.handleChangeWithTransliteration}
                            onCompositionStart={inlineTranslit.handleCompositionStart}
                            onCompositionEnd={inlineTranslit.handleCompositionEnd}
                            onSelect={inlineTranslit.handleSelectOrClickCaret}
                            onClick={(e) => {
                              e.stopPropagation();
                              inlineTranslit.handleSelectOrClickCaret(e);
                            }}
                            onBlur={(e) => {
                              if (Date.now() - (activeTextDraftRef.current?.createdAt || 0) < 300) {
                                textEditorRef.current?.focus();
                                return;
                              }
                              const rel = e.relatedTarget;
                              if (
                                rel &&
                                (rel.closest('[data-testid="contextual-toolbar"]') ||
                                  rel.closest('[data-testid="properties-panel"]') ||
                                  rel.closest('[data-testid="font-settings-modal"]') ||
                                  rel.closest('[data-testid="text-styles-modal"]') ||
                                  rel.closest('[data-testid="transliteration-popup"]') ||
                                  rel.closest('[class*="contextualToolbar"]') ||
                                  rel.closest('[class*="propertiesPanel"]'))
                              ) {
                                return;
                              }
                              inlineTranslit.clearSuggestions();
                              commitOrDiscardDraft();
                            }}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (inlineTranslit.handleKeyDownWithTransliteration(e)) {
                                return;
                              }
                              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                e.preventDefault();
                                e.nativeEvent?.stopImmediatePropagation?.();
                                inlineTranslit.clearSuggestions();
                                commitOrDiscardDraft();
                                return;
                              }
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                e.nativeEvent?.stopImmediatePropagation?.();
                                inlineTranslit.clearSuggestions();
                                discardDraft();
                                return;
                              }
                              if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) {
                                e.preventDefault();
                                e.nativeEvent?.stopImmediatePropagation?.();
                                e.currentTarget.select();
                                return;
                              }
                            }}
                            className={styles.inlineEditTextarea}
                            style={{
                              width: '100%',
                              height: activeTextDraft.height ? `${activeTextDraft.height}px` : '100%',
                              minHeight: '100%',
                              fontFamily: activeTextDraft.fontFamily ? `"${activeTextDraft.fontFamily}", "Noto Sans Devanagari", "Noto Sans Gurmukhi", sans-serif` : 'sans-serif',
                              fontSize: `${activeTextDraft.fontSize}px`,
                              fontWeight: activeTextDraft.fontWeight,
                              fontStyle: activeTextDraft.fontStyle,
                              color: activeTextDraft.color || '#000000',
                              textAlign: activeTextDraft.align,
                              backgroundColor:
                                activeTextDraft.bgColor && activeTextDraft.bgColor !== 'transparent'
                                  ? activeTextDraft.bgColor
                                  : 'transparent',
                              letterSpacing: `${activeTextDraft.letterSpacing || 0}px`,
                              lineHeight: activeTextDraft.lineHeight || 1.2,
                              wordBreak: activeTextDraft.autoWidth ? 'normal' : 'break-word',
                              overflowWrap: activeTextDraft.autoWidth ? 'normal' : 'break-word',
                              whiteSpace: activeTextDraft.autoWidth ? 'pre' : 'pre-wrap',
                              overflow: 'hidden',
                              boxSizing: 'border-box',
                              outline: 'none',
                              border: activeTextDraft.isTypeMask
                                ? '1.5px dashed rgba(239, 68, 68, 0.9)'
                                : '1px dashed rgba(59, 130, 246, 0.85)',
                              boxShadow: 'none',
                              borderRadius: 0,
                              resize: 'none',
                              margin: 0,
                              padding: '2px',
                              caretColor: activeTextDraft.color || '#000000',
                            }}
                          />
                        )}
                      </div>
                    )}

                    {(editingTextLayerId || activeTextDraft) && (
                      <TransliterationPopup
                        suggestions={inlineTranslit.suggestions}
                        activeIndex={inlineTranslit.activeIndex}
                        anchorRect={inlineTranslit.anchorRect}
                        inputLanguage={inputLanguage}
                        onSelectSuggestion={(val) => inlineTranslit.commitSuggestion(val, false)}
                      />
                    )}

                    {/* Live Text Frame Dragging Preview */}
                    {textDragBox && (
                      <div
                        data-text-drag-box="true"
                        style={{
                          position: 'absolute',
                          left: textDragBox.x,
                          top: textDragBox.y,
                          width: textDragBox.width,
                          height: textDragBox.height,
                          border: '1px dashed rgba(59, 130, 246, 0.85)',
                          background: 'transparent',
                          pointerEvents: 'none',
                          zIndex: 50,
                          boxShadow: 'none',
                          borderRadius: 0,
                        }}
                      />
                    )}

                    {/* Interactive Shape Drawing Surface Overlay */}
                    {isShapeDrawingTool && (
                      <div
                        className={styles.shapeDrawingSurface}
                        data-shape-drawing-surface="true"
                        onPointerDown={handleShapeDrawStart}
                        onPointerMove={handleShapeDrawMove}
                        onPointerUp={handleShapeDrawEnd}
                        onPointerCancel={handleCancelShapeDraw}
                      />
                    )}

                    {/* Live Shape Dragging Preview */}
                    {drawingShapePreview?.active && (
                      <div
                        className={styles.shapePreviewContainer}
                        data-shape-preview="true"
                        style={{
                          position: 'absolute',
                          left: drawingShapePreview.left,
                          top: drawingShapePreview.top,
                          width: Math.max(1, drawingShapePreview.width),
                          height: Math.max(1, drawingShapePreview.height),
                          pointerEvents: 'none',
                          zIndex: 130,
                        }}
                      >
                        <svg
                          width="100%"
                          height="100%"
                          viewBox={`0 0 ${Math.max(1, drawingShapePreview.width)} ${Math.max(1, drawingShapePreview.height)}`}
                          style={{ overflow: 'visible' }}
                        >
                          {renderVectorShapeSvg(
                            drawingShapePreview,
                            drawingShapePreview.fillColor === 'transparent'
                              ? 'none'
                              : drawingShapePreview.fillColor
                          )}
                        </svg>

                        {/* Bounding Guide Box */}
                        <div className={styles.shapePreviewBoundingBox} />
                      </div>
                    )}
                  </div>

                  {/* =========================================================
                      LAYER 2: Editor Selection Overlay (Unclipped Selection Controls)
                      ========================================================= */}
                  <div
                    className={styles.selectionOverlay}
                    data-testid="selection-overlay"
                    data-selection-overlay="true"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      overflow: 'visible',
                      pointerEvents: 'none',
                      zIndex: 40,
                    }}
                  >
                    {/* 1. LAYER TRANSFORM CONTROLS: Selection Frame and 8 Transform Handles (Move Tool Only) */}
                    {!selectionTransformBox && isMoveTool && (() => {
                      const activeIds = selectedLayerIds.length > 0 ? selectedLayerIds : (selectedLayerId ? [selectedLayerId] : []);
                      const selectedObjs = layers.filter((l) => activeIds.includes(l.id));
                      const hasGroupSelected = selectedObjs.some((l) => l.type === 'group' || l.isGroup);
                      if (selectedObjs.length <= 1 && !hasGroupSelected) return null;

                      const expandedIds = new Set();
                      selectedObjs.forEach((l) => {
                        if (l.type === 'group' || l.isGroup) {
                          if (!l.locked && !isLayerEffectivelyHidden(l, layers)) {
                            getDescendantIds(l.id, layers).forEach((dId) => expandedIds.add(dId));
                          }
                        } else {
                          expandedIds.add(l.id);
                        }
                      });

                      const targetLayers = layers.filter(
                        (l) =>
                          expandedIds.has(l.id) &&
                          l.type !== 'group' &&
                          !l.isGroup &&
                          !l.locked &&
                          !isLayerEffectivelyHidden(l, layers)
                      );
                      if (targetLayers.length === 0) return null;

                      return (
                        <MultiTransformOverlay
                          layers={targetLayers}
                          zoom={zoom}
                          onUpdateLayers={(updatesMap, recordHistory = false) => {
                            layerPointerDownTimeRef.current = Date.now();
                            const nextLayers = layersRef.current.map((l) => {
                              if (updatesMap[l.id]) {
                                return { ...l, ...updatesMap[l.id] };
                              }
                              return l;
                            });
                            setLayers(nextLayers);
                            layersRef.current = nextLayers;
                            if (recordHistory) {
                              pushHistory(null, nextLayers, hasGroupSelected ? 'Transform Group' : 'Transform Multiple Layers');
                            }
                          }}
                          onCommitTransform={() => {
                            layerPointerDownTimeRef.current = Date.now();
                            pushHistory(null, layersRef.current, hasGroupSelected ? 'Transform Group' : 'Transform Multiple Layers');
                          }}
                          onModifierClick={(e) => {
                            if (!stageRef.current) return;
                            const rect = stageRef.current.getBoundingClientRect();
                            const effZoom = zoomRef.current || 1;
                            const cx = Math.round((e.clientX - rect.left) / effZoom);
                            const cy = Math.round((e.clientY - rect.top) / effZoom);
                            const hits = findHitLayersAtPoint(
                              cx,
                              cy,
                              layersRef.current,
                              selectedLayerIdRef.current,
                              selectedLayerIdsRef.current
                            );
                            if (hits.length > 0) {
                              const resolvedId = resolveSelectionTargetId(hits[0].id, layersRef.current, selectionModeRef.current);
                              handleSelectLayer(resolvedId, true, false);
                            }
                          }}
                          onSingleClick={(e) => {
                            if (!stageRef.current) return;
                            const rect = stageRef.current.getBoundingClientRect();
                            const effZoom = zoomRef.current || 1;
                            const cx = Math.round((e.clientX - rect.left) / effZoom);
                            const cy = Math.round((e.clientY - rect.top) / effZoom);
                            const hits = findHitLayersAtPoint(
                              cx,
                              cy,
                              layersRef.current,
                              selectedLayerIdRef.current,
                              selectedLayerIdsRef.current
                            );
                            if (hits.length > 0) {
                              const resolvedId = resolveSelectionTargetId(hits[0].id, layersRef.current, selectionModeRef.current);
                              handleSelectLayer(resolvedId, false, false);
                            } else {
                              handleSelectLayer(null);
                            }
                          }}
                        />
                      );
                    })()}

                    {!selectionTransformBox && isMoveTool && !activeTransformMode && selectedLayerIds.length <= 1 &&
                      layers
                        .filter(
                          (l) =>
                            (selectedLayerIds.length === 1 ? selectedLayerIds.includes(l.id) : l.id === selectedLayerId) &&
                            l.type !== 'group' &&
                            !l.isGroup &&
                            !l.locked &&
                            editingShapePathLayerId !== l.id &&
                            !isLayerEffectivelyHidden(l, layers)
                        )
                        .map((layer) => {
                          const isEditingThisText = editingTextLayerId === layer.id;
                          const tightBox =
                            layer.id === 'background'
                              ? {
                                left: layer.x ?? 0,
                                top: layer.y ?? 0,
                                width: layer.width ?? displayWidth,
                                height: layer.height ?? displayHeight,
                              }
                              : getLayerTightDisplayBox(layer, layerAlphaCache);
                          return (
                            <div
                              key={`transform-${layer.id}`}
                              data-testid={`transform-box-${layer.id}`}
                              data-transform-box="true"
                              className={styles.stageTransformBox}
                              style={{
                                position: 'absolute',
                                left: tightBox.left,
                                top: tightBox.top,
                                width: tightBox.width,
                                height: tightBox.height,
                                transform:
                                  activeTab === 'rotate' && layer.id === 'background'
                                    ? `rotate(${rotateAngle}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`
                                    : layer.rotation
                                      ? `rotate(${layer.rotation}deg)`
                                      : 'none',
                                transformOrigin: 'center center',
                                display: isEditingThisText ? 'none' : 'block',
                                pointerEvents: isEditingThisText || (layer.id === 'background' && layers.length > 1) ? 'none' : 'auto',
                                cursor: activeTab === 'erase' ? 'none' : 'move',
                              }}
                              onDoubleClick={(e) => {
                                if (layer.type === 'text') {
                                  e.stopPropagation();
                                  startEditingText(layer.id, e);
                                } else if (layer.type === 'shape') {
                                  e.stopPropagation();
                                  enterShapePathEditing(layer);
                                }
                              }}
                              onPointerDown={(e) => {
                                if (isEditingThisText) return;
                                if (e.target.closest('[data-handle-pos]') || e.target.closest('[data-rotation-handle]') || e.target.closest('[data-rotation-knob]')) {
                                  return;
                                }
                                if (stageRef.current) {
                                  const rect = stageRef.current.getBoundingClientRect();
                                  const effZoom = zoomRef.current || 1;
                                  const cx = Math.round((e.clientX - rect.left) / effZoom);
                                  const cy = Math.round((e.clientY - rect.top) / effZoom);
                                  const hitLayers = findHitLayersAtPoint(cx, cy, layersRef.current, selectedLayerId, selectedLayerIds);
                                  if (hitLayers.length > 0) {
                                    let targetHit = hitLayers[0];
                                    if (hitLayers.length > 1 && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
                                      const curIdx = hitLayers.findIndex((l) => l.id === layer.id);
                                      targetHit = curIdx >= 0 ? hitLayers[(curIdx + 1) % hitLayers.length] : hitLayers[1];
                                    }
                                    const resolvedTargetId = targetHit
                                      ? resolveSelectionTargetId(targetHit.id, layersRef.current, selectionModeRef.current)
                                      : null;
                                    if (resolvedTargetId && resolvedTargetId !== layer.id) {
                                      e.stopPropagation();
                                      handleLayerPointerDown(e, resolvedTargetId, 'move');
                                      return;
                                    }
                                  }
                                }
                                if (adjustingShapeImageId === layer.id && hasShapeImageFill(layer)) {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  const startX = e.clientX;
                                  const startY = e.clientY;
                                  const effZoom = zoomRef.current || 1;
                                  const baseFill = normalizeImageFill(layer.imageFill);
                                  const onMove = (mv) => {
                                    const dx = (mv.clientX - startX) / effZoom;
                                    const dy = (mv.clientY - startY) / effZoom;
                                    handleUpdateLayer(
                                      layer.id,
                                      {
                                        imageFill: {
                                          ...baseFill,
                                          offsetX: Math.round((baseFill.offsetX + dx) * 10) / 10,
                                          offsetY: Math.round((baseFill.offsetY + dy) * 10) / 10,
                                        },
                                      },
                                      false
                                    );
                                  };
                                  const onUp = () => {
                                    window.removeEventListener('pointermove', onMove);
                                    window.removeEventListener('pointerup', onUp);
                                    pushHistory(null, layersRef.current, 'Adjust Shape Image');
                                  };
                                  window.addEventListener('pointermove', onMove);
                                  window.addEventListener('pointerup', onUp);
                                  return;
                                }
                                handleLayerPointerDown(e, layer.id, 'move');
                              }}
                            >
                              {/* 8 Bounding & Resize Handles */}
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleNW}`}
                                data-handle-pos="nw"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-nw');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Top-Left"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleN}`}
                                data-handle-pos="n"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-n');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Top"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleNE}`}
                                data-handle-pos="ne"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-ne');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Top-Right"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleE}`}
                                data-handle-pos="e"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-e');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Adjust Box Width (Right)"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleSE}`}
                                data-handle-pos="se"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-se');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Bottom-Right"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleS}`}
                                data-handle-pos="s"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-s');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Bottom"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleSW}`}
                                data-handle-pos="sw"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-sw');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Resize Bottom-Left"
                              />
                              <div
                                className={`${styles.layerHandle} ${styles.layerHandleW}`}
                                data-handle-pos="w"
                                style={{ touchAction: 'none' }}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  handleLayerPointerDown(e, layer.id, 'resize-w');
                                }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                title="Adjust Box Width (Left)"
                              />

                              {/* Contextual 4-Corner Rotation Hover Zones */}
                              {[
                                { id: 'nw', cls: styles.layerRotateZoneNW },
                                { id: 'ne', cls: styles.layerRotateZoneNE },
                                { id: 'se', cls: styles.layerRotateZoneSE },
                                { id: 'sw', cls: styles.layerRotateZoneSW },
                              ].map((rz) => (
                                <div
                                  key={rz.id}
                                  className={`${styles.layerRotateZone} ${rz.cls}`}
                                  data-rotation-handle="true"
                                  data-testid={`layer-rotate-zone-${rz.id}`}
                                  style={{ touchAction: 'none' }}
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    handleLayerPointerDown(e, layer.id, 'rotate');
                                  }}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onTouchStart={(e) => e.stopPropagation()}
                                  title="Drag near corner to rotate (Hold Shift for 15° steps)"
                                />
                              ))}
                              {mobileShapeRotationState?.layerId === layer.id && (
                                <>
                                  <div
                                    className={styles.mobileRotateCenterDot}
                                    data-testid="mobile-shape-rotate-center"
                                    aria-hidden="true"
                                  />
                                  <div
                                    className={styles.rotationAngleTooltip}
                                    data-rotation-tooltip="true"
                                    data-testid="mobile-shape-rotate-angle-badge"
                                  >
                                    {(() => {
                                      const raw = (rotatingLayerId === layer.id ? rotatingAngle : layer.rotation) ?? 0;
                                      const norm = ((raw % 360) + 360) % 360;
                                      const signed = norm > 180 ? norm - 360 : norm;
                                      return `${Math.round(signed * 10) / 10}°`;
                                    })()}
                                  </div>
                                </>
                              )}
                              {rotatingLayerId === layer.id && mobileShapeRotationState?.layerId !== layer.id && (
                                <div className={styles.rotationAngleTooltip} data-rotation-tooltip="true">
                                  {rotatingAngle ?? layer.rotation ?? 0}°
                                </div>
                              )}
                            </div>
                          );
                        })}

                    {/* 2. TEXT TOOL: Dedicated Text Frame & Width Handles (Text Tool Only, for Selected Text Layer) */}
                    {(isTextTool || editingTextLayerId) &&
                      layers
                        .filter(
                          (l) =>
                            l.type === 'text' &&
                            (selectedLayerIds.includes(l.id) || l.id === selectedLayerId || editingTextLayerId === l.id) &&
                            !l.locked &&
                            !l.hidden
                        )
                        .map((layer) => (
                          <div
                            key={`text-frame-${layer.id}`}
                            data-testid={`text-frame-box-${layer.id}`}
                            data-text-frame="true"
                            className={styles.stageTextFrameBox}
                            style={{
                              position: 'absolute',
                              left: layer.x ?? 0,
                              top: layer.y ?? 0,
                              width: layer.width ?? displayWidth,
                              height: layer.height ?? displayHeight,
                              transform: layer.rotation ? `rotate(${layer.rotation}deg)` : 'none',
                              transformOrigin: 'center center',
                              pointerEvents: (activeTool === 'text-mask-h' || editingTextLayerId === layer.id) ? 'none' : 'auto',
                              cursor: activeTool === 'text-mask-h' ? 'crosshair' : 'text',
                            }}
                            onMouseDown={(e) => {
                              if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
                                handleMouseDownViewport(e);
                                return;
                              }
                              e.stopPropagation();
                            }}
                            onPointerDown={(e) => {
                              if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
                                handleMouseDownViewport(e);
                                return;
                              }
                              e.stopPropagation();
                            }}
                            onClick={(e) => {
                              if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                              if (e.target.closest('[data-handle-pos]')) {
                                e.stopPropagation();
                                return;
                              }
                              if (TYPE_FAMILY_TOOLS.includes(activeTool) && activeTool !== 'text-mask-h') {
                                e.stopPropagation();
                                startEditingText(layer.id, e);
                              }
                            }}
                            onDoubleClick={(e) => {
                              if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                              e.stopPropagation();
                              startEditingText(layer.id, e);
                            }}
                          >
                            <div
                              className={`${styles.layerHandle} ${styles.layerHandleW}`}
                              data-handle-pos="w"
                              onMouseDown={(e) => handleLayerPointerDown(e, layer.id, 'resize-w')}
                              onTouchStart={(e) => handleLayerPointerDown(e, layer.id, 'resize-w')}
                              title="Adjust Text Box Width (Left)"
                            />
                            <div
                              className={`${styles.layerHandle} ${styles.layerHandleE}`}
                              data-handle-pos="e"
                              onMouseDown={(e) => handleLayerPointerDown(e, layer.id, 'resize-e')}
                              onTouchStart={(e) => handleLayerPointerDown(e, layer.id, 'resize-e')}
                              title="Adjust Text Box Width (Right)"
                            />
                          </div>
                        ))}

                    {/* 3. CROP TOOL: Interactive Crop Overlay (Activated strictly in Crop Tool) */}
                    {isCropTool && cropBox.width > 0 && cropBox.height > 0 && (
                      <div
                        data-crop-overlay="true"
                        className={styles.cropOverlay}
                        style={{
                          left: cropBox.x,
                          top: cropBox.y,
                          width: cropBox.width,
                          height: cropBox.height,
                          transform: cropAngle ? `rotate(${cropAngle}deg)` : 'none',
                          transformOrigin: 'center center',
                          cursor: cropStraightenActive ? 'crosshair' : 'move',
                          pointerEvents: 'auto',
                          touchAction: 'none',
                        }}
                        onMouseDown={(e) => handleCropMouseDown('move', e)}
                        onTouchStart={(e) => handleCropMouseDown('move', e)}
                      >
                        {cropOverlayMode === 'thirds' && (
                          <>
                            <div className={styles.gridLineH1} />
                            <div className={styles.gridLineH2} />
                            <div className={styles.gridLineV1} />
                            <div className={styles.gridLineV2} />
                          </>
                        )}
                        {cropOverlayMode === 'grid' && (
                          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                            {[20, 40, 60, 80].map((pos) => (
                              <g key={pos}>
                                <line x1="0" y1={pos} x2="100" y2={pos} stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
                                <line x1={pos} y1="0" x2={pos} y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
                              </g>
                            ))}
                          </svg>
                        )}
                        {cropOverlayMode === 'diagonal' && (
                          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                            <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />
                            <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(255,255,255,0.55)" strokeWidth="0.5" />
                          </svg>
                        )}
                        <div
                          data-crop-handle="true"
                          data-crop-handle-pos="rotate"
                          title="Drag to rotate crop"
                          style={{
                            position: 'absolute', top: -28, left: '50%', transform: 'translateX(-50%)',
                            width: 18, height: 18, borderRadius: '50%', background: '#ffffff',
                            border: '2px solid #7c3aed', boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
                            cursor: 'grab', display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'none',
                          }}
                          onMouseDown={(e) => handleCropMouseDown('rotate', e)}
                          onTouchStart={(e) => handleCropMouseDown('rotate', e)}
                        >
                          <RotateCw size={10} color="#7c3aed" />
                        </div>
                        <div data-crop-badge="true" className={styles.cropDimensionsBadge}>
                          {Math.round(cropBox.width)} × {Math.round(cropBox.height)} px
                          {Math.abs(cropAngle) >= 0.1 ? ` · ${cropAngle}°` : ''}
                        </div>
                        <div data-crop-handle="true" data-crop-handle-pos="nw" className={`${styles.cropHandle} ${styles.handleNW}`} onMouseDown={(e) => handleCropMouseDown('nw', e)} onTouchStart={(e) => handleCropMouseDown('nw', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="ne" className={`${styles.cropHandle} ${styles.handleNE}`} onMouseDown={(e) => handleCropMouseDown('ne', e)} onTouchStart={(e) => handleCropMouseDown('ne', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="se" className={`${styles.cropHandle} ${styles.handleSE}`} onMouseDown={(e) => handleCropMouseDown('se', e)} onTouchStart={(e) => handleCropMouseDown('se', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="sw" className={`${styles.cropHandle} ${styles.handleSW}`} onMouseDown={(e) => handleCropMouseDown('sw', e)} onTouchStart={(e) => handleCropMouseDown('sw', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="n" className={`${styles.edgeHandle} ${styles.edgeN}`} onMouseDown={(e) => handleCropMouseDown('n', e)} onTouchStart={(e) => handleCropMouseDown('n', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="s" className={`${styles.edgeHandle} ${styles.edgeS}`} onMouseDown={(e) => handleCropMouseDown('s', e)} onTouchStart={(e) => handleCropMouseDown('s', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="w" className={`${styles.edgeHandle} ${styles.edgeW}`} onMouseDown={(e) => handleCropMouseDown('w', e)} onTouchStart={(e) => handleCropMouseDown('w', e)} />
                        <div data-crop-handle="true" data-crop-handle-pos="e" className={`${styles.edgeHandle} ${styles.edgeE}`} onMouseDown={(e) => handleCropMouseDown('e', e)} onTouchStart={(e) => handleCropMouseDown('e', e)} />
                      </div>
                    )}
                    {isCropTool && straightenLine && (
                      <svg width={currentWidth} height={currentHeight} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 95 }}>
                        <line x1={straightenLine.x1} y1={straightenLine.y1} x2={straightenLine.x2} y2={straightenLine.y2} stroke="#38bdf8" strokeWidth={2 / Math.max(0.25, zoom)} strokeDasharray="4 3" />
                      </svg>
                    )}
                    {isPerspectiveCropTool && perspectivePoints && perspectivePoints.length === 4 && (
                      <div data-testid="perspective-crop-overlay" style={{ position: 'absolute', inset: 0, pointerEvents: 'auto', zIndex: 95, touchAction: 'none' }}>
                        <svg width={currentWidth} height={currentHeight} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}>
                          <polygon points={perspectivePoints.map((pt) => `${pt.x},${pt.y}`).join(' ')} fill="rgba(56, 189, 248, 0.08)" stroke="#38bdf8" strokeWidth={2 / Math.max(0.25, zoom)} />
                          {perspectiveShowGrid && [0.25, 0.5, 0.75].map((t) => {
                            const [tl, tr, br, bl] = perspectivePoints;
                            return (
                              <g key={t}>
                                <line x1={tl.x + (tr.x - tl.x) * t} y1={tl.y + (tr.y - tl.y) * t} x2={bl.x + (br.x - bl.x) * t} y2={bl.y + (br.y - bl.y) * t} stroke="rgba(56, 189, 248, 0.55)" strokeWidth={1 / Math.max(0.25, zoom)} />
                                <line x1={tl.x + (bl.x - tl.x) * t} y1={tl.y + (bl.y - tl.y) * t} x2={tr.x + (br.x - tr.x) * t} y2={tr.y + (br.y - tr.y) * t} stroke="rgba(56, 189, 248, 0.55)" strokeWidth={1 / Math.max(0.25, zoom)} />
                              </g>
                            );
                          })}
                        </svg>
                        {perspectivePoints.map((pt, idx) => (
                          <div key={idx} data-testid={`perspective-corner-${idx}`} style={{ position: 'absolute', left: pt.x, top: pt.y, width: 14 / Math.max(0.4, zoom), height: 14 / Math.max(0.4, zoom), minWidth: 12, minHeight: 12, transform: 'translate(-50%, -50%)', background: '#ffffff', border: '2px solid #0284c7', borderRadius: 2, boxShadow: '0 1px 5px rgba(0,0,0,0.45)', cursor: 'grab', touchAction: 'none' }} onMouseDown={(e) => handlePerspectiveCornerMouseDown(idx, e)} onTouchStart={(e) => handlePerspectiveCornerMouseDown(idx, e)} />
                        ))}
                      </div>
                    )}

                    {/* 5. MOVE TOOL: Canvas Selection Marquee Box (Empty stage drag) */}
                    {isMoveTool && canvasMarquee && canvasMarquee.active && (
                      <div
                        className={styles.canvasMarqueeBox}
                        style={{
                          left: Math.min(canvasMarquee.startX, canvasMarquee.currentX),
                          top: Math.min(canvasMarquee.startY, canvasMarquee.currentY),
                          width: Math.abs(canvasMarquee.currentX - canvasMarquee.startX),
                          height: Math.abs(canvasMarquee.currentY - canvasMarquee.startY),
                        }}
                      />
                    )}

                    {/* 6. SELECTION TOOLS: Isolated 60 FPS Marching Ants Overlay */}
                    <SelectionOverlay
                      ref={selectionOverlayRef}
                      activeSelection={activeSelection}
                      zoom={zoom}
                      docWidth={currentWidth}
                      docHeight={currentHeight}
                      isCropTool={isCropTool}
                      styles={styles}
                    />
                    <SelectionActionsBar
                      activeSelection={activeSelection}
                      zoom={zoom}
                      docWidth={currentWidth}
                      docHeight={currentHeight}
                      isCropTool={isCropTool}
                      isTransformingSelection={Boolean(selectionTransformBox)}
                      hasClipboardContent={hasClipboardContent}
                      showStandalonePaste={showStandalonePaste}
                      onErase={handleDeleteSelectedPixels}
                      onCut={handleCutLayers}
                      onCopy={handleCopyLayers}
                      onPaste={handlePasteLayers}
                      onDeselect={handleDeselect}
                    />
                    {selectionTransformBox && (
                      <TransformOverlay
                        layer={selectionTransformBox}
                        zoom={zoom}
                        activeTransformMode="free"
                        onUpdateLayer={handleUpdateSelectionTransform}
                        onCommitTransform={handleCommitSelectionTransform}
                        onCancelTransform={handleCancelSelectionTransform}
                      />
                    )}

                    {/* Live Freehand Pencil Stroke Preview */}
                    {PENCIL_FAMILY_TOOLS.includes(activeTool) && pencilLivePreview?.d && (() => {
                      const previewStrokeType =
                        activeTool === 'pencil-solid-line'
                          ? 'solid'
                          : activeTool === 'pencil-dotted-line'
                            ? 'dotted'
                            : activeTool === 'pencil-dashed-line'
                              ? 'dashed'
                              : pencilStrokeType;
                      const liveCfg = resolveStrokeConfig({
                        strokeWidth: pencilSize,
                        strokeColor: pencilColor,
                        strokeOpacity: pencilOpacity,
                        strokeType: previewStrokeType,
                        strokeDashLength: pencilDashConfig.strokeDashLength,
                        strokeGapLength: pencilDashConfig.strokeGapLength,
                        strokeCustomDash: pencilDashConfig.strokeCustomDash,
                        strokeLinecap: 'round',
                        strokeLinejoin: 'round',
                      });
                      return (
                        <svg
                          data-testid="pencil-live-preview"
                          width={currentWidth}
                          height={currentHeight}
                          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible', zIndex: 45 }}
                        >
                          <path
                            d={pencilLivePreview.d}
                            fill="none"
                            stroke={liveCfg.color}
                            strokeWidth={liveCfg.width}
                            strokeOpacity={liveCfg.opacity}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray={liveCfg.dashArray ? liveCfg.dashArray.join(' ') : undefined}
                            strokeDashoffset={liveCfg.dashOffset}
                          />
                        </svg>
                      );
                    })()}

                    {/* High-Fidelity Vector Path Canvas Overlay (Photoshop-style Pen & Node Editing) */}
                    {(VECTOR_PATH_TOOLS.includes(activeTool) || Boolean(penPath?.points?.length) || Boolean(editingShapePathLayerId && selectedLayer?.id === editingShapePathLayerId) || (PENCIL_FAMILY_TOOLS.includes(activeTool) && !pencilLivePreview && selectedLayer?.shapeType === 'custom-path')) && (
                      <VectorPathOverlay
                        isPathEditing={Boolean(editingShapePathLayerId && selectedLayer?.id === editingShapePathLayerId)}
                        activeTool={activeTool}
                        onSelectTool={setActiveTool}
                        penPath={penPath}
                        penHoverMode={penHoverMode}
                        penCursorPos={penCursorPos}
                        selectedLayer={selectedLayer}
                        selectedNodeIndex={selectedVectorNodeIndex}
                        onSelectNode={setSelectedVectorNodeIndex}
                        onConvertNodeType={handleConvertNodeType}
                        onDeleteNode={handleDeleteVectorNode}
                        onClosePath={handleClosePenPath}
                        zoom={zoom}
                        canvasWidth={currentWidth}
                        canvasHeight={currentHeight}
                        onAnchorPointerDown={(idx, e) => {
                          setAnchorContextMenu(null);
                          setSelectedVectorNodeIndex(idx);
                          if (penPathRef.current?.points?.length >= 3 && idx === 0) {
                            handleClosePenPath();
                            return;
                          }
                          if (activeTool === 'delete-anchor-point') {
                            handleDeleteVectorNode(idx);
                            return;
                          }
                          const curShape = selectedLayer?.type === 'shape' ? selectedLayer : null;
                          if (curShape) {
                            const pts = curShape.points || [];
                            penDragRef.current = {
                              type: 'move-vector-node',
                              pointIndex: idx,
                              startX: penCursorPos?.x || 0,
                              startY: penCursorPos?.y || 0,
                              anchorOrigX: pts[idx]?.x || 0,
                              anchorOrigY: pts[idx]?.y || 0,
                              active: true,
                            };
                          }
                        }}
                        onAnchorDoubleClick={(idx) => {
                          setAnchorContextMenu(null);
                          handleDeleteVectorNode(idx);
                        }}
                        onAnchorContextMenu={(idx, e) => {
                          setSelectedVectorNodeIndex(idx);
                          setAnchorContextMenu({
                            x: e.clientX,
                            y: e.clientY,
                            nodeIndex: idx,
                          });
                        }}
                        onHandlePointerDown={(idx, handleName, e) => {
                          const curShape = selectedLayer?.type === 'shape' ? selectedLayer : null;
                          penDragRef.current = {
                            type: 'drag-handle',
                            pointIndex: idx,
                            handleName,
                            breakSymmetry: Boolean(curShape?.points?.[idx]?.handlesBroken || e?.altKey),
                            active: true,
                          };
                        }}
                        onShapeBodyPointerDown={(e) => {
                          const curShape = selectedLayer?.type === 'shape' ? selectedLayer : null;
                          if (curShape) {
                            penDragRef.current = {
                              type: 'move-shape-body',
                              startX: penCursorPos?.x || 0,
                              startY: penCursorPos?.y || 0,
                              origShapeX: curShape.x || 0,
                              origShapeY: curShape.y || 0,
                              active: true,
                            };
                          }
                        }}
                        hoveredSegment={hoveredSegment}
                        isDrawingFreehand={Boolean(pencilLivePreview)}
                      />
                    )}

                    {/* Spot Healing Brush Stroke Preview */}
                    {activeTool === 'spot-healing' && spotHealPreview?.points?.length > 0 && (
                      <svg
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          pointerEvents: 'none',
                          overflow: 'visible',
                        }}
                      >
                        <polyline
                          points={spotHealPreview.points.map((p) => `${p.x},${p.y}`).join(' ')}
                          fill="none"
                          stroke="rgba(239, 68, 68, 0.45)"
                          strokeWidth={spotHealPreview.size || 24}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}

                    {/* Gradient Live Drag Preview */}
                    {activeTool === 'gradient' && gradientDragLine && (
                      <GradientLivePreview
                        width={currentWidth}
                        height={currentHeight}
                        dragLine={gradientDragLine}
                        gradState={gradientToolState}
                        fgColor={foregroundColor}
                        bgColor={backgroundColor}
                        activeSelection={activeSelection}
                        zoom={zoom}
                      />
                    )}

                    {/* Patch Tool Preview Overlay */}
                    {activeTool === 'patch' && patchState?.selection && (
                      <svg
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          pointerEvents: 'none',
                          overflow: 'visible',
                        }}
                      >
                        {patchState.selection.points?.length >= 2 && (
                          <polygon
                            points={patchState.selection.points
                              .map(
                                (p) =>
                                  `${p.x + (patchState.sourceOffset?.x || 0)},${p.y + (patchState.sourceOffset?.y || 0)}`
                              )
                              .join(' ')}
                            fill="rgba(59, 130, 246, 0.12)"
                            stroke="#ffffff"
                            strokeWidth={1.5 / (zoom || 1)}
                            strokeDasharray={`${4 / (zoom || 1)} ${3 / (zoom || 1)}`}
                          />
                        )}
                      </svg>
                    )}
                  </div>
                </div>
              )}

              {/* Floating Circular Brush / Pencil / Color Replacement / Spot Healing / Eraser / Background Eraser Cursor */}
              {(activeTool === 'brush' ||
                activeTool === 'spot-healing' ||
                activeTool === 'eraser' ||
                activeTool === 'background-eraser') &&
                cursorPos.visible && (() => {
                  const cursorDiameter =
                    (activeTool === 'pencil'
                      ? pencilSize
                      : activeTool === 'spot-healing'
                        ? spotHealSize
                        : activeTool === 'eraser'
                          ? eraserSize
                          : activeTool === 'background-eraser'
                            ? bgEraserSize
                            : brushSize) * zoom;
                  return (
                    <div
                      className={styles.eraserCursorRing}
                      data-testid="brush-cursor-ring"
                      style={{
                        left: cursorPos.x,
                        top: cursorPos.y,
                        width: cursorDiameter,
                        height: cursorDiameter,
                      }}
                    >
                      {activeTool === 'background-eraser' && (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 12 12"
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: '50%',
                            transform: 'translate(-50%, -50%)',
                            pointerEvents: 'none',
                            filter: 'drop-shadow(0 0 1px rgba(0, 0, 0, 0.85))',
                          }}
                        >
                          <line x1="6" y1="1" x2="6" y2="11" stroke="#ffffff" strokeWidth="1.25" />
                          <line x1="1" y1="6" x2="11" y2="6" stroke="#ffffff" strokeWidth="1.25" />
                        </svg>
                      )}
                    </div>
                  );
                })()}

              {/* Smart Background Remover Lightweight Non-Blocking Progress Pill */}
              {smartBgStatus.active && (
                <div
                  data-testid="smart-bg-progress"
                  role="status"
                  aria-live="polite"
                  style={{
                    position: 'fixed',
                    top: '116px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.94)',
                    border: '1px solid rgba(139, 92, 246, 0.55)',
                    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
                    color: '#f8fafc',
                    fontSize: '12px',
                    zIndex: 1400,
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <SmartBgRemoveIcon size={16} style={{ color: '#a78bfa', flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '215px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span style={{ fontWeight: 600 }}>{smartBgStatus.message || 'Removing background...'}</span>
                      <span style={{ color: '#c4b5fd', fontVariantNumeric: 'tabular-nums' }}>
                        {smartBgStatus.progress}%
                      </span>
                    </div>
                    <div
                      style={{
                        height: '4px',
                        width: '100%',
                        borderRadius: '999px',
                        background: 'rgba(148, 163, 184, 0.25)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.max(5, Math.min(100, smartBgStatus.progress))}%`,
                          background: 'linear-gradient(90deg, #7c3aed, #a855f7)',
                          transition: 'width 180ms ease',
                        }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelSmartBgRemove}
                    data-testid="smart-bg-cancel-btn"
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                      color: '#e2e8f0',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '11px',
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Floating Eyedropper Color Preview Swatch */}
              {activeTool === 'eyedropper' && eyedropperPreview.visible && (
                <div
                  style={{
                    position: 'fixed',
                    left: eyedropperPreview.x + 16,
                    top: eyedropperPreview.y - 26,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 7px',
                    borderRadius: '6px',
                    background: 'rgba(30, 30, 30, 0.9)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    pointerEvents: 'none',
                    zIndex: 1500,
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                  }}
                  data-testid="eyedropper-cursor-preview"
                >
                  <span
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '3px',
                      backgroundColor: eyedropperPreview.color,
                      border: '1px solid rgba(255, 255, 255, 0.5)',
                    }}
                  />
                  <span>{eyedropperPreview.color}</span>
                </div>
              )}

            </div>

            {/* Right Workspace (Docked Tabbed Panels: Properties, Layers, History) */}
            <RightWorkspace
              hasImage={hasImage}
              currentWidth={currentWidth}
              currentHeight={currentHeight}
              zoom={zoom}
              layers={layers}
              selectedLayer={selectedLayer}
              selectedLayerId={selectedLayerId}
              selectedLayerIds={selectedLayerIds}
              onSelectLayers={handleSelectLayers}
              onSelectLayer={handleSelectLayer}
              onUpdateLayer={handleUpdateLayer}
              adjustingShapeImageId={adjustingShapeImageId}
              onToggleAdjustShapeImage={setAdjustingShapeImageId}
              activeMaskLayerId={activeMaskLayerId}
              onSelectMaskTarget={handleSelectMaskTarget}
              onAddBlankLayer={handleAddBlankLayer}
              onAddBlankLayerAbove={handleAddBlankLayerAbove}
              onAddBlankLayerBelow={handleAddBlankLayerBelow}
              onAddGroup={handleAddGroup}
              onGroupSelected={handleGroupSelectedLayers}
              onUngroup={handleUngroupSelected}
              onToggleGroupExpand={handleToggleGroupExpand}
              onExpandAllGroups={handleExpandAllGroups}
              onCollapseAllGroups={handleCollapseAllGroups}
              onDuplicateLayer={handleDuplicateLayer}
              onDuplicateLayers={handleDuplicateSelectedLayers}
              onDeleteLayer={handleDeleteLayer}
              onDeleteLayers={handleDeleteSelectedLayers}
              onMoveLayer={handleMoveLayer}
              onBringToFront={handleBringToFront}
              onSendToBack={handleSendToBack}
              onToggleLock={handleToggleLockLayer}
              onToggleHide={handleToggleHideLayer}
              onRenameLayer={handleRenameLayer}
              onReorderLayers={handleReorderLayers}
              onOpenBlendingOptions={handleOpenBlendingOptions}
              onToggleClippingMask={handleToggleClippingMask}
              onAddLayerMask={handleAddLayerMask}
              onDeleteLayerMask={handleDeleteLayerMask}
              onMergeLayers={handleMergeLayers}
              onFreeTransform={(layer) => {
                if (layer?.id && layer.id !== selectedLayerId) {
                  handleSelectLayer(layer.id);
                }
                handleStartTransform('free');
              }}
              activeTransformMode={activeTransformMode}
              onCommitTransform={() => handleCommitTransform(true)}
              onCancelTransform={handleCancelTransform}
              onRasterizeLayer={handleRasterizeLayer}
              onConvertToSmartObject={handleConvertToSmartObject}
              history={history}
              historyIndex={historyIndex}
              onJumpToHistory={handleJumpToHistory}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onResetOriginal={handleResetToOriginal}
              canReset={canReset}
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
              shapeToolOptions={shapeToolOptions}
              onUpdateShapeToolOptions={(patch) =>
                setShapeToolOptions((prev) => ({ ...prev, ...patch }))
              }
              onAddShape={handleAddShape}
              foregroundColor={foregroundColor}
              onForegroundColorChange={setForegroundColor}
              backgroundColor={backgroundColor}
              onBackgroundColorChange={setBackgroundColor}
              lockAspectRatio={lockAspectRatio}
              onToggleLockAspect={() => setLockAspectRatio((p) => !p)}
              onScalePreset={handleScalePreset}
              resizeWidth={resizeWidth}
              resizeHeight={resizeHeight}
              onResizeWidthChange={handleResizeWidthChange}
              onResizeHeightChange={handleResizeHeightChange}
              onApplyResize={handleApplyResize}
              onOpenResizeModal={() => setShowImageResizeModal(true)}
              cropPreset={cropPreset}
              onSelectCropPreset={handleSelectCropPreset}
              cropBox={cropBox}
              onCropBoxChange={setCropBox}
              cropAngle={cropAngle}
              onCropAngleChange={setCropAngle}
              cropOverlayMode={cropOverlayMode}
              onCropOverlayModeChange={setCropOverlayMode}
              cropDeletePixels={cropDeletePixels}
              onCropDeletePixelsChange={setCropDeletePixels}
              cropResolution={cropResolution}
              onCropResolutionChange={setCropResolution}
              cropStraightenActive={cropStraightenActive}
              onToggleCropStraighten={() => setCropStraightenActive((p) => !p)}
              onSwapCropOrientation={handleSwapCropOrientation}
              onClearCrop={handleClearCrop}
              customRatioW={customRatioW}
              customRatioH={customRatioH}
              onCustomRatioChange={(w, h) => { setCustomRatioW(w); setCustomRatioH(h); }}
              onApplyCrop={handleApplyCrop}
              onCancelCrop={handleCancelCrop}
              perspectivePoints={perspectivePoints}
              perspectiveShowGrid={perspectiveShowGrid}
              onTogglePerspectiveGrid={() => setPerspectiveShowGrid((p) => !p)}
              onResetPerspectiveCrop={handleResetPerspectiveCrop}
              onApplyPerspectiveCrop={handleApplyPerspectiveCrop}
              onCancelPerspectiveCrop={handleCancelPerspectiveCrop}
              rotateAngle={rotateAngle}
              flipH={flipH}
              flipV={flipV}
              onAngleChange={setRotateAngle}
              onFlipH={handleFlipH}
              onFlipV={handleFlipV}
              onResetRotation={handleResetRotation}
              onApplyRotate={handleApplyRotate}
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              onCanvasWidthChange={setCanvasWidth}
              onCanvasHeightChange={setCanvasHeight}
              canvasBgOption={canvasBgOption}
              onCanvasBgOptionChange={setCanvasBgOption}
              canvasCustomColor={canvasCustomColor}
              onCanvasCustomColorChange={setCanvasCustomColor}
              onApplyCanvas={handleApplyCanvas}
              onOpenCanvasModal={() => setShowCanvasSizeModal(true)}
              textSettings={textSettings}
              onUpdateTextSettings={handleUpdateTextSettings}
              onApplyTextPreset={handleApplyTextPreset}
              inputLanguage={inputLanguage}
              onInputLanguageChange={handleChangeInputLanguage}
              brushSize={brushSize}
              onBrushSizeChange={setBrushSize}
              brushHardness={brushHardness}
              onBrushHardnessChange={setBrushHardness}
              brushOpacity={brushOpacity}
              onBrushOpacityChange={setBrushOpacity}
              eraserSize={eraserSize}
              onEraserSizeChange={setEraserSize}
              eraserHardness={eraserHardness}
              onEraserHardnessChange={setEraserHardness}
              eraserOpacity={eraserOpacity}
              onEraserOpacityChange={setEraserOpacity}
              bgEraserSize={bgEraserSize}
              onBgEraserSizeChange={setBgEraserSize}
              bgEraserHardness={bgEraserHardness}
              onBgEraserHardnessChange={setBgEraserHardness}
              bgEraserTolerance={bgEraserTolerance}
              onBgEraserToleranceChange={setBgEraserTolerance}
              bgEraserSampling={bgEraserSampling}
              onBgEraserSamplingChange={setBgEraserSampling}
              bgEraserLimits={bgEraserLimits}
              onBgEraserLimitsChange={setBgEraserLimits}
              bgEraserProtectFg={bgEraserProtectFg}
              onBgEraserProtectFgChange={setBgEraserProtectFg}
              magicEraserTolerance={magicEraserTolerance}
              onMagicEraserToleranceChange={setMagicEraserTolerance}
              magicEraserContiguous={magicEraserContiguous}
              onMagicEraserContiguousChange={setMagicEraserContiguous}
              magicEraserAntiAlias={magicEraserAntiAlias}
              onMagicEraserAntiAliasChange={setMagicEraserAntiAlias}
              magicEraserFeather={magicEraserFeather}
              onMagicEraserFeatherChange={setMagicEraserFeather}
              magicEraserOpacity={magicEraserOpacity}
              onMagicEraserOpacityChange={setMagicEraserOpacity}
              magicEraserSampleAllLayers={magicEraserSampleAllLayers}
              onMagicEraserSampleAllLayersChange={setMagicEraserSampleAllLayers}
              smartBgEdgeRefine={smartBgEdgeRefine}
              onSmartBgEdgeRefineChange={setSmartBgEdgeRefine}
              smartBgProcessing={smartBgStatus.active}
              onRunSmartBgRemove={() => handleRunSmartBgRemove()}
              onToggleLayerMaskEnabled={() => handleToggleLayerMaskEnabled()}
              onInvertLayerMask={() => handleInvertLayerMask()}
              onApplyLayerMask={() => handleApplyLayerMask()}
              onClearEraser={handleClearEraserChanges}
              sourceDocId={activeDocumentId}
              onTransferLayer={handleTransferLayerToActiveDoc}
              onDuplicateInto={setDuplicateIntoTargetLayer}
              mobileOpenTab={mobilePanelTab}
              onCloseMobilePanel={() => setMobilePanelTab(null)}
              onSelectMobileTab={setMobilePanelTab}
              workspaceRef={editorMainAreaRef}
              panelState={panelState}
              setPanelState={setPanelState}
              activeTextDraft={activeTextDraft}
              editingTextLayerId={editingTextLayerId}
              textSelection={textSelection}
              onUpdateTextFormatting={handleUpdateTextFormatting}
              isAssetsOpen={isAssetsOpen}
              onToggleAssets={() => setIsAssetsOpen((p) => !p)}
            />
          </div>

          {/* Mobile Contextual & Effects/Adjust/Resize Editing Panel (< 768px) */}
          {hasImage && (
            <MobileBottomEditingPanel
              activeCategory={mobileBottomCategory}
              onSelectCategory={(cat) => setMobileBottomCategory(cat)}
              onCloseCategory={() => setMobileBottomCategory(null)}
              activeTool={activeTool}
              selectedLayer={selectedLayer}
              layers={layers}
              currentDataUrl={currentDataUrl}
              currentWidth={currentWidth}
              currentHeight={currentHeight}
              onUpdateLayer={handleUpdateLayer}
              onCommitProcessedLayer={(layerId, nextDataUrl, historyLabel) => {
                const nextLayers = layersRef.current.map((l) =>
                  l.id === layerId ? { ...l, type: 'image', dataUrl: nextDataUrl } : l
                );
                if (layerId === 'background') {
                  setCurrentDataUrl(nextDataUrl);
                }
                setLayers(nextLayers);
                layersRef.current = nextLayers;
                pushHistory(null, nextLayers, historyLabel);
                markActiveDocDirty();
              }}
              brushSize={brushSize}
              onBrushSizeChange={setBrushSize}
              brushHardness={brushHardness}
              onBrushHardnessChange={setBrushHardness}
              brushOpacity={brushOpacity}
              onBrushOpacityChange={setBrushOpacity}
              foregroundColor={foregroundColor}
              onForegroundColorChange={setForegroundColor}
              pencilSize={pencilSize}
              onPencilSizeChange={setPencilSize}
              pencilOpacity={pencilOpacity}
              onPencilOpacityChange={setPencilOpacity}
              pencilColor={pencilColor}
              onPencilColorChange={setPencilColor}
              shapeToolOptions={shapeToolOptions}
              onUpdateShapeToolOptions={(patch) =>
                setShapeToolOptions((prev) => ({ ...prev, ...patch }))
              }
              textSettings={textSettings}
              onUpdateTextSettings={(patch) =>
                setTextSettings((prev) => ({ ...prev, ...patch }))
              }
              onUpdateTextFormatting={handleUpdateTextFormatting}
              onSelectTool={handleToolSelect}
              onRotate90CW={handleRotateLayer90CW}
              onFlipH={handleFlipLayerH}
              onFlipV={handleFlipLayerV}
              isShapeRotationMode={Boolean(mobileShapeRotationState && mobileShapeRotationState.layerId === selectedLayer?.id)}
              onEnterShapeRotationMode={() => enterMobileShapeRotationMode(selectedLayer?.id)}
              onCommitShapeRotation={commitMobileShapeRotation}
              onCancelShapeRotation={cancelMobileShapeRotation}
              onFreeTransform={() => handleStartTransform('free')}
              resizeWidth={resizeWidth}
              resizeHeight={resizeHeight}
              onResizeWidthChange={handleResizeWidthChange}
              onResizeHeightChange={handleResizeHeightChange}
              lockAspectRatio={lockAspectRatio}
              onToggleLockAspect={() => setLockAspectRatio((p) => !p)}
              onApplyResize={handleApplyResize}
            />
          )}

          {/* Bottom Status Bar */}
          {hasImage && (
            <BottomStatusBar
              documents={documents}
              activeDocumentId={activeDocumentId}
              activeDocumentName={
                documents.find((d) => d.id === activeDocumentId)?.name ||
                originalFile?.name ||
                'Untitled-1.png'
              }
              isDirty={Boolean(documents.find((d) => d.id === activeDocumentId)?.isDirty)}
              onSelectDocument={handleSwitchDocument}
              onCloseDocument={handleRequestCloseDocument}
              onNewBlankCanvas={() => setIsBlankModalOpen(true)}
              onOpenFile={handleTriggerUpload}
              currentWidth={currentWidth}
              currentHeight={currentHeight}
              zoom={zoom}
              onZoomChange={setZoom}
              onFitScreen={handleFitScreen}
              mobilePanelTab={mobilePanelTab}
              onToggleMobilePanel={(tab) => setMobilePanelTab((p) => (p === tab ? null : tab))}
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
              isAssetsOpen={isAssetsOpen}
              onToggleAssets={() => setIsAssetsOpen((p) => !p)}
              onOpenFilters={() => handleOpenFilter('gaussian-blur')}
              mobileBottomCategory={mobileBottomCategory}
              onSelectMobileBottomCategory={(cat) =>
                setMobileBottomCategory((prev) => (prev === cat ? null : cat))
              }
              onOpenMobileImagePicker={() => setIsMobileImagePickerOpen(true)}
            />
          )}
        </div>
      </div>

      {/* Photoshop Blending Options Dialog Modal */}
      {activeBlendingLayer && (
        <BlendingOptionsModal
          isOpen={Boolean(activeBlendingLayer)}
          layer={activeBlendingLayer}
          onClose={handleCloseBlendingOptions}
          onApply={handleApplyBlendingOptions}
          onLiveChange={handleLivePreviewBlending}
        />
      )}

      {/* Anchor Point Right-Click Contextual Menu */}
      {anchorContextMenu && (
        <div
          data-testid="anchor-context-menu"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            left: Math.min(anchorContextMenu.x, window.innerWidth - 220),
            top: Math.min(anchorContextMenu.y, window.innerHeight - 240),
            zIndex: 9999,
            minWidth: 205,
            background: '#1e1b2e',
            border: '1px solid rgba(139, 92, 246, 0.35)',
            borderRadius: 8,
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
            padding: '5px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            color: '#e2e8f0',
            fontSize: 12,
          }}
        >
          {[
            { id: 'smooth', label: 'Convert to Smooth Point' },
            { id: 'corner', label: 'Convert to Corner Point' },
            { id: 'break-handles', label: 'Break Handles' },
            { id: 'join-handles', label: 'Join Handles' },
            { id: 'symmetric', label: 'Make Handles Symmetrical' },
            { id: 'delete', label: 'Delete Anchor Point', danger: true },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`anchor-menu-${item.id}`}
              onClick={() => handleAnchorContextAction(item.id, anchorContextMenu.nodeIndex)}
              style={{
                textAlign: 'left',
                padding: '6px 10px',
                borderRadius: 5,
                border: 'none',
                background: 'transparent',
                color: item.danger ? '#f87171' : '#e2e8f0',
                cursor: 'pointer',
                fontSize: 12,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = item.danger
                  ? 'rgba(239, 68, 68, 0.16)'
                  : 'rgba(139, 92, 246, 0.22)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Photoshop Floating Gradient Editor Window */}
      {gradientToolState.isOpen && (
        <GradientEditorWindow
          isOpen={gradientToolState.isOpen}
          onClose={() => setGradientToolState((prev) => ({ ...prev, isOpen: false }))}
          gradientState={gradientToolState}
          onChange={handleGradientChange}
          onApply={handleApplyGradient}
          onCancel={handleCancelGradient}
          foregroundColor={foregroundColor}
          backgroundColor={backgroundColor}
        />
      )}

      {/* Photoshop Filter Parameter Adjustment Dialog */}
      {activeFilterDialog && (
        <FilterDialog
          filter={activeFilterDialog}
          onClose={handleCloseFilter}
          onApply={(val) => handleApplyFilter(activeFilterDialog, val)}
          onLivePreview={(f, val) => handleLivePreviewFilter(f, val)}
        />
      )}

      {/* Photoshop Unsaved Changes Confirmation Modal */}
      {pendingCloseDoc && (
        <UnsavedChangesModal
          isOpen={Boolean(pendingCloseDoc)}
          documentName={pendingCloseDoc.name}
          onSaveAndClose={() => handleSaveAndClose(pendingCloseDoc.id)}
          onDiscardAndClose={() => executeCloseDocument(pendingCloseDoc.id)}
          onCancel={() => setPendingCloseDoc(null)}
        />
      )}

      {/* Text Styles & Warp Floating Gallery Modal */}
      {warpModalLayerId && (
        <TextStylesModal
          isOpen={Boolean(warpModalLayerId)}
          layer={layers.find((l) => l.id === warpModalLayerId)}
          shapeLayers={layers.filter((l) => l.type === 'shape')}
          onPreviewStyle={handlePreviewWarp}
          onApplyStyle={handleApplyWarp}
          onSelectPathType={handleSelectPathTypeForText}
          onApplyGroupPreset={handleApplyGroupPreset}
          onStartCustomPath={handleStartCustomPathForText}
          onCancel={handleCancelWarp}
        />
      )}

      {/* Save Project As (Photoshop PSD) Dialog Modal */}
      {saveToast && (
        <div
          data-testid="save-status-toast"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 34,
            right: 20,
            zIndex: 1200,
            padding: '7px 14px',
            borderRadius: 8,
            background: 'rgba(20, 22, 42, 0.94)',
            border: '1px solid rgba(168, 85, 247, 0.55)',
            color: '#f3e8ff',
            fontSize: '0.78rem',
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
            pointerEvents: 'none',
          }}
        >
          {saveToast.text}
        </div>
      )}

      <div
        className={styles.cloudRecoveryFloatingStack}
        style={{
          position: 'fixed',
          bottom: 16,
          right: 20,
          zIndex: 1190,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 8,
        }}
      >
        <CloudStatusBadge hideWhenHealthy />

        {cloudSyncBanner && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 12px',
              borderRadius: 10,
              background: 'rgba(20, 22, 42, 0.96)',
              border: '1px solid rgba(245, 158, 11, 0.5)',
              color: '#fde68a',
              fontSize: '0.78rem',
              fontWeight: 600,
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            }}
          >
            <span>{cloudSyncBanner.message}</span>
            <button
              type="button"
              disabled={isSavingCloud}
              onClick={() => handleSaveToCloud({ retryClientSaveId: cloudSyncBanner.clientSaveId })}
              style={{
                padding: '3px 9px',
                borderRadius: 6,
                border: '1px solid rgba(245, 158, 11, 0.6)',
                background: 'rgba(245, 158, 11, 0.18)',
                color: '#fef3c7',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {isSavingCloud ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        )}

        {pendingRecovery && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 12px',
              borderRadius: 10,
              background: 'rgba(20, 22, 42, 0.96)',
              border: '1px solid rgba(139, 92, 246, 0.55)',
              color: '#e9d5ff',
              fontSize: '0.78rem',
              fontWeight: 600,
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            }}
          >
            <span>Unsaved work recovered locally: {pendingRecovery.name}</span>
            <button
              type="button"
              onClick={handleRestoreRecoveredWork}
              style={{
                padding: '3px 9px',
                borderRadius: 6,
                border: 0,
                background: '#7c3aed',
                color: '#fff',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Restore
            </button>
            <button
              type="button"
              onClick={handleDiscardRecoveredWork}
              style={{
                padding: '3px 9px',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.35)',
                background: 'transparent',
                color: '#cbd5e1',
                fontSize: '0.74rem',
                cursor: 'pointer',
              }}
            >
              Discard
            </button>
          </div>
        )}
      </div>

      <SaveProjectModal
        isOpen={isSaveProjectModalOpen}
        onClose={() => {
          setIsSaveProjectModalOpen(false);
          setPsdSaveError(null);
        }}
        onSave={(payload) => executeSavePsd(payload, { saveAs: true })}
        defaultFileName={
          documents.find((d) => d.id === activeDocumentId)?.name || 'Untitled-1.psd'
        }
        defaultFormat={
          documentStoreRef.current.get(activeDocumentId)?.fileFormat || 'psd'
        }
        documentStats={{
          width: currentWidth,
          height: currentHeight,
          layersCount: layers.length,
        }}
        isSaving={isSavingPsd}
        error={psdSaveError}
      />

      {/* Export As (PNG, JPG, WEBP) Dialog Modal */}
      <ExportAsModal
        isOpen={isExportModalOpen}
        onClose={() => {
          setIsExportModalOpen(false);
          setExportError(null);
          exportPreviewCanvasCacheRef.current = { key: null, transparent: null, opaque: null };
        }}
        onExport={handleExecuteExportAs}
        onGeneratePreview={handleGenerateExportPreview}
        defaultFileName={
          documents.find((d) => d.id === activeDocumentId)?.name || 'Untitled Document'
        }
        width={currentWidth}
        height={currentHeight}
        isExporting={isExporting}
        error={exportError}
      />

      {/* Image Information Modal */}
      <ImageInfoModal
        isOpen={showImageInfoModal}
        onClose={() => setShowImageInfoModal(false)}
        documentInfo={{
          name: documents.find((d) => d.id === activeDocumentId)?.name || 'Untitled Document',
          width: currentWidth,
          height: currentHeight,
          layersCount: layers.length,
          resolution: documentResolution,
          colorSpace: 'sRGB',
          bitDepth: '8-bit',
        }}
      />

      {/* Image Resolution Modal */}
      <ImageResolutionModal
        isOpen={showResolutionModal}
        onClose={() => setShowResolutionModal(false)}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
        currentResolution={documentResolution}
        onApplyResolution={(nextRes) => {
          setDocumentResolution(nextRes);
          if (activeDocumentId) {
            const doc = documentStoreRef.current.get(activeDocumentId);
            if (doc) {
              doc.resolution = nextRes;
              documentStoreRef.current.set(activeDocumentId, doc);
            }
          }
        }}
      />

      {/* Canvas Background Modal */}
      <CanvasBackgroundModal
        isOpen={showCanvasBgModal}
        onClose={() => setShowCanvasBgModal(false)}
        currentOption={canvasBgOption}
        currentColor={canvasCustomColor}
        onApply={handleApplyCanvasBg}
      />

      {/* Photoshop-Style Floating Canvas Size Modal */}
      <CanvasSizeModal
        isOpen={showCanvasSizeModal}
        onClose={() => setShowCanvasSizeModal(false)}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
        currentBgOption={canvasBgOption}
        currentBgColor={canvasCustomColor}
        currentAnchor={canvasAnchor}
        onApply={(opts) => {
          handleApplyCanvas(opts);
        }}
      />

      {/* Photoshop-Style Floating Image Resize Modal */}
      <ImageResizeModal
        isOpen={showImageResizeModal}
        onClose={() => setShowImageResizeModal(false)}
        currentWidth={currentWidth}
        currentHeight={currentHeight}
        currentResolution={documentResolution}
        previewUrl={currentDataUrl}
        onApply={(opts) => {
          handleApplyResize(opts);
        }}
      />

      {/* Centered Minimal File Import Loading Modal */}
      <FileImportLoadingModal
        isOpen={Boolean(importLoading)}
        fileName={importLoading?.fileName || ''}
        fileType={importLoading?.fileType || ''}
        progress={importLoading?.progress ?? 0}
        status={importLoading?.status || 'Parsing layers...'}
        onCancel={handleCancelImport}
      />

      {/* Premium Keyboard Shortcuts Dialog Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {/* Photoshop-Style Right-Click Canvas Context Menu */}
      {canvasContextMenu && (
        <CanvasContextMenu
          isOpen={Boolean(canvasContextMenu)}
          x={canvasContextMenu.x}
          y={canvasContextMenu.y}
          layer={canvasContextMenu.layer}
          onClose={() => setCanvasContextMenu(null)}
          onSelectTransformMode={(mode) => {
            handleStartTransform(mode);
          }}
          onRotate180={handleRotateLayer180}
          onRotate90CW={handleRotateLayer90CW}
          onRotate90CCW={handleRotateLayer90CCW}
          onFlipHorizontal={handleFlipLayerH}
          onFlipVertical={handleFlipLayerV}
          onDuplicate={() => {
            if (canvasContextMenu.layer) {
              handleDuplicateLayer(canvasContextMenu.layer.id);
            }
          }}
          onDelete={() => {
            if (canvasContextMenu.layer) {
              handleDeleteLayer(canvasContextMenu.layer.id);
            }
          }}
          onConvertToSmartObject={() => {
            if (canvasContextMenu.layer) {
              handleConvertToSmartObject(canvasContextMenu.layer.id);
            }
          }}
          onRasterize={() => {
            if (canvasContextMenu.layer) {
              handleRasterizeLayer(canvasContextMenu.layer.id);
            }
          }}
          onOpenBlendingOptions={() => {
            if (canvasContextMenu.layer) {
              handleOpenBlendingOptions(canvasContextMenu.layer);
            }
          }}
          onGroupSelected={handleGroupSelectedLayers}
          onUngroup={handleUngroupSelected}
        />
      )}
      {/* Figma-Style Floating Assets Overlay */}
      <AssetsOverlay
        isOpen={isAssetsOpen}
        onClose={() => setIsAssetsOpen(false)}
        onInsertAsset={handleInsertAsset}
        selectedShapeCount={selectedShapeLayers.length}
      />
      {/* All Editable Templates Browser Modal (from Top Toolbar) */}
      <PreferencesModal
        isOpen={isPreferencesOpen}
        initialSection="type-tool"
        onClose={() => setIsPreferencesOpen(false)}
      />
      <TemplatesModal
        isOpen={isTemplatesModalOpen}
        initialMode="templates"
        onClose={() => setIsTemplatesModalOpen(false)}
        onOpenEditableTemplate={(tpl) => {
          handleOpenEditableTemplate(tpl);
          setIsTemplatesModalOpen(false);
        }}
        onSelectTemplate={(config) => {
          handleCreateBlankCanvas(config);
          setIsTemplatesModalOpen(false);
        }}
      />
      {/* Mobile Native Image Picker & Camera Sheet */}
      <MobileImagePickerSheet
        isOpen={isMobileImagePickerOpen}
        onClose={() => setIsMobileImagePickerOpen(false)}
        onPickFile={(file) => handleAddImageLayerFile(file)}
      />

      {/* Duplicate Layer Into Another Document Modal */}
      <DuplicateIntoModal
        isOpen={Boolean(duplicateIntoTargetLayer)}
        layer={duplicateIntoTargetLayer}
        documents={documents}
        activeDocumentId={activeDocumentId}
        onClose={() => setDuplicateIntoTargetLayer(null)}
        onConfirm={handleConfirmDuplicateInto}
      />
    </ToolPageLayout>
  );
}

export default EditImagePage;
