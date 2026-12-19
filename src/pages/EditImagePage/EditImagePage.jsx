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
import { removeImageBackground } from '@/tools/backgroundRemoval/backgroundRemoval';
import { ObjectRemovalMaskOverlay } from './components/ObjectRemovalMaskOverlay';
import { computeAssetWidthFillPlacement } from './utils/assetCoverPlacement';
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
  duplicateLayerHierarchy,
  isProtectedBackgroundLayer,
  extractLayerStyle,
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
  MobileObjectRemovalBar,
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
import { MobileObjectActionsBar } from './components/MobileObjectActionsBar';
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

  if (st === 'rect' || st === 'rounded-rect') {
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
  const [dismissedShapeSheetId, setDismissedShapeSheetId] = useState(null);
  const [copiedLayerStyle, setCopiedLayerStyle] = useState(null);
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
  const [bgRemovalProgress, setBgRemovalProgress] = useState(null);
  const isRemovingBgRef = useRef(false);
  const [objectRemovalState, setObjectRemovalState] = useState({
    active: false,
    targetLayerId: null,
    tool: 'brush',
    brushSize: 32,
    canUndo: false,
    canRedo: false,
    hasMask: false,
    isProcessing: false,
  });
  const [objectRemovalProgress, setObjectRemovalProgress] = useState(null);
  const objectRemovalMaskRef = useRef(null);
  const isRunningObjectRemovalRef = useRef(false);
  const objectRemovalRunIdRef = useRef(0);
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

  // Permanently close a document
  const executeCloseDocument = useCallback(
    (docId) => {
      documentStoreRef.current.delete(docId);
      setDocuments((prev) => {
        const next = prev.filter((d) => d.id !== docId);

        if (docId === activeDocumentId) {
          if (next.length > 0) {
            const closedIdx = prev.findIndex((d) => d.id === docId);
            const nextIdx = Math.max(
              0,
              Math.min(next.length - 1, closedIdx === prev.length - 1 ? closedIdx - 1 : closedIdx)
            );
            const targetDoc = next[nextIdx];
            setActiveDocumentId(targetDoc.id);
            loadDocumentFromStore(targetDoc.id);
          } else {
            setActiveDocumentId(null);
            setHistory([]);
            historyRef.current = [];
            setHistoryIndex(-1);
            historyIndexRef.current = -1;
            setLayers([]);
            layersRef.current = [];
            applyLayerSelection([], null, null);
            setOriginalFile(null);
            setOrigWidth(0);
            setOrigHeight(0);
            setOrigSize(0);
            setZoom(1);
            setPan({ x: 0, y: 0 });
            setCurrentDataUrl('');
          }
        }
        return next;
      });
      setPendingCloseDoc(null);
    },
    [activeDocumentId, loadDocumentFromStore]
  );

  // Request to close a document (checks dirty status)
  const handleRequestCloseDocument = useCallback(
    (docId, e) => {
      if (e) e.stopPropagation();
      if (docId === activeDocumentId) {
        saveActiveDocumentToStore();
      }
      const doc = documentStoreRef.current.get(docId);
      if (!doc) return;

      if (doc.isDirty) {
        setPendingCloseDoc(doc);
      } else {
        executeCloseDocument(docId);
      }
    },
    [activeDocumentId, saveActiveDocumentToStore, executeCloseDocument]
  );

  // Close all documents
  const handleCloseAllDocuments = useCallback(() => {
    saveActiveDocumentToStore();
    const dirtyDoc = Array.from(documentStoreRef.current.values()).find((d) => d.isDirty);
    if (dirtyDoc) {
      setPendingCloseDoc(dirtyDoc);
      return;
    }
    documentStoreRef.current.clear();
    setDocuments([]);
    setActiveDocumentId(null);
    setHistory([]);
    historyRef.current = [];
    setHistoryIndex(-1);
    historyIndexRef.current = -1;
    setLayers([]);
    layersRef.current = [];
    applyLayerSelection([], null, null);
    setOriginalFile(null);
    setOrigWidth(0);
    setOrigHeight(0);
    setOrigSize(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setCurrentDataUrl('');
  }, [saveActiveDocumentToStore]);

  // Drop layer(s) on a document tab
  const handleDropLayerOnTab = useCallback(
    (targetDocId, sourceLayersOrLayer) => {
      if (!targetDocId || !sourceLayersOrLayer) return;
      const incoming = Array.isArray(sourceLayersOrLayer)
        ? sourceLayersOrLayer
        : [sourceLayersOrLayer];

      if (targetDocId === activeDocumentId) {
        const clonedList = incoming.map((l, idx) => {
          const newLayer = cloneLayerData(l);
          newLayer.x = Math.max(10, Math.round((currentWidth - (newLayer.width || 100)) / 2) + idx * 20);
          newLayer.y = Math.max(10, Math.round((currentHeight - (newLayer.height || 100)) / 2) + idx * 20);
          return newLayer;
        });

        const nextLayers = [...layersRef.current, ...clonedList];
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        const last = clonedList[clonedList.length - 1];
        applyLayerSelection(clonedList.map((c) => c.id), last.id, nextLayers);
        pushHistory(null, nextLayers, `Transfer ${clonedList.length} Layer(s)`);
        markActiveDocDirty();
      } else {
        const targetDoc = documentStoreRef.current.get(targetDocId);
        if (targetDoc) {
          let updatedDoc = targetDoc;
          incoming.forEach((l) => {
            updatedDoc = transferLayerToDocument(updatedDoc, l);
          });
          documentStoreRef.current.set(targetDocId, updatedDoc);
          setDocuments((prev) =>
            prev.map((d) =>
              d.id === targetDocId
                ? { ...d, isDirty: true, layersCount: updatedDoc.layers.length }
                : d
            )
          );
        }
      }
    },
    [activeDocumentId, currentWidth, currentHeight, pushHistory, markActiveDocDirty]
  );

  // Transfer layer(s) directly into active document (from Layers panel drop or Canvas drop)
  const handleTransferLayerToActiveDoc = useCallback(
    (sourceLayersOrLayer, targetIndex = null, dropX = null, dropY = null) => {
      if (!sourceLayersOrLayer) return;
      const incoming = Array.isArray(sourceLayersOrLayer)
        ? sourceLayersOrLayer
        : [sourceLayersOrLayer];

      const clonedList = incoming.map((l, idx) => {
        const newLayer = cloneLayerData(l);
        if (dropX !== null && dropY !== null) {
          newLayer.x = Math.max(0, dropX - Math.round((newLayer.width || 100) / 2) + idx * 20);
          newLayer.y = Math.max(0, dropY - Math.round((newLayer.height || 100) / 2) + idx * 20);
        } else {
          newLayer.x = Math.max(10, Math.round((currentWidth - (newLayer.width || 100)) / 2) + idx * 20);
          newLayer.y = Math.max(10, Math.round((currentHeight - (newLayer.height || 100)) / 2) + idx * 20);
        }
        return newLayer;
      });

      let nextLayers = [...layersRef.current];
      if (targetIndex !== null && targetIndex >= 0 && targetIndex <= nextLayers.length) {
        nextLayers.splice(targetIndex, 0, ...clonedList);
      } else {
        nextLayers.push(...clonedList);
      }
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      const last = clonedList[clonedList.length - 1];
      applyLayerSelection(clonedList.map((c) => c.id), last.id, nextLayers);
      pushHistory(null, nextLayers, `Transfer ${clonedList.length} Layer(s)`);
      markActiveDocDirty();
    },
    [currentWidth, currentHeight, pushHistory, markActiveDocDirty]
  );

  // Cross-Document "Duplicate Into..." Handler (supports single layers, groups, same doc, other doc, or new doc)
  const handleConfirmDuplicateInto = useCallback(
    ({ layer, destinationDocId, newDocName, layerName }) => {
      if (!layer) return { error: 'No source layer selected.' };

      const allSourceLayers = layersRef.current || [];
      const descendantIds =
        layer.type === 'group' ? getDescendantIds(layer.id, allSourceLayers) : [];
      const sourceBlock = [
        layer,
        ...allSourceLayers.filter((l) => descendantIds.includes(l.id)),
      ];

      // Deep-clone layer(s) and remap parent/group IDs for nested groups
      const idMap = new Map();
      sourceBlock.forEach((src) => {
        idMap.set(src.id, generateLayerId());
      });

      const clonedBlock = sourceBlock.map((src, idx) => {
        const cloned = cloneLayerData(src, idMap.get(src.id));
        if (idx === 0) {
          cloned.name = layerName || src.name || 'Layer';
          cloned.parentId = null;
          if (cloned.groupId) cloned.groupId = null;
        } else {
          if (src.parentId && idMap.has(src.parentId)) {
            cloned.parentId = idMap.get(src.parentId);
          }
          if (src.groupId && idMap.has(src.groupId)) {
            cloned.groupId = idMap.get(src.groupId);
          }
        }
        return cloned;
      });

      const primaryCloned = clonedBlock[0];

      // Case 1: Duplicate into current active document
      if (destinationDocId === activeDocumentId) {
        const offsetBlock = clonedBlock.map((cl) => ({
          ...cl,
          x: (cl.x ?? 0) + 16,
          y: (cl.y ?? 0) + 16,
        }));
        const nextLayers = [...allSourceLayers, ...offsetBlock];
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        applyLayerSelection([offsetBlock[0].id], offsetBlock[0].id, nextLayers);
        pushHistory(null, nextLayers, `Duplicate Into (${primaryCloned.name})`);
        markActiveDocDirty();
        return { ok: true };
      }

      // Persist active document state before switching or modifying another document
      saveActiveDocumentToStore();

      // Case 2: Duplicate into a brand new document
      if (destinationDocId === '__new__') {
        const docW = Math.max(100, currentWidth || 800);
        const docH = Math.max(100, currentHeight || 600);
        const canvas = document.createElement('canvas');
        canvas.width = docW;
        canvas.height = docH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, docW, docH);

        const newDocId = generateDocId();
        const newDoc = createDocumentModel({
          id: newDocId,
          name: newDocName || 'Untitled.png',
          width: docW,
          height: docH,
          canvas,
          layers: clonedBlock,
          selectedLayerId: primaryCloned.id,
          canvasBgOption: 'white',
          isDirty: true,
        });

        documentStoreRef.current.set(newDocId, newDoc);
        setDocuments((prev) => [
          ...prev,
          {
            id: newDoc.id,
            name: newDoc.name,
            width: newDoc.width,
            height: newDoc.height,
            isDirty: true,
          },
        ]);
        setActiveDocumentId(newDocId);
        loadDocumentFromStore(newDocId);
        return { ok: true };
      }

      // Case 3: Duplicate into another existing open document
      const targetDoc = documentStoreRef.current.get(destinationDocId);
      if (!targetDoc) {
        return { error: 'Selected destination document is no longer available.' };
      }

      const nextTargetLayers = [...(targetDoc.layers || []), ...clonedBlock];
      const targetCanvas =
        targetDoc.history && targetDoc.history[targetDoc.historyIndex]
          ? targetDoc.history[targetDoc.historyIndex].canvas
          : targetDoc.canvas;

      const historyEntry = {
        canvas: targetCanvas,
        width: targetDoc.width,
        height: targetDoc.height,
        layers: nextTargetLayers.map((l) => ({ ...l })),
        label: `Duplicate Into (${primaryCloned.name})`,
        timestamp: Date.now(),
      };
      const curHistory = targetDoc.history || [];
      const sliced = curHistory.slice(0, Math.max(0, (targetDoc.historyIndex ?? 0) + 1));
      const nextHistory = [...sliced, historyEntry];

      const updatedTargetDoc = {
        ...targetDoc,
        layers: nextTargetLayers,
        selectedLayerId: primaryCloned.id,
        selectedLayerIds: [primaryCloned.id],
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
        isDirty: true,
      };

      documentStoreRef.current.set(destinationDocId, updatedTargetDoc);
      setDocuments((prev) =>
        prev.map((d) => (d.id === destinationDocId ? { ...d, isDirty: true } : d))
      );
      setActiveDocumentId(destinationDocId);
      loadDocumentFromStore(destinationDocId);
      return { ok: true };
    },
    [
      activeDocumentId,
      currentWidth,
      currentHeight,
      pushHistory,
      markActiveDocDirty,
      saveActiveDocumentToStore,
      loadDocumentFromStore,
    ]
  );

  const resolveRasterSelectionTarget = useCallback(() => {
    if (!activeSelection || activeSelection.width <= 0 || activeSelection.height <= 0) return null;
    const curLayer = layersRef.current.find((l) => l.id === selectedLayerId);
    if (!curLayer) {
      showSaveToast('Select a raster layer first.', 'warning');
      return null;
    }
    if (curLayer.locked) {
      showSaveToast('Layer is locked. Unlock it to edit.', 'warning');
      return null;
    }
    const isRaster =
      curLayer.type === 'image' || curLayer.type === 'blank' || curLayer.id === 'background';
    if (!isRaster) {
      showSaveToast(
        'Rasterize this layer first to erase, cut, or copy selected pixels.',
        'warning'
      );
      return null;
    }
    const dataUrl = curLayer.dataUrl || (curLayer.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) {
      showSaveToast('No pixel data on the selected layer.', 'warning');
      return null;
    }
    return { curLayer, dataUrl };
  }, [activeSelection, selectedLayerId, currentDataUrl, showSaveToast]);

  // Delete Selected Pixels inside Active Selection
  const handleDeleteSelectedPixels = useCallback(async () => {
    const target = resolveRasterSelectionTarget();
    if (!target) return;
    const { curLayer: layer, dataUrl } = target;

    const layerPos = { x: layer.x || 0, y: layer.y || 0 };
    const layerSize = {
      width: layer.width || currentWidth || 800,
      height: layer.height || currentHeight || 600,
    };

    const updatedDataUrl = await deletePixelsInsideSelection(
      dataUrl,
      activeSelection,
      layerPos,
      layerSize,
      selectionFeather
    );

    const nextLayers = layersRef.current.map((l) =>
      l.id === selectedLayerId ? { ...l, type: 'image', dataUrl: updatedDataUrl } : l
    );
    if (selectedLayerId === 'background') {
      setCurrentDataUrl(updatedDataUrl);
    }
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    setActiveSelection(null);
    markActiveDocDirty();
    pushHistory(null, nextLayers, 'Clear Selected Pixels');
  }, [
    resolveRasterSelectionTarget,
    activeSelection,
    selectedLayerId,
    currentWidth,
    currentHeight,
    selectionFeather,
    markActiveDocDirty,
    pushHistory,
  ]);

  // Cross-Document Copy & Paste Operations
  const handleCopyLayers = useCallback(async () => {
    // 1. Pixel Selection Copy takes priority if active selection exists
    if (activeSelection && activeSelection.width > 0 && activeSelection.height > 0) {
      const target = resolveRasterSelectionTarget();
      if (!target) return;
      const { curLayer, dataUrl } = target;
      const pixelData = await extractPixelsFromSelection(
        dataUrl,
        activeSelection,
        { x: curLayer.x || 0, y: curLayer.y || 0 },
        { width: curLayer.width || currentWidth || 800, height: curLayer.height || currentHeight || 600 }
      );
      if (pixelData) {
        clipboardRef.current = {
          type: 'pixel-selection',
          sourceDocId: activeDocumentId,
          ...pixelData,
        };
        setHasClipboardContent(true);
        lastCopiedImageMetaRef.current = { width: pixelData.width, height: pixelData.height };
        writeImageDataUrlToSystemClipboard(pixelData.dataUrl);
      }
      return;
    }

    // 2. Otherwise copy selected layer(s)
    const ids = selectedLayerIds.length > 0 ? selectedLayerIds : selectedLayerId ? [selectedLayerId] : [];
    if (ids.length === 0) return;

    const layersToCopy = layersRef.current.filter((l) => ids.includes(l.id));
    if (layersToCopy.length === 0) return;

    clipboardRef.current = copyLayersToClipboard(layersToCopy, activeDocumentId);
    setHasClipboardContent(true);
    const firstImg = layersToCopy.find(
      (l) => (l.type === 'image' || l.id === 'background') && (l.dataUrl || currentDataUrl)
    );
    if (firstImg) {
      const imgW = firstImg.width || currentWidth || 0;
      const imgH = firstImg.height || currentHeight || 0;
      if (imgW > 0 && imgH > 0) {
        lastCopiedImageMetaRef.current = { width: imgW, height: imgH };
      }
      writeImageDataUrlToSystemClipboard(firstImg.dataUrl || currentDataUrl);
    }
  }, [activeSelection, selectedLayerId, selectedLayerIds, activeDocumentId, currentDataUrl, currentWidth, currentHeight]);

  const handleCutLayers = useCallback(async () => {
    // 1. Pixel Selection Cut
    if (activeSelection && activeSelection.width > 0 && activeSelection.height > 0) {
      const target = resolveRasterSelectionTarget();
      if (!target) return;
      const { curLayer, dataUrl } = target;
      const pixelData = await extractPixelsFromSelection(
        dataUrl,
        activeSelection,
        { x: curLayer.x || 0, y: curLayer.y || 0 },
        { width: curLayer.width || currentWidth || 800, height: curLayer.height || currentHeight || 600 }
      );
      if (pixelData) {
        clipboardRef.current = {
          type: 'pixel-selection',
          sourceDocId: activeDocumentId,
          ...pixelData,
        };
        setHasClipboardContent(true);
        setShowStandalonePaste(true);
        lastCopiedImageMetaRef.current = { width: pixelData.width, height: pixelData.height };
        await handleDeleteSelectedPixels();
      }
      return;
    }

    // 2. Otherwise cut selected layer(s)
    const ids = selectedLayerIds.length > 0 ? selectedLayerIds : selectedLayerId ? [selectedLayerId] : [];
    if (ids.length === 0) return;

    const layersToCut = layersRef.current.filter((l) => ids.includes(l.id) && !l.isBackground);
    if (layersToCut.length === 0) return;

    clipboardRef.current = copyLayersToClipboard(layersToCut, activeDocumentId);
    setHasClipboardContent(true);

    const nextLayers = layersRef.current.filter((l) => !ids.includes(l.id) || l.isBackground);
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    applyLayerSelection(nextLayers[0] ? [nextLayers[0].id] : [], null, nextLayers);
    pushHistory(null, nextLayers, `Cut ${layersToCut.length} Layer(s)`);
    markActiveDocDirty();
  }, [activeSelection, selectedLayerId, selectedLayerIds, activeDocumentId, currentDataUrl, currentWidth, currentHeight, handleDeleteSelectedPixels, pushHistory, markActiveDocDirty]);

  const pasteExternalImageBlob = useCallback(
    async (blob) => {
      if (!blob || !activeCanvas) return false;
      try {
        const details = await readImageBlobDetails(blob);
        if (!details?.dataUrl || !details.width || !details.height) return false;
        const targetW = currentWidth || 800;
        const targetH = currentHeight || 600;
        const newLayer = {
          id: createUniqueLayerId('layer', layersRef.current),
          name: generateDuplicateLayerName('Pasted Image', layersRef.current),
          type: 'image',
          dataUrl: details.dataUrl,
          width: details.width,
          height: details.height,
          x: Math.round((targetW - details.width) / 2),
          y: Math.round((targetH - details.height) / 2),
          opacity: 100,
          blendMode: 'normal',
          visible: true,
          hidden: false,
          locked: false,
          rotation: 0,
        };
        const nextLayers = [...layersRef.current, newLayer];
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
        setActiveTool('move');
        setShowStandalonePaste(false);
        pushHistory(null, nextLayers, 'Paste Image from Clipboard');
        markActiveDocDirty();
        lastCopiedImageMetaRef.current = { width: details.width, height: details.height };
        return true;
      } catch (err) {
        console.error('[Clipboard Paste Error]:', err);
        showSaveToast('Failed to paste image from clipboard.', 'error');
        return false;
      }
    },
    [activeCanvas, currentWidth, currentHeight, pushHistory, markActiveDocDirty, showSaveToast]
  );

  const handleOpenNewProjectModal = useCallback(async () => {
    let preset = null;
    try {
      const sys = await readSystemClipboardImage({ includeDataUrl: false });
      if (sys?.status === 'ok' && sys.width > 0 && sys.height > 0) {
        preset = { width: sys.width, height: sys.height };
      }
    } catch {
      // fall back to internal copied image metadata
    }
    if (!preset && lastCopiedImageMetaRef.current?.width > 0 && lastCopiedImageMetaRef.current?.height > 0) {
      preset = { ...lastCopiedImageMetaRef.current };
    }
    setClipboardNewDocPreset(preset);
    setIsBlankModalOpen(true);
  }, []);

  const handlePasteLayers = useCallback(async () => {
    if (!clipboardRef.current) {
      const sys = await readSystemClipboardImage({ includeDataUrl: true });
      if (sys?.status === 'ok' && sys.blob) {
        await pasteExternalImageBlob(sys.blob);
      } else if (sys?.status === 'denied') {
        showSaveToast('Press Ctrl+V to paste an image from your clipboard.', 'warning');
      }
      return;
    }

    // A. Paste Pixel Selection
    if (clipboardRef.current.type === 'pixel-selection') {
      const isSameDoc = clipboardRef.current.sourceDocId === activeDocumentId;
      const targetW = currentWidth || 800;
      const targetH = currentHeight || 600;
      const newLayer = {
        id: createUniqueLayerId('layer', layersRef.current),
        name: 'Pasted Selection',
        type: 'image',
        dataUrl: clipboardRef.current.dataUrl,
        width: clipboardRef.current.width,
        height: clipboardRef.current.height,
        originalWidth: clipboardRef.current.width,
        originalHeight: clipboardRef.current.height,
        lockAspect: true,
        x: isSameDoc ? clipboardRef.current.x + 16 : Math.max(0, Math.round((targetW - clipboardRef.current.width) / 2)),
        y: isSameDoc ? clipboardRef.current.y + 16 : Math.max(0, Math.round((targetH - clipboardRef.current.height) / 2)),
        opacity: 100,
        blendMode: 'normal',
        visible: true,
      };

      const nextLayers = [...layersRef.current, newLayer];
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
      setActiveTool('move');
      setShowStandalonePaste(false);
      pushHistory(null, nextLayers, 'Paste Pixel Selection');
      markActiveDocDirty();
      return;
    }

    // B. Paste Layers
    if (!clipboardRef.current.layers) return;
    const isSameDoc = clipboardRef.current.sourceDocId === activeDocumentId;
    const targetW = currentWidth || 800;
    const targetH = currentHeight || 600;

    const cumulative = [...layersRef.current];
    const pastedLayers = clipboardRef.current.layers.map((srcL, idx) => {
      const newL = cloneLayerData(srcL, null, cumulative);
      newL.name = generateDuplicateLayerName(srcL.name || 'Layer', cumulative);
      if (isSameDoc) {
        newL.x = (newL.x || 0) + 24;
        newL.y = (newL.y || 0) + 24;
      } else {
        const w = newL.width || 100;
        const h = newL.height || 100;
        newL.x = Math.max(10, Math.round((targetW - w) / 2) + idx * 10);
        newL.y = Math.max(10, Math.round((targetH - h) / 2) + idx * 10);
      }
      cumulative.push(newL);
      return newL;
    });

    const nextLayers = cumulative;
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    applyLayerSelection(
      pastedLayers.map((l) => l.id),
      pastedLayers[pastedLayers.length - 1].id,
      nextLayers
    );
    setActiveTool('move');
    setShowStandalonePaste(false);
    pushHistory(null, nextLayers, `Paste ${pastedLayers.length} Layer(s)`);
    markActiveDocDirty();
  }, [activeDocumentId, currentWidth, currentHeight, pushHistory, markActiveDocDirty, pasteExternalImageBlob, showSaveToast]);

  useEffect(() => {
    const handleWindowPaste = async (e) => {
      if (isEditableElementActive(e.target) || editingTextLayerId || activeTextDraftRef.current) {
        return;
      }
      const imgFile = extractImageFileFromClipboardData(e.clipboardData);
      if (imgFile) {
        e.preventDefault();
        await pasteExternalImageBlob(imgFile);
        return;
      }
      if (clipboardRef.current) {
        e.preventDefault();
        handlePasteLayers();
      }
    };
    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [editingTextLayerId, pasteExternalImageBlob, handlePasteLayers]);

  const handleCopyMerged = useCallback(() => {
    if (!activeCanvas) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = currentWidth;
    offscreen.height = currentHeight;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(activeCanvas, 0, 0);

    const mergedLayer = {
      id: generateLayerId(),
      name: 'Merged Copy',
      type: 'image',
      dataUrl: offscreen.toDataURL('image/png'),
      x: 0,
      y: 0,
      width: currentWidth,
      height: currentHeight,
      origWidth: currentWidth,
      origHeight: currentHeight,
      opacity: 100,
      rotation: 0,
      locked: false,
      hidden: false,
      isBackground: false,
    };

    clipboardRef.current = {
      type: 'layers',
      sourceDocId: activeDocumentId,
      layers: [mergedLayer],
    };
  }, [activeCanvas, currentWidth, currentHeight, activeDocumentId]);

  const rasterizeTextDraftToSelectionMask = useCallback((draft, docW, docH) => {
    const w = Math.max(1, Math.round(docW || 800));
    const h = Math.max(1, Math.round(docH || 600));
    if (typeof document === 'undefined' || !draft?.text?.trim()) return null;

    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return null;

    const fontSize = Math.max(8, Number(draft.fontSize) || 32);
    const pad = 4;
    const x = Math.round(draft.x || 0);
    const y = Math.round(draft.y || 0);
    const boxW = Math.max(20, Math.round(draft.width || 200));
    const maxTextW = Math.max(10, boxW - pad * 2);
    const lineH = Math.round(fontSize * (draft.lineHeight || 1.2));

    ctx.font = buildCanvasFont(draft);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    ctx.textAlign = draft.align === 'center' ? 'center' : draft.align === 'right' ? 'right' : 'left';

    const drawX =
      draft.align === 'center'
        ? x + boxW / 2
        : draft.align === 'right'
          ? x + boxW - pad
          : x + pad;

    const wrappedLines = [];
    String(draft.text || '').split('\n').forEach((raw) => {
      if (!raw) {
        wrappedLines.push('');
        return;
      }
      if (draft.autoWidth) {
        wrappedLines.push(raw);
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
      const ly = y + pad + idx * lineH;
      ctx.fillText(line, drawX, ly);
    });

    const data = ctx.getImageData(0, 0, w, h).data;
    const mask = new Uint8Array(w * h);
    let minX = w;
    let maxX = -1;
    let minY = h;
    let maxY = -1;
    for (let py = 0; py < h; py++) {
      const row = py * w;
      for (let px = 0; px < w; px++) {
        const a = data[(row + px) * 4 + 3];
        if (a > 24) {
          mask[row + px] = a;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }

    if (maxX < minX || maxY < minY) return null;
    const selW = maxX - minX + 1;
    const selH = maxY - minY + 1;
    const contourStep = Math.max(1, Math.min(2, Math.round(Math.max(selW, selH) / 240)));
    const contourPath = maskToContourPath(mask, w, h, contourStep);

    return {
      type: 'mask',
      mask,
      maskWidth: w,
      maskHeight: h,
      contourPath,
      x: minX,
      y: minY,
      width: selW,
      height: selH,
      feather: 0,
    };
  }, []);

  // Text Draft Lifecycle Helpers
  const commitOrDiscardDraft = useCallback(() => {
    const draft = activeTextDraftRef.current;
    if (!draft) return null;
    activeTextDraftRef.current = null;
    setActiveTextDraft(null);

    const trimmed = (draft.text || '').trim();
    if (!trimmed) {
      // Discard: User entered no text or whitespace only. Do NOT create layer.
      setTextSettings({ ...DEFAULT_TEXT_STYLE });
      return null;
    }

    // Type Mask Tool: rasterize glyphs directly into a genuine pixel selection mask without adding a layer
    if (draft.isTypeMask) {
      const docW = currentWidth || 800;
      const docH = currentHeight || 600;
      const maskSel = rasterizeTextDraftToSelectionMask(draft, docW, docH);
      if (maskSel) {
        setActiveSelection((prev) =>
          combineSelections(prev, maskSel, selectionOpModeRef.current || 'replace', docW, docH)
        );
      }
      if (draft.targetLayerId && layersRef.current.some((l) => l.id === draft.targetLayerId)) {
        applyLayerSelection([draft.targetLayerId], draft.targetLayerId);
      } else {
        const fallbackRaster =
          layersRef.current.find((l) => l.type === 'image' || l.type === 'blank' || l.id === 'background') ||
          layersRef.current[0];
        if (fallbackRaster) {
          applyLayerSelection([fallbackRaster.id], fallbackRaster.id);
        }
      }
      setTextSettings({ ...DEFAULT_TEXT_STYLE });
      return null;
    }

    const newId = createUniqueLayerId('text', layersRef.current);
    const firstLine = trimmed.split('\n')[0].trim();
    const layerName = firstLine.length > 25 ? firstLine.slice(0, 25) + '...' : firstLine;
    const newTextLayer = {
      id: newId,
      name: layerName,
      type: 'text',
      text: draft.text,
      placeholder: '',
      x: draft.x,
      y: draft.y,
      width: draft.width,
      height: draft.height,
      autoWidth: draft.autoWidth,
      fontFamily: draft.fontFamily,
      fontSize: draft.fontSize,
      fontWeight: draft.fontWeight,
      fontStyle: draft.fontStyle,
      underline: draft.underline,
      color: draft.color || '#000000',
      align: draft.align,
      bgColor: draft.bgColor,
      strokeColor: draft.strokeColor,
      strokeWidth: draft.strokeWidth,
      shadowColor: draft.shadowColor,
      shadowBlur: draft.shadowBlur,
      shadowOffsetX: draft.shadowOffsetX,
      shadowOffsetY: draft.shadowOffsetY,
      letterSpacing: draft.letterSpacing,
      lineHeight: draft.lineHeight,
      textMode: draft.textMode || 'horizontal',
      orientation: draft.orientation || 'horizontal',
      isTypeMask: false,
      autoHeight: draft.autoHeight !== undefined ? draft.autoHeight : true,
      verticalDirection: draft.verticalDirection || 'rtl',
      pathLayerId: draft.pathLayerId || null,
      pathPoints: draft.pathPoints || null,
      pathClosed: draft.pathClosed !== undefined ? draft.pathClosed : true,
      pathStartOffset: draft.pathStartOffset ?? 0,
      pathEndOffset: draft.pathEndOffset ?? 100,
      pathBaselineShift: draft.pathBaselineShift ?? 0,
      reverseDirection: Boolean(draft.reverseDirection),
      flipSide: Boolean(draft.flipSide),
      shapeLayerId: draft.shapeLayerId || null,
      shapePoints: draft.shapePoints || null,
      shapePadding: draft.shapePadding ?? 14,
      warp: draft.warp || { style: 'none', orientation: 'horizontal', bend: 50, hDistortion: 0, vDistortion: 0 },
      kerning: draft.kerning ?? 0,
      tracking: draft.tracking ?? draft.letterSpacing ?? 0,
      horizontalScale: draft.horizontalScale ?? 100,
      verticalScale: draft.verticalScale ?? 100,
      baselineShift: draft.baselineShift ?? 0,
      indent: draft.indent ?? 0,
      paragraphSpacing: draft.paragraphSpacing ?? 0,
      allCaps: Boolean(draft.allCaps),
      smallCaps: Boolean(draft.smallCaps),
      superscript: Boolean(draft.superscript),
      subscript: Boolean(draft.subscript),
      strikethrough: Boolean(draft.strikethrough),
      skewX: draft.skewX ?? 0,
      skewY: draft.skewY ?? 0,
      locked: false,
      hidden: false,
      opacity: draft.opacity,
      rotation: draft.rotation,
    };

    const current = layersRef.current || [];
    const nextLayers = [...current, newTextLayer];
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    applyLayerSelection([newId], newId, nextLayers);
    setTextSettings({ ...DEFAULT_TEXT_STYLE });
    pushHistory(null, nextLayers, draft.isParagraph ? 'Create Paragraph Text' : 'Create Text Layer');
    return newId;
  }, [currentWidth, currentHeight, rasterizeTextDraftToSelectionMask, applyLayerSelection, pushHistory]);

  const discardDraft = useCallback(() => {
    activeTextDraftRef.current = null;
    setActiveTextDraft(null);
    setTextSettings({ ...DEFAULT_TEXT_STYLE });
  }, []);

  const handleUpdateDraftText = useCallback((val) => {
    setActiveTextDraft((prev) => {
      if (!prev) return null;
      if (prev.textMode === 'vertical') {
        const vDims = computeVerticalTextLayout(val || 'M', prev);
        const updated = {
          ...prev,
          text: val,
          width: vDims.width,
          height: prev.autoHeight !== false && !prev.isParagraph ? vDims.height : prev.height,
        };
        activeTextDraftRef.current = updated;
        return updated;
      }
      if (prev.textMode === 'path' || prev.textMode === 'shape') {
        const updated = { ...prev, text: val };
        activeTextDraftRef.current = updated;
        return updated;
      }
      const textDims = calculateTextDimensions(val || 'M', {
        fontSize: prev.fontSize,
        fontFamily: prev.fontFamily,
        fontWeight: prev.fontWeight,
        fontStyle: prev.fontStyle,
        letterSpacing: prev.letterSpacing,
        lineHeight: prev.lineHeight,
        width: prev.width,
        autoWidth: prev.autoWidth,
      });
      const updated = {
        ...prev,
        text: val,
        width: prev.autoWidth ? Math.max(textDims.width, 40) : prev.width,
        height: textDims.height,
      };
      activeTextDraftRef.current = updated;
      return updated;
    });
  }, [currentWidth]);

  // Recalculate active draft & text layer bounds whenever web fonts finish loading
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts?.addEventListener) return;
    const handleFontsLoaded = () => {
      const draft = activeTextDraftRef.current;
      if (draft && draft.textMode !== 'vertical' && draft.textMode !== 'path' && draft.textMode !== 'shape') {
        const dims = calculateTextDimensions(draft.text || 'M', {
          fontSize: draft.fontSize,
          fontFamily: draft.fontFamily,
          fontWeight: draft.fontWeight,
          fontStyle: draft.fontStyle,
          letterSpacing: draft.letterSpacing,
          lineHeight: draft.lineHeight,
          width: draft.width,
          autoWidth: draft.autoWidth,
        });
        const nextW = draft.autoWidth ? Math.max(dims.width, 40) : draft.width;
        if (nextW !== draft.width || dims.height !== draft.height) {
          const nextDraft = { ...draft, width: nextW, height: dims.height };
          activeTextDraftRef.current = nextDraft;
          setActiveTextDraft(nextDraft);
        }
      }
      const current = layersRef.current || [];
      let changed = false;
      const nextLayers = current.map((l) => {
        if (l.type !== 'text') return l;
        const mode = l.textMode || (l.orientation === 'vertical' ? 'vertical' : 'horizontal');
        if (mode === 'vertical' || mode === 'path' || mode === 'shape') return l;
        const dims = calculateTextDimensions(l.text || 'M', {
          fontSize: l.fontSize,
          fontFamily: l.fontFamily,
          fontWeight: l.fontWeight,
          fontStyle: l.fontStyle,
          letterSpacing: l.letterSpacing,
          lineHeight: l.lineHeight,
          width: l.width,
          autoWidth: l.autoWidth,
        });
        const nextW = l.autoWidth ? Math.max(dims.width, 40) : l.width;
        if (nextW !== l.width || dims.height !== l.height) {
          changed = true;
          return { ...l, width: nextW, height: dims.height };
        }
        return l;
      });
      if (changed) {
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        const docId = activeDocumentIdRef?.current;
        if (docId) {
          const existing = documentStoreRef.current.get(docId);
          if (existing && !existing.isDirty) {
            existing.savedContentSignature = computeDocumentContentSignature({
              layers: nextLayers,
              width: existing.width ?? 0,
              height: existing.height ?? 0,
              canvasBgOption: existing.canvasBgOption ?? 'transparent',
              canvasCustomColor: existing.canvasCustomColor ?? '#222222',
              resolution: existing.resolution ?? 72,
              canvas: existing.history?.[existing.historyIndex]?.canvas || existing.canvas || null,
            });
            documentStoreRef.current.set(docId, existing);
          }
        }
      }
    };
    document.fonts.addEventListener('loadingdone', handleFontsLoaded);
    return () => document.fonts.removeEventListener('loadingdone', handleFontsLoaded);
  }, []);

  // Ensure draft bounds stay synchronized on the next animation frame after any typography change
  useEffect(() => {
    const draft = activeTextDraftRef.current;
    if (!draft) return;
    const mode = draft.textMode || (draft.orientation === 'vertical' ? 'vertical' : 'horizontal');
    if (mode === 'vertical' || mode === 'path' || mode === 'shape') return;
    const rafId = requestAnimationFrame(() => {
      const latest = activeTextDraftRef.current;
      if (!latest) return;
      const dims = calculateTextDimensions(latest.text || 'M', {
        fontSize: latest.fontSize,
        fontFamily: latest.fontFamily,
        fontWeight: latest.fontWeight,
        fontStyle: latest.fontStyle,
        letterSpacing: latest.letterSpacing,
        lineHeight: latest.lineHeight,
        width: latest.width,
        autoWidth: latest.autoWidth,
      });
      const nextW = latest.autoWidth ? Math.max(dims.width, 40) : latest.width;
      if (nextW !== latest.width || dims.height !== latest.height) {
        const nextDraft = { ...latest, width: nextW, height: dims.height };
        activeTextDraftRef.current = nextDraft;
        setActiveTextDraft(nextDraft);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [
    activeTextDraft?.text,
    activeTextDraft?.fontSize,
    activeTextDraft?.fontFamily,
    activeTextDraft?.fontWeight,
    activeTextDraft?.fontStyle,
    activeTextDraft?.letterSpacing,
    activeTextDraft?.lineHeight,
    activeTextDraft?.autoWidth,
  ]);

  const handleUpdateTextSettings = useCallback((updater) => {
    setTextSettings((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next.fontFamily && next.fontFamily !== prev.fontFamily) {
        loadGoogleFont(next.fontFamily);
      }
      return next;
    });

    if (activeTextDraftRef.current) {
      setActiveTextDraft((prevDraft) => {
        if (!prevDraft) return null;
        const next = typeof updater === 'function' ? updater(prevDraft) : updater;
        const mergedDraft = { ...prevDraft, ...next };
        const draftMode = mergedDraft.textMode || (mergedDraft.orientation === 'vertical' ? 'vertical' : 'horizontal');
        if (draftMode === 'vertical') {
          const vDims = computeVerticalTextLayout(mergedDraft.text || 'M', mergedDraft);
          mergedDraft.width = vDims.width;
          if (mergedDraft.autoHeight !== false && !mergedDraft.isParagraph) {
            mergedDraft.height = vDims.height;
          }
        } else if (draftMode !== 'path' && draftMode !== 'shape') {
          const reDims = calculateTextDimensions(mergedDraft.text || 'M', {
            fontSize: mergedDraft.fontSize,
            fontFamily: mergedDraft.fontFamily,
            fontWeight: mergedDraft.fontWeight,
            fontStyle: mergedDraft.fontStyle,
            letterSpacing: mergedDraft.letterSpacing,
            lineHeight: mergedDraft.lineHeight,
            width: mergedDraft.width,
            autoWidth: mergedDraft.autoWidth,
          });
          if (mergedDraft.autoWidth) {
            mergedDraft.width = Math.max(reDims.width, 40);
          }
          mergedDraft.height = reDims.height;
        }
        activeTextDraftRef.current = mergedDraft;
        return mergedDraft;
      });
    }
  }, []);

  const handleOpenWarpModal = useCallback((layerId) => {
    let targetId = layerId || selectedLayerIdRef.current || selectedLayerId;
    if ((targetId === 'draft' || !targetId) && activeTextDraftRef.current) {
      const committed = commitOrDiscardDraftRef.current?.();
      if (committed?.id) targetId = committed.id;
    }
    if (!targetId) return;
    const layer = (layersRef.current || []).find((l) => l.id === targetId);
    if (!layer || layer.type !== 'text') return;
    warpPreviewBackupRef.current = {
      layersSnapshot: JSON.parse(JSON.stringify(layersRef.current || [])),
      text: layer.text,
      textMode: layer.textMode || 'horizontal',
      pathType: layer.pathType || 'circle',
      pathLayerId: layer.pathLayerId || '',
      pathBottomText: layer.pathBottomText || '',
      pathPlacement: layer.pathPlacement || 'center',
      radius: layer.radius,
      radiusY: layer.radiusY,
      startAngle: layer.startAngle,
      endAngle: layer.endAngle,
      pathSpacingPct: layer.pathSpacingPct,
      flipSide: layer.flipSide,
      reverseDirection: layer.reverseDirection,
      transformAlongPath: layer.transformAlongPath,
      align: layer.align,
      offsetX: layer.offsetX,
      offsetY: layer.offsetY,
      warp: layer.warp ? { ...layer.warp } : { style: 'none', orientation: 'horizontal', bend: 0, hDistortion: 0, vDistortion: 0 },
      extrusion3D: layer.extrusion3D ? { ...layer.extrusion3D } : { enabled: false },
      textStyleId: layer.textStyleId || null,
      fontWeight: layer.fontWeight,
      letterSpacing: layer.letterSpacing,
      color: layer.color,
      strokeWidth: layer.strokeWidth,
      strokeColor: layer.strokeColor,
      shadowBlur: layer.shadowBlur,
      blendMode: layer.blendMode,
      opacity: layer.opacity,
      fillOpacity: layer.fillOpacity,
      styles: layer.styles ? JSON.parse(JSON.stringify(layer.styles)) : undefined,
    };
    setWarpModalLayerId(targetId);
  }, [selectedLayerId]);

  const handlePreviewWarp = useCallback((stylePatch) => {
    if (!warpModalLayerId) return;
    const snapshot = warpPreviewBackupRef.current?.layersSnapshot;
    if (stylePatch === null && snapshot) {
      const snap = JSON.parse(JSON.stringify(snapshot));
      layersRef.current = snap;
      setLayers(snap);
      return;
    }
    const patch = stylePatch?.style !== undefined ? { warp: stylePatch } : (stylePatch || {});
    const safePatch = { ...patch };
    delete safePatch.layersSnapshot;
    delete safePatch.text;
    setLayers((prev) => {
      let base = prev || [];
      if (safePatch.textMode && safePatch.textMode !== 'path' && snapshot) {
        const snapIds = new Set(snapshot.map((l) => l.id));
        base = base.filter((l) => snapIds.has(l.id) || !String(l.id).startsWith('shape-path-'));
      }
      const next = base.map((l) => (l.id === warpModalLayerId ? { ...l, ...safePatch } : l));
      layersRef.current = next;
      return next;
    });
  }, [warpModalLayerId]);

  const handleApplyWarp = useCallback((stylePatch) => {
    if (!warpModalLayerId) return;
    const patch = stylePatch?.style !== undefined ? { warp: stylePatch } : (stylePatch || {});
    const snapshot = warpPreviewBackupRef.current?.layersSnapshot;
    let base = layersRef.current || [];
    if (patch.textMode && patch.textMode !== 'path' && snapshot) {
      const snapIds = new Set(snapshot.map((l) => l.id));
      base = base.filter((l) => snapIds.has(l.id) || !String(l.id).startsWith('shape-path-'));
    }
    const nextLayers = base.map((l) =>
      l.id === warpModalLayerId ? { ...l, ...patch } : l
    );
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    pushHistory(null, nextLayers, 'Apply Text Style');
    warpPreviewBackupRef.current = null;
    setWarpModalLayerId(null);
  }, [warpModalLayerId, pushHistory]);

  const handleCancelWarp = useCallback(() => {
    if (warpModalLayerId && warpPreviewBackupRef.current?.layersSnapshot) {
      const restored = JSON.parse(JSON.stringify(warpPreviewBackupRef.current.layersSnapshot));
      layersRef.current = restored;
      setLayers(restored);
    }
    warpPreviewBackupRef.current = null;
    setWarpModalLayerId(null);
  }, [warpModalLayerId]);

  const handleApplyGroupPreset = useCallback((preset, draftState) => {
    if (!warpModalLayerId) return;
    const curLayers = layersRef.current || [];
    const targetText = curLayers.find((l) => l.id === warpModalLayerId);
    if (!targetText) return;
    const groupId = `group-ts-${Date.now()}`;
    const cx = (targetText.x || 120) + (targetText.width || 220) / 2;
    const cy = (targetText.y || 120) + (targetText.height || 120) / 2;
    const r = Math.max(80, Number(draftState.radius) || 130);
    const isBadge = preset.groupTemplate === 'circular-badge' || preset.groupTemplate === 'vintage-stamp';
    const groupLayer = {
      id: groupId,
      name: preset.label,
      type: 'group',
      isGroup: true,
      expanded: true,
      visible: true,
      hidden: false,
      opacity: 100,
    };
    const decorShapes = isBadge
      ? [
        {
          id: `shape-ring-outer-${Date.now()}`,
          name: `${preset.label} Outer Ring`,
          type: 'shape',
          shapeType: 'circle',
          parentId: groupId,
          x: Math.round(cx - (r + 36)),
          y: Math.round(cy - (r + 36)),
          width: (r + 36) * 2,
          height: (r + 36) * 2,
          fillColor: preset.groupTemplate === 'vintage-stamp' ? 'transparent' : '#4c1d95',
          strokeColor: preset.groupTemplate === 'vintage-stamp' ? '#dc2626' : '#fbbf24',
          strokeWidth: 4,
          opacity: 100,
          rotation: 0,
        },
      ]
      : [
        {
          id: `shape-ribbon-${Date.now()}`,
          name: `${preset.label} Banner`,
          type: 'shape',
          shapeType: 'rounded-rect',
          parentId: groupId,
          x: Math.round((targetText.x || 100) - 24),
          y: Math.round((targetText.y || 100) - 14),
          width: Math.max(180, (targetText.width || 200) + 48),
          height: Math.max(54, (targetText.height || 44) + 28),
          borderRadius: 12,
          fillColor: '#6d28d9',
          strokeColor: '#c084fc',
          strokeWidth: 2,
          opacity: 100,
          rotation: 0,
        },
      ];
    const updatedText = { ...targetText, ...draftState, textStyleId: preset.id, parentId: groupId };
    const nextLayers = curLayers.filter((l) => l.id !== targetText.id);
    nextLayers.push(groupLayer, ...decorShapes, updatedText);
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    applyLayerSelection([updatedText.id], updatedText.id, nextLayers);
    pushHistory(null, nextLayers, `Apply ${preset.label}`);
    warpPreviewBackupRef.current = null;
    setWarpModalLayerId(null);
  }, [warpModalLayerId, applyLayerSelection, pushHistory]);

  const handleSelectPathTypeForText = useCallback((textLayerId, pathType, draftState = {}) => {
    const curLayers = layersRef.current || [];
    const txt = curLayers.find((l) => l.id === textLayerId);
    if (!txt) return null;
    const r = Math.max(40, Number(draftState.radius) || 120);
    const ry = pathType === 'ellipse' ? Math.max(30, Number(draftState.radiusY) || Math.round(r * 0.65)) : r;
    const existingPath = txt.pathLayerId ? curLayers.find((l) => l.id === txt.pathLayerId) : null;
    const cx = existingPath ? (existingPath.x || 0) + (existingPath.width || r * 2) / 2 : (txt.x || 120) + (txt.width || 160) / 2;
    const cy = existingPath ? (existingPath.y || 0) + (existingPath.height || ry * 2) / 2 : (txt.y || 120) + (txt.height || 50) / 2;
    const isClosed = pathType === 'circle' || pathType === 'ellipse';
    const pathId = existingPath ? existingPath.id : `shape-path-${Date.now()}`;

    let shapePatch;
    if (pathType === 'circle' || pathType === 'ellipse') {
      shapePatch = {
        name: pathType === 'circle' ? 'Circle Path' : 'Ellipse Path',
        shapeType: pathType,
        closed: true,
        points: undefined,
        x: Math.round(cx - r),
        y: Math.round(cy - ry),
        width: Math.round(r * 2),
        height: Math.round(ry * 2),
      };
    } else {
      const pw = Math.round(r * 2);
      const ph = 90;
      shapePatch = {
        name: pathType === 'arc' ? 'Arc Path' : 'Custom Bezier Path',
        shapeType: 'custom-path',
        closed: false,
        x: Math.round(cx - pw / 2),
        y: Math.round(cy - ph / 2),
        width: pw,
        height: ph,
        pathWidth: pw,
        pathHeight: ph,
        points: [
          { x: 0, y: 70, cp2: { x: pw * 0.28, y: 0 } },
          { x: pw, y: 70, cp1: { x: pw * 0.72, y: 0 } },
        ],
      };
    }

    let nextLayers;
    if (existingPath) {
      nextLayers = curLayers.map((l) => {
        if (l.id === existingPath.id) return { ...l, ...shapePatch };
        if (l.id === txt.id) return { ...l, textMode: 'path', pathType, pathLayerId: pathId, pathClosed: isClosed };
        return l;
      });
    } else {
      const newPathLayer = {
        id: pathId,
        type: 'shape',
        fillColor: 'transparent',
        strokeColor: '#8b5cf6',
        strokeWidth: 1.5,
        opacity: 100,
        rotation: 0,
        ...shapePatch,
      };
      const txtIdx = curLayers.findIndex((l) => l.id === txt.id);
      nextLayers = curLayers.map((l) =>
        l.id === txt.id ? { ...l, textMode: 'path', pathType, pathLayerId: pathId, pathClosed: isClosed } : l
      );
      nextLayers.splice(Math.max(0, txtIdx), 0, newPathLayer);
    }
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    return pathId;
  }, []);

  const handleStartCustomPathForText = useCallback((textLayerId) => {
    const curLayers = layersRef.current || [];
    const txt = curLayers.find((l) => l.id === textLayerId);
    if (!txt) return;
    const sx = Math.max(40, txt.x || 120);
    const sy = Math.max(40, (txt.y || 120) + 40);
    const pw = Math.max(240, txt.width || 240);
    const curveLayer = {
      id: `shape-path-${Date.now()}`,
      name: 'Text Bezier Path',
      type: 'shape',
      shapeType: 'custom-path',
      closed: false,
      x: sx,
      y: sy,
      width: pw,
      height: 80,
      pathWidth: pw,
      pathHeight: 80,
      fillColor: 'transparent',
      strokeColor: 'rgba(135, 59, 250, 0.5)',
      strokeWidth: 1.5,
      opacity: 100,
      rotation: 0,
      points: [
        { x: 0, y: 50, cp2: { x: pw * 0.3, y: 0 } },
        { x: pw, y: 50, cp1: { x: pw * 0.7, y: 0 } },
      ],
    };
    const updatedText = { ...txt, textMode: 'path', pathType: 'shape', pathLayerId: curveLayer.id, pathClosed: false };
    const nextLayers = curLayers.map((l) => (l.id === txt.id ? updatedText : l));
    nextLayers.splice(nextLayers.findIndex((l) => l.id === txt.id), 0, curveLayer);
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    setEditingShapePathLayerId(curveLayer.id);
    applyLayerSelection([curveLayer.id], curveLayer.id, nextLayers);
    pushHistory(null, nextLayers, 'Create Custom Text Path');
    warpPreviewBackupRef.current = null;
    setWarpModalLayerId(null);
  }, [applyLayerSelection, pushHistory]);

  const handleUpdateLayer = useCallback(
    (id, updates, commitHistory = false) => {
      if (updates.fontFamily) {
        loadGoogleFont(updates.fontFamily);
      }

      if (activeTextDraftRef.current && (!id || id === 'draft' || id === activeTextDraftRef.current.id)) {
        const currentDraft = activeTextDraftRef.current;
        const mergedDraft = { ...currentDraft, ...updates };
        const draftMode = mergedDraft.textMode || (mergedDraft.orientation === 'vertical' ? 'vertical' : 'horizontal');
        if (draftMode === 'vertical') {
          const vDims = computeVerticalTextLayout(mergedDraft.text || 'M', mergedDraft);
          mergedDraft.width = updates.width !== undefined ? updates.width : vDims.width;
          if (mergedDraft.autoHeight !== false && !mergedDraft.isParagraph && updates.height === undefined) {
            mergedDraft.height = vDims.height;
          }
        } else if (draftMode !== 'path' && draftMode !== 'shape') {
          const reDims = calculateTextDimensions(mergedDraft.text || 'M', {
            fontSize: mergedDraft.fontSize,
            fontFamily: mergedDraft.fontFamily,
            fontWeight: mergedDraft.fontWeight,
            fontStyle: mergedDraft.fontStyle,
            letterSpacing: mergedDraft.letterSpacing,
            lineHeight: mergedDraft.lineHeight,
            width: mergedDraft.width,
            autoWidth: mergedDraft.autoWidth,
          });
          if (mergedDraft.autoWidth) {
            mergedDraft.width = Math.max(reDims.width, 40);
          }
          mergedDraft.height = reDims.height;
        }
        setActiveTextDraft(mergedDraft);
        activeTextDraftRef.current = mergedDraft;

        if (updates.fontFamily) {
          const requestedFont = updates.fontFamily;
          loadGoogleFont(requestedFont).then((ok) => {
            if (!ok || !activeTextDraftRef.current || activeTextDraftRef.current.fontFamily !== requestedFont) return;
            const latestDraft = activeTextDraftRef.current;
            const latestMode = latestDraft.textMode || (latestDraft.orientation === 'vertical' ? 'vertical' : 'horizontal');
            if (latestMode === 'vertical' || latestMode === 'path' || latestMode === 'shape') return;
            const fontDims = calculateTextDimensions(latestDraft.text || 'M', {
              fontSize: latestDraft.fontSize,
              fontFamily: latestDraft.fontFamily,
              fontWeight: latestDraft.fontWeight,
              fontStyle: latestDraft.fontStyle,
              letterSpacing: latestDraft.letterSpacing,
              lineHeight: latestDraft.lineHeight,
              width: latestDraft.width,
              autoWidth: latestDraft.autoWidth,
            });
            const nextDraft = {
              ...latestDraft,
              ...(latestDraft.autoWidth ? { width: Math.max(fontDims.width, 40) } : {}),
              height: fontDims.height,
            };
            activeTextDraftRef.current = nextDraft;
            setActiveTextDraft(nextDraft);
          });
        }
        return;
      }

      const current = layersRef.current || [];
      const targetLayer = current.find((l) => l.id === id);

      let finalUpdates = { ...updates };
      if (updates.fontFamily && targetLayer && targetLayer.type === 'text') {
        const requestedFont = updates.fontFamily;
        loadGoogleFont(requestedFont).then((ok) => {
          if (!ok) return;
          const latest = (layersRef.current || []).find((l) => l.id === id);
          if (!latest || latest.type !== 'text' || latest.fontFamily !== requestedFont) return;
          const textToReMeasure = latest.text || '';
          const maxW = Math.max(100, (currentWidth || 1000) - (latest.x || 0) - 20);
          const reDims = calculateTextDimensions(textToReMeasure || 'M', {
            fontSize: latest.fontSize,
            fontFamily: latest.fontFamily,
            fontWeight: latest.fontWeight,
            fontStyle: latest.fontStyle,
            letterSpacing: latest.letterSpacing,
            lineHeight: latest.lineHeight,
            width: latest.width,
            autoWidth: latest.autoWidth,
            maxCanvasWidth: maxW,
          });
          setLayers((prev) => {
            const base = prev || layersRef.current || [];
            const next = base.map((l) =>
              l.id === id
                ? {
                  ...l,
                  ...(l.autoWidth ? { width: Math.max(reDims.width, 24) } : {}),
                  height: reDims.height,
                }
                : l
            );
            layersRef.current = next;
            return next;
          });
        });
      }
      if (targetLayer && targetLayer.type === 'text') {
        if (updates.text !== undefined && Array.isArray(targetLayer.richTextRuns) && updates.richTextRuns === undefined) {
          const syncedRuns = syncRunsWithText(
            targetLayer.richTextRuns,
            targetLayer.text || '',
            updates.text,
            extractBaseCharStyle(targetLayer)
          );
          finalUpdates.richTextRuns = syncedRuns;
        }
        const merged = { ...targetLayer, ...finalUpdates };
        const textToMeasure = (merged.text !== undefined ? merged.text : targetLayer.text) || '';
        const mode = merged.textMode || (merged.orientation === 'vertical' ? 'vertical' : 'horizontal');
        if (mode === 'vertical') {
          const vDims = computeVerticalTextLayout(textToMeasure || 'M', merged);
          finalUpdates.width = updates.width !== undefined ? updates.width : vDims.width;
          if (merged.autoHeight !== false && !merged.isParagraph && updates.height === undefined) {
            finalUpdates.height = vDims.height;
          }
        } else if (mode !== 'path' && mode !== 'shape') {
          const maxCanvasWidth = Math.max(100, (currentWidth || 1000) - (merged.x || 0) - 20);
          const textDims = calculateTextDimensions(textToMeasure || 'M', {
            fontSize: merged.fontSize,
            fontFamily: merged.fontFamily,
            fontWeight: merged.fontWeight,
            fontStyle: merged.fontStyle,
            letterSpacing: merged.letterSpacing,
            lineHeight: merged.lineHeight,
            width: merged.width,
            autoWidth: merged.autoWidth,
            maxCanvasWidth,
            richTextRuns: merged.richTextRuns,
            paragraphStyles: merged.paragraphStyles,
            wordSpacing: merged.wordSpacing,
            spaceBefore: merged.spaceBefore,
            spaceAfter: merged.spaceAfter,
            firstLineIndent: merged.firstLineIndent,
            leftIndent: merged.leftIndent,
            rightIndent: merged.rightIndent,
            listType: merged.listType,
            direction: merged.direction,
          });

          if (merged.autoWidth) {
            finalUpdates.width = Math.max(textDims.width, 24);
          }
          finalUpdates.height = updates.height !== undefined ? Math.max(textDims.height, updates.height) : textDims.height;
        }
      }

      setLayers((prev) => {
        const base = prev || layersRef.current || [];
        const next = base.map((l) => (l.id === id ? { ...l, ...finalUpdates } : l));
        layersRef.current = next;
        return next;
      });
      const nextLayers = current.map((l) =>
        l.id === id ? { ...l, ...finalUpdates } : l
      );
      layersRef.current = nextLayers;
      if (commitHistory) {
        pushHistory(null, nextLayers, 'Update Layer');
      }
    },
    [pushHistory, currentWidth]
  );

  const handleUpdateTextFormatting = useCallback(
    (changes, forceParagraph = false) => {
      const targetId = editingTextLayerIdRef.current || selectedLayerIdRef.current || selectedLayerId;
      const target = (layersRef.current || []).find((l) => l.id === targetId);
      if (!target || target.type !== 'text') return;
      const isEditing = editingTextLayerIdRef.current === target.id;
      const sel = textSelectionRef.current || { start: 0, end: 0 };
      const hasSel = isEditing && sel.start !== sel.end;
      const normalizedChanges = { ...(changes || {}) };
      if (normalizedChanges.textAlign !== undefined && normalizedChanges.align === undefined) {
        normalizedChanges.align = normalizedChanges.textAlign;
        delete normalizedChanges.textAlign;
      }
      const changeKeys = Object.keys(normalizedChanges);
      const isParaOnly = forceParagraph || (changeKeys.length > 0 && changeKeys.every((k) => PARAGRAPH_STYLE_KEYS.includes(k)));

      let updatedLayer;
      if (isParaOnly) {
        updatedLayer = applyParagraphStyleToSelection(target, sel.start, sel.end, normalizedChanges, isEditing);
      } else {
        updatedLayer = applyStyleToRange(target, hasSel ? sel.start : 0, hasSel ? sel.end : 0, normalizedChanges);
      }

      const diffPatch = {};
      Object.keys(updatedLayer).forEach((k) => {
        if (updatedLayer[k] !== target[k]) {
          diffPatch[k] = updatedLayer[k];
        }
      });
      if (updatedLayer.richTextRuns === undefined && target.richTextRuns !== undefined) {
        diffPatch.richTextRuns = undefined;
      }
      textSelectionRef.current = sel;
      handleUpdateLayer(target.id, diffPatch, true);

      if (isEditing && typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          const activeEl = document.activeElement;
          const inToolbarInput =
            activeEl &&
            ['INPUT', 'SELECT', 'TEXTAREA'].includes(activeEl.tagName) &&
            (activeEl.closest('[data-testid="contextual-toolbar"]') ||
              activeEl.closest('[data-testid="dockable-panel-host"]'));
          if (!inToolbarInput && textEditorRef.current) {
            textEditorRef.current.focus();
            if (textEditorRef.current.getAttribute('data-rich-text-editor') === 'true') {
              restorePlainTextSelection(textEditorRef.current, sel.start, sel.end);
            } else if (typeof textEditorRef.current.setSelectionRange === 'function') {
              textEditorRef.current.setSelectionRange(sel.start, sel.end);
            }
          }
        });
      }
    },
    [selectedLayerId, handleUpdateLayer]
  );

  const handleChangeInputLanguage = useCallback(
    async (nextLang) => {
      setInputLanguage(nextLang);
      const recommendedFont = getDefaultFontForLanguage(nextLang);
      if (!recommendedFont) return;
      const activeTextLayer = (layersRef.current || []).find(
        (l) => l.id === selectedLayerId && l.type === 'text'
      );
      const currentFont = activeTextLayer ? activeTextLayer.fontFamily : textSettings.fontFamily;
      if (!isFontCompatibleWithLanguage(currentFont, nextLang)) {
        await loadGoogleFont(recommendedFont);
        if (activeTextLayer) {
          handleUpdateLayer(activeTextLayer.id, { fontFamily: recommendedFont }, true);
        } else {
          setTextSettings((prev) => ({ ...prev, fontFamily: recommendedFont }));
        }
        if (activeTextDraftRef.current) {
          const prevDraft = activeTextDraftRef.current;
          const reDims = calculateTextDimensions(prevDraft.text || 'M', {
            fontSize: prevDraft.fontSize,
            fontFamily: recommendedFont,
            fontWeight: prevDraft.fontWeight,
            fontStyle: prevDraft.fontStyle,
            letterSpacing: prevDraft.letterSpacing,
            lineHeight: prevDraft.lineHeight,
            width: prevDraft.width,
            autoWidth: prevDraft.autoWidth,
          });
          const updatedDraft = {
            ...prevDraft,
            fontFamily: recommendedFont,
            ...(prevDraft.autoWidth ? { width: Math.max(reDims.width, 40) } : {}),
            height: reDims.height,
          };
          setActiveTextDraft(updatedDraft);
          activeTextDraftRef.current = updatedDraft;
        }
      }
    },
    [selectedLayerId, textSettings.fontFamily, handleUpdateLayer]
  );

  const activeInlineTextCommit = useCallback(
    (nextText) => {
      if (editingTextLayerId) {
        handleUpdateLayer(editingTextLayerId, {
          text: nextText,
          name: nextText.trim() ? nextText.slice(0, 30) : 'Text Layer',
        });
      } else if (activeTextDraftRef.current) {
        handleUpdateDraftText(nextText);
      }
    },
    [editingTextLayerId, handleUpdateLayer, handleUpdateDraftText]
  );

  const inlineTranslit = useTransliterationInput({
    inputLanguage,
    inputRef: textEditorRef,
    onCommitText: activeInlineTextCommit,
  });

  const handleUpdateMultipleLayers = useCallback(
    (updatesMap, commitHistory = false) => {
      const current = layersRef.current || [];
      const nextLayers = current.map((l) => {
        if (updatesMap[l.id]) {
          return { ...l, ...updatesMap[l.id] };
        }
        return l;
      });
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      if (commitHistory) {
        pushHistory(null, nextLayers, 'Transform Multiple Objects');
      }
    },
    [pushHistory]
  );

  // Text Editing lifecycle helpers
  const startEditingText = useCallback((layerId, clickEvent = null) => {
    if (!layerId) return;
    commitOrDiscardDraft();

    const current = layersRef.current || [];
    const layer = current.find((l) => l.id === layerId);
    if (layer) {
      let caretOffset = null;
      if (clickEvent && clickEvent.clientX !== undefined && clickEvent.clientY !== undefined) {
        caretOffset = getCaretOffsetFromPoint(layerId, clickEvent.clientX, clickEvent.clientY);
      }
      pendingTextCaretOffsetRef.current = caretOffset;
      pendingTextFocusRef.current = true;
      editingStartedAtRef.current = Date.now();
      editingOriginalTextRef.current[layerId] = layer.text ?? '';
      applyLayerSelection([layerId], layerId, current);
      setEditingTextLayerId(layerId);
    }
  }, [commitOrDiscardDraft, applyLayerSelection]);

  const finishEditingText = useCallback(
    (layerId) => {
      commitOrDiscardDraft();

      setEditingTextLayerId((currentEditingId) => {
        const targetId = layerId || currentEditingId;
        if (!targetId) return null;
        const current = layersRef.current || [];
        const layer = current.find((l) => l.id === targetId);
        if (layer) {
          const trimmed = (layer.text || '').trim();
          if (!trimmed) {
            // Delete empty layer!
            const nextLayers = current.filter((l) => l.id !== targetId);
            layersRef.current = nextLayers;
            setLayers(nextLayers);
            applyLayerSelection([], null, nextLayers);
            pushHistory(null, nextLayers, 'Delete Empty Text Layer');
            return null;
          }

          const origText = editingOriginalTextRef.current[targetId];
          if (layer.text !== origText) {
            const firstLine = trimmed.split('\n')[0].trim();
            const layerName = firstLine.length > 25 ? firstLine.slice(0, 25) + '...' : firstLine;
            const updated = current.map((l) => (l.id === targetId ? { ...l, name: layerName } : l));
            layersRef.current = updated;
            setLayers(updated);
            pushHistory(null, updated, 'Edit Text');
          }
        }
        return null;
      });
      setTextSettings({ ...DEFAULT_TEXT_STYLE });
    },
    [commitOrDiscardDraft, pushHistory]
  );

  const cancelEditingText = useCallback(
    (layerId) => {
      discardDraft();

      const targetId = layerId || editingTextLayerId;
      if (!targetId) {
        setEditingTextLayerId(null);
        setTextSettings({ ...DEFAULT_TEXT_STYLE });
        return;
      }
      const origText = editingOriginalTextRef.current[targetId];
      const current = layersRef.current || [];
      const layer = current.find((l) => l.id === targetId);
      if (origText !== undefined) {
        const trimmedOrig = (origText || '').trim();
        const trimmedCurrent = (layer?.text || '').trim();
        if (!trimmedOrig && !trimmedCurrent) {
          // If empty text was cancelled without typing, remove it cleanly
          const nextLayers = current.filter((l) => l.id !== targetId);
          layersRef.current = nextLayers;
          setLayers(nextLayers);
          applyLayerSelection([], null, nextLayers);
        } else if (layer && origText !== layer.text) {
          handleUpdateLayer(targetId, { text: origText });
        }
      }
      setEditingTextLayerId(null);
      setTextSettings({ ...DEFAULT_TEXT_STYLE });
    },
    [discardDraft, editingTextLayerId, handleUpdateLayer]
  );

  commitOrDiscardDraftRef.current = commitOrDiscardDraft;
  finishEditingTextRef.current = finishEditingText;

  useEffect(() => {
    if ((editingTextLayerId || activeTextDraft) && pendingTextFocusRef.current) {
      pendingTextFocusRef.current = false;
      const timer = setTimeout(() => {
        const el =
          textEditorRef.current || document.querySelector('[data-text-editor="true"]');
        if (el) {
          el.focus();
          if (typeof el.setSelectionRange === 'function') {
            const len = (el.value || '').length;
            const pos =
              pendingTextCaretOffsetRef.current !== null
                ? Math.max(0, Math.min(pendingTextCaretOffsetRef.current, len))
                : len;
            el.setSelectionRange(pos, pos);
          }
          pendingTextCaretOffsetRef.current = null;
        }
      }, 15);
      return () => clearTimeout(timer);
    }
  }, [editingTextLayerId, activeTextDraft]);

  // Cleanup any legacy empty text layers from broken placeholder workflow
  useEffect(() => {
    const current = layersRef.current || [];
    const hasEmptyTextLayers = current.some(
      (l) =>
        l.type === 'text' &&
        l.id !== editingTextLayerId &&
        (!l.text ||
          !l.text.trim() ||
          l.text === 'Type text here...' ||
          l.text === 'Type your text here' ||
          l.text === 'Type paragraph text here...')
    );
    if (hasEmptyTextLayers) {
      const cleaned = current.filter(
        (l) =>
          !(
            l.type === 'text' &&
            l.id !== editingTextLayerId &&
            (!l.text ||
              !l.text.trim() ||
              l.text === 'Type text here...' ||
              l.text === 'Type your text here' ||
              l.text === 'Type paragraph text here...')
          )
      );
      layersRef.current = cleaned;
      setLayers(cleaned);
      if (selectedLayerId && !cleaned.some((l) => l.id === selectedLayerId)) {
        const nextId = cleaned[cleaned.length - 1]?.id || null;
        applyLayerSelection(nextId ? [nextId] : [], nextId, cleaned);
      }
    }
  }, [layers, editingTextLayerId, selectedLayerId]);

  const handleSelectLayers = useCallback(
    (ids) => {
      applyLayerSelection(ids);
    },
    [applyLayerSelection]
  );

  const handleSelectLayer = useCallback(
    (layerId, isMulti = false, isRange = false) => {
      if (!layerId) {
        applyLayerSelection([]);
        return;
      }
      const list = layersRef.current || [];
      const curSelectedIds = selectedLayerIdsRef.current || [];
      const anchorId =
        selectedLayerIdRef.current ||
        (curSelectedIds.length > 0 ? curSelectedIds[curSelectedIds.length - 1] : null);

      if (isRange && anchorId) {
        const isCollapsedChild = (item) => {
          let pid = item?.parentId;
          while (pid) {
            const p = list.find((g) => g.id === pid);
            if (p && p.expanded === false) return true;
            pid = p?.parentId;
          }
          return false;
        };
        const visibleList = list.filter((l) => !isCollapsedChild(l));
        const idx1 = visibleList.findIndex((l) => l.id === anchorId);
        const idx2 = visibleList.findIndex((l) => l.id === layerId);
        if (idx1 !== -1 && idx2 !== -1) {
          const start = Math.min(idx1, idx2);
          const end = Math.max(idx1, idx2);
          const rangeIds = visibleList.slice(start, end + 1).map((l) => l.id);
          applyLayerSelection(rangeIds, layerId, list);
          return;
        }
      }

      if (isMulti) {
        const exists = curSelectedIds.includes(layerId);
        const next = exists
          ? curSelectedIds.filter((id) => id !== layerId)
          : Array.from(new Set([...curSelectedIds, layerId]));
        applyLayerSelection(next, exists ? null : layerId, list);
        return;
      }

      applyLayerSelection([layerId], layerId, list);
    },
    [applyLayerSelection]
  );

  const handleDeleteLayer = useCallback(
    (id) => {
      const target = layersRef.current.find((l) => l.id === id);
      if (!target || target.locked) return;
      const descIds = target.type === 'group' || target.isGroup ? getDescendantIds(id, layersRef.current) : [];
      const deleteSet = new Set([id, ...descIds]);
      const nextLayers = layersRef.current.filter((l) => !deleteSet.has(l.id));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      const remaining = (selectedLayerIdsRef.current || []).filter((x) => !deleteSet.has(x));
      applyLayerSelection(
        remaining,
        deleteSet.has(selectedLayerIdRef.current) ? null : selectedLayerIdRef.current,
        nextLayers
      );
      pushHistory(null, nextLayers, 'Delete Layer');
    },
    [applyLayerSelection, pushHistory]
  );

  const handleDeleteSelectedLayers = useCallback(() => {
    const ids =
      selectedLayerIdsRef.current.length > 0
        ? selectedLayerIdsRef.current
        : selectedLayerIdRef.current
          ? [selectedLayerIdRef.current]
          : [];
    const deletableIds = ids.filter((id) => {
      const l = layersRef.current.find((x) => x.id === id);
      return l && !l.locked;
    });
    if (deletableIds.length === 0) return;
    const nextLayers = layersRef.current.filter((l) => !deletableIds.includes(l.id));
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    const remaining = (selectedLayerIdsRef.current || []).filter((id) => !deletableIds.includes(id));
    applyLayerSelection(
      remaining,
      deletableIds.includes(selectedLayerIdRef.current) ? null : selectedLayerIdRef.current,
      nextLayers
    );
    pushHistory(null, nextLayers, `Delete ${deletableIds.length} Layers`);
  }, [applyLayerSelection, pushHistory]);

  const handleDuplicateLayer = useCallback(
    (id) => {
      const targetLayer = layersRef.current.find((l) => l.id === id);
      if (!targetLayer) return;
      const result = duplicateLayerHierarchy(layersRef.current, id, {
        offsetX: 24,
        offsetY: 24,
        generateName: generateDuplicateLayerName,
      });
      if (!result) return;
      const { nextLayers, duplicatedTopId } = result;
      const isGroup = Boolean(targetLayer.type === 'group' || targetLayer.isGroup);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([duplicatedTopId], duplicatedTopId, nextLayers);
      setActiveTool('move');
      pushHistory(null, nextLayers, isGroup ? 'Duplicate Group' : 'Duplicate Layer');
      markActiveDocDirty?.();
    },
    [applyLayerSelection, markActiveDocDirty, pushHistory]
  );

  const handleDuplicateSelectedLayers = useCallback(() => {
    const ids =
      selectedLayerIdsRef.current.length > 0
        ? selectedLayerIdsRef.current
        : selectedLayerIdRef.current
          ? [selectedLayerIdRef.current]
          : [];
    if (ids.length === 0) return;
    const runningLayers = [...layersRef.current];
    const newLayers = [];
    const newIds = [];
    layersRef.current.forEach((layer) => {
      newLayers.push(layer);
      if (ids.includes(layer.id)) {
        const dupId = createUniqueLayerId(layer.type || 'layer', runningLayers);
        const dupName = generateDuplicateLayerName(layer.name || 'Layer', runningLayers);
        const dup = {
          ...JSON.parse(JSON.stringify(layer)),
          id: dupId,
          name: dupName,
          isBackground: false,
          x: (layer.x || 0) + 20,
          y: (layer.y || 0) + 20,
        };
        newLayers.push(dup);
        runningLayers.push(dup);
        newIds.push(dupId);
      }
    });
    setLayers(newLayers);
    layersRef.current = newLayers;
    applyLayerSelection(newIds, newIds[newIds.length - 1] || null, newLayers);
    pushHistory(null, newLayers, `Duplicate ${ids.length} Layers`);
  }, [applyLayerSelection, pushHistory]);

  const handleAlignSelectedLayers = useCallback((mode) => {
    const ids = selectedLayerIds.length > 0 ? selectedLayerIds : selectedLayerId ? [selectedLayerId] : [];
    if (ids.length === 0) return;
    const currentLayers = layersRef.current;
    const targetLayers = currentLayers.filter((l) => ids.includes(l.id));
    if (targetLayers.length === 0) return;

    if (targetLayers.length === 1) {
      const layer = targetLayers[0];
      const lW = layer.width || 100;
      const lH = layer.height || 100;
      const cW = currentWidth || 800;
      const cH = currentHeight || 600;
      let newX = layer.x;
      let newY = layer.y;
      if (mode === 'left') newX = 0;
      else if (mode === 'center-h') newX = Math.round((cW - lW) / 2);
      else if (mode === 'right') newX = Math.round(cW - lW);
      else if (mode === 'top') newY = 0;
      else if (mode === 'middle-v') newY = Math.round((cH - lH) / 2);
      else if (mode === 'bottom') newY = Math.round(cH - lH);
      handleUpdateLayer(layer.id, { x: newX, y: newY }, true);
      return;
    }

    const minX = Math.min(...targetLayers.map((l) => l.x || 0));
    const minY = Math.min(...targetLayers.map((l) => l.y || 0));
    const maxX = Math.max(...targetLayers.map((l) => (l.x || 0) + (l.width || 0)));
    const maxY = Math.max(...targetLayers.map((l) => (l.y || 0) + (l.height || 0)));
    const centerX = minX + (maxX - minX) / 2;
    const centerY = minY + (maxY - minY) / 2;

    const nextLayers = currentLayers.map((layer) => {
      if (!ids.includes(layer.id) || layer.locked) return layer;
      const lW = layer.width || 0;
      const lH = layer.height || 0;
      let newX = layer.x;
      let newY = layer.y;
      if (mode === 'left') newX = minX;
      else if (mode === 'center-h') newX = Math.round(centerX - lW / 2);
      else if (mode === 'right') newX = Math.round(maxX - lW);
      else if (mode === 'top') newY = minY;
      else if (mode === 'middle-v') newY = Math.round(centerY - lH / 2);
      else if (mode === 'bottom') newY = Math.round(maxY - lH);
      return { ...layer, x: newX, y: newY };
    });

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    pushHistory(null, nextLayers, `Align Layers (${mode})`);
  }, [selectedLayerIds, selectedLayerId, currentWidth, currentHeight, handleUpdateLayer, pushHistory]);

  const handleDistributeSelectedLayers = useCallback((axis) => {
    const ids = selectedLayerIds.length > 1 ? selectedLayerIds : [];
    if (ids.length < 3) return;
    const currentLayers = layersRef.current;
    const targetLayers = currentLayers.filter((l) => ids.includes(l.id));
    if (targetLayers.length < 3) return;

    if (axis === 'horizontal') {
      const sorted = [...targetLayers].sort((a, b) => (a.x || 0) - (b.x || 0));
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const totalDist = (last.x || 0) + (last.width || 0) - (first.x || 0);
      const sumWidths = sorted.reduce((sum, l) => sum + (l.width || 0), 0);
      const remainingSpace = totalDist - sumWidths;
      const gap = remainingSpace / (sorted.length - 1);

      let curX = first.x || 0;
      const newPositions = {};
      sorted.forEach((l, i) => {
        if (i === 0) {
          newPositions[l.id] = curX;
          curX += (l.width || 0) + gap;
        } else {
          newPositions[l.id] = Math.round(curX);
          curX += (l.width || 0) + gap;
        }
      });

      const nextLayers = currentLayers.map((l) =>
        newPositions[l.id] !== undefined ? { ...l, x: newPositions[l.id] } : l
      );
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Distribute Layers Horizontally');
    }
  }, [selectedLayerIds, pushHistory]);

  const handleShapeBooleanOperation = useCallback(
    (opId, keepOriginals = false) => {
      const currentLayers = layersRef.current || [];
      const activeIds = selectedLayerIdsRef.current?.length > 1
        ? selectedLayerIdsRef.current
        : selectedLayerIdRef.current
          ? [selectedLayerIdRef.current]
          : [];
      if (activeIds.length < 2) return;

      const idSet = new Set(activeIds);
      const targetLayers = currentLayers.filter((l) => idSet.has(l.id));
      if (targetLayers.length < 2 || !targetLayers.every(isBooleanCompatibleShapeLayer)) {
        return;
      }

      const opRes = executeShapeBooleanOperation(opId, targetLayers, currentLayers);
      if (!opRes || !opRes.resultLayers || opRes.resultLayers.length === 0) {
        return;
      }

      let nextLayers;
      if (keepOriginals) {
        let highestIdx = -1;
        currentLayers.forEach((l, idx) => {
          if (idSet.has(l.id)) highestIdx = idx;
        });
        nextLayers = [...currentLayers];
        nextLayers.splice(highestIdx + 1, 0, ...opRes.resultLayers);
      } else {
        let firstInserted = false;
        nextLayers = [];
        let highestIdx = -1;
        currentLayers.forEach((l, idx) => {
          if (idSet.has(l.id)) highestIdx = idx;
        });
        currentLayers.forEach((l, idx) => {
          if (idSet.has(l.id)) {
            if (idx === highestIdx && !firstInserted) {
              nextLayers.push(...opRes.resultLayers);
              firstInserted = true;
            }
          } else {
            nextLayers.push(l);
          }
        });
      }

      const newIds = opRes.resultLayers.map((l) => l.id);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection(newIds, newIds[0], nextLayers);
      pushHistory(null, nextLayers, opRes.historyLabel);
    },
    [applyLayerSelection, pushHistory]
  );

  const handleMergeLayers = useCallback(async () => {
    let ids = selectedLayerIds.length > 1 ? [...selectedLayerIds] : selectedLayerId ? [selectedLayerId] : [];
    if (ids.length < 2) {
      if (ids.length === 1) {
        const idx = layersRef.current.findIndex((l) => l.id === ids[0]);
        if (idx > 0) {
          ids = [layersRef.current[idx - 1].id, ids[0]];
        } else {
          return;
        }
      } else {
        return;
      }
    }

    const currentLayers = layersRef.current;
    const targetLayers = currentLayers.filter((l) => ids.includes(l.id));
    if (targetLayers.length < 2) return;

    const minX = Math.min(...targetLayers.map((l) => l.x || 0));
    const minY = Math.min(...targetLayers.map((l) => l.y || 0));
    const maxX = Math.max(...targetLayers.map((l) => (l.x || 0) + (l.width || 0)));
    const maxY = Math.max(...targetLayers.map((l) => (l.y || 0) + (l.height || 0)));
    const mergeW = Math.max(1, maxX - minX);
    const mergeH = Math.max(1, maxY - minY);

    const mergeCanvas = document.createElement('canvas');
    mergeCanvas.width = mergeW;
    mergeCanvas.height = mergeH;
    const mCtx = mergeCanvas.getContext('2d');

    const loaded = await Promise.all(
      targetLayers.map((l) => {
        const dataUrl = l.dataUrl || (l.id === 'background' ? currentDataUrl : null);
        if (dataUrl) {
          return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve({ id: l.id, img });
            img.onerror = () => resolve({ id: l.id, img: null });
            img.src = dataUrl;
          });
        }
        return Promise.resolve(null);
      })
    );
    const imgMap = {};
    loaded.forEach((item) => {
      if (item && item.img) imgMap[item.id] = item.img;
    });

    targetLayers.forEach((layer) => {
      const lx = (layer.x || 0) - minX;
      const ly = (layer.y || 0) - minY;
      const lw = layer.width || mergeW;
      const lh = layer.height || mergeH;
      const pad =
        layer.type === 'shape' || layer.type === 'text'
          ? Math.max(12, Math.ceil((Number(layer.strokeWidth) || 0) * 2 + 12))
          : 0;

      const layerBuffer = document.createElement('canvas');
      layerBuffer.width = lw + pad * 2;
      layerBuffer.height = lh + pad * 2;
      const bCtx = layerBuffer.getContext('2d');
      if (!bCtx) return;

      if (layer.type === 'shape') {
        drawShapeOnCanvas(bCtx, layer, pad, pad, lw, lh);
      } else if (layer.type === 'text') {
        drawTextOnCanvas(bCtx, layer, pad, pad, lw, lh);
      } else if (imgMap[layer.id]) {
        bCtx.drawImage(imgMap[layer.id], pad, pad, lw, lh);
      }

      applyLayerEffectsToCanvas(mCtx, layer, layerBuffer, lx - pad, ly - pad, lw + pad * 2, lh + pad * 2);
    });

    const mergedDataUrl = mergeCanvas.toDataURL('image/png');
    const mergedId = createUniqueLayerId('layer', currentLayers);
    const mergedLayer = {
      id: mergedId,
      name: 'Merged Layer',
      type: 'image',
      x: minX,
      y: minY,
      width: mergeW,
      height: mergeH,
      dataUrl: mergedDataUrl,
      opacity: 100,
      locked: false,
      hidden: false,
    };

    const lowestIdx = Math.min(...targetLayers.map((l) => currentLayers.indexOf(l)));
    const nextLayers = currentLayers.filter((l) => !ids.includes(l.id));
    nextLayers.splice(lowestIdx, 0, mergedLayer);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([mergedId], mergedId, nextLayers);
    pushHistory(null, nextLayers, 'Merge Layers');
  }, [selectedLayerIds, selectedLayerId, currentDataUrl, applyLayerSelection, pushHistory]);

  const handleToggleClippingMask = useCallback((layerOrId) => {
    const rawId = typeof layerOrId === 'object' && layerOrId !== null ? layerOrId.id : layerOrId;
    const layerId = rawId || selectedLayerId;
    if (!layerId) return;
    const idx = layersRef.current.findIndex((l) => l.id === layerId);
    if (idx <= 0) return;

    const target = layersRef.current[idx];
    if (target?.type === 'text') {
      const result = toggleTextClippingMaskOnLayers(layersRef.current, layerId);
      if (!result) return;
      setLayers(result.nextLayers);
      layersRef.current = result.nextLayers;
      pushHistory(null, result.nextLayers, result.actionLabel);
      return;
    }

    const nextLayers = layersRef.current.map((l) =>
      l.id === layerId ? { ...l, clippingMask: !l.clippingMask } : l
    );
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    const isClipped = nextLayers[idx].clippingMask;
    pushHistory(null, nextLayers, isClipped ? 'Create Clipping Mask' : 'Release Clipping Mask');
  }, [selectedLayerId, pushHistory]);

  const handleSelectMaskTarget = useCallback((layerId, target) => {
    if (target === 'mask' || (target === undefined && Boolean(layerId))) {
      setActiveMaskLayerId(layerId);
      applyLayerSelection([layerId], layerId);
    } else {
      setActiveMaskLayerId(null);
    }
  }, [applyLayerSelection]);

  const handleAddLayerMask = useCallback((layerOrId, mode = 'reveal-all') => {
    const layerId = typeof layerOrId === 'object' && layerOrId !== null ? layerOrId.id : layerOrId;
    const layer = layersRef.current.find((l) => l.id === layerId);
    if (!layer) return;
    const w = layer.width || currentWidth || 800;
    const h = layer.height || currentHeight || 600;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    const mCtx = maskCanvas.getContext('2d');

    if (mode === 'hide-all') {
      // Mask alpha = 0 hides the layer cleanly across CSS maskImage, PNG destination-in, and PSD R-channel export
      mCtx.clearRect(0, 0, w, h);
    } else if (mode === 'reveal-selection' && activeSelection) {
      mCtx.clearRect(0, 0, w, h);
      mCtx.fillStyle = '#ffffff';
      const relX = activeSelection.x - (layer.x || 0);
      const relY = activeSelection.y - (layer.y || 0);
      if (activeSelection.type === 'rect') {
        mCtx.fillRect(relX, relY, activeSelection.width, activeSelection.height);
      } else if (activeSelection.type === 'ellipse') {
        mCtx.beginPath();
        mCtx.ellipse(
          relX + activeSelection.width / 2,
          relY + activeSelection.height / 2,
          activeSelection.width / 2,
          activeSelection.height / 2,
          0,
          0,
          Math.PI * 2
        );
        mCtx.fill();
      } else if ((activeSelection.type === 'mask' || activeSelection.type === 'wand') && activeSelection.mask) {
        const mW = activeSelection.maskWidth || w;
        const mH = activeSelection.maskHeight || h;
        const imgD = mCtx.getImageData(0, 0, w, h);
        const pxData = imgD.data;
        const lx = Math.round(layer.x || 0);
        const ly = Math.round(layer.y || 0);
        for (let py = 0; py < h; py++) {
          const my = py + ly;
          if (my < 0 || my >= mH) continue;
          for (let px = 0; px < w; px++) {
            const mx = px + lx;
            if (mx < 0 || mx >= mW) continue;
            const mv = activeSelection.mask[my * mW + mx];
            if (mv > 0) {
              const di = (py * w + px) * 4;
              pxData[di] = 255;
              pxData[di + 1] = 255;
              pxData[di + 2] = 255;
              pxData[di + 3] = mv;
            }
          }
        }
        mCtx.putImageData(imgD, 0, 0);
      } else if (activeSelection.points) {
        mCtx.beginPath();
        activeSelection.points.forEach((pt, i) => {
          const px = pt.x - (layer.x || 0);
          const py = pt.y - (layer.y || 0);
          if (i === 0) mCtx.moveTo(px, py);
          else mCtx.lineTo(px, py);
        });
        mCtx.closePath();
        mCtx.fill();
      }
    } else if (mode === 'hide-selection' && activeSelection) {
      mCtx.fillStyle = '#ffffff';
      mCtx.fillRect(0, 0, w, h);
      const relX = activeSelection.x - (layer.x || 0);
      const relY = activeSelection.y - (layer.y || 0);
      if ((activeSelection.type === 'mask' || activeSelection.type === 'wand') && activeSelection.mask) {
        const mW = activeSelection.maskWidth || w;
        const mH = activeSelection.maskHeight || h;
        const imgD = mCtx.getImageData(0, 0, w, h);
        const pxData = imgD.data;
        const lx = Math.round(layer.x || 0);
        const ly = Math.round(layer.y || 0);
        for (let py = 0; py < h; py++) {
          const my = py + ly;
          if (my < 0 || my >= mH) continue;
          for (let px = 0; px < w; px++) {
            const mx = px + lx;
            if (mx < 0 || mx >= mW) continue;
            const mv = activeSelection.mask[my * mW + mx];
            if (mv > 0) {
              const di = (py * w + px) * 4;
              pxData[di + 3] = Math.max(0, pxData[di + 3] - mv);
            }
          }
        }
        mCtx.putImageData(imgD, 0, 0);
      } else {
        mCtx.save();
        mCtx.globalCompositeOperation = 'destination-out';
        mCtx.fillStyle = '#ffffff';
        if (activeSelection.type === 'rect') {
          mCtx.fillRect(relX, relY, activeSelection.width, activeSelection.height);
        } else if (activeSelection.type === 'ellipse') {
          mCtx.beginPath();
          mCtx.ellipse(
            relX + activeSelection.width / 2,
            relY + activeSelection.height / 2,
            activeSelection.width / 2,
            activeSelection.height / 2,
            0,
            0,
            Math.PI * 2
          );
          mCtx.fill();
        } else if (activeSelection.points) {
          mCtx.beginPath();
          activeSelection.points.forEach((pt, i) => {
            const px = pt.x - (layer.x || 0);
            const py = pt.y - (layer.y || 0);
            if (i === 0) mCtx.moveTo(px, py);
            else mCtx.lineTo(px, py);
          });
          mCtx.closePath();
          mCtx.fill();
        }
        mCtx.restore();
      }
    } else {
      mCtx.fillStyle = '#ffffff';
      mCtx.fillRect(0, 0, w, h);
    }

    const maskDataUrl = maskCanvas.toDataURL('image/png');
    const nextLayers = layersRef.current.map((l) =>
      l.id === layerId ? { ...l, mask: { enabled: true, dataUrl: maskDataUrl } } : l
    );
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    setActiveMaskLayerId(layerId);
    pushHistory(null, nextLayers, 'Add Layer Mask');
  }, [currentWidth, currentHeight, activeSelection, pushHistory]);

  const handleDeleteLayerMask = useCallback((layerId) => {
    const nextLayers = layersRef.current.map((l) =>
      l.id === layerId ? { ...l, mask: null } : l
    );
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    if (activeMaskLayerId === layerId) {
      setActiveMaskLayerId(null);
    }
    pushHistory(null, nextLayers, 'Delete Layer Mask');
  }, [activeMaskLayerId, pushHistory]);

  const handleOpenBlendingOptions = useCallback((layerOrId) => {
    const targetId = layerOrId ? (typeof layerOrId === 'object' ? layerOrId.id : layerOrId) : selectedLayerId;
    const layer = layersRef.current.find((l) => l.id === targetId) || (typeof layerOrId === 'object' ? layerOrId : null) || layersRef.current[0];
    if (layer) {
      blendingOriginalLayersRef.current = JSON.parse(JSON.stringify(layersRef.current));
      setActiveBlendingLayer(layer);
    }
  }, [selectedLayerId]);

  const handleCloseBlendingOptions = useCallback(() => {
    if (blendingOriginalLayersRef.current) {
      setLayers(blendingOriginalLayersRef.current);
      layersRef.current = blendingOriginalLayersRef.current;
      blendingOriginalLayersRef.current = null;
    }
    setActiveBlendingLayer(null);
  }, []);

  const handleApplyBlendingOptions = useCallback((newStyles) => {
    if (!activeBlendingLayer) return;
    const layerId = activeBlendingLayer.id;
    const nextLayers = layersRef.current.map((l) =>
      l.id === layerId
        ? {
          ...l,
          blendMode: newStyles.blendMode || l.blendMode || 'normal',
          opacity: newStyles.opacity ?? l.opacity ?? 100,
          fillOpacity: newStyles.fillOpacity ?? 100,
          styles: { ...l.styles, ...newStyles },
        }
        : l
    );
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    blendingOriginalLayersRef.current = null;
    setActiveBlendingLayer(null);
    pushHistory(null, nextLayers, 'Blending Options');
  }, [activeBlendingLayer, pushHistory]);

  const handleLivePreviewBlending = useCallback((newStyles) => {
    if (!activeBlendingLayer) return;
    const layerId = activeBlendingLayer.id;
    const nextLayers = layersRef.current.map((l) =>
      l.id === layerId
        ? {
          ...l,
          blendMode: newStyles.blendMode || l.blendMode || 'normal',
          opacity: newStyles.opacity ?? l.opacity ?? 100,
          fillOpacity: newStyles.fillOpacity ?? 100,
          styles: { ...l.styles, ...newStyles },
        }
        : l
    );
    setLayers(nextLayers);
    layersRef.current = nextLayers;
  }, [activeBlendingLayer]);

  // Gradient Tool Action Handlers
  const handleGradientChange = useCallback((newState) => {
    setGradientToolState(newState);
    gradientToolStateRef.current = newState;
  }, []);

  const handleApplyGradient = useCallback(() => {
    const state = gradientToolStateRef.current;
    const activeId = selectedLayerIdRef.current;
    const curLayers = layersRef.current;
    const targetLayer = activeId ? curLayers.find((l) => l.id === activeId) : null;

    const appliedGradient = {
      enabled: true,
      type: state.type,
      angle: state.angle,
      opacity: state.opacity,
      color1: state.stops[0]?.color || '#ffffff',
      color2: state.stops[state.stops.length - 1]?.color || '#ec4899',
      stops: state.stops,
      reverse: state.reverse,
      dither: state.dither,
    };

    if (targetLayer && targetLayer.type === 'shape') {
      const updated = {
        ...targetLayer,
        gradient: appliedGradient,
        styles: {
          ...targetLayer.styles,
          gradientOverlay: appliedGradient,
        },
      };
      const nextLayers = curLayers.map((l) => (l.id === activeId ? updated : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Apply Gradient');
    } else {
      const newGradLayer = {
        id: createUniqueLayerId('gradient', curLayers),
        name: generateNextLayerName('Gradient Fill', curLayers),
        type: 'shape',
        shapeType: 'rect',
        x: 0,
        y: 0,
        width: currentWidth || 800,
        height: currentHeight || 600,
        borderRadius: 0,
        opacity: state.opacity,
        rotation: 0,
        fillColor: '#ffffff',
        hidden: false,
        locked: false,
        gradient: appliedGradient,
        styles: {
          gradientOverlay: appliedGradient,
        },
      };
      const nextLayers = [...curLayers, newGradLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newGradLayer.id], newGradLayer.id, nextLayers);
      pushHistory(null, nextLayers, 'Create Gradient Fill Layer');
    }

    setGradientToolState((prev) => ({ ...prev, isOpen: false }));
    gradientLayerBackupRef.current = null;
    setGradientDragLine(null);
  }, [currentWidth, currentHeight, applyLayerSelection, pushHistory]);

  const handleCancelGradient = useCallback(() => {
    if (gradientLayerBackupRef.current) {
      const backup = gradientLayerBackupRef.current;
      const nextLayers = layersRef.current.map((l) => (l.id === backup.id ? backup : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      gradientLayerBackupRef.current = null;
    }
    setGradientToolState((prev) => ({ ...prev, isOpen: false }));
    setGradientDragLine(null);
  }, []);

  // ---------------------------------------------------------------------------
  // PHOTOSHOP-STYLE RIGHT-CLICK CONTEXT MENU & TRANSFORM ENGINE
  // ---------------------------------------------------------------------------
  const handleStartTransform = useCallback((mode = 'free') => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const layer = layersRef.current.find((l) => l.id === curId);
    if (!layer || layer.locked || layer.hidden) return;

    transformBackupRef.current = JSON.parse(JSON.stringify(layer));
    setActiveTransformMode(mode);
    setActiveTool('move');
  }, []);
  handleStartTransformRef.current = handleStartTransform;

  const handleCommitTransform = useCallback((closeMode = true) => {
    if (closeMode) {
      setActiveTransformMode(null);
    }
    transformBackupRef.current = null;
    pushHistory(null, layersRef.current, 'Transform Layer');
  }, [pushHistory]);

  const handleCancelTransform = useCallback(() => {
    if (transformBackupRef.current) {
      const backup = transformBackupRef.current;
      const nextLayers = layersRef.current.map((l) => (l.id === backup.id ? backup : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
    }
    setActiveTransformMode(null);
    transformBackupRef.current = null;
  }, []);

  const handleRotateLayer180 = useCallback(() => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const l = layersRef.current.find((x) => x.id === curId);
    if (!l) return;
    const newRot = (((l.rotation || 0) + 180) % 360);
    handleUpdateLayer(curId, { rotation: newRot }, true);
  }, [handleUpdateLayer]);

  const handleRotateLayer90CW = useCallback(() => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const l = layersRef.current.find((x) => x.id === curId);
    if (!l) return;
    const newRot = (((l.rotation || 0) + 90) % 360);
    handleUpdateLayer(curId, { rotation: newRot }, true);
  }, [handleUpdateLayer]);

  const handleRotateLayer90CCW = useCallback(() => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const l = layersRef.current.find((x) => x.id === curId);
    if (!l) return;
    const newRot = (((l.rotation || 0) - 90 + 360) % 360);
    handleUpdateLayer(curId, { rotation: newRot }, true);
  }, [handleUpdateLayer]);

  const handleFlipLayerH = useCallback(() => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const l = layersRef.current.find((x) => x.id === curId);
    if (!l) return;
    handleUpdateLayer(curId, { flipH: !l.flipH }, true);
  }, [handleUpdateLayer]);

  const handleFlipLayerV = useCallback(() => {
    const curId = selectedLayerIdRef.current;
    if (!curId) return;
    const l = layersRef.current.find((x) => x.id === curId);
    if (!l) return;
    handleUpdateLayer(curId, { flipV: !l.flipV }, true);
  }, [handleUpdateLayer]);

  const handleConvertToSmartObject = useCallback((layerId) => {
    const targetId = layerId || selectedLayerIdRef.current;
    if (!targetId) return;
    handleUpdateLayer(targetId, { isSmartObject: true }, true);
  }, [handleUpdateLayer]);

  const handleRasterizeLayer = useCallback((layerId) => {
    const targetId = layerId || selectedLayerIdRef.current;
    if (!targetId) return;
    const l = layersRef.current.find((x) => x.id === targetId);
    if (!l) return;

    const w = l.width || 100;
    const h = l.height || 100;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    if (l.type === 'image' && l.dataUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        drawTransformedImageToCanvas(ctx, img, l.corners, w, h, (l.opacity || 100) / 100);
        const dataUrl = canvas.toDataURL('image/png');
        handleUpdateLayer(targetId, {
          type: 'image',
          dataUrl,
          corners: undefined,
        }, true);
      };
      img.src = l.dataUrl;
      return;
    }

    if (l.type === 'shape') {
      ctx.save();
      if (l.styles?.colorOverlay?.enabled) {
        ctx.fillStyle = l.styles.colorOverlay.color || '#3b82f6';
      } else {
        ctx.fillStyle = l.fillColor || '#ffffff';
      }
      const r = getLayerCornerRadii(l);
      if (l.shapeType === 'circle') {
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const path2d = new Path2D(getRoundedRectPath(w, h, r));
        ctx.fill(path2d);
        if (l.strokeWidth) {
          ctx.strokeStyle = l.strokeColor || '#000000';
          ctx.lineWidth = l.strokeWidth;
          ctx.stroke(path2d);
        }
      }
      ctx.restore();
      const dataUrl = canvas.toDataURL('image/png');
      handleUpdateLayer(targetId, {
        type: 'image',
        dataUrl,
        corners: undefined,
      }, true);
    }
  }, [handleUpdateLayer]);

  const handleCanvasContextMenu = useCallback((e, explicitLayer = null) => {
    e.preventDefault();
    e.stopPropagation();

    if (explicitLayer) {
      handleSelectLayer(explicitLayer.id, false, false);
      setCanvasContextMenu({
        x: e.clientX,
        y: e.clientY,
        layer: explicitLayer,
      });
      return;
    }

    if (stageRef.current) {
      const stageRect = stageRef.current.getBoundingClientRect();
      const effZoom = zoomRef.current || 1;
      const clickX = (e.clientX - stageRect.left) / effZoom;
      const clickY = (e.clientY - stageRect.top) / effZoom;

      const hit = [...layersRef.current]
        .reverse()
        .find((l) => {
          if (l.hidden || l.locked) return false;
          const lx = l.x ?? 0;
          const ly = l.y ?? 0;
          const lw = l.width ?? 100;
          const lh = l.height ?? 100;
          return clickX >= lx && clickX <= lx + lw && clickY >= ly && clickY <= ly + lh;
        });

      if (hit) {
        handleSelectLayer(hit.id, false, false);
        setCanvasContextMenu({
          x: e.clientX,
          y: e.clientY,
          layer: hit,
        });
        return;
      }
    }

    const curId = selectedLayerIdRef.current;
    const curLayer = curId ? layersRef.current.find((l) => l.id === curId) : null;
    if (curLayer) {
      setCanvasContextMenu({
        x: e.clientX,
        y: e.clientY,
        layer: curLayer,
      });
    }
  }, [handleSelectLayer]);

  const handleOpenFilter = useCallback((filterItem) => {
    const targetId = selectedLayerId || (layersRef.current[0] ? layersRef.current[0].id : null);
    if (!targetId) {
      setError('Please select an image layer first to apply filters.');
      return;
    }
    const layer = layersRef.current.find((l) => l.id === targetId) || layersRef.current[0];
    const dataUrl = layer?.dataUrl || currentDataUrl || (baseCanvasRef.current ? baseCanvasRef.current.toDataURL('image/png') : null);
    if (!dataUrl && layer?.type !== 'image' && layer?.id !== 'background') {
      setError('Filters can only be applied to image or raster layers.');
      return;
    }
    // Restore any prior unapplied preview before opening a new filter
    if (filterOriginalBackupRef.current) {
      const prev = filterOriginalBackupRef.current;
      const restored = layersRef.current.map((l) =>
        l.id === prev.layerId ? { ...l, dataUrl: prev.dataUrl, type: prev.type } : l
      );
      if (prev.layerId === 'background') setCurrentDataUrl(prev.dataUrl);
      setLayers(restored);
      layersRef.current = restored;
    }
    filterOriginalBackupRef.current = { layerId: layer.id, dataUrl, type: layer.type };
    filterPreviewSeqRef.current += 1;
    setActiveFilterDialog(filterItem);
  }, [selectedLayerId, currentDataUrl]);

  const handleCloseFilter = useCallback(() => {
    filterPreviewSeqRef.current += 1;
    const backup = filterOriginalBackupRef.current;
    if (backup) {
      const restored = layersRef.current.map((l) =>
        l.id === backup.layerId ? { ...l, dataUrl: backup.dataUrl, type: backup.type } : l
      );
      if (backup.layerId === 'background') {
        setCurrentDataUrl(backup.dataUrl);
      }
      setLayers(restored);
      layersRef.current = restored;
      filterOriginalBackupRef.current = null;
    }
    setActiveFilterDialog(null);
  }, []);

  const handleApplyFilter = useCallback(async (filterItem, paramVal) => {
    if (!activeFilterDialog) return;
    const backup = filterOriginalBackupRef.current;
    const targetId = backup?.layerId || selectedLayerId;
    if (!targetId) return;
    const layer = layersRef.current.find((l) => l.id === targetId);
    const originalUrl = backup?.dataUrl || layer?.dataUrl || (layer?.id === 'background' ? currentDataUrl : null);
    if (!originalUrl) return;

    const seq = ++filterPreviewSeqRef.current;
    const filteredUrl = await applyFilter(originalUrl, filterItem.type, paramVal);
    if (seq !== filterPreviewSeqRef.current || !filteredUrl || !filteredUrl.startsWith('data:image/')) return;
    const nextLayers = layersRef.current.map((l) =>
      l.id === targetId ? { ...l, type: 'image', dataUrl: filteredUrl } : l
    );
    if (targetId === 'background') {
      setCurrentDataUrl(filteredUrl);
    }
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    filterOriginalBackupRef.current = null;
    setActiveFilterDialog(null);
    pushHistory(null, nextLayers, `Filter: ${filterItem.label}`);
  }, [selectedLayerId, activeFilterDialog, currentDataUrl, pushHistory]);

  const handleLivePreviewFilter = useCallback(async (filterItem, paramVal) => {
    const backup = filterOriginalBackupRef.current;
    const targetId = backup?.layerId || selectedLayerId;
    if (!targetId) return;
    const layer = layersRef.current.find((l) => l.id === targetId);
    const originalUrl = backup?.dataUrl || layer?.dataUrl || (layer?.id === 'background' ? currentDataUrl : null);
    if (!originalUrl) return;

    const seq = ++filterPreviewSeqRef.current;
    if (paramVal === null) {
      const restored = layersRef.current.map((l) =>
        l.id === targetId ? { ...l, dataUrl: originalUrl } : l
      );
      if (targetId === 'background') {
        setCurrentDataUrl(originalUrl);
      }
      setLayers(restored);
      layersRef.current = restored;
      return;
    }

    const filteredUrl = await applyFilter(originalUrl, filterItem.type, paramVal);
    if (seq !== filterPreviewSeqRef.current || !filteredUrl || !filteredUrl.startsWith('data:image/')) return;
    const nextLayers = layersRef.current.map((l) =>
      l.id === targetId ? { ...l, dataUrl: filteredUrl } : l
    );
    if (targetId === 'background') {
      setCurrentDataUrl(filteredUrl);
    }
    setLayers(nextLayers);
    layersRef.current = nextLayers;
  }, [selectedLayerId, currentDataUrl]);

  const handleRemoveBackground = useCallback(async () => {
    if (isRemovingBgRef.current) {
      showSaveToast('Background removal is already in progress.', 'warning');
      return;
    }

    const currentLayers = layersRef.current || [];
    const targetId = selectedLayerIdRef.current || (currentLayers[0] ? currentLayers[0].id : null);
    const targetLayer = currentLayers.find((l) => l.id === targetId);

    if (!targetLayer || (targetLayer.type !== 'image' && targetLayer.id !== 'background')) {
      const msg = 'Please select an image layer first to remove its background.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    const sourceDataUrl =
      targetLayer.dataUrl ||
      (targetLayer.id === 'background' ? currentDataUrl : null) ||
      (targetLayer.id === 'background' && baseCanvasRef.current
        ? baseCanvasRef.current.toDataURL('image/png')
        : null);

    if (!sourceDataUrl) {
      const msg = 'Selected image layer has no pixel data to process.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    isRemovingBgRef.current = true;
    setError('');
    setBgRemovalProgress({
      stage: 'loading-model',
      percent: 0,
      message: 'Preparing background removal…',
    });

    try {
      const sourceResponse = await fetch(sourceDataUrl);
      const sourceBlob = await sourceResponse.blob();

      const resultBlob = await removeImageBackground(sourceBlob, {
        onProgress: (prog) => {
          setBgRemovalProgress({
            stage: prog.stage || 'processing',
            percent: typeof prog.percent === 'number' ? prog.percent : 0,
            message: prog.message || 'Removing background…',
          });
        },
      });

      const resultDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read background-removed image.'));
        reader.readAsDataURL(resultBlob);
      });

      const latestLayers = layersRef.current || [];
      const newLayerId = createUniqueLayerId('image', latestLayers);
      const baseName = (targetLayer.name || 'Layer').replace(/\s*\(No Background\)$/i, '');
      const newLayer = {
        ...targetLayer,
        id: newLayerId,
        name: `${baseName} (No Background)`,
        type: 'image',
        isBackground: false,
        locked: false,
        visible: true,
        dataUrl: resultDataUrl,
        mask: null,
      };

      const targetIndex = latestLayers.findIndex((l) => l.id === targetLayer.id);
      const nextLayers = [...latestLayers];
      if (targetIndex >= 0) {
        nextLayers.splice(targetIndex + 1, 0, newLayer);
      } else {
        nextLayers.push(newLayer);
      }

      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newLayerId], newLayerId, nextLayers);
      pushHistory(null, nextLayers, 'Remove Background');
      markActiveDocDirty?.();
      showSaveToast('Background removed — created new layer.', 'saved');
    } catch (err) {
      const errMsg = err?.message || 'Failed to remove background. Please try again.';
      setError(errMsg);
      showSaveToast(errMsg, 'error');
    } finally {
      isRemovingBgRef.current = false;
      setBgRemovalProgress(null);
    }
  }, [currentDataUrl, applyLayerSelection, pushHistory, markActiveDocDirty, showSaveToast]);

  const handleStartObjectRemoval = useCallback(() => {
    const currentLayers = layersRef.current || [];
    const targetId = selectedLayerIdRef.current || (currentLayers[0] ? currentLayers[0].id : null);
    const targetLayer = currentLayers.find((l) => l.id === targetId);

    if (!targetLayer || (targetLayer.type !== 'image' && targetLayer.id !== 'background')) {
      const msg = 'Please select an image layer first to use Object Removal.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    const sourceDataUrl =
      targetLayer.dataUrl ||
      (targetLayer.id === 'background' ? currentDataUrl : null) ||
      (targetLayer.id === 'background' && baseCanvasRef.current
        ? baseCanvasRef.current.toDataURL('image/png')
        : null);

    if (!sourceDataUrl) {
      const msg = 'Selected image layer has no pixel data to process.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    setError('');
    setObjectRemovalState({
      active: true,
      targetLayerId: targetLayer.id,
      tool: 'brush',
      brushSize: 32,
      canUndo: false,
      canRedo: false,
      hasMask: false,
    });
  }, [currentDataUrl, showSaveToast]);

  const handleCancelObjectRemoval = useCallback(() => {
    if (isRunningObjectRemovalRef.current) {
      objectRemovalRunIdRef.current += 1;
      isRunningObjectRemovalRef.current = false;
      import('@/tools/objectRemover/lamaInpainting')
        .then((mod) => mod.cancelInpainting?.())
        .catch(() => {});
      setObjectRemovalProgress(null);
      setObjectRemovalState((prev) => ({ ...prev, isProcessing: false }));
      showSaveToast('Object removal cancelled.', 'warning');
      return;
    }
    setObjectRemovalProgress(null);
    setObjectRemovalState({
      active: false,
      targetLayerId: null,
      tool: 'brush',
      brushSize: 32,
      canUndo: false,
      canRedo: false,
      hasMask: false,
      isProcessing: false,
    });
  }, [showSaveToast]);

  const handleExecuteObjectRemoval = useCallback(async () => {
    if (isRunningObjectRemovalRef.current) {
      showSaveToast('Object removal is already in progress.', 'warning');
      return;
    }

    const currentLayers = layersRef.current || [];
    const targetId = objectRemovalState.targetLayerId || selectedLayerIdRef.current;
    const targetLayer = currentLayers.find((l) => l.id === targetId);

    if (!targetLayer || (targetLayer.type !== 'image' && targetLayer.id !== 'background')) {
      const msg = 'Please select an image layer first to remove objects.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    const maskCanvas = objectRemovalMaskRef.current?.getMaskCanvas?.();
    if (!maskCanvas) {
      showSaveToast('Paint over the object you want to remove first.', 'warning');
      return;
    }

    const { getMaskBoundingBox, removeObject } = await import('@/tools/objectRemover/lamaInpainting');
    const bbox = getMaskBoundingBox(maskCanvas);
    if (!bbox.hasMask) {
      showSaveToast('Paint over the object you want to remove first.', 'warning');
      return;
    }

    const sourceDataUrl =
      targetLayer.dataUrl ||
      (targetLayer.id === 'background' ? currentDataUrl : null) ||
      (targetLayer.id === 'background' && baseCanvasRef.current
        ? baseCanvasRef.current.toDataURL('image/png')
        : null);

    if (!sourceDataUrl) {
      const msg = 'Selected image layer has no pixel data to process.';
      setError(msg);
      showSaveToast(msg, 'warning');
      return;
    }

    const runId = ++objectRemovalRunIdRef.current;
    isRunningObjectRemovalRef.current = true;
    setError('');
    setObjectRemovalState((prev) => ({ ...prev, isProcessing: true }));
    setObjectRemovalProgress({
      stage: 'preparing',
      stageLabel: 'Preparing your image...',
      isDownloading: false,
      downloadPercent: null,
      detailMessage: 'Preparing your image...',
      error: null,
    });

    try {
      const sourceImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load source image for object removal.'));
        img.src = sourceDataUrl;
      });

      if (runId !== objectRemovalRunIdRef.current) return;

      const srcW = sourceImg.naturalWidth || sourceImg.width;
      const srcH = sourceImg.naturalHeight || sourceImg.height;
      if (srcW > 4096 || srcH > 4096) {
        throw new Error('Image dimensions exceed 4096px. Please resize the image to 4096px or smaller before running Object Removal.');
      }

      // Draw source image at maskCanvas dimensions so coordinates match 1:1
      const alignedSourceCanvas = document.createElement('canvas');
      alignedSourceCanvas.width = maskCanvas.width;
      alignedSourceCanvas.height = maskCanvas.height;
      const alignedCtx = alignedSourceCanvas.getContext('2d');
      alignedCtx.drawImage(sourceImg, 0, 0, maskCanvas.width, maskCanvas.height);

      // Copy maskCanvas safely so user edits/cancellation cannot mutate in-flight buffer
      const maskCopyCanvas = document.createElement('canvas');
      maskCopyCanvas.width = maskCanvas.width;
      maskCopyCanvas.height = maskCanvas.height;
      maskCopyCanvas.getContext('2d').drawImage(maskCanvas, 0, 0);

      const { blob } = await removeObject(alignedSourceCanvas, maskCopyCanvas, {
        outputType: 'image/png',
        quality: 1,
        onProgress: (prog) => {
          if (runId !== objectRemovalRunIdRef.current) return;
          const msg = String(prog?.message || '');
          const msgLower = msg.toLowerCase();
          const stage = prog?.stage || 'processing';
          const isDownloading = stage === 'loading-model' && msgLower.includes('downloading');
          const isCached = stage === 'loading-model' && msgLower.includes('cache');

          let stageLabel = 'Preparing your image...';
          let detailMessage = 'Preparing your image...';
          let downloadPercent = null;

          if (isDownloading) {
            stageLabel = 'Downloading AI model...';
            const mbMatch = msg.match(/\(([\d.]+)\s*\/\s*([\d.]+)\s*MB\)/i);
            if (mbMatch) {
              const rec = parseFloat(mbMatch[1]);
              const tot = parseFloat(mbMatch[2]);
              if (tot > 0) downloadPercent = Math.min(100, Math.round((rec / tot) * 100));
              detailMessage = `Downloading AI model (${mbMatch[1]} / ${mbMatch[2]} MB)...`;
            } else {
              detailMessage = 'Downloading AI model...';
            }
          } else if (isCached || stage === 'loading-model') {
            stageLabel = 'Preparing AI processing...';
            detailMessage = 'Preparing AI processing...';
          } else if (stage === 'preparing') {
            if (msgLower.includes('compiling')) {
              stageLabel = 'Preparing AI processing...';
              detailMessage = 'Preparing AI processing...';
            } else if (msgLower.includes('context')) {
              stageLabel = 'Processing selected area...';
              detailMessage = 'Processing selected area...';
            } else {
              stageLabel = 'Analysing surrounding image details...';
              detailMessage = 'Analysing surrounding image details...';
            }
          } else if (stage === 'inpainting') {
            stageLabel = 'Filling the removed area...';
            detailMessage = 'Filling the removed area...';
          } else if (stage === 'finishing') {
            stageLabel = 'Blending the reconstructed area...';
            detailMessage = 'Blending the reconstructed area...';
          }

          setObjectRemovalProgress({
            stage,
            stageLabel,
            isDownloading,
            downloadPercent,
            detailMessage,
            error: null,
          });
        },
      });

      if (runId !== objectRemovalRunIdRef.current) return;

      setObjectRemovalProgress({
        stage: 'finalising',
        stageLabel: 'Finalising your edited image...',
        isDownloading: false,
        downloadPercent: null,
        detailMessage: 'Finalising your edited image...',
        error: null,
      });

      const resultDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to encode object-removed image.'));
        reader.readAsDataURL(blob);
      });

      if (runId !== objectRemovalRunIdRef.current) return;

      const latestLayers = layersRef.current || [];
      const newLayerId = createUniqueLayerId('image', latestLayers);
      const baseName = (targetLayer.name || 'Layer').replace(/\s*\(Object Removed\)$/i, '');
      const newLayer = {
        ...targetLayer,
        id: newLayerId,
        name: `${baseName} (Object Removed)`,
        type: 'image',
        isBackground: false,
        locked: false,
        visible: true,
        dataUrl: resultDataUrl,
        mask: null,
      };

      const targetIndex = latestLayers.findIndex((l) => l.id === targetLayer.id);
      const nextLayers = [...latestLayers];
      if (targetIndex >= 0) {
        nextLayers.splice(targetIndex + 1, 0, newLayer);
      } else {
        nextLayers.push(newLayer);
      }

      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newLayerId], newLayerId, nextLayers);
      pushHistory(null, nextLayers, 'Object Removal');
      markActiveDocDirty?.();

      setObjectRemovalProgress(null);
      setObjectRemovalState({
        active: false,
        targetLayerId: null,
        tool: 'brush',
        brushSize: 32,
        canUndo: false,
        canRedo: false,
        hasMask: false,
        isProcessing: false,
      });
      showSaveToast('Object removed — created new layer.', 'saved');
    } catch (err) {
      if (runId !== objectRemovalRunIdRef.current) return;
      const errMsg = err?.message || 'Object removal failed. Please try again.';
      setError(errMsg);
      setObjectRemovalState((prev) => ({ ...prev, isProcessing: false }));
      setObjectRemovalProgress({
        stage: 'error',
        stageLabel: 'Object removal failed',
        isDownloading: false,
        downloadPercent: null,
        detailMessage: errMsg,
        error: errMsg,
      });
    } finally {
      if (runId === objectRemovalRunIdRef.current) {
        isRunningObjectRemovalRef.current = false;
      }
    }
  }, [objectRemovalState.targetLayerId, currentDataUrl, applyLayerSelection, pushHistory, markActiveDocDirty, showSaveToast]);

  const handleObjectRemovalHistoryChange = useCallback((info) => {
    setObjectRemovalState((prev) => ({
      ...prev,
      canUndo: Boolean(info?.canUndo),
      canRedo: Boolean(info?.canRedo),
      hasMask: Boolean(info?.hasMask),
    }));
  }, []);

  const handleDeselectLayers = useCallback(() => {
    applyLayerSelection([]);
  }, [applyLayerSelection]);

  const handleDeselect = useCallback(() => {
    if (selectionTransformBoxRef.current) {
      setSelectionTransformBox(null);
      selectionTransformOriginRef.current = null;
    }
    if (activeSelection) {
      setActiveSelection(null);
      setShowStandalonePaste(false);
      return;
    }
    setShowStandalonePaste(false);
    if (selectedLayerIdsRef.current.length > 1) {
      handleDeselectLayers();
    }
  }, [activeSelection, handleDeselectLayers]);

  const handleInvertSelection = useCallback(() => {
    if (!activeSelection) return;
    setActiveSelection((prev) => ({
      ...prev,
      inverted: !prev.inverted,
    }));
  }, [activeSelection]);

  const handleModifySelection = useCallback(
    (mode, rawPixels) => {
      const currentSel = activeSelectionRef.current;
      const px = Number(rawPixels);
      if (!currentSel || !Number.isFinite(px) || px <= 0) return;

      const curIdx = historyIndexRef.current;
      if (historyRef.current[curIdx] && !historyRef.current[curIdx].hasSelectionSnapshot) {
        historyRef.current[curIdx] = {
          ...historyRef.current[curIdx],
          hasSelectionSnapshot: true,
          selectionSnapshot: currentSel,
        };
      }

      const docW = activeCanvas?.width || currentWidth || 800;
      const docH = activeCanvas?.height || currentHeight || 600;
      const delta = mode === 'contract' ? -px : px;
      const nextSel = modifySelectionByPixels(currentSel, delta, docW, docH);
      setActiveSelection(nextSel);
      pushHistory(
        null,
        null,
        mode === 'contract' ? `Contract Selection (${px}px)` : `Expand Selection (${px}px)`,
        nextSel
      );
    },
    [activeCanvas, currentWidth, currentHeight, pushHistory]
  );

  const handleStartTransformSelection = useCallback(() => {
    const sel = activeSelectionRef.current;
    if (!sel) return;
    const docW = activeCanvas?.width || currentWidth || 800;
    const docH = activeCanvas?.height || currentHeight || 600;
    const bounds = getSelectionBounds(sel, docW, docH);
    if (bounds.empty) return;

    const curIdx = historyIndexRef.current;
    if (historyRef.current[curIdx] && !historyRef.current[curIdx].hasSelectionSnapshot) {
      historyRef.current[curIdx] = {
        ...historyRef.current[curIdx],
        hasSelectionSnapshot: true,
        selectionSnapshot: sel,
      };
    }

    const originBox = {
      x: bounds.minX,
      y: bounds.minY,
      width: Math.max(10, bounds.maxX - bounds.minX),
      height: Math.max(10, bounds.maxY - bounds.minY),
    };
    selectionTransformOriginRef.current = { originBox, originSelection: sel };
    const initBox = { id: '__selection_transform__', ...originBox, rotation: 0 };
    selectionTransformBoxRef.current = initBox;
    setSelectionTransformBox(initBox);
  }, [activeCanvas, currentWidth, currentHeight]);

  const handleUpdateSelectionTransform = useCallback(
    (_id, updates) => {
      const curBox = selectionTransformBoxRef.current;
      const origin = selectionTransformOriginRef.current;
      if (!curBox || !origin) return;
      const nextBox = { ...curBox, ...updates };
      selectionTransformBoxRef.current = nextBox;
      setSelectionTransformBox(nextBox);

      const docW = activeCanvas?.width || currentWidth || 800;
      const docH = activeCanvas?.height || currentHeight || 600;
      const nextSel = transformSelectionByBox(
        origin.originSelection,
        origin.originBox,
        nextBox,
        docW,
        docH
      );
      if (nextSel) {
        activeSelectionRef.current = nextSel;
        setActiveSelection(nextSel);
      }
    },
    [activeCanvas, currentWidth, currentHeight]
  );
  handleUpdateSelectionTransformRef.current = handleUpdateSelectionTransform;

  const handleCommitSelectionTransform = useCallback(() => {
    if (!selectionTransformBoxRef.current) return;
    selectionTransformBoxRef.current = null;
    selectionTransformOriginRef.current = null;
    setSelectionTransformBox(null);
    pushHistory(null, null, 'Transform Selection', activeSelectionRef.current);
  }, [pushHistory]);

  const handleCancelSelectionTransform = useCallback(() => {
    const origin = selectionTransformOriginRef.current;
    if (origin?.originSelection) {
      activeSelectionRef.current = origin.originSelection;
      setActiveSelection(origin.originSelection);
    }
    selectionTransformBoxRef.current = null;
    selectionTransformOriginRef.current = null;
    setSelectionTransformBox(null);
  }, []);

  const handleSelectAll = useCallback(() => {
    const docW = activeCanvas?.width || currentWidth || 800;
    const docH = activeCanvas?.height || currentHeight || 600;
    setActiveSelection({
      type: 'rect',
      x: 0,
      y: 0,
      width: docW,
      height: docH,
      feather: selectionFeather,
    });
  }, [activeCanvas, currentWidth, currentHeight, selectionFeather]);

  const handleSelectAllLayers = useCallback(() => {
    const selectable = layersRef.current.filter(
      (l) => !l.locked && l.id !== 'background' && l.type !== 'group' && !l.isGroup
    );
    const ids = selectable.map((l) => l.id);
    if (ids.length > 0) {
      applyLayerSelection(ids, ids[ids.length - 1], layersRef.current);
      setActiveTool('move');
    }
  }, [applyLayerSelection]);

  const handleConvertSelectionToMask = useCallback(() => {
    if (!activeSelection || !selectedLayerId) return;
    handleAddLayerMask(selectedLayerId, 'reveal-selection');
  }, [activeSelection, selectedLayerId, handleAddLayerMask]);

  const buildCompositeSelectionCanvas = useCallback(async () => {
    const w = Math.max(1, Math.round(currentWidth || 800));
    const h = Math.max(1, Math.round(currentHeight || 600));
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    const visLayers = (layersRef.current || []).filter((l) => !l.hidden);
    for (const l of visLayers) {
      const src = l.dataUrl || (l.id === 'background' ? currentDataUrl : null);
      if (src) {
        await new Promise((res) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            ctx.save();
            ctx.globalAlpha = (l.opacity ?? 100) / 100;
            ctx.drawImage(img, l.x || 0, l.y || 0, l.width || w, l.height || h);
            ctx.restore();
            res();
          };
          img.onerror = res;
          img.src = src;
        });
      }
    }
    return off;
  }, [currentWidth, currentHeight, currentDataUrl]);

  const handleMagicWandClick = useCallback(async (clickX, clickY, opMode = 'replace') => {
    const w = Math.max(1, Math.round(currentWidth || 800));
    const h = Math.max(1, Math.round(currentHeight || 600));
    if (clickX < 0 || clickY < 0 || clickX >= w || clickY >= h) return;

    let ctx;
    let relX = clickX;
    let relY = clickY;
    let offX = 0;
    let offY = 0;

    if (wandSampleAllLayers) {
      const comp = await buildCompositeSelectionCanvas();
      ctx = comp.getContext('2d');
    } else {
      const layer = layersRef.current.find((l) => l.id === selectedLayerId) || layersRef.current[0];
      const dataUrl = layer?.dataUrl || currentDataUrl;
      if (!dataUrl) return;
      const layerW = Math.round(layer?.width || w);
      const layerH = Math.round(layer?.height || h);
      offX = layer?.x || 0;
      offY = layer?.y || 0;
      relX = clickX - offX;
      relY = clickY - offY;
      if (relX < 0 || relY < 0 || relX >= layerW || relY >= layerH) return;
      const off = document.createElement('canvas');
      off.width = layerW;
      off.height = layerH;
      ctx = off.getContext('2d');
      await new Promise((res) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          ctx.drawImage(img, 0, 0, layerW, layerH);
          res();
        };
        img.onerror = res;
        img.src = dataUrl;
      });
    }

    const sel = magicWandSelect(ctx, relX, relY, {
      tolerance: selectionTolerance,
      contiguous: wandContiguous,
    });
    if (sel) {
      const newSel = {
        type: 'mask',
        mask: sel.mask,
        maskWidth: sel.maskWidth,
        maskHeight: sel.maskHeight,
        contourPath: sel.contourPath,
        points: sel.points.map((p) => ({ x: p.x + offX, y: p.y + offY })),
        x: sel.x + offX,
        y: sel.y + offY,
        width: sel.width,
        height: sel.height,
        feather: selectionFeather,
      };
      setActiveSelection((prev) => combineSelections(prev, newSel, opMode, w, h));
    }
  }, [selectedLayerId, currentDataUrl, currentWidth, currentHeight, selectionTolerance, selectionFeather, wandContiguous, wandSampleAllLayers, buildCompositeSelectionCanvas]);

  const penPathRef = useRef(null);
  penPathRef.current = penPath;
  const selectedLayerRef = useRef(null);
  selectedLayerRef.current = selectedLayer;
  const selectedVectorNodeIndicesRef = useRef([]);
  selectedVectorNodeIndicesRef.current = selectedVectorNodeIndices;
  const selectedVectorNodeIndexRef = useRef(null);
  selectedVectorNodeIndexRef.current = selectedVectorNodeIndex;
  const handleMakeSelectionFromPenRef = useRef(null);
  const handleDeleteVectorNodeRef = useRef(null);
  const handleConvertNodeTypeRef = useRef(null);

  const handleMakeSelectionFromPen = useCallback(() => {
    let pts = [];
    const curPen = penPathRef.current;
    const curLayer = selectedLayerRef.current;
    if (curPen?.points?.length >= 3) {
      pts = samplePolygonFromPoints(curPen.points, true, 8);
      setPenPath(null);
    } else if (curLayer?.type === 'shape') {
      const shapePoints = curLayer.points || convertShapeLayerToVectorPoints(curLayer);
      const ox = curLayer.x || 0;
      const oy = curLayer.y || 0;
      const docPoints = shapePoints.map((p) => ({
        x: ox + p.x,
        y: oy + p.y,
        cp1: p.cp1 ? { x: ox + p.cp1.x, y: oy + p.cp1.y } : undefined,
        cp2: p.cp2 ? { x: ox + p.cp2.x, y: oy + p.cp2.y } : undefined,
      }));
      pts = samplePolygonFromPoints(docPoints, true, 8);
    } else {
      return;
    }

    if (!pts || pts.length < 3) return;

    const minX = Math.min(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxX = Math.max(...pts.map((p) => p.x));
    const maxY = Math.max(...pts.map((p) => p.y));

    setActiveSelection({
      type: 'polygon',
      points: pts,
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
      feather: 0,
    });
  }, []);

  const handleClosePenPath = useCallback((customPoints = null, isClosed = true) => {
    const rawPoints = customPoints || penPathRef.current?.points || penPath?.points;
    const minRequired = isClosed ? 3 : 2;
    if (!rawPoints || rawPoints.length < minRequired) return;

    const minX = Math.min(...rawPoints.map((p) => p.x));
    const minY = Math.min(...rawPoints.map((p) => p.y));
    const maxX = Math.max(...rawPoints.map((p) => p.x));
    const maxY = Math.max(...rawPoints.map((p) => p.y));
    const shapeW = Math.max(10, maxX - minX);
    const shapeH = Math.max(10, maxY - minY);

    const layerPoints = rawPoints.map((p) => ({
      x: p.x - minX,
      y: p.y - minY,
      cp1: p.cp1 ? { x: p.cp1.x - minX, y: p.cp1.y - minY } : undefined,
      cp2: p.cp2 ? { x: p.cp2.x - minX, y: p.cp2.y - minY } : undefined,
      type: p.type || (p.cp1 && p.cp2 ? 'smooth' : 'corner'),
    }));

    const pathData = generateSvgPath(layerPoints, isClosed);
    const newShapeId = createUniqueLayerId('shape', layersRef.current);
    const newShape = {
      id: newShapeId,
      name: generateNextLayerName(isClosed ? 'Vector Shape' : 'Curve', layersRef.current),
      type: 'shape',
      shapeType: 'custom-path',
      pathData,
      points: layerPoints,
      closed: isClosed,
      x: minX,
      y: minY,
      width: shapeW,
      height: shapeH,
      fillColor: isClosed ? (penFillColor || foregroundColor || '#444444') : 'transparent',
      strokeColor: penStrokeColor || '#ffffff',
      strokeWidth: penStrokeWidth ?? 2,
      opacity: 100,
      blendMode: 'normal',
      locked: false,
      hidden: false,
    };

    const nextLayers = [...layersRef.current, newShape];
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newShapeId], newShapeId, nextLayers);
    setPenPath(null);
    penPathRef.current = null;
    penDragRef.current = null;
    setSelectedVectorNodeIndex(0);
    setPenHoverMode('pen');
    setHoveredSegment(null);
    pushHistory(null, nextLayers, isClosed ? 'Create Vector Shape' : 'Create Open Vector Path');
  }, [penPath, penFillColor, foregroundColor, penStrokeColor, penStrokeWidth, applyLayerSelection, pushHistory]);

  const handleClosePenPathRef = useRef(handleClosePenPath);
  handleClosePenPathRef.current = handleClosePenPath;

  const handleMakeShapeFromPen = useCallback(() => {
    const raw = penPathRef.current?.points || penPath?.points;
    if (raw && raw.length >= 3) {
      handleClosePenPath(raw, true);
    }
  }, [penPath, handleClosePenPath]);

  const handleConvertNodeType = useCallback((nodeIdx, newType) => {
    const curLayer = selectedLayerRef.current;
    if (!curLayer || curLayer.type !== 'shape') return;
    const currentPoints = curLayer.points ? [...curLayer.points] : convertShapeLayerToVectorPoints(curLayer);
    if (!currentPoints[nodeIdx]) return;

    const pt = currentPoints[nodeIdx];
    const prevPt = currentPoints[(nodeIdx - 1 + currentPoints.length) % currentPoints.length];
    const nextPt = currentPoints[(nodeIdx + 1) % currentPoints.length];

    if (newType === 'corner') {
      currentPoints[nodeIdx] = {
        x: pt.x,
        y: pt.y,
        type: 'corner',
      };
    } else if (newType === 'smooth' || newType === 'symmetric') {
      const dx = nextPt.x - prevPt.x;
      const dy = nextPt.y - prevPt.y;
      const dist = Math.hypot(dx, dy) || 1;
      const handleLen = Math.max(15, Math.min(60, dist * 0.25));
      const nx = (dx / dist) * handleLen;
      const ny = (dy / dist) * handleLen;

      currentPoints[nodeIdx] = {
        x: pt.x,
        y: pt.y,
        type: newType,
        cp1: { x: Math.round(pt.x - nx), y: Math.round(pt.y - ny) },
        cp2: { x: Math.round(pt.x + nx), y: Math.round(pt.y + ny) },
      };
    }

    const updated = normalizeShapeBoundsFromPoints(curLayer, currentPoints, curLayer.closed !== false);
    const nextLayers = layersRef.current.map((l) => (l.id === curLayer.id ? updated : l));
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    pushHistory(null, nextLayers, `Convert Node to ${newType}`);
  }, [pushHistory]);


  const adjustSelectedStrokeWidthRef = useRef(null);

  const adjustSelectedStrokeWidth = useCallback((delta) => {
    const curSelId = selectedLayerIdRef.current;
    const curLayer = curSelId ? (layersRef.current || []).find((l) => l.id === curSelId) : null;
    const isStrokeTool =
      PENCIL_FAMILY_TOOLS.includes(activeTool) ||
      PEN_FAMILY_TOOLS.includes(activeTool);
    if (!curLayer || curLayer.type !== 'shape' || curLayer.locked) return false;
    if (curLayer.shapeType !== 'custom-path' && !isStrokeTool) return false;

    const curWidth = Number(curLayer.strokeWidth ?? 0);
    const nextWidth = Math.max(0, Math.min(500, Math.round(curWidth + delta)));
    if (nextWidth === curWidth) return true;

    const updated = { ...curLayer, strokeWidth: nextWidth };
    const nextLayers = (layersRef.current || []).map((l) => (l.id === curLayer.id ? updated : l));
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    if (curLayer.shapeType === 'custom-path' || PENCIL_FAMILY_TOOLS.includes(activeTool)) {
      setPencilSize(nextWidth);
    }
    pushHistory(null, nextLayers, 'Adjust Stroke Width');
    return true;
  }, [activeTool, pushHistory]);

  useEffect(() => {
    adjustSelectedStrokeWidthRef.current = adjustSelectedStrokeWidth;
  }, [adjustSelectedStrokeWidth]);

  useEffect(() => {
    if (!anchorContextMenu) return;
    const closeMenu = () => setAnchorContextMenu(null);
    const onKey = (e) => {
      if (e.key === 'Escape') setAnchorContextMenu(null);
    };
    window.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', onKey);
    };
  }, [anchorContextMenu]);

  useEffect(() => {
    if (editingShapePathLayerId && selectedLayerId !== editingShapePathLayerId) {
      setEditingShapePathLayerId(null);
    }
  }, [editingShapePathLayerId, selectedLayerId]);

  const enterShapePathEditing = useCallback((layer) => {
    if (!layer || layer.type !== 'shape' || layer.locked) return;
    if (layer.shapeType !== 'custom-path' || !Array.isArray(layer.points) || layer.points.length < 2) {
      const pts = convertShapeLayerToVectorPoints(layer);
      const isClosed = layer.shapeType !== 'line' && layer.shapeType !== 'arrow';
      const pathData = generateSvgPath(pts, isClosed);
      const curLayers = layersRef.current || [];
      const updated = {
        ...layer,
        shapeType: 'custom-path',
        points: pts,
        pathData,
        pathWidth: layer.width || 100,
        pathHeight: layer.height || 100,
        closed: isClosed,
      };
      const nextLayers = curLayers.map((l) => (l.id === layer.id ? updated : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Convert Shape to Editable Path');
    }
    setEditingShapePathLayerId(layer.id);
    setSelectedVectorNodeIndex(0);
    setSelectedVectorNodeIndices([0]);
  }, [pushHistory]);

  const handleDeleteVectorNode = useCallback((nodeIdx) => {
    const curPen = penPathRef.current;
    if (curPen?.points?.length > 2 && !curPen.closed) {
      const targetIdx = nodeIdx !== undefined && nodeIdx !== null ? nodeIdx : selectedVectorNodeIndexRef.current;
      if (targetIdx !== null && targetIdx !== undefined && targetIdx >= 0 && targetIdx < curPen.points.length) {
        const nextPts = curPen.points.filter((_, i) => i !== targetIdx);
        const updated = { ...curPen, points: nextPts };
        setPenPath(updated);
        penPathRef.current = updated;
        setSelectedVectorNodeIndex(Math.min(targetIdx, nextPts.length - 1));
        return;
      }
    }

    const curLayer = selectedLayerRef.current;
    if (!curLayer || curLayer.type !== 'shape') return;
    const currentPoints = curLayer.points ? [...curLayer.points] : convertShapeLayerToVectorPoints(curLayer);
    const minPts = curLayer.closed === false ? 2 : 3;
    if (currentPoints.length <= minPts) return;

    const targetIdx = nodeIdx !== undefined && nodeIdx !== null ? nodeIdx : selectedVectorNodeIndexRef.current;
    if (targetIdx === null || targetIdx === undefined || targetIdx < 0 || targetIdx >= currentPoints.length) return;

    const nextPoints = currentPoints.filter((_, i) => i !== targetIdx);
    const updated = normalizeShapeBoundsFromPoints(curLayer, nextPoints, curLayer.closed !== false);
    const nextLayers = layersRef.current.map((l) => (l.id === curLayer.id ? updated : l));
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    setSelectedVectorNodeIndex(Math.min(targetIdx, nextPoints.length - 1));
    setSelectedVectorNodeIndices((prev) => prev.filter((i) => i !== targetIdx).map((i) => (i > targetIdx ? i - 1 : i)));
    pushHistory(null, nextLayers, 'Delete Vector Node');
  }, [pushHistory]);

  const handleAnchorContextAction = useCallback((action, nodeIdx) => {
    setAnchorContextMenu(null);
    if (action === 'delete') {
      handleDeleteVectorNode(nodeIdx);
      return;
    }
    if (action === 'smooth') {
      handleConvertNodeType(nodeIdx, 'smooth');
      return;
    }
    if (action === 'corner') {
      handleConvertNodeType(nodeIdx, 'corner');
      return;
    }

    const curLayer = selectedLayerRef.current;
    if (!curLayer || curLayer.type !== 'shape') return;
    const currentPoints = curLayer.points ? [...curLayer.points] : convertShapeLayerToVectorPoints(curLayer);
    if (nodeIdx < 0 || nodeIdx >= currentPoints.length) return;

    const pt = currentPoints[nodeIdx];
    const prevPt = currentPoints[(nodeIdx - 1 + currentPoints.length) % currentPoints.length];
    const nextPt = currentPoints[(nodeIdx + 1) % currentPoints.length];
    const dx = nextPt.x - prevPt.x;
    const dy = nextPt.y - prevPt.y;
    const dist = Math.hypot(dx, dy) || 1;
    const defaultLen = Math.max(15, Math.min(60, dist * 0.25));

    let nextPtObj = { ...pt };
    if (action === 'break-handles') {
      nextPtObj = {
        ...pt,
        type: 'corner',
        handlesBroken: true,
        cp1: pt.cp1 || { x: Math.round(pt.x - (dx / dist) * defaultLen), y: Math.round(pt.y - (dy / dist) * defaultLen) },
        cp2: pt.cp2 || { x: Math.round(pt.x + (dx / dist) * defaultLen), y: Math.round(pt.y + (dy / dist) * defaultLen) },
      };
    } else if (action === 'join-handles') {
      const len1 = pt.cp1 ? Math.hypot(pt.cp1.x - pt.x, pt.cp1.y - pt.y) : defaultLen;
      const len2 = pt.cp2 ? Math.hypot(pt.cp2.x - pt.x, pt.cp2.y - pt.y) : defaultLen;
      let dirX = dx / dist;
      let dirY = dy / dist;
      if (pt.cp2) {
        const d2 = Math.hypot(pt.cp2.x - pt.x, pt.cp2.y - pt.y);
        if (d2 > 1) {
          dirX = (pt.cp2.x - pt.x) / d2;
          dirY = (pt.cp2.y - pt.y) / d2;
        }
      }
      nextPtObj = {
        ...pt,
        type: 'smooth',
        handlesBroken: false,
        cp1: { x: Math.round(pt.x - dirX * len1), y: Math.round(pt.y - dirY * len1) },
        cp2: { x: Math.round(pt.x + dirX * len2), y: Math.round(pt.y + dirY * len2) },
      };
    } else if (action === 'symmetric') {
      let dirX = dx / dist;
      let dirY = dy / dist;
      let symLen = defaultLen;
      if (pt.cp2) {
        const d2 = Math.hypot(pt.cp2.x - pt.x, pt.cp2.y - pt.y);
        if (d2 > 1) {
          dirX = (pt.cp2.x - pt.x) / d2;
          dirY = (pt.cp2.y - pt.y) / d2;
          symLen = d2;
        }
      } else if (pt.cp1) {
        const d1 = Math.hypot(pt.cp1.x - pt.x, pt.cp1.y - pt.y);
        if (d1 > 1) {
          dirX = -(pt.cp1.x - pt.x) / d1;
          dirY = -(pt.cp1.y - pt.y) / d1;
          symLen = d1;
        }
      }
      nextPtObj = {
        ...pt,
        type: 'symmetric',
        handlesBroken: false,
        cp1: { x: Math.round(pt.x - dirX * symLen), y: Math.round(pt.y - dirY * symLen) },
        cp2: { x: Math.round(pt.x + dirX * symLen), y: Math.round(pt.y + dirY * symLen) },
      };
    }

    currentPoints[nodeIdx] = nextPtObj;
    const updated = normalizeShapeBoundsFromPoints(curLayer, currentPoints, curLayer.closed !== false);
    const nextLayers = layersRef.current.map((l) => (l.id === curLayer.id ? updated : l));
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    pushHistory(null, nextLayers, `Anchor: ${action}`);
  }, [handleConvertNodeType, handleDeleteVectorNode, pushHistory]);

  const handleMakeMaskFromPen = useCallback(() => {
    if (!penPath || !penPath.points || penPath.points.length < 3 || !selectedLayerId) return;
    handleMakeSelectionFromPen();
    setTimeout(() => {
      handleAddLayerMask(selectedLayerId, 'reveal-selection');
    }, 50);
  }, [penPath, selectedLayerId, handleMakeSelectionFromPen, handleAddLayerMask]);

  const handleStrokePenPath = useCallback(() => {
    if (!penPath || !penPath.points || penPath.points.length < 2 || !selectedLayerId) return;
    const layer = layersRef.current.find((l) => l.id === selectedLayerId);
    const dataUrl = layer?.dataUrl || (layer?.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) return;

    const w = layer.width || currentWidth || 800;
    const h = layer.height || currentHeight || 600;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.drawImage(img, 0, 0, w, h);
      ctx.beginPath();
      penPath.points.forEach((pt, i) => {
        const rx = pt.x - (layer.x || 0);
        const ry = pt.y - (layer.y || 0);
        if (i === 0) ctx.moveTo(rx, ry);
        else if (pt.cp1 && pt.cp2) {
          ctx.bezierCurveTo(
            pt.cp1.x - (layer.x || 0),
            pt.cp1.y - (layer.y || 0),
            pt.cp2.x - (layer.x || 0),
            pt.cp2.y - (layer.y || 0),
            rx,
            ry
          );
        } else {
          ctx.lineTo(rx, ry);
        }
      });
      if (penPath.closed) ctx.closePath();
      ctx.strokeStyle = foregroundColor || '#ffffff';
      ctx.lineWidth = brushSize ? Math.min(20, Math.max(2, brushSize / 2)) : 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      const resultUrl = off.toDataURL('image/png');
      const nextLayers = layersRef.current.map((l) =>
        l.id === selectedLayerId ? { ...l, type: 'image', dataUrl: resultUrl } : l
      );
      if (selectedLayerId === 'background') setCurrentDataUrl(resultUrl);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Stroke Pen Path');
    };
    img.src = dataUrl;
  }, [penPath, selectedLayerId, currentDataUrl, currentWidth, currentHeight, foregroundColor, brushSize, pushHistory]);

  const handleFillPenPath = useCallback(() => {
    if (!penPath || !penPath.points || penPath.points.length < 3 || !selectedLayerId) return;
    const layer = layersRef.current.find((l) => l.id === selectedLayerId);
    const dataUrl = layer?.dataUrl || (layer?.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) return;

    const w = layer.width || currentWidth || 800;
    const h = layer.height || currentHeight || 600;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.drawImage(img, 0, 0, w, h);
      ctx.beginPath();
      penPath.points.forEach((pt, i) => {
        const rx = pt.x - (layer.x || 0);
        const ry = pt.y - (layer.y || 0);
        if (i === 0) ctx.moveTo(rx, ry);
        else if (pt.cp1 && pt.cp2) {
          ctx.bezierCurveTo(
            pt.cp1.x - (layer.x || 0),
            pt.cp1.y - (layer.y || 0),
            pt.cp2.x - (layer.x || 0),
            pt.cp2.y - (layer.y || 0),
            rx,
            ry
          );
        } else {
          ctx.lineTo(rx, ry);
        }
      });
      ctx.closePath();
      ctx.fillStyle = foregroundColor || '#ffffff';
      ctx.fill();

      const resultUrl = off.toDataURL('image/png');
      const nextLayers = layersRef.current.map((l) =>
        l.id === selectedLayerId ? { ...l, type: 'image', dataUrl: resultUrl } : l
      );
      if (selectedLayerId === 'background') setCurrentDataUrl(resultUrl);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Fill Pen Path');
    };
    img.src = dataUrl;
  }, [penPath, selectedLayerId, currentDataUrl, currentWidth, currentHeight, foregroundColor, pushHistory]);

  const handleClearPenPath = useCallback(() => {
    setPenPath(null);
    setSelectedVectorNodeIndex(null);
    setHoveredSegment(null);
    setPenHoverMode('pen');
  }, []);

  const resolvePatchTargetLayer = useCallback(() => {
    const all = layersRef.current || [];
    const activeId = selectedLayerIdRef.current || selectedLayerId;
    let layer = all.find((l) => l.id === activeId);
    if (!layer && all.length === 1 && !all[0].locked && !all[0].hidden && (all[0].type === 'image' || all[0].type === 'blank')) {
      layer = all[0];
    }
    if (!layer) {
      return { error: 'Select an unlocked raster layer to use the Patch Tool.' };
    }
    if (layer.locked) {
      return { error: 'Selected layer is locked. Unlock it in the Layers panel to patch.' };
    }
    if (layer.hidden) {
      return { error: 'Selected layer is hidden. Show it in the Layers panel to patch.' };
    }
    if (layer.type === 'text' || layer.type === 'shape' || layer.type === 'group') {
      return { error: 'Patch Tool requires a raster layer. Text and vector layers are not modified.' };
    }
    const dataUrl = layer.dataUrl || (layer.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) {
      return { error: 'Selected layer has no raster pixels to patch.' };
    }
    return { layer, dataUrl };
  }, [selectedLayerId, currentDataUrl]);

  const handleApplyPatch = useCallback(async (overrideState = null) => {
    const curPatch = overrideState || patchStateRef.current || patchState;
    if (!curPatch?.selection) return;
    const resolved = resolvePatchTargetLayer();
    if (resolved.error) {
      setError(resolved.error);
      setPatchStatusMsg(resolved.error);
      return;
    }
    const { layer, dataUrl } = resolved;

    const lx = layer.x || 0;
    const ly = layer.y || 0;
    const localSelection = {
      ...curPatch.selection,
      x: (curPatch.selection.x || 0) - lx,
      y: (curPatch.selection.y || 0) - ly,
      points: curPatch.selection.points
        ? curPatch.selection.points.map((pt) => ({ x: pt.x - lx, y: pt.y - ly }))
        : undefined,
    };

    const patchedDataUrl = await applyPatchBlend(
      dataUrl,
      localSelection,
      curPatch.sourceOffset,
      patchMode,
      patchFeather
    );

    const nextLayers = (layersRef.current || []).map((l) =>
      l.id === layer.id ? { ...l, type: 'image', dataUrl: patchedDataUrl } : l
    );
    if (layer.id === 'background') {
      setCurrentDataUrl(patchedDataUrl);
    }
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    setPatchPreviewUrl(null);
    setPatchState({ selection: null, sourceOffset: { x: 0, y: 0 }, isDragging: false });
    setPatchStatusMsg('Patch applied');
    setError('');
    pushHistory(null, nextLayers, 'Patch Tool');
    markActiveDocDirty();
  }, [patchState, resolvePatchTargetLayer, patchMode, patchFeather, pushHistory, markActiveDocDirty]);

  const handleCancelPatch = useCallback(() => {
    patchDrawRef.current = null;
    patchDragRef.current = null;
    setPatchPreviewUrl(null);
    setPatchState({ selection: null, sourceOffset: { x: 0, y: 0 }, isDragging: false });
    setPatchStatusMsg('Draw a freehand selection around the unwanted area');
  }, []);

  const handleMoveLayer = useCallback(
    (layerId, direction) => {
      const targetId = layerId || selectedLayerIdRef.current || selectedLayerId;
      if (!targetId) return;
      const currentLayers = layersRef.current;
      const idx = currentLayers.findIndex((l) => l.id === targetId);
      if (idx === -1) return;

      const layer = currentLayers[idx];

      // 1. If layer is a CLIPPED layer (legacy shape-below-image clipping):
      if (layer.clippingMask && !layer.textClipTargetId) {
        let baseIdx = idx - 1;
        while (baseIdx >= 0 && currentLayers[baseIdx].clippingMask && !currentLayers[baseIdx].textClipTargetId) {
          baseIdx--;
        }

        if (direction === 'down') {
          // Cannot move below its base shape!
          if (idx - 1 <= baseIdx) {
            return;
          }
          const nextLayers = [...currentLayers];
          const [moved] = nextLayers.splice(idx, 1);
          nextLayers.splice(idx - 1, 0, moved);
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          pushHistory(null, nextLayers, 'Reorder Layer');
          return;
        } else {
          // Moving up: only swap within clipping chain
          const targetIdx = idx + 1;
          if (targetIdx >= currentLayers.length) return;
          const nextLayer = currentLayers[targetIdx];
          if (nextLayer.clippingMask) {
            const nextLayers = [...currentLayers];
            const [moved] = nextLayers.splice(idx, 1);
            nextLayers.splice(targetIdx, 0, moved);
            setLayers(nextLayers);
            layersRef.current = nextLayers;
            pushHistory(null, nextLayers, 'Reorder Layer');
            return;
          } else {
            // At top of clipping chain: don't detach from base
            return;
          }
        }
      }

      // 2. If layer is a BASE SHAPE with clipped layers above it:
      let chainEnd = idx + 1;
      while (chainEnd < currentLayers.length && currentLayers[chainEnd].clippingMask) {
        chainEnd++;
      }
      const groupCount = chainEnd - idx;

      if (groupCount > 1) {
        if (direction === 'up') {
          if (chainEnd >= currentLayers.length) return;
          let nextGroupEnd = chainEnd + 1;
          while (nextGroupEnd < currentLayers.length && currentLayers[nextGroupEnd].clippingMask) {
            nextGroupEnd++;
          }
          const jumpCount = nextGroupEnd - chainEnd;
          const nextLayers = [...currentLayers];
          const group = nextLayers.splice(idx, groupCount);
          nextLayers.splice(idx + jumpCount, 0, ...group);
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          pushHistory(null, nextLayers, 'Reorder Layer');
          return;
        } else {
          if (idx <= 0) return;
          if (idx === 1 && currentLayers[0].id === 'background') return;
          let targetStart = idx - 1;
          while (targetStart > 0 && currentLayers[targetStart].clippingMask) {
            targetStart--;
          }
          if (targetStart === 0 && currentLayers[0].id === 'background') {
            targetStart = 1;
          }
          if (targetStart >= idx) return;
          const nextLayers = [...currentLayers];
          const group = nextLayers.splice(idx, groupCount);
          nextLayers.splice(targetStart, 0, ...group);
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          pushHistory(null, nextLayers, 'Reorder Layer');
          return;
        }
      }

      // 3. Normal independent layer:
      if (direction === 'up') {
        if (idx + 1 >= currentLayers.length) return;
        let targetEnd = idx + 2;
        while (targetEnd < currentLayers.length && currentLayers[targetEnd].clippingMask) {
          targetEnd++;
        }
        const nextLayers = [...currentLayers];
        const [moved] = nextLayers.splice(idx, 1);
        nextLayers.splice(targetEnd - 1, 0, moved);
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, 'Reorder Layer');
        return;
      } else {
        if (idx <= 0) return;
        if (idx === 1 && currentLayers[0].id === 'background') return;
        let targetStart = idx - 1;
        while (targetStart > 0 && currentLayers[targetStart].clippingMask) {
          targetStart--;
        }
        if (targetStart === 0 && currentLayers[0].id === 'background') {
          targetStart = 1;
        }
        const nextLayers = [...currentLayers];
        const [moved] = nextLayers.splice(idx, 1);
        nextLayers.splice(targetStart, 0, moved);
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, 'Reorder Layer');
        return;
      }
    },
    [selectedLayerId, pushHistory]
  );

  const handleReorderLayers = useCallback(
    (sourceIdx, destIdx) => {
      if (
        sourceIdx === destIdx ||
        sourceIdx === null ||
        destIdx === null ||
        sourceIdx < 0 ||
        destIdx < 0 ||
        sourceIdx >= layersRef.current.length ||
        destIdx >= layersRef.current.length
      )
        return;

      const nextLayers = [...layersRef.current];
      const [moved] = nextLayers.splice(sourceIdx, 1);
      nextLayers.splice(destIdx, 0, moved);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Reorder Layers');
    },
    [pushHistory]
  );

  const handleBringToFront = useCallback(
    (layerId) => {
      const idx = layersRef.current.findIndex((l) => l.id === layerId);
      if (idx === -1 || idx === layersRef.current.length - 1) return;
      const nextLayers = [...layersRef.current];
      const [moved] = nextLayers.splice(idx, 1);
      nextLayers.push(moved);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Bring to Front');
    },
    [pushHistory]
  );

  const handleSendToBack = useCallback(
    (layerId) => {
      const idx = layersRef.current.findIndex((l) => l.id === layerId);
      const minIdx = isProtectedBackgroundLayer(layersRef.current[0]) ? 1 : 0;
      if (idx <= minIdx) return;
      const nextLayers = [...layersRef.current];
      const [moved] = nextLayers.splice(idx, 1);
      nextLayers.splice(minIdx, 0, moved);
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Send to Back');
    },
    [pushHistory]
  );

  const handleRenameLayer = useCallback(
    (layerId, newName) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      handleUpdateLayer(layerId, { name: trimmed }, true);
    },
    [handleUpdateLayer]
  );

  const handleCopyLayerStyle = useCallback((layerId) => {
    const layer = layersRef.current.find((l) => l.id === layerId);
    if (!layer) return;
    const style = extractLayerStyle(layer);
    if (style) setCopiedLayerStyle(style);
  }, []);

  const handlePasteLayerStyle = useCallback(
    (layerId) => {
      if (!copiedLayerStyle) return;
      const target = layersRef.current.find((l) => l.id === layerId);
      if (!target || isProtectedBackgroundLayer(target)) return;
      const patch = {
        opacity: copiedLayerStyle.opacity,
        blendMode: copiedLayerStyle.blendMode,
      };
      if (copiedLayerStyle.styles !== undefined) patch.styles = JSON.parse(JSON.stringify(copiedLayerStyle.styles));
      if (copiedLayerStyle.blur !== undefined) patch.blur = copiedLayerStyle.blur;
      if (copiedLayerStyle.noise !== undefined) patch.noise = copiedLayerStyle.noise;
      if (target.type === 'shape') {
        if (copiedLayerStyle.fillColor !== undefined) patch.fillColor = copiedLayerStyle.fillColor;
        if (copiedLayerStyle.strokeColor !== undefined) patch.strokeColor = copiedLayerStyle.strokeColor;
        if (copiedLayerStyle.strokeWidth !== undefined) patch.strokeWidth = copiedLayerStyle.strokeWidth;
        if (copiedLayerStyle.strokeType !== undefined) patch.strokeType = copiedLayerStyle.strokeType;
        if (copiedLayerStyle.borderRadius !== undefined) patch.borderRadius = copiedLayerStyle.borderRadius;
        if (copiedLayerStyle.cornerRadii !== undefined) patch.cornerRadii = JSON.parse(JSON.stringify(copiedLayerStyle.cornerRadii));
      }
      handleUpdateLayer(layerId, patch, true);
    },
    [copiedLayerStyle, handleUpdateLayer]
  );

  const handleToggleHideLayer = useCallback(
    (layerId) => {
      const layer = layersRef.current.find((l) => l.id === layerId);
      if (!layer) return;
      handleUpdateLayer(layerId, { hidden: !layer.hidden }, true);
    },
    [handleUpdateLayer]
  );

  const handleToggleLockLayer = useCallback(
    (layerId) => {
      const layer = layersRef.current.find((l) => l.id === layerId);
      if (!layer) return;
      handleUpdateLayer(layerId, { locked: !layer.locked }, true);
    },
    [handleUpdateLayer]
  );

  // Load multiple files into independent document tabs
  const handleLoadFiles = useCallback(
    async (fileList) => {
      if (!fileList || fileList.length === 0) return;

      const rawFiles = Array.from(fileList);
      const psdFiles = [];
      const imageFiles = [];
      const unsupportedFiles = [];

      for (const f of rawFiles) {
        if (isPsdFile(f)) {
          psdFiles.push(f);
        } else if (
          (!f.type || f.type === 'application/octet-stream') &&
          f.size >= 26 &&
          (await isPsdSignature(f))
        ) {
          psdFiles.push(f);
        } else if (isSupportedImageFile(f)) {
          imageFiles.push(f);
        } else {
          unsupportedFiles.push(f);
        }
      }

      // If all files are unsupported, show clear message and stop
      if (psdFiles.length === 0 && imageFiles.length === 0) {
        const names = unsupportedFiles.map((f) => f.name || 'Unknown file').join(', ');
        setError(
          `Unsupported file format: ${names}. Supported formats are PSD, JPG, PNG, WEBP, GIF, SVG, AVIF, BMP, ICO.`
        );
        return;
      }

      // Reset cancellation ref before starting load
      cancelImportRef.current = false;

      // Save currently active document before loading new files
      saveActiveDocumentToStore();

      const newDocs = [];
      const loadErrors = [];

      // 1. Process Photoshop PSD files directly via ag-psd
      for (const psdFile of psdFiles) {
        if (cancelImportRef.current) break;
        setIsImportingPsd(true);
        setPsdImportStatus(`Importing Photoshop file "${psdFile.name}"... Parsing layers...`);
        setImportLoading({
          fileName: psdFile.name,
          fileType: 'PSD',
          progress: 20,
          status: 'Reading file...',
        });

        try {
          const psdResult = await parsePsdFile(psdFile, {
            onProgress: (pct, statusText) => {
              if (cancelImportRef.current) return;
              setImportLoading({
                fileName: psdFile.name,
                fileType: 'PSD',
                progress: pct,
                status: statusText || 'Parsing layers...',
              });
            },
          });

          if (cancelImportRef.current) break;

          const docModel = createPsdDocumentModel(psdResult, calculateFitZoom);
          documentStoreRef.current.set(docModel.id, docModel);
          newDocs.push({
            id: docModel.id,
            name: docModel.name,
            isDirty: false,
            width: docModel.width,
            height: docModel.height,
            layersCount: docModel.layers.length,
          });
          trackImageUpload({ tool: 'edit_image', format: 'image/vnd.adobe.photoshop' });
          if (psdResult.warnings && psdResult.warnings.length > 0) {
            console.info(`[PSD Import] Notes for "${psdFile.name}":`, psdResult.warnings);
          }
        } catch (psdErr) {
          if (!cancelImportRef.current) {
            console.error('Error importing PSD file:', psdFile.name, psdErr);
            loadErrors.push(
              `Failed to import Photoshop file "${psdFile.name}": ${psdErr.message || 'Corrupted or unsupported format'}`
            );
          }
        } finally {
          setIsImportingPsd(false);
          setPsdImportStatus('');
          setImportLoading(null);
        }
      }

      // 2. Process Standard Image Files (JPG, PNG, WEBP, GIF, etc.)
      for (const selectedFile of imageFiles) {
        if (cancelImportRef.current) break;
        setImportLoading({
          fileName: selectedFile.name,
          fileType: selectedFile.type || selectedFile.name.split('.').pop() || 'IMG',
          progress: 30,
          status: 'Reading image data...',
        });

        try {
          // Brief tick to ensure smooth display of centered modal
          await new Promise((r) => setTimeout(r, 60));
          if (cancelImportRef.current) break;

          setImportLoading((prev) =>
            prev ? { ...prev, progress: 65, status: 'Decoding image...' } : null
          );

          const objectUrl = URL.createObjectURL(selectedFile);
          const img = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error('Decode failed'));
            image.src = objectUrl;
          });

          if (cancelImportRef.current) {
            URL.revokeObjectURL(objectUrl);
            break;
          }

          setImportLoading((prev) =>
            prev ? { ...prev, progress: 90, status: 'Preparing canvas...' } : null
          );

          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;

          const baseCanvas = document.createElement('canvas');
          baseCanvas.width = w;
          baseCanvas.height = h;
          const ctx = baseCanvas.getContext('2d');
          ctx.drawImage(img, 0, 0);

          const bgDataUrl = baseCanvas.toDataURL('image/png');
          const bgLayer = {
            id: 'background',
            name: 'Background',
            type: 'image',
            dataUrl: bgDataUrl,
            x: 0,
            y: 0,
            width: w,
            height: h,
            origWidth: w,
            origHeight: h,
            originalWidth: w,
            originalHeight: h,
            lockAspect: true,
            opacity: 100,
            rotation: 0,
            locked: false,
            hidden: false,
            isBackground: true,
          };

          const fitZoom = calculateFitZoom(w, h);
          const docId = generateDocId();
          const docModel = createDocumentModel({
            id: docId,
            name: selectedFile.name,
            width: w,
            height: h,
            zoom: fitZoom,
            pan: { x: 0, y: 0 },
            isTransparent: true,
            canvasBgOption: 'transparent',
            originalFile: selectedFile,
            origWidth: w,
            origHeight: h,
            origSize: selectedFile.size,
            layers: [bgLayer],
            selectedLayerId: 'background',
            selectedLayerIds: ['background'],
            history: [
              {
                canvas: baseCanvas,
                width: w,
                height: h,
                layers: [bgLayer],
                label: 'Original',
                timestamp: Date.now(),
              },
            ],
            historyIndex: 0,
            isDirty: false,
          });

          documentStoreRef.current.set(docId, docModel);
          newDocs.push({
            id: docId,
            name: selectedFile.name,
            isDirty: false,
            width: w,
            height: h,
            layersCount: 1,
          });

          URL.revokeObjectURL(objectUrl);
          trackImageUpload({ tool: 'edit_image', format: selectedFile.type });
        } catch (err) {
          if (!cancelImportRef.current) {
            console.error('Error loading image file:', selectedFile.name, err);
            loadErrors.push(`Failed to open image "${selectedFile.name}": Could not decode image data.`);
          }
        } finally {
          setImportLoading(null);
        }
      }

      setImportLoading(null);

      if (cancelImportRef.current) {
        return;
      }

      if (newDocs.length > 0) {
        setDocuments((prev) => [...prev, ...newDocs]);
        const targetDocId = newDocs[newDocs.length - 1].id;
        setActiveDocumentId(targetDocId);
        loadDocumentFromStore(targetDocId);

        const errorParts = [...loadErrors];
        if (unsupportedFiles.length > 0) {
          errorParts.push(
            `Skipped unsupported file(s): ${unsupportedFiles
              .map((f) => f.name || 'Unknown file')
              .join(', ')}`
          );
        }
        if (errorParts.length > 0) {
          setError(`Opened ${newDocs.length} document(s). ${errorParts.join(' ')}`);
        } else {
          setError('');
        }
      } else {
        const errorParts = [...loadErrors];
        if (unsupportedFiles.length > 0) {
          errorParts.push(
            `Unsupported file(s): ${unsupportedFiles.map((f) => f.name || 'Unknown file').join(', ')}`
          );
        }
        setError(errorParts.join(' ') || 'Could not decode selected file(s).');
      }
    },
    [calculateFitZoom, saveActiveDocumentToStore, loadDocumentFromStore]
  );

  // Single-file load wrapper
  const handleLoadFile = useCallback(
    (selectedFile) => {
      if (selectedFile) {
        handleLoadFiles([selectedFile]);
      }
    },
    [handleLoadFiles]
  );

  // Handle direct import result from PsdImportModal
  const handleImportPsdResult = useCallback(
    (psdResult) => {
      if (!psdResult) return;
      saveActiveDocumentToStore();
      const docModel = createPsdDocumentModel(psdResult, calculateFitZoom);
      documentStoreRef.current.set(docModel.id, docModel);
      const newDoc = {
        id: docModel.id,
        name: docModel.name,
        isDirty: false,
        width: docModel.width,
        height: docModel.height,
        layersCount: docModel.layers.length,
      };
      setDocuments((prev) => [...prev, newDoc]);
      setActiveDocumentId(docModel.id);
      loadDocumentFromStore(docModel.id);
      setError('');
      trackImageUpload({ tool: 'edit_image', format: 'image/vnd.adobe.photoshop' });
    },
    [calculateFitZoom, saveActiveDocumentToStore, loadDocumentFromStore]
  );

  // Create blank canvas as a new independent document
  const handleCreateBlankCanvas = useCallback(
    ({ width, height, bgColor, isTransparent, name, dpi }) => {
      saveActiveDocumentToStore();

      const w = Math.max(10, width || 400);
      const h = Math.max(10, height || 300);
      const docDpi = Number(dpi) || 72;

      const blankCanvas = document.createElement('canvas');
      blankCanvas.width = w;
      blankCanvas.height = h;
      const ctx = blankCanvas.getContext('2d');

      if (!isTransparent && bgColor && bgColor !== 'transparent') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
      }

      const existingUntitled = Array.from(documentStoreRef.current.values()).filter((d) =>
        d.name.startsWith('Untitled')
      );
      const docName = name
        ? (/\.(png|jpe?g|webp|gif|bmp|psd)$/i.test(name.trim()) ? name.trim() : `${name.trim()}.png`)
        : `Untitled-${existingUntitled.length + 1}.png`;

      const syntheticFile = {
        name: docName,
        type: 'image/png',
        size: 0,
      };

      const bgDataUrl = blankCanvas.toDataURL('image/png');
      const bgLayer = {
        id: 'background',
        name: 'Background',
        type: isTransparent ? 'blank' : 'image',
        dataUrl: bgDataUrl,
        x: 0,
        y: 0,
        width: w,
        height: h,
        origWidth: w,
        origHeight: h,
        opacity: 100,
        rotation: 0,
        locked: true,
        hidden: false,
        isBackground: true,
      };

      const fitZoom = calculateFitZoom(w, h);
      const docId = generateDocId();
      const docModel = createDocumentModel({
        id: docId,
        name: docName,
        width: w,
        height: h,
        resolution: docDpi,
        zoom: fitZoom,
        pan: { x: 0, y: 0 },
        isTransparent: Boolean(isTransparent),
        canvasBgOption: isTransparent ? 'transparent' : (bgColor === '#000000' ? 'black' : (!bgColor || /^#?ffffff$/i.test(bgColor) ? 'white' : 'custom')),
        canvasCustomColor: !isTransparent && bgColor ? bgColor : '#222222',
        originalFile: syntheticFile,
        origWidth: w,
        origHeight: h,
        origSize: 0,
        layers: [bgLayer],
        selectedLayerId: 'background',
        selectedLayerIds: ['background'],
        history: [
          {
            canvas: blankCanvas,
            width: w,
            height: h,
            layers: [bgLayer],
            label: `New Canvas (${w}×${h})`,
            timestamp: Date.now(),
          },
        ],
        historyIndex: 0,
        isDirty: false,
      });

      documentStoreRef.current.set(docId, docModel);
      setDocuments((prev) => [
        ...prev,
        {
          id: docId,
          name: docName,
          isDirty: false,
          width: w,
          height: h,
          layersCount: 1,
        },
      ]);
      setActiveDocumentId(docId);
      loadDocumentFromStore(docId);
      setError('');
      setIsBlankModalOpen(false);

      trackImageUpload({ tool: 'edit_image', format: 'canvas/blank' });
      trackActivityEvent({
        eventType: 'project_created',
        label: `Blank ${w}x${h}`,
        path: window.location.pathname,
      });
    },
    [calculateFitZoom, saveActiveDocumentToStore, loadDocumentFromStore]
  );

  // Open a structured multi-layer editable template as a new native document
  const handleOpenEditableTemplate = useCallback(
    (template) => {
      if (!template) return;
      saveActiveDocumentToStore();

      const w = Math.max(100, Math.min(MAX_CANVAS_DIMENSION, Number(template.width) || 1000));
      const h = Math.max(100, Math.min(MAX_CANVAS_DIMENSION, Number(template.height) || 1000));
      const docDpi = template.dpi || 72;
      const docName = `${(template.name || 'Template').replace(/[^\w\s-]/g, '').trim() || 'Template'}.psd`;

      const { canvas: bgCanvas, dataUrl: bgDataUrl } = renderTemplateBackgroundToCanvas({
        ...template,
        width: w,
        height: h,
      });

      const bgLayer = {
        id: 'background',
        name: 'Background',
        type: 'image',
        dataUrl: bgDataUrl,
        x: 0,
        y: 0,
        width: w,
        height: h,
        origWidth: w,
        origHeight: h,
        opacity: 100,
        rotation: 0,
        locked: true,
        hidden: false,
        visible: true,
        isBackground: true,
      };

      const idMap = new Map();
      const rawLayers = Array.isArray(template.layers) ? template.layers : [];
      rawLayers.forEach((raw) => {
        if (!raw) return;
        const nextId = generateLayerId(raw.type || 'layer');
        if (raw.id) idMap.set(raw.id, nextId);
      });

      const clonedLayers = rawLayers.map((raw) => {
        const cloned = JSON.parse(JSON.stringify(raw));
        const mappedId = raw.id && idMap.has(raw.id) ? idMap.get(raw.id) : generateLayerId(raw.type || 'layer');
        const mappedParent = raw.parentId && idMap.has(raw.parentId) ? idMap.get(raw.parentId) : raw.parentId;
        const base = {
          ...cloned,
          id: mappedId,
          ...(mappedParent ? { parentId: mappedParent } : {}),
          opacity: cloned.opacity ?? 100,
          rotation: cloned.rotation ?? 0,
          locked: Boolean(cloned.locked),
          hidden: Boolean(cloned.hidden),
          visible: cloned.visible !== false,
        };
        if (base.type === 'text') {
          return {
            ...base,
            fontFamily: base.fontFamily || 'Poppins',
            fontSize: base.fontSize || 48,
            fontWeight: base.fontWeight || '700',
            fontStyle: base.fontStyle || 'normal',
            color: base.color || '#ffffff',
            align: base.align || 'left',
            lineHeight: base.lineHeight || 1.2,
            letterSpacing: base.letterSpacing ?? 0,
            strokeWidth: base.strokeWidth ?? 0,
            strokeColor: base.strokeColor || '#000000',
            autoWidth: false,
            autoHeight: false,
          };
        }
        return base;
      });

      const docLayers = [bgLayer, ...clonedLayers];
      const preferredSelId =
        (template.primaryTextLayerId && idMap.get(template.primaryTextLayerId)) ||
        clonedLayers.find((l) => l.type === 'text')?.id ||
        clonedLayers[0]?.id ||
        'background';

      const fitZoom = calculateFitZoom(w, h);
      const docId = generateDocId();
      const docModel = createDocumentModel({
        id: docId,
        name: docName,
        width: w,
        height: h,
        resolution: docDpi,
        zoom: fitZoom,
        pan: { x: 0, y: 0 },
        isTransparent: false,
        canvasBgOption: 'custom',
        canvasCustomColor: template.background?.colors?.[0] || template.background?.color || '#0f172a',
        originalFile: { name: docName, type: 'application/x-photoshop', size: 0 },
        origWidth: w,
        origHeight: h,
        origSize: 0,
        layers: docLayers,
        selectedLayerId: preferredSelId,
        selectedLayerIds: [preferredSelId],
        history: [
          {
            canvas: bgCanvas,
            width: w,
            height: h,
            layers: docLayers.map((l) => ({ ...l })),
            label: `Open Template (${template.name})`,
            timestamp: Date.now(),
          },
        ],
        historyIndex: 0,
        isDirty: false,
      });

      documentStoreRef.current.set(docId, docModel);
      setDocuments((prev) => [
        ...prev,
        {
          id: docId,
          name: docName,
          isDirty: false,
          width: w,
          height: h,
          layersCount: docLayers.length,
        },
      ]);
      setActiveDocumentId(docId);
      loadDocumentFromStore(docId);
      loadAllProjectFonts(docLayers);
      trackActivityEvent({
        eventType: 'template_opened',
        label: template.name || template.id || 'Template',
        path: window.location.pathname,
      });
      setError('');
      setIsBlankModalOpen(false);
    },
    [calculateFitZoom, saveActiveDocumentToStore, loadDocumentFromStore]
  );

  const handleOpenCloudProject = useCallback(
    async (cloudProjectId) => {
      if (!cloudProjectId || !user?.uid) return;
      try {
        showSaveToast('Loading cloud project...', 'saving');
        const docModel = await loadCloudProject(cloudProjectId, user.uid, ({ stage }) => {
          showSaveToast(`Cloud: ${stage}...`, 'saving');
        });
        saveActiveDocumentToStore();
        documentStoreRef.current.set(docModel.id, docModel);
        setDocuments((prev) => [
          ...prev,
          {
            id: docModel.id,
            name: docModel.name,
            isDirty: false,
            width: docModel.width,
            height: docModel.height,
            layersCount: (docModel.layers || []).length,
            cloudProjectId: docModel.cloudProjectId,
          },
        ]);
        setActiveDocumentId(docModel.id);
        loadDocumentFromStore(docModel.id);
        loadAllProjectFonts(docModel.layers || []);
        trackActivityEvent({
          eventType: 'project_opened',
          label: docModel.name || cloudProjectId,
          path: window.location.pathname,
        });
        setError('');
        showSaveToast(`Opened • ${docModel.name}`, 'saved');
      } catch (err) {
        console.error('[Cloud Open Error]:', err);
        setError(`Failed to open cloud project: ${err?.message || 'Unknown error'}`);
      }
    },
    [user?.uid, saveActiveDocumentToStore, loadDocumentFromStore, showSaveToast]
  );

  // Handle template, cloud-project, or new-design launches from /dashboard
  useEffect(() => {
    const state = location.state;
    if (!state) return;
    if (state.openCloudProjectId) {
      handleOpenCloudProject(state.openCloudProjectId);
      navigate(location.pathname, { replace: true, state: null });
    } else if (state.openTemplate) {
      handleOpenEditableTemplate(state.openTemplate);
      navigate(location.pathname, { replace: true, state: null });
    } else if (state.createNewDesign) {
      setIsBlankModalOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, handleOpenCloudProject, handleOpenEditableTemplate, navigate]);

  // Check IndexedDB for unsaved local work on mount (reload recovery)
  useEffect(() => {
    let active = true;
    listRecoverableDocuments()
      .then((records) => {
        if (active && Array.isArray(records) && records.length > 0 && records[0]?.serializedProject) {
          setPendingRecovery(records[0]);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  // Debounced local autosave to IndexedDB when active document has unsaved edits
  useEffect(() => {
    const activeDocMeta = documents.find((d) => d.id === activeDocumentId);
    if (!activeDocumentId || !activeDocMeta?.isDirty) return undefined;
    const timer = setTimeout(() => {
      try {
        saveActiveDocumentToStore();
        const docModel = documentStoreRef.current.get(activeDocumentId);
        if (!docModel) return;
        const serializedProject = serializeProject(docModel);
        saveLocalRecoveryRecord({
          docId: activeDocumentId,
          cloudProjectId: activeDocMeta.cloudProjectId || docModel.cloudProjectId || null,
          name: docModel.name || activeDocMeta.name || 'Untitled Project',
          syncStatus: 'unsaved',
          serializedProject,
        });
      } catch {
        // Non-blocking local backup
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [documents, activeDocumentId, saveActiveDocumentToStore]);

  const handleRestoreRecoveredWork = useCallback(() => {
    if (!pendingRecovery?.serializedProject) {
      setPendingRecovery(null);
      return;
    }
    try {
      const restored = deserializeProject(pendingRecovery.serializedProject);
      const restoredId = restored.id || generateDocId();
      restored.id = restoredId;
      saveActiveDocumentToStore();
      documentStoreRef.current.set(restoredId, restored);
      setDocuments((prev) => {
        const exists = prev.some((d) => d.id === restoredId);
        if (exists) return prev;
        return [
          ...prev,
          {
            id: restoredId,
            name: restored.name || pendingRecovery.name || 'Recovered Project',
            isDirty: true,
            width: restored.width,
            height: restored.height,
            layersCount: (restored.layers || []).length,
            cloudProjectId: pendingRecovery.cloudProjectId || null,
          },
        ];
      });
      setActiveDocumentId(restoredId);
      loadDocumentFromStore(restoredId);
      setPendingRecovery(null);
      showSaveToast(`Recovered • ${restored.name || 'Unsaved Project'}`, 'saved');
    } catch {
      setPendingRecovery(null);
    }
  }, [pendingRecovery, saveActiveDocumentToStore, loadDocumentFromStore, showSaveToast]);

  const handleDiscardRecoveredWork = useCallback(() => {
    if (pendingRecovery?.docId) {
      markLocalRecoverySynced(pendingRecovery.docId).catch(() => { });
    }
    setPendingRecovery(null);
  }, [pendingRecovery]);

  const handleSaveToCloud = useCallback(
    async ({ retryClientSaveId = null } = {}) => {
      if (isSavingCloudRef.current || !isAuthenticated || !user?.uid || !activeDocumentId) return;
      isSavingCloudRef.current = true;
      setIsSavingCloud(true);
      const clientSaveId =
        retryClientSaveId || `cs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

      try {
        saveActiveDocumentToStore();
        const docModel = documentStoreRef.current.get(activeDocumentId);
        if (!docModel) throw new Error('No active document to save.');
        const activeMeta = documents.find((d) => d.id === activeDocumentId);
        const existingProjectId = activeMeta?.cloudProjectId || docModel.cloudProjectId || null;
        const serializedProject = serializeProject(docModel);

        await saveLocalRecoveryRecord({
          docId: activeDocumentId,
          cloudProjectId: existingProjectId,
          clientSaveId,
          name: docModel.name || activeMeta?.name || 'Untitled Project',
          syncStatus: 'unsaved',
          serializedProject,
        });

        showSaveToast('Saving to cloud...', 'saving');
        const saved = await saveCloudProject({
          uid: user.uid,
          documentModel: docModel,
          projectName: docModel.name || activeMeta?.name || 'Untitled Project',
          existingProjectId,
          clientSaveId,
          onProgress: ({ stage }) => showSaveToast(`Cloud: ${stage}...`, 'saving'),
        });

        docModel.cloudProjectId = saved.projectId;
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === activeDocumentId
              ? { ...d, cloudProjectId: saved.projectId, isDirty: false }
              : d
          )
        );
        await markLocalRecoverySynced(activeDocumentId);
        setCloudSyncBanner(null);
        showSaveToast(`Saved to Cloud • ${saved.name}`, 'saved');
      } catch (err) {
        const docModel = documentStoreRef.current.get(activeDocumentId);
        if (docModel) {
          await saveLocalRecoveryRecord({
            docId: activeDocumentId,
            cloudProjectId: docModel.cloudProjectId || null,
            clientSaveId,
            name: docModel.name || 'Untitled Project',
            syncStatus: 'not_synced',
            lastError: err?.message || 'Cloud save failed',
            serializedProject: serializeProject(docModel),
          }).catch(() => { });
        }
        setCloudSyncBanner({
          docId: activeDocumentId,
          clientSaveId,
          message: 'Changes not synced to cloud',
        });
        showSaveToast('Changes kept locally — not synced to cloud', 'saving');
      } finally {
        isSavingCloudRef.current = false;
        setIsSavingCloud(false);
      }
    },
    [isAuthenticated, user?.uid, activeDocumentId, documents, saveActiveDocumentToStore, showSaveToast]
  );

  // Trigger layer image picker
  const handleTriggerAddImageLayer = useCallback(() => {
    if (layerImageInputRef.current) {
      layerImageInputRef.current.value = '';
      layerImageInputRef.current.click();
    }
  }, []);

  // Load and insert image as layer
  const handleAddImageLayerFile = useCallback((file) => {
    if (!file) return;

    const isValidType =
      ACCEPTED_INPUT_TYPES.includes(file.type) ||
      /\.(jpe?g|png|webp|gif|svg|avif|bmp|ico)$/i.test(file.name);

    if (!isValidType) {
      setError('Please select a valid image file (JPG, PNG, WebP, SVG, GIF, AVIF).');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const imgW = img.naturalWidth || img.width || 100;
      const imgH = img.naturalHeight || img.height || 100;

      // Draw onto temporary canvas to convert to persistent dataURL
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = imgW;
      tempCanvas.height = imgH;
      const tCtx = tempCanvas.getContext('2d');
      tCtx.drawImage(img, 0, 0);
      const persistentDataUrl = tempCanvas.toDataURL('image/png');
      URL.revokeObjectURL(objectUrl);

      // Fit into canvas with max 80% boundary
      const canvasW = currentWidth || 400;
      const canvasH = currentHeight || 300;
      const maxAllowedW = Math.max(50, Math.round(canvasW * 0.8));
      const maxAllowedH = Math.max(50, Math.round(canvasH * 0.8));

      const scale = Math.min(maxAllowedW / imgW, maxAllowedH / imgH, 1);
      const finalW = Math.max(20, Math.round(imgW * scale));
      const finalH = Math.max(20, Math.round(imgH * scale));

      const posX = Math.max(0, Math.round((canvasW - finalW) / 2));
      const posY = Math.max(0, Math.round((canvasH - finalH) / 2));

      const newId = createUniqueLayerId('image', layersRef.current);
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Image Layer';

      const newImageLayer = {
        id: newId,
        name: cleanName,
        type: 'image',
        dataUrl: persistentDataUrl,
        x: posX,
        y: posY,
        width: finalW,
        height: finalH,
        origWidth: imgW,
        origHeight: imgH,
        originalWidth: imgW,
        originalHeight: imgH,
        lockAspect: true,
        opacity: 100,
        rotation: 0,
        locked: false,
        hidden: false,
      };

      const nextLayers = [...layersRef.current, newImageLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newId], newId, nextLayers);
      setActiveTool('move');
      markActiveDocDirty();
      pushHistory(null, nextLayers, `Add Image Layer (${cleanName})`);
    };

    img.onerror = () => {
      setError('Could not decode image file to add as layer.');
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;
  }, [currentWidth, currentHeight, pushHistory]);

  // ---------------------------------------------------------------------------
  // FIGMA-STYLE ASSETS OVERLAY STATE & INSERTION ENGINE
  // ---------------------------------------------------------------------------
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isDraggingAssetOverCanvas, setIsDraggingAssetOverCanvas] = useState(false);
  const [editorTheme, setEditorTheme] = useState(() => {
    try {
      const version = localStorage.getItem('image_convert_editor_theme_v');
      if (version !== '2') {
        localStorage.setItem('image_convert_editor_theme', 'dark');
        localStorage.setItem('image_convert_editor_theme_v', '2');
        return 'dark';
      }
      const saved = localStorage.getItem('image_convert_editor_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-editor-theme', editorTheme);
    try {
      localStorage.setItem('image_convert_editor_theme', editorTheme);
      localStorage.setItem('image_convert_editor_theme_v', '2');
    } catch {
      // ignore storage quota errors
    }
    return () => {
      document.documentElement.removeAttribute('data-editor-theme');
    };
  }, [editorTheme]);

  const selectedShapeLayers = useMemo(() => {
    const ids = selectedLayerIds && selectedLayerIds.length > 0
      ? selectedLayerIds
      : (selectedLayerId ? [selectedLayerId] : []);
    return (layers || []).filter((l) => ids.includes(l.id) && l.type === 'shape' && !l.locked);
  }, [layers, selectedLayerIds, selectedLayerId]);

  const loadRemoteImageAsDataUrl = useCallback((url) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const w = img.naturalWidth || img.width || 400;
        const h = img.naturalHeight || img.height || 300;
        try {
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = w;
          tempCanvas.height = h;
          const tCtx = tempCanvas.getContext('2d');
          tCtx.drawImage(img, 0, 0);
          const dataUrl = tempCanvas.toDataURL('image/png');
          resolve({ dataUrl, width: w, height: h });
        } catch {
          resolve({ dataUrl: url, width: w, height: h });
        }
      };
      img.onerror = () => reject(new Error('Failed to load image asset.'));
      img.src = url;
    });
  }, []);

  const handleInsertAsset = useCallback(async (asset, options = {}) => {
    if (!asset) return;
    const canvasW = currentWidth || 1000;
    const canvasH = currentHeight || 800;
    const hasDropPos = typeof options.dropX === 'number' && typeof options.dropY === 'number';

    if (asset.assetType === 'shape') {
      const baseDim = Math.max(60, Math.round(Math.min(canvasW, canvasH) * 0.22));
      const w = asset.shapeType === 'line' ? Math.round(baseDim * 1.5) : baseDim;
      const h = asset.shapeType === 'line' ? 24 : baseDim;
      const initialProps = {
        ...(hasDropPos
          ? { x: Math.round(options.dropX - w / 2), y: Math.round(options.dropY - h / 2) }
          : {}),
        ...(asset.name ? { assetLabel: asset.name } : {}),
      };
      handleAddShape(asset.shapeType, initialProps);
      return;
    }

    if (asset.assetType === 'icon' || asset.assetType === 'illustration') {
      const vb = (asset.viewBox || '0 0 24 24').trim().split(/[\s,]+/).map(Number);
      const vbW = vb[2] > 0 ? vb[2] : (asset.vbWidth || 24);
      const vbH = vb[3] > 0 ? vb[3] : (asset.vbHeight || 24);
      const targetMax = Math.max(80, Math.round(Math.min(canvasW, canvasH) * 0.2));
      const scale = targetMax / Math.max(vbW, vbH);
      const finalW = Math.max(24, Math.round(vbW * scale));
      const finalH = Math.max(24, Math.round(vbH * scale));
      const posX = hasDropPos
        ? Math.round(options.dropX - finalW / 2)
        : Math.max(20, Math.round((canvasW - finalW) / 2));
      const posY = hasDropPos
        ? Math.round(options.dropY - finalH / 2)
        : Math.max(20, Math.round((canvasH - finalH) / 2));

      const isMultiColor = Boolean(asset.isMultiColor);
      const currentLayers = layersRef.current || [];
      const newLayer = {
        id: createUniqueLayerId('vector', currentLayers),
        name: generateNextShapeLayerName(
          'svg-asset',
          currentLayers,
          asset.title || asset.name || 'Vector Asset'
        ),
        type: 'shape',
        shapeType: 'svg-asset',
        svgViewBox: asset.viewBox || `0 0 ${vbW} ${vbH}`,
        svgElements: asset.elements || [],
        preserveMultiColor: isMultiColor,
        x: posX,
        y: posY,
        width: finalW,
        height: finalH,
        fillColor: isMultiColor ? 'original' : (asset.defaultFill || foregroundColor || '#ffffff'),
        strokeColor: 'transparent',
        strokeWidth: 0,
        opacity: 100,
        rotation: 0,
        hidden: false,
        locked: false,
      };

      const nextLayers = [...currentLayers, newLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
      setActiveTool('move');
      pushHistory(null, nextLayers, `Add ${newLayer.name}`);
      return;
    }

    if (asset.assetType === 'photo') {
      trackPhotoDownload(asset);
      recordRecentAsset(asset);
      window.dispatchEvent(new CustomEvent('assets-recent-updated'));

      const sourceUrl = asset.regularUrl || asset.fullUrl || asset.thumbUrl || asset.url;
      if (!sourceUrl) return;

      const { dataUrl, width: imgW, height: imgH } = await loadRemoteImageAsDataUrl(sourceUrl);
      const current = layersRef.current || [];

      // Fill explicitly selected unlocked shape layer(s) when present unless forceIndependent is set
      const activeIds = selectedLayerIdsRef.current && selectedLayerIdsRef.current.length > 0
        ? selectedLayerIdsRef.current
        : (selectedLayerIdRef.current ? [selectedLayerIdRef.current] : []);
      const targetShapes = current.filter((l) => activeIds.includes(l.id) && l.type === 'shape' && !l.locked);

      const preferredBase = (
        asset.filename ||
        asset.title ||
        asset.alt ||
        (asset.isDemo === false ? 'stock-photo.jpg' : 'sample-photo.jpg')
      ).trim();

      if (targetShapes.length > 0 && !options.forceIndependent) {
        let nextLayers = [...current];
        const insertedIds = [];

        for (const shape of targetShapes) {
          const shapeIdx = nextLayers.findIndex((l) => l.id === shape.id);
          if (shapeIdx === -1) continue;

          // object-fit: cover sizing centered on the shape
          const coverScale = Math.max((shape.width || 100) / imgW, (shape.height || 100) / imgH);
          const coverW = Math.max(20, Math.round(imgW * coverScale));
          const coverH = Math.max(20, Math.round(imgH * coverScale));
          const coverX = Math.round((shape.x || 0) + ((shape.width || 100) - coverW) / 2);
          const coverY = Math.round((shape.y || 0) + ((shape.height || 100) - coverH) / 2);

          const clippedId = createUniqueLayerId('image', nextLayers);
          const clippedLayer = {
            id: clippedId,
            name: `${preferredBase} (Clipped)`,
            type: 'image',
            dataUrl,
            x: coverX,
            y: coverY,
            width: coverW,
            height: coverH,
            origWidth: imgW,
            origHeight: imgH,
            opacity: 100,
            rotation: 0,
            locked: false,
            hidden: false,
            clippingMask: true,
          };

          // Insert immediately above the target shape (and above any existing clipped layers of that shape)
          let insertIdx = shapeIdx + 1;
          while (insertIdx < nextLayers.length && nextLayers[insertIdx].clippingMask) {
            insertIdx += 1;
          }
          nextLayers.splice(insertIdx, 0, clippedLayer);
          insertedIds.push(clippedId);
        }

        if (insertedIds.length > 0) {
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          const lastId = insertedIds[insertedIds.length - 1];
          applyLayerSelection(insertedIds, lastId, nextLayers);
          setActiveTool('move');
          pushHistory(null, nextLayers, 'Fill Shape with Photo');
          return;
        }
      }

      // Independent editable image layer at 100% canvas width preserving original aspect ratio
      const {
        width: finalW,
        height: finalH,
        x: posX,
        y: posY,
      } = computeAssetWidthFillPlacement(imgW, imgH, canvasW, canvasH);

      const existingNames = new Set(current.map((l) => String(l.name || '').toLowerCase()));
      let cleanName = preferredBase;
      if (existingNames.has(cleanName.toLowerCase())) {
        const dotIdx = preferredBase.lastIndexOf('.');
        const stem = dotIdx > 0 ? preferredBase.slice(0, dotIdx) : preferredBase;
        const ext = dotIdx > 0 ? preferredBase.slice(dotIdx) : '';
        let suffix = 2;
        while (existingNames.has(`${stem} (${suffix})${ext}`.toLowerCase())) {
          suffix += 1;
        }
        cleanName = `${stem} (${suffix})${ext}`;
      }

      const newId = createUniqueLayerId('image', current);
      const newImageLayer = {
        id: newId,
        name: cleanName,
        type: 'image',
        dataUrl,
        x: posX,
        y: posY,
        width: finalW,
        height: finalH,
        origWidth: imgW,
        origHeight: imgH,
        opacity: 100,
        rotation: 0,
        locked: false,
        hidden: false,
        clippingMask: false,
      };

      const nextLayers = [...current, newImageLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newId], newId, nextLayers);
      setActiveTool('move');
      pushHistory(null, nextLayers, `Insert Photo (${cleanName})`);
    }
  }, [currentWidth, currentHeight, foregroundColor, loadRemoteImageAsDataUrl, applyLayerSelection, pushHistory]);

  // Consume staged file if bridged from another tool
  useEffect(() => {
    const { file: stagedFile } = consumePendingToolInput();
    if (stagedFile) {
      handleLoadFile(stagedFile);
    }
  }, [handleLoadFile]);

  // ---------------------------------------------------------------------------
  // HISTORY ACTIONS: UNDO, REDO, RESET
  // ---------------------------------------------------------------------------
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;
  const canReset = historyIndex > 0 || layers.length > 0;

  const activeSelectedLayers = useMemo(() => {
    const ids = selectedLayerIds.length > 0 ? selectedLayerIds : (selectedLayerId ? [selectedLayerId] : []);
    return layers.filter((l) => ids.includes(l.id));
  }, [layers, selectedLayerIds, selectedLayerId]);

  const canGroup = activeSelectedLayers.length >= 2;
  const canUngroup = activeSelectedLayers.some((l) => l.type === 'group' || l.isGroup);

  const handleUndo = useCallback(() => {
    if (canUndo) setHistoryIndex((prev) => prev - 1);
  }, [canUndo]);

  const handleRedo = useCallback(() => {
    if (canRedo) setHistoryIndex((prev) => prev + 1);
  }, [canRedo]);

  // Fit canvas into visible workspace
  const handleFitScreen = useCallback(() => {
    if (!currentWidth || !currentHeight) return;
    const fitZoom = calculateFitZoom(currentWidth, currentHeight);
    setZoom(fitZoom);
    setPan({ x: 0, y: 0 });
  }, [calculateFitZoom, currentWidth, currentHeight]);

  // ---------------------------------------------------------------------------
  // NATIVE NON-PASSIVE WHEEL LISTENER FOR CANVAS VIEWPORT
  // - Ctrl + Wheel: Zoom toward mouse cursor position
  // - Shift + Wheel: Horizontal pan
  // - Normal Wheel: Natural vertical and horizontal workspace scrolling
  // - Prevents page scroll & browser zoom while hovering over canvas
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e) => {
      if (e.target?.closest?.('[data-testid="editor-welcome-screen"]')) {
        return;
      }
      e.preventDefault();

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const delta = e.deltaY < 0 ? 1 : -1;
        if (adjustSelectedStrokeWidthRef.current?.(delta)) {
          e.stopPropagation();
          return;
        }
      }

      if (e.ctrlKey || e.metaKey) {
        const zoomMultiplier = e.deltaY < 0 ? 1.15 : (1 / 1.15);

        setZoom((prevZoom) => {
          const nextZoom = Math.max(0.05, Math.min(10, Math.round(prevZoom * zoomMultiplier * 100) / 100));
          if (nextZoom === prevZoom) return prevZoom;

          // Stable cursor-centered zoom:
          const rect = vp.getBoundingClientRect();
          const cursorX = e.clientX - (rect.left + rect.width / 2);
          const cursorY = e.clientY - (rect.top + rect.height / 2);

          setPan((prevPan) => ({
            x: Math.round(cursorX - (cursorX - prevPan.x) * (nextZoom / prevZoom)),
            y: Math.round(cursorY - (cursorY - prevPan.y) * (nextZoom / prevZoom)),
          }));

          return nextZoom;
        });
      } else if (e.shiftKey) {
        setPan((prevPan) => ({
          ...prevPan,
          x: prevPan.x - e.deltaY,
        }));
      } else {
        setPan((prevPan) => ({
          x: prevPan.x - (e.deltaX || 0),
          y: prevPan.y - e.deltaY,
        }));
      }
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      vp.removeEventListener('wheel', handleWheel);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // PHOTOSHOP-STYLE FOREGROUND & BACKGROUND COLOR FILL (Alt+Del / Ctrl+Del)
  // ---------------------------------------------------------------------------
  const handleFillColor = useCallback(
    (color, fillType = 'Foreground', preserveTransparency = false) => {
      if (!color) return;

      const activeLayerId = selectedLayerIdRef.current || selectedLayerId;

      const curSel = activeSelectionRef?.current || activeSelection;
      const hasSel = Boolean(
        curSel && (
          (curSel.width > 0 && curSel.height > 0) ||
          (curSel.type === 'polygon' && curSel.points?.length >= 3) ||
          (curSel.type === 'lasso' && curSel.points?.length >= 3) ||
          ((curSel.type === 'mask' || curSel.type === 'wand') && curSel.mask)
        )
      );

      // 1. If no layer is selected
      if (!activeLayerId) {
        if (hasSel) {
          setError('Please select an unlocked layer to fill.');
          return;
        }
        setCanvasBgOption('custom');
        setCanvasCustomColor(color);
        pushHistory(null, layersRef.current, `Fill Document Background (${fillType})`);
        return;
      }

      const layer = layersRef.current.find((l) => l.id === activeLayerId);
      if (!layer) {
        setError('Please select an unlocked layer to fill.');
        return;
      }

      // Respect layer locking for non-background layers; Background allows pixel fills while remaining position-locked
      if (layer.locked && layer.id !== 'background' && !layer.isBackground) {
        setError('Selected layer is locked.');
        return;
      }

      if (layer.type === 'group' || layer.isGroup) {
        setError('Select an editable layer to fill.');
        return;
      }

      // 2. Shape Layer: update fillColor without rasterizing
      if (layer.type === 'shape') {
        const nextLayers = layersRef.current.map((l) =>
          l.id === layer.id
            ? {
              ...l,
              fillColor: color,
              fillEnabled: true,
              ...(l.fillType ? { fillType: 'solid' } : {}),
            }
            : l
        );
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, `Fill Shape (${fillType})`);
        return;
      }

      // 3. Text Layer: update text color while preserving editability
      if (layer.type === 'text') {
        const nextLayers = layersRef.current.map((l) =>
          l.id === layer.id ? { ...l, color } : l
        );
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, `Fill Text (${fillType})`);
        return;
      }

      // 4. Pixel Layer (Image or Blank): fill pixels
      const hasActiveSelection = hasSel;

      const hasCropSelection =
        activeTool === 'crop' &&
        cropBox &&
        cropBox.width > 0 &&
        cropBox.height > 0;

      const shouldPreserveAlpha = Boolean(preserveTransparency || layer.lockTransparency);

      const docW = Math.max(1, Math.round(currentWidth || 800));
      const docH = Math.max(1, Math.round(currentHeight || 600));
      const layerW = Math.max(1, Math.round(layer.width || docW));
      const layerH = Math.max(1, Math.round(layer.height || docH));

      const offCanvas = document.createElement('canvas');
      offCanvas.width = layerW;
      offCanvas.height = layerH;
      const ctx = offCanvas.getContext('2d');

      const applyFillToLayer = (sourceImg = null) => {
        if (sourceImg) {
          ctx.drawImage(sourceImg, 0, 0, layerW, layerH);
        } else if (layer.id === 'background') {
          ctx.fillStyle = layer.color || '#ffffff';
          ctx.fillRect(0, 0, layerW, layerH);
        }

        ctx.save();
        if (hasActiveSelection && curSel) {
          // Unified mask path supporting rect, ellipse, lasso, polygon, wand, add/subtract/intersect, inverted, and feathering
          const maskW = docW;
          const maskH = docH;
          const selMask = selectionToMask(curSel, maskW, maskH);

          const rawMaskCanvas = document.createElement('canvas');
          rawMaskCanvas.width = maskW;
          rawMaskCanvas.height = maskH;
          const rmCtx = rawMaskCanvas.getContext('2d');
          const rmImg = rmCtx.createImageData(maskW, maskH);
          const rmData = rmImg.data;
          for (let i = 0; i < maskW * maskH; i++) {
            const a = selMask[i];
            if (a > 0) {
              const off = i * 4;
              rmData[off] = 255;
              rmData[off + 1] = 255;
              rmData[off + 2] = 255;
              rmData[off + 3] = a;
            }
          }
          rmCtx.putImageData(rmImg, 0, 0);

          let finalMaskCanvas = rawMaskCanvas;
          const featherPx = Math.max(0, Number(selectionFeather) || 0);
          if (featherPx > 0) {
            const blurCanvas = document.createElement('canvas');
            blurCanvas.width = maskW;
            blurCanvas.height = maskH;
            const bCtx = blurCanvas.getContext('2d');
            bCtx.filter = `blur(${featherPx}px)`;
            bCtx.drawImage(rawMaskCanvas, 0, 0);
            bCtx.filter = 'none';
            finalMaskCanvas = blurCanvas;
          }

          const fillCanvas = document.createElement('canvas');
          fillCanvas.width = layerW;
          fillCanvas.height = layerH;
          const fCtx = fillCanvas.getContext('2d');
          fCtx.fillStyle = color;
          fCtx.fillRect(0, 0, layerW, layerH);
          fCtx.globalCompositeOperation = 'destination-in';
          fCtx.drawImage(finalMaskCanvas, -Math.round(layer.x || 0), -Math.round(layer.y || 0));

          if (shouldPreserveAlpha) {
            ctx.globalCompositeOperation = 'source-atop';
          }
          ctx.drawImage(fillCanvas, 0, 0);
        } else if (hasCropSelection) {
          // Fill only selected bounds relative to this layer, preserving outside pixels/transparency
          const selX = Math.round(cropBox.x - (layer.x || 0));
          const selY = Math.round(cropBox.y - (layer.y || 0));
          const selW = Math.round(cropBox.width);
          const selH = Math.round(cropBox.height);
          if (shouldPreserveAlpha) {
            ctx.globalCompositeOperation = 'source-atop';
          }
          ctx.fillStyle = color;
          ctx.fillRect(selX, selY, selW, selH);
        } else {
          // Fill the entire active layer (or non-transparent pixels if transparency is preserved)
          if (shouldPreserveAlpha && sourceImg) {
            ctx.globalCompositeOperation = 'source-atop';
          }
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, layerW, layerH);
        }
        ctx.restore();

        const filledDataUrl = offCanvas.toDataURL('image/png');
        const nextLayers = layersRef.current.map((l) =>
          l.id === layer.id
            ? {
              ...l,
              type: 'image',
              dataUrl: filledDataUrl,
              origWidth: layerW,
              origHeight: layerH,
            }
            : l
        );

        if (layer.id === 'background') {
          setCurrentDataUrl(filledDataUrl);
        }
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, `Fill Layer (${fillType})`);
      };

      const existingDataUrl = layer.dataUrl || (layer.id === 'background' ? currentDataUrl : null);
      const needsExistingPixels = Boolean(
        existingDataUrl && (hasActiveSelection || hasCropSelection || shouldPreserveAlpha)
      );
      if (needsExistingPixels) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => applyFillToLayer(img);
        img.onerror = () => applyFillToLayer(null);
        img.src = existingDataUrl;
      } else {
        applyFillToLayer(null);
      }
    },
    [
      selectedLayerId,
      activeTool,
      activeSelection,
      cropBox,
      currentWidth,
      currentHeight,
      currentDataUrl,
      selectionFeather,
      setError,
      pushHistory,
    ]
  );

  const handleFillForeground = useCallback((preserveTransparency = false) => {
    handleFillColor(foregroundColorRef.current || '#000000', 'Foreground', preserveTransparency);
  }, [handleFillColor]);

  const handleFillBackground = useCallback((preserveTransparency = false) => {
    handleFillColor(backgroundColorRef.current || '#FFFFFF', 'Background', preserveTransparency);
  }, [handleFillColor]);

  // ---------------------------------------------------------------------------
  // KEYBOARD SHORTCUTS: Undo, Redo, Zoom Fit, 100% Zoom, Delete, Spacebar Pan,
  // Enter (Apply Crop, Apply Resize, Apply Rotate, Apply Canvas, Dialogs),
  // Escape (Cancel Crop, Cancel Tools)
  // ---------------------------------------------------------------------------
  const handleApplyCropRef = useRef(null);
  const handleCancelCropRef = useRef(null);
  const handleApplyPerspectiveCropRef = useRef(null);
  const handleCancelPerspectiveCropRef = useRef(null);
  const handleApplyResizeRef = useRef(null);
  const handleApplyRotateRef = useRef(null);
  const handleApplyCanvasRef = useRef(null);
  const handleApplyPatchRef = useRef(null);
  const handleCancelPatchRef = useRef(null);
  const handleToolSelectRef = useRef(null);
  const handleTrimTransparentRef = useRef(null);
  const handleRotateRight90Ref = useRef(null);
  const handleRotateLeft90Ref = useRef(null);
  const handleFlipHRef = useRef(null);
  const handleFlipVRef = useRef(null);
  handleToolSelectRef.current = handleToolSelect;
  handleApplyPatchRef.current = handleApplyPatch;
  handleCancelPatchRef.current = handleCancelPatch;
  handleMakeSelectionFromPenRef.current = handleMakeSelectionFromPen;
  handleDeleteVectorNodeRef.current = handleDeleteVectorNode;
  handleConvertNodeTypeRef.current = handleConvertNodeType;

  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeEl = document.activeElement;
      const targetEl = e.target;
      const tag = activeEl?.tagName?.toUpperCase();
      const targetTag = targetEl?.tagName?.toUpperCase();

      const isTextEditingActive = Boolean(editingTextLayerIdRef.current || activeTextDraftRef.current);
      const isFocusedInput =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        targetTag === 'INPUT' ||
        targetTag === 'TEXTAREA' ||
        targetTag === 'SELECT' ||
        activeEl?.isContentEditable ||
        targetEl?.isContentEditable ||
        activeEl?.getAttribute?.('contenteditable') === 'true' ||
        targetEl?.getAttribute?.('contenteditable') === 'true' ||
        Boolean(activeEl?.closest?.('input, textarea, select, [contenteditable="true"]')) ||
        Boolean(targetEl?.closest?.('input, textarea, select, [contenteditable="true"]'));

      // Priority 1: Active text editing session
      if (isTextEditingActive) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          if (activeTextDraftRef.current) {
            commitOrDiscardDraftRef.current?.();
          }
          if (editingTextLayerIdRef.current) {
            finishEditingTextRef.current?.(editingTextLayerIdRef.current);
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          if (activeTextDraftRef.current) {
            discardDraft();
          } else if (editingTextLayerIdRef.current) {
            cancelEditingText(editingTextLayerIdRef.current);
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'a' || e.key === 'A' || e.code === 'KeyA')) {
          const editorEl = textEditorRef.current || document.querySelector('[data-text-editor="true"]');
          if (editorEl) {
            if (document.activeElement !== editorEl) {
              editorEl.focus();
            }
            editorEl.select();
            e.preventDefault();
            e.stopPropagation();
          }
          return;
        }
        return;
      }

      // Priority 2: Focused input, textarea, select, or contenteditable (for modifier shortcuts like Ctrl+A/C/X/V/Z)
      if (isFocusedInput && e.key !== 'Enter' && e.key !== 'Escape') {
        return;
      }

      // -----------------------------------------------------------------------
      // ENTER KEY: Centralized Apply / Confirm across the entire editor
      // -----------------------------------------------------------------------
      if (e.key === 'Enter') {
        // Ctrl+Enter / Cmd+Enter: Finish text editing
        if ((e.ctrlKey || e.metaKey) && (editingTextLayerId || activeTextDraftRef.current)) {
          e.preventDefault();
          if (activeTextDraftRef.current) {
            commitOrDiscardDraftRef.current?.();
          }
          if (editingTextLayerId) {
            finishEditingTextRef.current?.(editingTextLayerId);
          }
          return;
        }

        // Ctrl+Enter / Cmd+Enter: Convert Pen path or selected Vector shape to Selection
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
          const curPen = penPathRef.current;
          const curSel = selectedLayerRef.current;
          if (
            (curPen?.points?.length >= 3) ||
            (curSel?.type === 'shape' && (curSel.points || curSel.shapeType === 'custom-path'))
          ) {
            e.preventDefault();
            handleMakeSelectionFromPenRef.current?.();
            return;
          }
        }

        // 1. Multiline textarea: preserve standard newline
        if (tag === 'TEXTAREA') return;

        // 2. Select dropdown: preserve standard option selection
        if (tag === 'SELECT') return;

        // 3. Canvas text layer inline editing: preserve text editing
        if (editingTextLayerId || activeTextDraftRef.current) return;

        // 4. Modals / Dialogs:
        if (activeFilterDialog) {
          const filterBtn = document.querySelector('[data-testid="filter-apply-btn"]');
          if (filterBtn) {
            e.preventDefault();
            filterBtn.click();
            return;
          }
        }

        if (activeBlendingLayer) {
          const blendBtn = document.querySelector('[data-testid="blending-apply-btn"]');
          if (blendBtn) {
            e.preventDefault();
            blendBtn.click();
            return;
          }
        }

        // 5. Tool-specific Apply actions:
        if (activeTool === 'perspective-crop' || activeTab === 'perspective-crop') {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyPerspectiveCropRef.current?.();
          return;
        }
        if (activeTool === 'crop' || activeTab === 'crop') {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyCropRef.current?.();
          return;
        }

        if (activeTool === 'resize' || activeTab === 'resize') {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyResizeRef.current?.();
          return;
        }

        if (activeTool === 'rotate' || activeTab === 'rotate') {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyRotateRef.current?.();
          return;
        }

        if (activeTool === 'canvas' || activeTab === 'canvas') {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyCanvasRef.current?.();
          return;
        }

        if (activeTool === 'patch' && patchState?.selection) {
          e.preventDefault();
          activeEl?.blur?.();
          handleApplyPatchRef.current?.();
          return;
        }

        if (activeTool === 'pen' && penPathRef.current?.points?.length >= 2) {
          e.preventDefault();
          handleClosePenPathRef.current?.(penPathRef.current.points, false);
          return;
        }
      }

      // -----------------------------------------------------------------------
      // ESCAPE KEY: Cancel active tool mode / dialog
      // -----------------------------------------------------------------------
      if (e.key === 'Escape') {
        if (penPathRef.current?.points?.length > 0) {
          e.preventDefault();
          setPenPath(null);
          penPathRef.current = null;
          penDragRef.current = null;
          setHoveredSegment(null);
          setPenHoverMode('pen');
          return;
        }
        if (selectedVectorNodeIndexRef.current !== null) {
          e.preventDefault();
          setSelectedVectorNodeIndex(null);
          return;
        }
        if (activeTextDraftRef.current) {
          e.preventDefault();
          discardDraft();
          return;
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
          e.preventDefault();
          cancelEditingText(editingTextLayerId);
          return;
        }
        if (activeTool === 'perspective-crop' || activeTab === 'perspective-crop') {
          e.preventDefault();
          handleCancelPerspectiveCropRef.current?.();
          return;
        }
        if (activeTool === 'crop' || activeTab === 'crop') {
          e.preventDefault();
          handleCancelCropRef.current?.();
          return;
        }
        if (activeTool === 'patch' && patchState?.selection) {
          e.preventDefault();
          handleCancelPatchRef.current?.();
          return;
        }
        if (shapeDrawRef.current?.active) {
          shapeDrawRef.current = { active: false };
          setDrawingShapePreview(null);
          return;
        }
        if (editingShapePathLayerId) {
          setEditingShapePathLayerId(null);
          setAnchorContextMenu(null);
          return;
        }
        if (SHAPE_TOOL_IDS.includes(activeTool)) {
          setActiveTool('move');
          return;
        }
        applyLayerSelection([]);
        setSelectedGuideId(null);
        return;
      }

      // Don't intercept when user is typing in input or textarea
      const isInput =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        activeEl?.isContentEditable ||
        activeEl?.getAttribute('contenteditable') === 'true' ||
        Boolean(activeEl?.closest?.('input, textarea, select, [contenteditable="true"]'));

      if (isInput || editingTextLayerId || activeTextDraftRef.current) return;

      // Enter: Apply active transformation
      if (e.key === 'Enter') {
        if (activeTransformMode) {
          e.preventDefault();
          handleCommitTransform(true);
          return;
        }
      }

      // Ctrl + T (Cmd + T): Free Transform
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        handleStartTransformRef.current?.('free');
        return;
      }

      // Spacebar: Temporary Hand Tool (Photoshop behavior)
      if (e.code === 'Space') {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        if (!isSpacePressedRef.current) {
          isSpacePressedRef.current = true;
          setIsSpaceHandActive(true);
          if (prevToolBeforeSpaceRef.current === null) {
            prevToolBeforeSpaceRef.current = activeTool;
          }
        }
        return;
      }

      // Undo: Ctrl + Z
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Redo: Ctrl + Y or Ctrl + Shift + Z
      if (
        (e.ctrlKey || e.metaKey) &&
        ((e.key === 'y' || e.key === 'Y') || ((e.key === 'z' || e.key === 'Z') && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      const isDeleteOrBackspace =
        e.key === 'Delete' ||
        e.key === 'Backspace' ||
        e.code === 'Delete' ||
        e.code === 'Backspace';

      // Fill Foreground: Alt + Delete (or Alt + Backspace) -> Foreground swatch
      if (e.altKey && !e.ctrlKey && !e.metaKey && isDeleteOrBackspace) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        handleFillForeground(e.shiftKey);
        return;
      }

      // Fill Foreground: Shift + Delete (or Shift + Backspace) -> Foreground swatch
      if (e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && isDeleteOrBackspace) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        handleFillForeground(false);
        return;
      }

      // Fill Background: Ctrl + Delete (or Ctrl/Cmd + Backspace) -> Background swatch
      if ((e.ctrlKey || e.metaKey) && !e.altKey && isDeleteOrBackspace) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        handleFillBackground(e.shiftKey);
        return;
      }

      // Layer Reordering Shortcuts:
      // '{' or Shift + '[' : Move layer up one position
      // '}' or Shift + ']' : Move layer down one position
      const isMoveLayerUp =
        (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '{' || (e.shiftKey && (e.key === '[' || e.code === 'BracketLeft')))) ||
        ((e.ctrlKey || e.metaKey) && (e.key === ']' || e.code === 'BracketRight') && !e.shiftKey);

      const isMoveLayerDown =
        (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '}' || (e.shiftKey && (e.key === ']' || e.code === 'BracketRight')))) ||
        ((e.ctrlKey || e.metaKey) && (e.key === '[' || e.code === 'BracketLeft') && !e.shiftKey);

      if (isMoveLayerUp) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;

        // Enter: Apply active transformation
        if (e.key === 'Enter') {
          if (activeTransformMode) {
            e.preventDefault();
            handleCommitTransform(true);
            return;
          }
        }

        // Ctrl + T (Cmd + T): Free Transform
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
          e.preventDefault();
          handleStartTransformRef.current?.('free');
          return;
        }
        e.preventDefault();
        const activeId = selectedLayerIdRef.current || selectedLayerId;
        if (activeId) handleMoveLayer(activeId, 'up');
        return;
      }

      if (isMoveLayerDown) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;

        // Enter: Apply active transformation
        if (e.key === 'Enter') {
          if (activeTransformMode) {
            e.preventDefault();
            handleCommitTransform(true);
            return;
          }
        }

        // Ctrl + T (Cmd + T): Free Transform
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
          e.preventDefault();
          handleStartTransformRef.current?.('free');
          return;
        }
        e.preventDefault();
        const activeId = selectedLayerIdRef.current || selectedLayerId;
        if (activeId) handleMoveLayer(activeId, 'down');
        return;
      }

      // Ctrl + Alt + G : Create / Release Clipping Mask
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'g' || e.key === 'G' || e.code === 'KeyG')) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;

        // Enter: Apply active transformation
        if (e.key === 'Enter') {
          if (activeTransformMode) {
            e.preventDefault();
            handleCommitTransform(true);
            return;
          }
        }

        // Ctrl + T (Cmd + T): Free Transform
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 't' || e.key === 'T')) {
          e.preventDefault();
          handleStartTransformRef.current?.('free');
          return;
        }
        e.preventDefault();
        const activeId = selectedLayerIdRef.current || selectedLayerId;
        if (activeId) handleToggleClippingMask(activeId);
        return;
      }

      // Ctrl + Shift + ] : Bring to front
      if ((e.ctrlKey || e.metaKey) && (e.key === ']' || e.code === 'BracketRight') && e.shiftKey) {
        e.preventDefault();
        if (selectedLayerId) handleBringToFront(selectedLayerId);
        return;
      }
      // Ctrl + Shift + [ : Send to back
      if ((e.ctrlKey || e.metaKey) && (e.key === '[' || e.code === 'BracketLeft') && e.shiftKey) {
        e.preventDefault();
        if (selectedLayerId) handleSendToBack(selectedLayerId);
        return;
      }

      // Copy: Ctrl + C
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C') && !e.shiftKey && !e.altKey) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        handleCopyLayers();
        return;
      }

      // Cut: Ctrl + X
      if ((e.ctrlKey || e.metaKey) && (e.key === 'x' || e.key === 'X') && !e.shiftKey && !e.altKey) {
        if (isInput || editingTextLayerId || activeTextDraftRef.current) return;
        e.preventDefault();
        handleCutLayers();
        return;
      }

      // Paste: Ctrl + V is handled via native 'paste' event listener (handleWindowPaste)
      // so system clipboard images work without permission prompts and text inputs paste normally.

      // Copy Merged: Ctrl + Shift + C
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C') && e.shiftKey && !e.altKey) {
        e.preventDefault();
        handleCopyMerged();
        return;
      }

      // Duplicate Layer(s): Ctrl + J
      if ((e.ctrlKey || e.metaKey) && (e.key === 'j' || e.key === 'J') && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        if (selectedLayerIds.length > 1) {
          handleDuplicateSelectedLayers();
        } else if (selectedLayerId) {
          handleDuplicateLayer(selectedLayerId);
        }
        return;
      }

      // Tab Navigation: Ctrl + Tab / Ctrl + PageDown (Next Tab)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'PageDown' || (e.key === 'Tab' && !e.shiftKey))) {
        if (documents.length > 1) {
          e.preventDefault();
          const curIdx = documents.findIndex((d) => d.id === activeDocumentId);
          const nextIdx = (curIdx + 1) % documents.length;
          handleSwitchDocument(documents[nextIdx].id);
          return;
        }
      }

      // Tab Navigation: Ctrl + Shift + Tab / Ctrl + PageUp (Prev Tab)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey))) {
        if (documents.length > 1) {
          e.preventDefault();
          const curIdx = documents.findIndex((d) => d.id === activeDocumentId);
          const prevIdx = (curIdx - 1 + documents.length) % documents.length;
          handleSwitchDocument(documents[prevIdx].id);
          return;
        }
      }

      // Close Document: Ctrl + W
      if ((e.ctrlKey || e.metaKey) && (e.key === 'w' || e.key === 'W') && !e.shiftKey) {
        e.preventDefault();
        if (activeDocumentId) {
          handleRequestCloseDocument(activeDocumentId);
        }
        return;
      }

      // Open Image: Ctrl + O
      if ((e.ctrlKey || e.metaKey) && (e.key === 'o' || e.key === 'O') && !e.shiftKey) {
        e.preventDefault();
        handleTriggerUpload();
        return;
      }

      // New Document: Ctrl + N
      if ((e.ctrlKey || e.metaKey) && (e.key === 'n' || e.key === 'N') && !e.shiftKey) {
        e.preventDefault();
        handleOpenNewProjectModal();
        return;
      }

      // Keyboard Shortcuts Help: Ctrl + / (or Ctrl + ?)
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === '/' || e.key === '?' || e.code === 'Slash')
      ) {
        e.preventDefault();
        setIsShortcutsModalOpen(true);
        return;
      }

      // -----------------------------------------------------------------------
      // Save & Export Shortcuts:
      // Ctrl + Alt + Shift + S → Export As
      // Ctrl + Shift + S → Save Project As
      // Ctrl + S → Save Project
      // -----------------------------------------------------------------------
      const isSKey = e.key === 's' || e.key === 'S' || e.code === 'KeyS';
      if ((e.ctrlKey || e.metaKey) && isSKey) {
        if (e.shiftKey && e.altKey) {
          e.preventDefault();
          handleOpenExportAsRef.current?.();
          return;
        }
        if (e.shiftKey && !e.altKey) {
          e.preventDefault();
          handleSaveProjectAsRef.current?.();
          return;
        }
        if (!e.shiftKey && !e.altKey) {
          e.preventDefault();
          handleSaveProjectRef.current?.();
          return;
        }
      }

      // Deselect: Ctrl + D
      if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D') && !e.shiftKey) {
        e.preventDefault();
        handleDeselect();
        return;
      }

      // Invert Selection: Ctrl + Shift + I
      if ((e.ctrlKey || e.metaKey) && (e.key === 'i' || e.key === 'I') && e.shiftKey) {
        e.preventDefault();
        handleInvertSelection();
        return;
      }

      // Select All: Ctrl + A
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !e.shiftKey) {
        e.preventDefault();
        handleSelectAll();
        return;
      }

      // Delete selected guide if a guide is currently selected
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedGuideId) {
        e.preventDefault();
        handleDeleteGuide(selectedGuideId);
        return;
      }

      // Delete selected anchor point or unclosed pen point if Pen tool is active
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if (activeTool === 'pen') {
          e.preventDefault();
          if (penPathRef.current?.points?.length > 0) {
            handleDeleteVectorNodeRef.current?.();
            return;
          }
          if (
            selectedVectorNodeIndexRef.current !== null &&
            selectedLayerRef.current?.type === 'shape'
          ) {
            handleDeleteVectorNodeRef.current?.(selectedVectorNodeIndexRef.current);
            return;
          }
          // When pen tool is active, prevent accidental deletion of entire shape layer
          return;
        }
      }

      // Delete selected pixels or layers
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        // If active selection exists on a raster layer: delete pixels!
        if (activeSelection && selectedLayerId) {
          const l = layersRef.current.find((x) => x.id === selectedLayerId);
          if (l && !l.locked && (l.type === 'image' || l.type === 'blank' || l.id === 'background')) {
            handleDeleteSelectedPixels();
            return;
          }
        }
        if (selectedLayerIds.length > 1) {
          handleDeleteSelectedLayers();
          return;
        }
        if (selectedLayerId) {
          handleDeleteLayer(selectedLayerId);
          return;
        }
      }

      // Swap Foreground / Background colors: X
      if ((e.key === 'x' || e.key === 'X') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleSwapColors();
        return;
      }

      // Reset colors to default: D
      if ((e.key === 'd' || e.key === 'D') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setForegroundColor('#000000');
        setBackgroundColor('#FFFFFF');
        return;
      }

      // Polygonal & Magnetic Lasso: Backspace removes last point, Escape cancels
      if (
        (e.key === 'Backspace' || e.key === 'Delete') &&
        selectionDrawRef.current?.active &&
        (selectionDrawRef.current.type === 'polygonal-lasso' || selectionDrawRef.current.type === 'magnetic-lasso')
      ) {
        e.preventDefault();
        const pts = selectionDrawRef.current.points;
        if (pts.length > 1) {
          pts.pop();
          setPolyLassoPreview((p) => (p ? { ...p, points: [...pts] } : null));
        } else {
          selectionDrawRef.current = null;
          setPolyLassoPreview(null);
          magneticEdgeMapRef.current = null;
        }
        return;
      }
      if (
        e.key === 'Escape' &&
        selectionDrawRef.current?.active &&
        (selectionDrawRef.current.type === 'polygonal-lasso' || selectionDrawRef.current.type === 'magnetic-lasso')
      ) {
        e.preventDefault();
        selectionDrawRef.current = null;
        setPolyLassoPreview(null);
        magneticEdgeMapRef.current = null;
        return;
      }

      // Ctrl + 0: Fit canvas to screen
      if ((e.ctrlKey || e.metaKey) && (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')) {
        e.preventDefault();
        handleFitScreen();
        return;
      }

      // Ctrl + 1: 100% zoom
      if ((e.ctrlKey || e.metaKey) && (e.key === '1' || e.code === 'Digit1' || e.code === 'Numpad1')) {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      // Photoshop-style Opacity Shortcuts (1 - 0): 1=10%, 2=20%, ..., 9=90%, 0=100%
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        !isInput &&
        !editingTextLayerId &&
        !activeTextDraftRef.current
      ) {
        const digitMap = {
          '1': 10,
          '2': 20,
          '3': 30,
          '4': 40,
          '5': 50,
          '6': 60,
          '7': 70,
          '8': 80,
          '9': 90,
          '0': 100,
        };
        if (e.key in digitMap) {
          e.preventDefault();
          const targetOpacity = digitMap[e.key];
          if (selectedLayerId) {
            handleUpdateLayer(selectedLayerId, { opacity: targetOpacity }, true);
          }
          return;
        }
      }

      // Alt + Ctrl + I: Image Size / Resize
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'i' || e.key === 'I')) {
        e.preventDefault();
        handleToolSelectRef.current?.('resize');
        return;
      }

      // Alt + Ctrl + C: Canvas Size
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        handleToolSelectRef.current?.('canvas');
        return;
      }

      // Alt + Ctrl + T: Trim Transparent Pixels
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        handleTrimTransparentRef.current?.();
        return;
      }

      // Alt + Ctrl + Right: Rotate Canvas 90 CW
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'ArrowRight' || e.code === 'ArrowRight')) {
        e.preventDefault();
        handleRotateRight90Ref.current?.();
        return;
      }

      // Alt + Ctrl + Left: Rotate Canvas 90 CCW
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'ArrowLeft' || e.code === 'ArrowLeft')) {
        e.preventDefault();
        handleRotateLeft90Ref.current?.();
        return;
      }

      // Alt + Ctrl + H: Flip Canvas Horizontal
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        handleFlipHRef.current?.();
        return;
      }

      // Alt + Ctrl + V: Flip Canvas Vertical
      if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        handleFlipVRef.current?.();
        return;
      }

      // Shift + M: Elliptical Marquee
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'M' || e.key === 'm')) {
        e.preventDefault();
        handleToolSelectRef.current?.('marquee-ellipse');
        return;
      }

      // Shift + U: Ellipse Shape Tool
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault();
        handleToolSelectRef.current?.('circle');
        return;
      }

      // Arrow Keys:
      // - In Type Tool with a selected text layer (not actively editing text): Up/Down adjust fontSize (1px, Shift: 10px)
      // - Otherwise, when canvas objects are selected: Arrow keys nudge selected layers (1px, Shift: 10px)
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        if (selectionTransformBoxRef.current) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          handleUpdateSelectionTransformRef.current?.('__selection_transform__', {
            x: (selectionTransformBoxRef.current.x || 0) + dx,
            y: (selectionTransformBoxRef.current.y || 0) + dy,
          });
          return;
        }
        const isTypeToolActive = activeTool === 'text' || activeTool === 'text-vertical';
        const curSelId = selectedLayerIdRef.current || selectedLayerId;
        const curLayer = curSelId ? (layersRef.current || []).find((l) => l.id === curSelId) : null;

        if (isTypeToolActive && curLayer && curLayer.type === 'text' && !curLayer.locked) {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const curSize = Number(curLayer.fontSize) || 32;
            const nextSize = e.key === 'ArrowUp' ? Math.min(800, curSize + step) : Math.max(4, curSize - step);
            handleUpdateLayer(curLayer.id, { fontSize: nextSize }, true);
            setTextSettings((prev) => ({ ...prev, fontSize: nextSize }));
            return;
          }
          // Retain normal text behavior for Left/Right in Type Tool
          return;
        }

        if (
          (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
          curLayer &&
          curLayer.type === 'shape' &&
          !curLayer.locked &&
          (curLayer.shapeType === 'custom-path' ||
            PENCIL_FAMILY_TOOLS.includes(activeTool) ||
            PEN_FAMILY_TOOLS.includes(activeTool))
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 5 : 1;
          const delta = e.key === 'ArrowUp' ? step : -step;
          adjustSelectedStrokeWidth(delta);
          return;
        }

        const activeIds =
          selectedLayerIds && selectedLayerIds.length > 0
            ? selectedLayerIds
            : curSelId
              ? [curSelId]
              : [];
        const movableLayers = (layersRef.current || []).filter(
          (l) => activeIds.includes(l.id) && l.id !== 'background' && !l.locked && !l.hidden
        );

        if (movableLayers.length > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          const nextLayers = (layersRef.current || []).map((l) =>
            activeIds.includes(l.id) && l.id !== 'background' && !l.locked && !l.hidden
              ? { ...l, x: Math.round((l.x ?? 0) + dx), y: Math.round((l.y ?? 0) + dy) }
              : l
          );
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          pushHistory(null, nextLayers, `Move ${movableLayers.length > 1 ? 'Layers' : 'Layer'}`);
          return;
        }
      }

      // Single Key Desktop Photoshop Tool Shortcuts (when not in typing mode)
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'v') { handleToolSelectRef.current?.('move'); return; }
        if (k === 'm') { handleToolSelectRef.current?.('marquee-rect'); return; }
        if (k === 'l') { handleToolSelectRef.current?.('lasso'); return; }
        if (k === 'w') { handleToolSelectRef.current?.('magic-wand'); return; }
        if (k === 'c') { handleToolSelectRef.current?.('crop'); return; }
        if (k === 'i') { handleToolSelectRef.current?.('eyedropper'); return; }
        if (k === 'j') { handleToolSelectRef.current?.('patch'); return; }
        if (k === 'g') { handleToolSelectRef.current?.('gradient'); return; }
        if (k === 'b') { handleToolSelectRef.current?.('brush'); return; }
        if (k === 'e') { handleToolSelectRef.current?.('eraser'); return; }
        if (k === 'p') { handleToolSelectRef.current?.('pen'); return; }
        if (k === 'u') { handleToolSelectRef.current?.('rect'); return; }
        if (k === 't') { handleToolSelectRef.current?.('text'); return; }
        if (k === 'h') { handleToolSelectRef.current?.('hand'); setIsPanActive(true); return; }
        if (k === 'z') { handleToolSelectRef.current?.('zoom'); return; }
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Space') {
        isSpacePressedRef.current = false;
        setIsSpaceHandActive(false);
        setIsPanning(false);
        if (prevToolBeforeSpaceRef.current !== null) {
          const restoredTool = prevToolBeforeSpaceRef.current;
          prevToolBeforeSpaceRef.current = null;
          handleToolSelectRef.current?.(restoredTool);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    handleUndo,
    handleRedo,
    handleFitScreen,
    selectedLayerId,
    selectedLayerIds,
    handleUpdateLayer,
    pushHistory,
    handleDeleteLayer,
    handleFillForeground,
    handleFillBackground,
    selectedGuideId,
    handleDeleteGuide,
    handleSwapColors,
    activeTool,
    editingTextLayerId,
    activeSelection,
    layers,
    patchState,
    cropPreset,
    rotateAngle,
    currentWidth,
    currentHeight,
    handleMoveLayer,
    handleBringToFront,
    handleSendToBack,
    handleDeselect,
    handleInvertSelection,
    handleSelectAll,
    handleDeleteSelectedPixels,
    handleDeleteSelectedLayers,
    selectedLayerIds,
    handleCopyLayers,
    handleCutLayers,
    handlePasteLayers,
    handleCopyMerged,
    handleDuplicateLayer,
    handleDuplicateSelectedLayers,
    handleSwitchDocument,
    handleRequestCloseDocument,
    handleTriggerUpload,
    documents,
    activeDocumentId,
  ]);

  // Window blur listener so temporary Spacebar Hand tool never gets stuck
  useEffect(() => {
    const handleBlur = () => {
      if (isSpacePressedRef.current || isSpaceHandActive) {
        isSpacePressedRef.current = false;
        setIsSpaceHandActive(false);
        setIsPanning(false);
        if (prevToolBeforeSpaceRef.current !== null) {
          const restored = prevToolBeforeSpaceRef.current;
          prevToolBeforeSpaceRef.current = null;
          handleToolSelectRef.current?.(restored);
        }
      }
    };
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [isSpaceHandActive]);

  // Global mousemove/mouseup listener while canvas panning (for window-wide and fast tracking)
  useEffect(() => {
    if (!isPanning) return;
    const handleGlobalMouseMove = (e) => {
      const clientX = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX;
      const clientY = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY;
      if (clientX === undefined || clientY === undefined || !panStartRef.current) return;
      const dx = clientX - panStartRef.current.startX;
      const dy = clientY - panStartRef.current.startY;
      setPan({
        x: panStartRef.current.panX + dx,
        y: panStartRef.current.panY + dy,
      });
    };
    const handleGlobalMouseUp = () => {
      setIsPanning(false);
    };
    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);
    window.addEventListener('touchmove', handleGlobalMouseMove, { passive: true });
    window.addEventListener('touchend', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      window.removeEventListener('touchmove', handleGlobalMouseMove);
      window.removeEventListener('touchend', handleGlobalMouseUp);
    };
  }, [isPanning]);

  const handleResetToOriginal = () => {
    if (canReset && history.length > 0) {
      setHistoryIndex(0);
      setLayers([]);
      applyLayerSelection([], null, null);
      setActiveTab('move');
      setActiveTool('move');
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setRotateAngle(0);
      setFlipH(false);
      setFlipV(false);
    }
  };

  const handleJumpToHistory = (index) => {
    if (index >= 0 && index < history.length) {
      setHistoryIndex(index);
    }
  };

  const handleDuplicateBaseImage = () => {
    if (!activeCanvas) return;
    const newLayer = {
      id: createUniqueLayerId('layer', layersRef.current),
      name: generateDuplicateLayerName('Image', layersRef.current),
      type: 'image',
      x: 30,
      y: 30,
      width: currentWidth,
      height: currentHeight,
      dataUrl: currentDataUrl,
      opacity: 100,
      locked: false,
      hidden: false,
    };
    const nextLayers = [...layersRef.current, newLayer];
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
    pushHistory(null, nextLayers, 'Duplicate Image');
  };

  const handleDeleteBaseImage = () => {
    if (activeDocumentId) {
      handleRequestCloseDocument(activeDocumentId);
    } else {
      setOriginalFile(null);
      setOrigWidth(0);
      setOrigHeight(0);
      setOrigSize(0);
      setHistory([]);
      setHistoryIndex(-1);
      setCurrentDataUrl('');
      setLayers([]);
      layersRef.current = [];
      applyLayerSelection([], null, null);
      setActiveTool(null);
      setActiveTab(null);
      setError('');
    }
  };

  // ---------------------------------------------------------------------------
  // TAB 1: APPLY RESIZE
  // ---------------------------------------------------------------------------
  const handleApplyResize = (options = {}) => {
    if (!activeCanvas) return;

    const targetW = parseInt(options.width !== undefined ? options.width : resizeWidth, 10);
    const targetH = parseInt(options.height !== undefined ? options.height : resizeHeight, 10);
    const resampling = options.resampling || 'bicubic';

    if (isNaN(targetW) || isNaN(targetH) || targetW <= 0 || targetH <= 0) {
      setError('Width and height must be positive pixels.');
      return;
    }

    if (targetW > MAX_CANVAS_DIMENSION || targetH > MAX_CANVAS_DIMENSION) {
      setError(`Maximum dimension is ${MAX_CANVAS_DIMENSION.toLocaleString()} px.`);
      return;
    }

    if (targetW * targetH > MAX_CANVAS_PIXELS) {
      setError('Total image area exceeds the safe browser limit of 100 megapixels.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const newCanvas = document.createElement('canvas');
        newCanvas.width = targetW;
        newCanvas.height = targetH;
        const ctx = newCanvas.getContext('2d');
        if (resampling === 'nearest') {
          ctx.imageSmoothingEnabled = false;
        } else {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = resampling === 'bicubic' ? 'high' : 'medium';
        }
        ctx.drawImage(activeCanvas, 0, 0, targetW, targetH);

        const resizedUrl = newCanvas.toDataURL('image/png');

        // Scale layers proportionally
        const scaleX = targetW / (currentWidth || targetW);
        const scaleY = targetH / (currentHeight || targetH);
        const scaledLayers = layers.map((l) => {
          if (l.id === 'background' || l.isBackground) {
            return {
              ...l,
              x: 0,
              y: 0,
              width: targetW,
              height: targetH,
              origWidth: targetW,
              origHeight: targetH,
              dataUrl: resizedUrl,
            };
          }
          return {
            ...l,
            x: Math.round(l.x * scaleX),
            y: Math.round(l.y * scaleY),
            width: l.width ? Math.round(l.width * scaleX) : l.width,
            height: l.height ? Math.round(l.height * scaleY) : l.height,
            fontSize: l.fontSize ? Math.round(l.fontSize * Math.min(scaleX, scaleY)) : l.fontSize,
          };
        });

        if (options.resolution) {
          const nextRes = Number(options.resolution) || 72;
          setDocumentResolution(nextRes);
          if (activeDocumentId) {
            const doc = documentStoreRef.current.get(activeDocumentId);
            if (doc) {
              doc.resolution = nextRes;
              documentStoreRef.current.set(activeDocumentId, doc);
            }
          }
        }

        setResizeWidth(targetW);
        setResizeHeight(targetH);
        setCanvasWidth(targetW);
        setCanvasHeight(targetH);

        setLayers(scaledLayers);
        pushHistory(newCanvas, scaledLayers, `Resize (${targetW}×${targetH})`);
        setIsProcessing(false);

        trackImageConvert({
          tool: 'edit_image',
          action: 'resize',
          width: targetW,
          height: targetH,
        });
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to resize image.');
      }
    }, 20);
  };

  const handleResizeWidthChange = (e) => {
    const val = typeof e === 'object' && e?.target ? e.target.value : e;
    setResizeWidth(val);
    const num = parseInt(val, 10);
    if (lockAspectRatio && currentWidth > 0 && currentHeight > 0 && !isNaN(num) && num > 0) {
      const ratio = currentWidth / currentHeight;
      setResizeHeight(Math.max(1, Math.round(num / ratio)));
    }
  };

  const handleResizeHeightChange = (e) => {
    const val = typeof e === 'object' && e?.target ? e.target.value : e;
    setResizeHeight(val);
    const num = parseInt(val, 10);
    if (lockAspectRatio && currentWidth > 0 && currentHeight > 0 && !isNaN(num) && num > 0) {
      const ratio = currentWidth / currentHeight;
      setResizeWidth(Math.max(1, Math.round(num * ratio)));
    }
  };

  const toggleResizeLock = () => {
    setLockAspectRatio((prev) => {
      const next = !prev;
      if (next && currentWidth > 0 && currentHeight > 0) {
        const curW = parseInt(resizeWidth, 10);
        if (!isNaN(curW) && curW > 0) {
          const ratio = currentWidth / currentHeight;
          setResizeHeight(Math.max(1, Math.round(curW / ratio)));
        }
      }
      return next;
    });
  };

  const handleScalePreset = (percent) => {
    if (!currentWidth || !currentHeight) return;
    const factor = percent / 100;
    const newW = Math.max(1, Math.round(currentWidth * factor));
    const newH = Math.max(1, Math.round(currentHeight * factor));
    setResizeWidth(newW);
    setResizeHeight(newH);
  };

  // ---------------------------------------------------------------------------
  // TAB 2: APPLY CROP
  // ---------------------------------------------------------------------------
  const handleApplyCrop = () => {
    if (!activeCanvas) return;

    const cropX = Math.max(0, Math.round(cropBox.x));
    const cropY = Math.max(0, Math.round(cropBox.y));
    const cropW = Math.max(1, Math.min(currentWidth - cropX, Math.round(cropBox.width)));
    const cropH = Math.max(1, Math.min(currentHeight - cropY, Math.round(cropBox.height)));
    const angleDeg = Number(cropAngle) || 0;

    if (cropW <= 0 || cropH <= 0) {
      setError('Please select a valid crop region.');
      return;
    }

    if (cropX === 0 && cropY === 0 && cropW === currentWidth && cropH === currentHeight && Math.abs(angleDeg) < 0.05) {
      setActiveTool('move');
      setActiveTab('move');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const bgLayer = layersRef.current.find((l) => l.id === 'background' || l.isBackground);
        const sourceUrl = bgLayer?.dataUrl || currentDataUrl;

        const finalizeCrop = (sourceImgOrCanvas) => {
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = cropW;
          cropCanvas.height = cropH;
          const ctx = cropCanvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          if (Math.abs(angleDeg) >= 0.05) {
            const rad = (-angleDeg * Math.PI) / 180;
            const cx = cropX + cropW / 2;
            const cy = cropY + cropH / 2;
            ctx.save();
            ctx.translate(cropW / 2, cropH / 2);
            ctx.rotate(rad);
            ctx.drawImage(sourceImgOrCanvas, -cx, -cy);
            ctx.restore();
          } else {
            ctx.drawImage(sourceImgOrCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
          }

          const croppedDataUrl = cropCanvas.toDataURL('image/png');

          // Adjust layers offset and crop background layer to the exact new boundaries
          const shiftedLayers = layersRef.current.map((l) => {
            if (l.id === 'background' || l.isBackground) {
              return {
                ...l,
                x: 0,
                y: 0,
                width: cropW,
                height: cropH,
                origWidth: cropW,
                origHeight: cropH,
                dataUrl: croppedDataUrl,
              };
            }
            return {
              ...l,
              x: (l.x || 0) - cropX,
              y: (l.y || 0) - cropY,
              rotation: Math.abs(angleDeg) >= 0.05 ? ((l.rotation || 0) - angleDeg) : l.rotation,
            };
          });

          // Multi-document state synchronization
          if (activeDocumentId) {
            const existing = documentStoreRef.current.get(activeDocumentId);
            if (existing) {
              existing.width = cropW;
              existing.height = cropH;
              existing.origWidth = cropW;
              existing.origHeight = cropH;
              existing.isDirty = true;
              documentStoreRef.current.set(activeDocumentId, existing);
            }
            setDocuments((prev) =>
              prev.map((d) =>
                d.id === activeDocumentId
                  ? { ...d, width: cropW, height: cropH, origWidth: cropW, origHeight: cropH, isDirty: true }
                  : d
              )
            );
          }

          // Clear active selection and shift guides to relative cropped space
          setActiveSelection(null);
          setGuides((prev) =>
            prev
              .map((g) => ({
                ...g,
                position: g.orientation === 'vertical' ? g.position - cropX : g.position - cropY,
              }))
              .filter((g) =>
                g.orientation === 'vertical'
                  ? g.position >= 0 && g.position <= cropW
                  : g.position >= 0 && g.position <= cropH
              )
          );

          setLayers(shiftedLayers);
          layersRef.current = shiftedLayers;
          setCurrentDataUrl(croppedDataUrl);
          setResizeWidth(cropW);
          setResizeHeight(cropH);
          setCanvasWidth(cropW);
          setCanvasHeight(cropH);

          pushHistory(cropCanvas, shiftedLayers, `Crop (${cropW}×${cropH})`);

          // Calculate and apply optimal fit zoom for the new cropped canvas
          const fitZoom = calculateFitZoom(cropW, cropH);
          setZoom(fitZoom);
          setPan({ x: 0, y: 0 });

          // Exit crop mode completely and return to Move mode
          setActiveTool('move');
          setActiveTab('move');
          setCropBox({ x: 0, y: 0, width: cropW, height: cropH });
          setCropAngle(0);
          setCropStraightenActive(false);
          setStraightenLine(null);
          setCropPreset('free');
          setIsProcessing(false);

          trackImageConvert({
            tool: 'edit_image',
            action: 'crop',
            width: cropW,
            height: cropH,
          });
        };

        if (sourceUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => finalizeCrop(img);
          img.onerror = () => finalizeCrop(activeCanvas);
          img.src = sourceUrl;
        } else {
          finalizeCrop(activeCanvas);
        }
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to crop image.');
      }
    }, 20);
  };

  const handleCancelCrop = () => {
    setActiveTool('move');
    setActiveTab('move');
    if (activeCanvas) {
      setCropBox({
        x: 0,
        y: 0,
        width: activeCanvas.width,
        height: activeCanvas.height,
      });
    } else {
      setCropBox({ x: 0, y: 0, width: 0, height: 0 });
    }
    setCropAngle(0);
    setCropStraightenActive(false);
    setStraightenLine(null);
    setCropPreset('free');
  };

  const handleClearCrop = () => {
    if (!currentWidth || !currentHeight) return;
    setCropPreset('free');
    setCropAngle(0);
    setCropStraightenActive(false);
    setStraightenLine(null);
    setCropBox({ x: 0, y: 0, width: currentWidth, height: currentHeight });
  };

  const handleSwapCropOrientation = () => {
    if (!currentWidth || !currentHeight) return;
    if (cropPreset === 'custom') {
      setCustomRatioW(customRatioH);
      setCustomRatioH(customRatioW);
    }
    const targetW = Math.min(currentWidth, Math.max(20, Math.round(cropBox.height)));
    const targetH = Math.min(currentHeight, Math.max(20, Math.round(cropBox.width)));
    const cx = cropBox.x + cropBox.width / 2;
    const cy = cropBox.y + cropBox.height / 2;
    const newX = Math.max(0, Math.min(currentWidth - targetW, Math.round(cx - targetW / 2)));
    const newY = Math.max(0, Math.min(currentHeight - targetH, Math.round(cy - targetH / 2)));
    setCropBox({ x: newX, y: newY, width: targetW, height: targetH });
  };

  const handleSelectCropPreset = (presetId) => {
    setCropPreset(presetId);
    if (!currentWidth || !currentHeight) return;
    if (presetId === 'free') return;

    let targetRatio = 1;
    if (presetId === 'original') {
      targetRatio = currentWidth / Math.max(1, currentHeight);
    } else if (presetId === 'custom') {
      const rw = Math.max(1, customRatioW);
      const rh = Math.max(1, customRatioH);
      targetRatio = rw / rh;
    } else {
      const found = CROP_PRESETS.find((p) => p.id === presetId);
      if (found && found.ratio) targetRatio = found.ratio;
    }

    const imgRatio = currentWidth / currentHeight;
    let boxW, boxH;

    if (targetRatio > imgRatio) {
      boxW = currentWidth;
      boxH = Math.max(1, Math.round(currentWidth / targetRatio));
    } else {
      boxH = currentHeight;
      boxW = Math.max(1, Math.round(currentHeight * targetRatio));
    }

    const boxX = Math.round((currentWidth - boxW) / 2);
    const boxY = Math.round((currentHeight - boxH) / 2);

    setCropBox({
      x: Math.max(0, boxX),
      y: Math.max(0, boxY),
      width: Math.min(currentWidth, boxW),
      height: Math.min(currentHeight, boxH),
    });
  };

  const getPerspectiveTargetLayer = () => {
    const selected = selectedLayerIdRef.current
      ? layersRef.current.find((l) => l.id === selectedLayerIdRef.current)
      : null;
    const bgLayer = layersRef.current.find((l) => l.id === 'background' || l.isBackground);
    return (
      (selected && (selected.type === 'image' || selected.type === 'blank' || selected.id === 'background')
        ? selected
        : null) ||
      [...layersRef.current].reverse().find(
        (l) => !l.hidden && l.id !== 'background' && !l.isBackground && (l.type === 'image' || l.type === 'blank')
      ) ||
      bgLayer ||
      null
    );
  };

  const getPerspectiveInitialPoints = () => {
    const docW = activeCanvas?.width || currentWidth || 800;
    const docH = activeCanvas?.height || currentHeight || 600;
    const targetLayer = getPerspectiveTargetLayer();
    const isTargetBg = !targetLayer || targetLayer.id === 'background' || targetLayer.isBackground;

    let bx = 0;
    let by = 0;
    let bw = docW;
    let bh = docH;

    if (!isTargetBg && targetLayer) {
      const lx = Math.round(targetLayer.x || 0);
      const ly = Math.round(targetLayer.y || 0);
      const lw = Math.round(targetLayer.width || docW);
      const lh = Math.round(targetLayer.height || docH);
      const x1 = Math.max(0, lx);
      const y1 = Math.max(0, ly);
      const x2 = Math.min(docW, lx + lw);
      const y2 = Math.min(docH, ly + lh);
      if (x2 - x1 >= 24 && y2 - y1 >= 24) {
        bx = x1;
        by = y1;
        bw = x2 - x1;
        bh = y2 - y1;
      }
    }

    return [
      { x: bx, y: by },
      { x: bx + bw, y: by },
      { x: bx + bw, y: by + bh },
      { x: bx, y: by + bh },
    ];
  };

  const handleResetPerspectiveCrop = () => {
    setPerspectivePoints(getPerspectiveInitialPoints());
  };

  const handleCancelPerspectiveCrop = () => {
    setPerspectivePoints(null);
    setPerspectivePreview(null);
    perspectiveProxyRef.current = null;
    setActiveTool('move');
    setActiveTab('move');
  };

  const handleApplyPerspectiveCrop = () => {
    if (!activeCanvas || !perspectivePoints || perspectivePoints.length !== 4) return;

    const selected = selectedLayerIdRef.current
      ? layersRef.current.find((l) => l.id === selectedLayerIdRef.current)
      : null;

    if (selected && ['text', 'shape', 'group'].includes(selected.type)) {
      setError('Perspective Crop is only supported on image or raster layers.');
      return;
    }

    const bgLayer = layersRef.current.find((l) => l.id === 'background' || l.isBackground);
    const targetLayer =
      (selected && (selected.type === 'image' || selected.type === 'blank' || selected.id === 'background')
        ? selected
        : null) ||
      [...layersRef.current].reverse().find((l) => !l.hidden && l.id !== 'background' && !l.isBackground && (l.type === 'image' || l.type === 'blank')) ||
      bgLayer;

    if (!targetLayer) {
      setError('No image layer available for Perspective Crop.');
      return;
    }

    const isTargetBg = targetLayer.id === 'background' || targetLayer.isBackground;
    const sourceUrl = targetLayer.dataUrl || (isTargetBg ? currentDataUrl : null);
    if (!sourceUrl && !isTargetBg) {
      setError('Selected layer has no image data to transform.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const finalizePerspective = (sourceImgOrCanvas) => {
          // Render target layer into document space so perspectivePoints align 1:1
          const docSpaceCanvas = document.createElement('canvas');
          docSpaceCanvas.width = currentWidth;
          docSpaceCanvas.height = currentHeight;
          const dCtx = docSpaceCanvas.getContext('2d');
          dCtx.imageSmoothingEnabled = true;
          dCtx.imageSmoothingQuality = 'high';

          if (isTargetBg) {
            dCtx.drawImage(sourceImgOrCanvas, 0, 0, currentWidth, currentHeight);
          } else {
            const lx = targetLayer.x || 0;
            const ly = targetLayer.y || 0;
            const lw = targetLayer.width || sourceImgOrCanvas.naturalWidth || sourceImgOrCanvas.width;
            const lh = targetLayer.height || sourceImgOrCanvas.naturalHeight || sourceImgOrCanvas.height;
            const rot = ((targetLayer.rotation || 0) * Math.PI) / 180;
            dCtx.save();
            dCtx.translate(lx + lw / 2, ly + lh / 2);
            if (rot) dCtx.rotate(rot);
            dCtx.drawImage(sourceImgOrCanvas, -lw / 2, -lh / 2, lw, lh);
            dCtx.restore();
          }

          const { canvas: warpedCanvas, width: outW, height: outH } = warpPerspectiveCanvas(
            docSpaceCanvas,
            perspectivePoints
          );
          const warpedUrl = warpedCanvas.toDataURL('image/png');

          if (isTargetBg) {
            const nextLayers = layersRef.current.map((l) =>
              l.id === targetLayer.id
                ? {
                  ...l,
                  x: 0,
                  y: 0,
                  width: outW,
                  height: outH,
                  origWidth: outW,
                  origHeight: outH,
                  rotation: 0,
                  dataUrl: warpedUrl,
                }
                : l
            );

            if (activeDocumentId) {
              const existing = documentStoreRef.current.get(activeDocumentId);
              if (existing) {
                existing.width = outW;
                existing.height = outH;
                existing.origWidth = outW;
                existing.origHeight = outH;
                existing.isDirty = true;
                documentStoreRef.current.set(activeDocumentId, existing);
              }
              setDocuments((prev) =>
                prev.map((d) =>
                  d.id === activeDocumentId
                    ? { ...d, width: outW, height: outH, origWidth: outW, origHeight: outH, isDirty: true }
                    : d
                )
              );
            }

            setActiveSelection(null);
            setLayers(nextLayers);
            layersRef.current = nextLayers;
            setCurrentDataUrl(warpedUrl);
            setResizeWidth(outW);
            setResizeHeight(outH);
            setCanvasWidth(outW);
            setCanvasHeight(outH);
            pushHistory(warpedCanvas, nextLayers, `Perspective Crop (${outW}×${outH})`);
            setZoom(calculateFitZoom(outW, outH));
            setPan({ x: 0, y: 0 });
          } else {
            const destX = Math.round(Math.min(...perspectivePoints.map((p) => p.x)));
            const destY = Math.round(Math.min(...perspectivePoints.map((p) => p.y)));
            const nextLayers = layersRef.current.map((l) =>
              l.id === targetLayer.id
                ? {
                  ...l,
                  x: destX,
                  y: destY,
                  width: outW,
                  height: outH,
                  origWidth: outW,
                  origHeight: outH,
                  rotation: 0,
                  dataUrl: warpedUrl,
                }
                : l
            );
            setLayers(nextLayers);
            layersRef.current = nextLayers;
            pushHistory(null, nextLayers, `Perspective Crop Layer (${outW}×${outH})`);
          }

          setPerspectivePoints(null);
          setPerspectivePreview(null);
          perspectiveProxyRef.current = null;
          setActiveTool('move');
          setActiveTab('move');
          setIsProcessing(false);
        };

        if (sourceUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => finalizePerspective(img);
          img.onerror = () => finalizePerspective(activeCanvas);
          img.src = sourceUrl;
        } else {
          finalizePerspective(activeCanvas);
        }
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to apply perspective crop.');
      }
    }, 20);
  };

  useEffect(() => {
    const isPerspActive = activeTool === 'perspective-crop' || activeTab === 'perspective-crop';
    if (!isPerspActive || !perspectivePoints || perspectivePoints.length !== 4 || !currentWidth || !currentHeight) {
      setPerspectivePreview(null);
      return;
    }

    let cancelled = false;
    const rafId = window.requestAnimationFrame(() => {
      const targetLayer = getPerspectiveTargetLayer();
      if (!targetLayer) return;
      const isTargetBg = targetLayer.id === 'background' || targetLayer.isBackground;

      const renderPreview = (proxyEntry) => {
        if (cancelled || !proxyEntry?.canvas) return;
        const { canvas: proxyCanvas, scale } = proxyEntry;
        const scaledPts = perspectivePoints.map((pt) => ({
          x: pt.x * scale,
          y: pt.y * scale,
        }));
        const { width: outW, height: outH } = getPerspectiveOutputSize(perspectivePoints);
        if (outW < 2 || outH < 2) return;

        const previewMax = 320;
        const previewScale = Math.min(1, previewMax / Math.max(outW, outH));
        const pw = Math.max(2, Math.round(outW * previewScale));
        const ph = Math.max(2, Math.round(outH * previewScale));
        const { canvas: warped } = warpPerspectiveCanvas(proxyCanvas, scaledPts, pw, ph);
        setPerspectivePreview({
          targetLayerId: targetLayer.id,
          dataUrl: warped.toDataURL('image/png'),
          width: outW,
          height: outH,
        });
      };

      const sourceUrl = targetLayer.dataUrl || (isTargetBg ? currentDataUrl : null);
      const cacheKey = `${targetLayer.id}|${sourceUrl || ''}|${currentWidth}x${currentHeight}|${targetLayer.x || 0},${targetLayer.y || 0},${targetLayer.width || 0},${targetLayer.height || 0},${targetLayer.rotation || 0}`;

      if (perspectiveProxyRef.current?.key === cacheKey) {
        renderPreview(perspectiveProxyRef.current);
        return;
      }

      const buildProxy = (sourceImgOrCanvas) => {
        if (cancelled || !sourceImgOrCanvas) return;
        const maxSide = 360;
        const scale = Math.min(1, maxSide / Math.max(currentWidth, currentHeight));
        const proxyW = Math.max(2, Math.round(currentWidth * scale));
        const proxyH = Math.max(2, Math.round(currentHeight * scale));
        const proxyCanvas = document.createElement('canvas');
        proxyCanvas.width = proxyW;
        proxyCanvas.height = proxyH;
        const pCtx = proxyCanvas.getContext('2d');
        pCtx.imageSmoothingEnabled = true;
        pCtx.imageSmoothingQuality = 'medium';

        if (isTargetBg) {
          pCtx.drawImage(sourceImgOrCanvas, 0, 0, proxyW, proxyH);
        } else {
          const lx = (targetLayer.x || 0) * scale;
          const ly = (targetLayer.y || 0) * scale;
          const lw = (targetLayer.width || sourceImgOrCanvas.naturalWidth || sourceImgOrCanvas.width) * scale;
          const lh = (targetLayer.height || sourceImgOrCanvas.naturalHeight || sourceImgOrCanvas.height) * scale;
          const rot = ((targetLayer.rotation || 0) * Math.PI) / 180;
          pCtx.save();
          pCtx.translate(lx + lw / 2, ly + lh / 2);
          if (rot) pCtx.rotate(rot);
          pCtx.drawImage(sourceImgOrCanvas, -lw / 2, -lh / 2, lw, lh);
          pCtx.restore();
        }

        const entry = { key: cacheKey, canvas: proxyCanvas, scale };
        perspectiveProxyRef.current = entry;
        renderPreview(entry);
      };

      if (sourceUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => buildProxy(img);
        img.onerror = () => activeCanvas && buildProxy(activeCanvas);
        img.src = sourceUrl;
      } else if (activeCanvas) {
        buildProxy(activeCanvas);
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [activeTool, activeTab, perspectivePoints, currentWidth, currentHeight, currentDataUrl, activeCanvas, selectedLayerId, layers]);

  // ---------------------------------------------------------------------------
  // TAB 3: ROTATE ENGINE
  // ---------------------------------------------------------------------------
  const handleRotateLeft90 = () => {
    setRotateAngle((prev) => {
      const next = prev - 90;
      return next < -180 ? next + 360 : next;
    });
  };

  const handleRotateRight90 = () => {
    setRotateAngle((prev) => {
      const next = prev + 90;
      return next > 180 ? next - 360 : next;
    });
  };

  const handleRotate180 = () => {
    setRotateAngle((prev) => (prev >= 0 ? prev - 180 : prev + 180));
  };

  const handleResetRotation = () => {
    setRotateAngle(0);
    setFlipH(false);
    setFlipV(false);
  };

  const handleFlipH = () => setFlipH((prev) => !prev);
  const handleFlipV = () => setFlipV((prev) => !prev);

  // ---------------------------------------------------------------------------
  // ADVANCED IMAGE & CANVAS OPERATIONS (Image Menu)
  // ---------------------------------------------------------------------------
  const applyDocumentCrop = useCallback((cropX, cropY, cropW, cropH, historyLabel = 'Crop Image') => {
    if (!activeCanvas) return;
    cropX = Math.max(0, Math.round(cropX));
    cropY = Math.max(0, Math.round(cropY));
    cropW = Math.max(1, Math.min(currentWidth - cropX, Math.round(cropW)));
    cropH = Math.max(1, Math.min(currentHeight - cropY, Math.round(cropH)));

    if (cropW <= 0 || cropH <= 0) return;

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const bgLayer = layersRef.current.find((l) => l.id === 'background' || l.isBackground);
        const sourceUrl = bgLayer?.dataUrl || currentDataUrl;

        const finalizeCrop = (sourceImgOrCanvas) => {
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = cropW;
          cropCanvas.height = cropH;
          const ctx = cropCanvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(sourceImgOrCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

          const croppedDataUrl = cropCanvas.toDataURL('image/png');

          const shiftedLayers = layersRef.current.map((l) => {
            if (l.id === 'background' || l.isBackground) {
              return {
                ...l,
                x: 0,
                y: 0,
                width: cropW,
                height: cropH,
                origWidth: cropW,
                origHeight: cropH,
                dataUrl: croppedDataUrl,
              };
            }
            return {
              ...l,
              x: (l.x || 0) - cropX,
              y: (l.y || 0) - cropY,
            };
          });

          if (activeDocumentId) {
            const existing = documentStoreRef.current.get(activeDocumentId);
            if (existing) {
              existing.width = cropW;
              existing.height = cropH;
              existing.origWidth = cropW;
              existing.origHeight = cropH;
              existing.isDirty = true;
              documentStoreRef.current.set(activeDocumentId, existing);
            }
            setDocuments((prev) =>
              prev.map((d) =>
                d.id === activeDocumentId
                  ? { ...d, width: cropW, height: cropH, origWidth: cropW, origHeight: cropH, isDirty: true }
                  : d
              )
            );
          }

          setActiveSelection(null);
          setGuides((prev) =>
            prev
              .map((g) => ({
                ...g,
                position: g.orientation === 'vertical' ? g.position - cropX : g.position - cropY,
              }))
              .filter((g) =>
                g.orientation === 'vertical'
                  ? g.position >= 0 && g.position <= cropW
                  : g.position >= 0 && g.position <= cropH
              )
          );

          setLayers(shiftedLayers);
          layersRef.current = shiftedLayers;
          setCurrentDataUrl(croppedDataUrl);
          setResizeWidth(cropW);
          setResizeHeight(cropH);
          setCanvasWidth(cropW);
          setCanvasHeight(cropH);

          pushHistory(cropCanvas, shiftedLayers, `${historyLabel} (${cropW}×${cropH})`);

          const fitZoom = calculateFitZoom(cropW, cropH);
          setZoom(fitZoom);
          setPan({ x: 0, y: 0 });

          setActiveTool('move');
          setActiveTab('move');
          setCropBox({ x: 0, y: 0, width: cropW, height: cropH });
          setCropPreset('free');
          setIsProcessing(false);
        };

        if (sourceUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => finalizeCrop(img);
          img.onerror = () => finalizeCrop(activeCanvas);
          img.src = sourceUrl;
        } else {
          finalizeCrop(activeCanvas);
        }
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to process crop.');
      }
    }, 20);
  }, [activeCanvas, currentWidth, currentHeight, currentDataUrl, activeDocumentId, calculateFitZoom, pushHistory]);

  const handleCropToSelection = useCallback(() => {
    if (!activeSelection) {
      setError('Please create a selection with the Marquee or Lasso tool first.');
      return;
    }
    const { x, y, width, height } = activeSelection;
    if (width > 0 && height > 0) {
      applyDocumentCrop(x, y, width, height, 'Crop to Selection');
    }
  }, [activeSelection, applyDocumentCrop]);

  const handleCropToDocumentBounds = useCallback(() => {
    applyDocumentCrop(0, 0, currentWidth, currentHeight, 'Crop to Document Bounds');
  }, [currentWidth, currentHeight, applyDocumentCrop]);

  const handleTrimTransparent = useCallback(async () => {
    if (!activeCanvas || !currentWidth || !currentHeight) return;

    const compCanvas = await renderCompositeRegion({
      layers: layersRef.current || [],
      selectedLayerId: null,
      sampleMode: 'all',
      canvasBgOption,
      canvasCustomColor,
      currentWidth,
      currentHeight,
      currentDataUrl,
      regionX: 0,
      regionY: 0,
      regionW: currentWidth,
      regionH: currentHeight,
    });

    const ctx = compCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, currentWidth, currentHeight);
    const data = imgData.data;

    const baseR = data[0];
    const baseG = data[1];
    const baseB = data[2];
    const baseA = data[3];
    const isTransparentBase = baseA <= 10;
    const tolerance = 12;

    let minX = currentWidth, minY = currentHeight, maxX = 0, maxY = 0;
    let found = false;

    for (let y = 0; y < currentHeight; y++) {
      for (let x = 0; x < currentWidth; x++) {
        const idx = (y * currentWidth + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];

        const isContent = isTransparentBase
          ? a > 10
          : a > 10 &&
          (Math.abs(r - baseR) > tolerance ||
            Math.abs(g - baseG) > tolerance ||
            Math.abs(b - baseB) > tolerance ||
            Math.abs(a - baseA) > tolerance);

        if (isContent) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) {
      setError('Document canvas is completely empty or uniform. Nothing to trim.');
      return;
    }

    if (minX === 0 && minY === 0 && maxX === currentWidth - 1 && maxY === currentHeight - 1) {
      return;
    }

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    applyDocumentCrop(minX, minY, w, h, 'Trim');
  }, [activeCanvas, currentWidth, currentHeight, canvasBgOption, canvasCustomColor, currentDataUrl, applyDocumentCrop]);

  const handleTrimWhite = useCallback(() => {
    if (!activeCanvas || !currentWidth || !currentHeight) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = currentWidth;
    tempCanvas.height = currentHeight;
    const ctx = tempCanvas.getContext('2d');
    ctx.drawImage(activeCanvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, currentWidth, currentHeight);
    const data = imgData.data;

    let minX = currentWidth, minY = currentHeight, maxX = 0, maxY = 0;
    let found = false;

    for (let y = 0; y < currentHeight; y++) {
      for (let x = 0; x < currentWidth; x++) {
        const idx = (y * currentWidth + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        const isWhite = a > 200 && r > 240 && g > 240 && b > 240;
        const isTransparent = a <= 10;
        if (!isWhite && !isTransparent) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) {
      setError('Document is entirely white. Nothing to trim.');
      return;
    }

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    applyDocumentCrop(minX, minY, w, h, 'Trim White Pixels');
  }, [activeCanvas, currentWidth, currentHeight, applyDocumentCrop]);

  const handleTrimTopLeft = useCallback(() => {
    if (!activeCanvas || !currentWidth || !currentHeight) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = currentWidth;
    tempCanvas.height = currentHeight;
    const ctx = tempCanvas.getContext('2d');
    ctx.drawImage(activeCanvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, currentWidth, currentHeight);
    const data = imgData.data;

    const baseR = data[0];
    const baseG = data[1];
    const baseB = data[2];
    const baseA = data[3];

    let minX = currentWidth, minY = currentHeight, maxX = 0, maxY = 0;
    let found = false;

    for (let y = 0; y < currentHeight; y++) {
      for (let x = 0; x < currentWidth; x++) {
        const idx = (y * currentWidth + x) * 4;
        const diff = Math.hypot(
          data[idx] - baseR,
          data[idx + 1] - baseG,
          data[idx + 2] - baseB,
          data[idx + 3] - baseA
        );
        if (diff > 18) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) {
      setError('Document is uniform color matching top-left pixel. Nothing to trim.');
      return;
    }

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    applyDocumentCrop(minX, minY, w, h, 'Trim Based on Top-Left');
  }, [activeCanvas, currentWidth, currentHeight, applyDocumentCrop]);

  const handleFitCanvasToContent = useCallback(() => {
    if (!layersRef.current.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    layersRef.current.forEach((l) => {
      if (isLayerEffectivelyHidden(l, layersRef.current)) return;
      const lx = l.x || 0;
      const ly = l.y || 0;
      const lw = l.width || 100;
      const lh = l.height || 100;
      if (lx < minX) minX = lx;
      if (ly < minY) minY = ly;
      if (lx + lw > maxX) maxX = lx + lw;
      if (ly + lh > maxY) maxY = ly + lh;
    });

    if (minX === Infinity) return;

    minX = Math.round(minX);
    minY = Math.round(minY);
    const newW = Math.max(10, Math.round(maxX - minX));
    const newH = Math.max(10, Math.round(maxY - minY));

    const shiftedLayers = layersRef.current.map((l) => ({
      ...l,
      x: (l.x || 0) - minX,
      y: (l.y || 0) - minY,
    }));

    setCanvasWidth(newW);
    setCanvasHeight(newH);
    setResizeWidth(newW);
    setResizeHeight(newH);
    setLayers(shiftedLayers);
    layersRef.current = shiftedLayers;

    if (activeDocumentId) {
      const existing = documentStoreRef.current.get(activeDocumentId);
      if (existing) {
        existing.width = newW;
        existing.height = newH;
        existing.isDirty = true;
        documentStoreRef.current.set(activeDocumentId, existing);
      }
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === activeDocumentId
            ? { ...d, width: newW, height: newH, isDirty: true }
            : d
        )
      );
    }

    pushHistory(null, shiftedLayers, `Fit Canvas to Content (${newW}×${newH})`);
  }, [activeDocumentId, pushHistory]);

  const handleDuplicateDocument = useCallback(() => {
    if (!activeDocumentId) return;
    const currentDoc = documents.find((d) => d.id === activeDocumentId);
    if (!currentDoc) return;

    const newId = generateDocId();
    const clonedLayers = (currentDoc.layers || layersRef.current).map((l) => cloneLayerData(l));
    const newDoc = {
      ...currentDoc,
      id: newId,
      name: `${currentDoc.name || 'Document'} copy`,
      layers: clonedLayers,
      fileHandle: null,
      hasBeenSaved: false,
      saveStatus: 'unsaved',
      isDirty: false,
      savedContentSignature: computeDocumentContentSignature({
        layers: clonedLayers,
        width: currentDoc.width ?? currentWidth,
        height: currentDoc.height ?? currentHeight,
        canvasBgOption: currentDoc.canvasBgOption ?? canvasBgOption,
        canvasCustomColor: currentDoc.canvasCustomColor ?? canvasCustomColor,
        resolution: currentDoc.resolution ?? documentResolution,
        canvas: currentDoc.history?.[currentDoc.historyIndex]?.canvas || currentDoc.canvas || activeCanvas,
      }),
    };

    documentStoreRef.current.set(newId, newDoc);
    setDocuments((prev) => [...prev, newDoc]);
    handleSwitchDocument(newId);
  }, [activeDocumentId, documents, handleSwitchDocument]);

  const handleFlattenImage = useCallback(() => {
    if (!activeCanvas || !currentWidth || !currentHeight) return;

    const flattenCanvas = document.createElement('canvas');
    flattenCanvas.width = currentWidth;
    flattenCanvas.height = currentHeight;
    const ctx = flattenCanvas.getContext('2d');

    const bgLayer = layersRef.current.find((l) => l.id === 'background' || l.isBackground);
    if (bgLayer?.dataUrl) {
      const img = new Image();
      img.src = bgLayer.dataUrl;
      if (img.complete) {
        ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
      }
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, currentWidth, currentHeight);
    }

    ctx.drawImage(activeCanvas, 0, 0);

    const flattenedUrl = flattenCanvas.toDataURL('image/png');
    const flatLayer = {
      id: 'background',
      name: 'Background',
      type: 'image',
      isBackground: true,
      x: 0,
      y: 0,
      width: currentWidth,
      height: currentHeight,
      origWidth: currentWidth,
      origHeight: currentHeight,
      dataUrl: flattenedUrl,
      opacity: 100,
      rotation: 0,
      locked: true,
      hidden: false,
    };

    const nextLayers = [flatLayer];
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    setSelectedLayerId('background');
    setSelectedLayerIds(['background']);
    setCurrentDataUrl(flattenedUrl);

    pushHistory(flattenCanvas, nextLayers, 'Flatten Image');
  }, [activeCanvas, currentWidth, currentHeight, pushHistory]);

  const handleOpenAdjustment = useCallback((adjType) => {
    let targetLayerId = selectedLayerId;
    if (!targetLayerId) {
      const bg = layersRef.current.find((l) => l.id === 'background' || l.isBackground) || layersRef.current[0];
      if (bg) {
        targetLayerId = bg.id;
        setSelectedLayerId(bg.id);
        setSelectedLayerIds([bg.id]);
      }
    }

    if (!targetLayerId) {
      setError('Please open an image or select a layer to adjust.');
      return;
    }

    const targetLayer = layersRef.current.find((l) => l.id === targetLayerId);
    const sourceDataUrl = targetLayer?.dataUrl || currentDataUrl;

    if (!sourceDataUrl) {
      setError('Adjustments can only be applied to image or raster layers.');
      return;
    }

    const ADJ_MAP = {
      brightness: { category: 'ADJUSTMENTS', id: 'adj-brightness', label: 'Brightness / Contrast', paramName: 'Brightness', min: 0, max: 100, defaultVal: 50, unit: '', type: 'brightness' },
      contrast: { category: 'ADJUSTMENTS', id: 'adj-contrast', label: 'Contrast', paramName: 'Contrast', min: 0, max: 100, defaultVal: 50, unit: '', type: 'contrast' },
      exposure: { category: 'ADJUSTMENTS', id: 'adj-exposure', label: 'Exposure', paramName: 'Exposure', min: 0, max: 100, defaultVal: 50, unit: '', type: 'exposure' },
      hue: { category: 'ADJUSTMENTS', id: 'adj-hue', label: 'Hue / Saturation', paramName: 'Hue Shift', min: 0, max: 100, defaultVal: 50, unit: '', type: 'hue' },
      saturation: { category: 'ADJUSTMENTS', id: 'adj-saturation', label: 'Saturation', paramName: 'Saturation', min: 0, max: 100, defaultVal: 50, unit: '%', type: 'saturation' },
      levels: { category: 'ADJUSTMENTS', id: 'adj-levels', label: 'Levels', paramName: 'Gamma', min: 0, max: 100, defaultVal: 50, unit: '', type: 'levels' },
      grayscale: { category: 'ADJUSTMENTS', id: 'adj-grayscale', label: 'Grayscale', paramName: 'Fade', min: 0, max: 100, defaultVal: 100, unit: '%', type: 'grayscale' },
      invert: { category: 'ADJUSTMENTS', id: 'adj-invert', label: 'Invert Colors', paramName: 'Amount', min: 0, max: 100, defaultVal: 100, unit: '%', type: 'invert' },
      threshold: { category: 'ADJUSTMENTS', id: 'adj-threshold', label: 'Threshold', paramName: 'Threshold', min: 0, max: 100, defaultVal: 50, unit: '%', type: 'threshold' },
    };

    const item = ADJ_MAP[adjType] || { category: 'ADJUSTMENTS', id: `adj-${adjType}`, label: adjType, paramName: 'Amount', min: 0, max: 100, defaultVal: 50, unit: '', type: adjType };
    if (filterOriginalBackupRef.current) {
      const prev = filterOriginalBackupRef.current;
      const restored = layersRef.current.map((l) =>
        l.id === prev.layerId ? { ...l, dataUrl: prev.dataUrl, type: prev.type } : l
      );
      if (prev.layerId === 'background') setCurrentDataUrl(prev.dataUrl);
      setLayers(restored);
      layersRef.current = restored;
    }
    filterOriginalBackupRef.current = { layerId: targetLayer.id, dataUrl: sourceDataUrl, type: targetLayer.type };
    filterPreviewSeqRef.current += 1;
    setActiveFilterDialog(item);
  }, [selectedLayerId, currentDataUrl]);

  const handleApplyCanvasBg = useCallback((opt, color) => {
    setCanvasBgOption(opt);
    if (color) setCanvasCustomColor(color);
    pushHistory(null, layersRef.current, `Set Canvas Background (${opt})`);
  }, [pushHistory]);

  handleTrimTransparentRef.current = handleTrimTransparent;
  handleRotateRight90Ref.current = handleRotateRight90;
  handleRotateLeft90Ref.current = handleRotateLeft90;
  handleFlipHRef.current = handleFlipH;
  handleFlipVRef.current = handleFlipV;

  // Calculate live bounding dimensions when rotated
  const rotatedDimensions = useMemo(() => {
    if (!currentWidth || !currentHeight) return { width: 0, height: 0 };
    const rad = (rotateAngle * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const w = Math.max(1, Math.round(currentWidth * cos + currentHeight * sin));
    const h = Math.max(1, Math.round(currentWidth * sin + currentHeight * cos));
    return { width: w, height: h };
  }, [currentWidth, currentHeight, rotateAngle]);

  const handleApplyRotate = () => {
    if (!activeCanvas) return;
    if (rotateAngle === 0 && !flipH && !flipV) return;

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const rad = (rotateAngle * Math.PI) / 180;
        const cos = Math.abs(Math.cos(rad));
        const sin = Math.abs(Math.sin(rad));
        const newW = Math.max(1, Math.round(currentWidth * cos + currentHeight * sin));
        const newH = Math.max(1, Math.round(currentWidth * sin + currentHeight * cos));

        const rotCanvas = document.createElement('canvas');
        rotCanvas.width = newW;
        rotCanvas.height = newH;
        const ctx = rotCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.translate(newW / 2, newH / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(activeCanvas, -currentWidth / 2, -currentHeight / 2);

        const rotatedDataUrl = rotCanvas.toDataURL('image/png');

        // Transform layers around image center
        const transformedLayers = layersRef.current.map((l) => {
          if (l.id === 'background' || l.isBackground) {
            return {
              ...l,
              x: 0,
              y: 0,
              width: newW,
              height: newH,
              origWidth: newW,
              origHeight: newH,
              rotation: 0,
              dataUrl: rotatedDataUrl,
            };
          }
          const cx = l.x + (l.width || 50) / 2 - currentWidth / 2;
          const cy = l.y + (l.height || 20) / 2 - currentHeight / 2;
          // Apply flip
          const fx = flipH ? -cx : cx;
          const fy = flipV ? -cy : cy;
          // Apply rotation
          const rx = fx * Math.cos(rad) - fy * Math.sin(rad);
          const ry = fx * Math.sin(rad) + fy * Math.cos(rad);
          // New position relative to new canvas center
          const newCenterX = rx + newW / 2;
          const newCenterY = ry + newH / 2;
          return {
            ...l,
            x: Math.round(newCenterX - (l.width || 50) / 2),
            y: Math.round(newCenterY - (l.height || 20) / 2),
            rotation: (l.rotation || 0) + rotateAngle,
          };
        });

        if (activeDocumentId) {
          const existing = documentStoreRef.current.get(activeDocumentId);
          if (existing) {
            existing.width = newW;
            existing.height = newH;
            existing.origWidth = newW;
            existing.origHeight = newH;
            existing.isDirty = true;
            documentStoreRef.current.set(activeDocumentId, existing);
          }
          setDocuments((prev) =>
            prev.map((d) =>
              d.id === activeDocumentId
                ? { ...d, width: newW, height: newH, origWidth: newW, origHeight: newH, isDirty: true }
                : d
            )
          );
        }

        setLayers(transformedLayers);
        layersRef.current = transformedLayers;
        setCurrentDataUrl(rotatedDataUrl);
        setResizeWidth(newW);
        setResizeHeight(newH);
        setCanvasWidth(newW);
        setCanvasHeight(newH);
        pushHistory(
          rotCanvas,
          transformedLayers,
          `Rotate (${rotateAngle}°, ${newW}×${newH})`
        );

        setRotateAngle(0);
        setFlipH(false);
        setFlipV(false);
        setIsProcessing(false);

        trackImageConvert({
          tool: 'edit_image',
          action: 'rotate',
          width: newW,
          height: newH,
        });
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to rotate image.');
      }
    }, 20);
  };

  // ---------------------------------------------------------------------------
  // TAB 4: APPLY CANVAS
  // ---------------------------------------------------------------------------
  const handleApplyCanvas = (options = {}) => {
    if (!activeCanvas) return;

    const newW = parseInt(options.width !== undefined ? options.width : canvasWidth, 10);
    const newH = parseInt(options.height !== undefined ? options.height : canvasHeight, 10);
    const anchor = options.anchor !== undefined ? options.anchor : canvasAnchor;
    const bgOption = options.bgOption !== undefined ? options.bgOption : canvasBgOption;
    const customColor = options.customColor !== undefined ? options.customColor : canvasCustomColor;

    if (isNaN(newW) || isNaN(newH) || newW <= 0 || newH <= 0) {
      setError('Canvas width and height must be positive numbers.');
      return;
    }

    if (newW > MAX_CANVAS_DIMENSION || newH > MAX_CANVAS_DIMENSION) {
      setError(`Maximum dimension is ${MAX_CANVAS_DIMENSION.toLocaleString()} px.`);
      return;
    }

    if (newW * newH > MAX_CANVAS_PIXELS) {
      setError('Total canvas area exceeds safe browser limit of 100 megapixels.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      try {
        const newCanvas = document.createElement('canvas');
        newCanvas.width = newW;
        newCanvas.height = newH;
        const ctx = newCanvas.getContext('2d');

        const resolvedBg =
          bgOption === 'custom' ? customColor : bgOption;
        if (resolvedBg !== 'transparent') {
          ctx.fillStyle = resolvedBg;
          ctx.fillRect(0, 0, newW, newH);
        }

        let offsetX = 0;
        let offsetY = 0;

        if (anchor.includes('l')) offsetX = 0;
        else if (anchor.includes('r')) offsetX = newW - currentWidth;
        else offsetX = Math.round((newW - currentWidth) / 2);

        if (anchor.startsWith('t')) offsetY = 0;
        else if (anchor.startsWith('b')) offsetY = newH - currentHeight;
        else offsetY = Math.round((newH - currentHeight) / 2);

        ctx.drawImage(activeCanvas, offsetX, offsetY);

        const newCanvasDataUrl = newCanvas.toDataURL('image/png');

        // Adjust layers offset and update Background layer to new canvas bounds
        const shiftedLayers = layersRef.current.map((l) => {
          if (l.id === 'background' || l.isBackground) {
            return {
              ...l,
              x: 0,
              y: 0,
              width: newW,
              height: newH,
              origWidth: newW,
              origHeight: newH,
              dataUrl: newCanvasDataUrl,
            };
          }
          return {
            ...l,
            x: (l.x || 0) + offsetX,
            y: (l.y || 0) + offsetY,
          };
        });

        if (activeDocumentId) {
          const existing = documentStoreRef.current.get(activeDocumentId);
          if (existing) {
            existing.width = newW;
            existing.height = newH;
            existing.origWidth = newW;
            existing.origHeight = newH;
            existing.isDirty = true;
            documentStoreRef.current.set(activeDocumentId, existing);
          }
          setDocuments((prev) =>
            prev.map((d) =>
              d.id === activeDocumentId
                ? { ...d, width: newW, height: newH, origWidth: newW, origHeight: newH, isDirty: true }
                : d
            )
          );
        }

        setCurrentDataUrl(newCanvasDataUrl);
        setCanvasWidth(newW);
        setCanvasHeight(newH);
        setResizeWidth(newW);
        setResizeHeight(newH);
        setCanvasAnchor(anchor);
        setCanvasBgOption(bgOption);
        setCanvasCustomColor(customColor);

        setLayers(shiftedLayers);
        layersRef.current = shiftedLayers;
        pushHistory(newCanvas, shiftedLayers, `Canvas (${newW}×${newH})`);
        setIsProcessing(false);

        trackImageConvert({
          tool: 'edit_image',
          action: 'canvas',
          width: newW,
          height: newH,
        });
      } catch (err) {
        setIsProcessing(false);
        setError(err?.message || 'Failed to resize canvas.');
      }
    }, 20);
  };

  // Synchronize refs for keyboard apply shortcuts
  handleApplyCropRef.current = handleApplyCrop;
  handleCancelCropRef.current = handleCancelCrop;
  handleApplyPerspectiveCropRef.current = handleApplyPerspectiveCrop;
  handleCancelPerspectiveCropRef.current = handleCancelPerspectiveCrop;
  handleApplyResizeRef.current = handleApplyResize;
  handleApplyRotateRef.current = handleApplyRotate;
  handleApplyCanvasRef.current = handleApplyCanvas;

  // ---------------------------------------------------------------------------
  // TAB 5: ADD TEXT ENGINE
  // ---------------------------------------------------------------------------
  const handleAddTextLayer = () => {
    if (!currentWidth || !currentHeight) return;

    if (activeTextDraftRef.current) {
      commitOrDiscardDraft();
    }
    if (editingTextLayerId) {
      finishEditingText(editingTextLayerId);
    }

    const defaultFontSize = DEFAULT_TEXT_STYLE.fontSize;
    const defaultWidth = Math.min(220, Math.max(120, currentWidth - 40));
    const dims = calculateTextDimensions('', {
      fontSize: defaultFontSize,
      fontFamily: DEFAULT_TEXT_STYLE.fontFamily,
      fontWeight: 'bold',
      width: defaultWidth,
      autoWidth: true,
    });

    const draft = {
      isParagraph: false,
      text: '',
      x: Math.max(20, Math.round((currentWidth - defaultWidth) / 2)),
      y: Math.max(20, Math.round(currentHeight / 3)),
      width: defaultWidth,
      height: Math.max(dims.height, Math.round(defaultFontSize * 1.3)),
      autoWidth: true,
      fontSize: defaultFontSize,
      fontFamily: DEFAULT_TEXT_STYLE.fontFamily,
      fontWeight: 'bold',
      fontStyle: DEFAULT_TEXT_STYLE.fontStyle,
      underline: DEFAULT_TEXT_STYLE.underline,
      color: '#000000',
      align: DEFAULT_TEXT_STYLE.align,
      bgColor: DEFAULT_TEXT_STYLE.bgColor,
      strokeColor: DEFAULT_TEXT_STYLE.strokeColor,
      strokeWidth: DEFAULT_TEXT_STYLE.strokeWidth,
      shadowColor: 'rgba(0,0,0,0.5)',
      shadowBlur: 0,
      shadowOffsetX: 2,
      shadowOffsetY: 2,
      opacity: DEFAULT_TEXT_STYLE.opacity,
      rotation: 0,
      letterSpacing: DEFAULT_TEXT_STYLE.letterSpacing,
      lineHeight: DEFAULT_TEXT_STYLE.lineHeight,
      locked: false,
      hidden: false,
    };

    pendingTextCaretOffsetRef.current = 0;
    pendingTextFocusRef.current = true;
    setTextSettings({ ...DEFAULT_TEXT_STYLE, fontWeight: 'bold' });
    setActiveTextDraft(draft);
    activeTextDraftRef.current = draft;
    setEditingTextLayerId(null);
    setSelectedLayerId(null);
    setSelectedLayerIds([]);
    setActiveTab('text');
  };

  const handlePaintBucketClick = async (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const z = zoomRef.current || 1;
    const clickX = Math.floor((e.clientX - rect.left) / z);
    const clickY = Math.floor((e.clientY - rect.top) / z);
    if (clickX < 0 || clickY < 0 || clickX >= currentWidth || clickY >= currentHeight) return;

    const selMask = activeSelection ? selectionToMask(activeSelection, currentWidth, currentHeight) : null;
    if (selMask && selMask[clickY * currentWidth + clickX] === 0) return;

    const curLayers = layersRef.current || [];
    const selLayer = curLayers.find((l) => l.id === selectedLayerIdRef.current) || null;

    if (!selMask && !fillSampleAllLayers && selLayer?.type === 'shape' && !selLayer.locked) {
      const updated = { ...selLayer, fillColor: foregroundColor, fillEnabled: true };
      const nextLayers = curLayers.map((l) => (l.id === selLayer.id ? updated : l));
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      pushHistory(null, nextLayers, 'Paint Bucket Fill');
      return;
    }

    if (!selLayer) {
      setError('Please select an editable layer.');
      return;
    }
    if (selLayer.locked && selLayer.id !== 'background' && !selLayer.isBackground) {
      setError('Selected layer is locked. Unlock it to edit.');
      return;
    }
    if (selLayer.hidden) {
      setError('Selected layer is hidden. Show it to edit.');
      return;
    }
    if (selLayer.type === 'group' || selLayer.isGroup) {
      setError('Select an editable child layer inside the group.');
      return;
    }
    if (selLayer.type === 'shape') {
      setError('Select a raster layer (vector shapes are preserved).');
      return;
    }
    if (selLayer.type === 'text') {
      setError('Select a raster layer to use Paint Bucket.');
      return;
    }

    const targetLayer = selLayer;
    const layerX = Math.round(targetLayer.x || 0);
    const layerY = Math.round(targetLayer.y || 0);
    const layerW = Math.max(1, Math.round(targetLayer.width || currentWidth));
    const layerH = Math.max(1, Math.round(targetLayer.height || currentHeight));
    const localClickX = clickX - layerX;
    const localClickY = clickY - layerY;
    if (localClickX < 0 || localClickY < 0 || localClickX >= layerW || localClickY >= layerH) {
      return;
    }

    const loadImg = (url) =>
      new Promise((resolve) => {
        if (!url) {
          resolve(null);
          return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });

    const targetCanvas = document.createElement('canvas');
    targetCanvas.width = layerW;
    targetCanvas.height = layerH;
    const tCtx = targetCanvas.getContext('2d', { willReadFrequently: true });

    if (targetLayer.id === 'background' && !targetLayer.dataUrl) {
      tCtx.fillStyle = targetLayer.color || '#ffffff';
      tCtx.fillRect(0, 0, layerW, layerH);
    } else if (targetLayer.dataUrl) {
      const img = await loadImg(targetLayer.dataUrl);
      if (img) {
        tCtx.drawImage(img, 0, 0, layerW, layerH);
      }
    }

    let localSelMask = null;
    if (selMask) {
      localSelMask = new Uint8Array(layerW * layerH);
      for (let ly = 0; ly < layerH; ly++) {
        const dy = ly + layerY;
        if (dy < 0 || dy >= currentHeight) continue;
        const dRow = dy * currentWidth;
        const lRow = ly * layerW;
        for (let lx = 0; lx < layerW; lx++) {
          const dx = lx + layerX;
          if (dx >= 0 && dx < currentWidth) {
            localSelMask[lRow + lx] = selMask[dRow + dx];
          }
        }
      }
    }

    let sampleImageData = null;
    if (fillSampleAllLayers) {
      const sCanvas = document.createElement('canvas');
      sCanvas.width = layerW;
      sCanvas.height = layerH;
      const sCtx = sCanvas.getContext('2d', { willReadFrequently: true });
      const ordered = [...curLayers].reverse();
      for (const l of ordered) {
        if (l.hidden || l.visible === false) continue;
        if (l.id === 'background' && !l.dataUrl) {
          sCtx.fillStyle = l.color || '#ffffff';
          sCtx.fillRect(-layerX, -layerY, currentWidth, currentHeight);
        } else if (l.dataUrl) {
          const img = await loadImg(l.dataUrl);
          if (img) {
            sCtx.save();
            sCtx.globalAlpha = (l.opacity ?? 100) / 100;
            sCtx.drawImage(
              img,
              (l.x || 0) - layerX,
              (l.y || 0) - layerY,
              l.width || img.width,
              l.height || img.height
            );
            sCtx.restore();
          }
        }
      }
      sampleImageData = sCtx.getImageData(0, 0, layerW, layerH);
    }

    const targetImageData = tCtx.getImageData(0, 0, layerW, layerH);
    const changed = floodFillImageData(targetImageData, localClickX, localClickY, foregroundColor, {
      tolerance: fillTolerance,
      contiguous: fillContiguous,
      antiAlias: fillAntiAlias,
      opacity: fillOpacity,
      sampleImageData,
      selectionMask: localSelMask,
    });
    if (!changed) return;

    tCtx.putImageData(targetImageData, 0, 0);
    const nextDataUrl = targetCanvas.toDataURL('image/png');

    const updated = {
      ...targetLayer,
      type: targetLayer.type === 'blank' ? 'image' : targetLayer.type,
      dataUrl: nextDataUrl,
    };
    const nextLayers = curLayers.map((l) => (l.id === targetLayer.id ? updated : l));
    if (targetLayer.id === 'background') {
      setCurrentDataUrl(nextDataUrl);
    }
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    pushHistory(null, nextLayers, 'Paint Bucket Fill');
  };

  const handleStagePointerDown = (e) => {
    if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) {
      handleMouseDownViewport(e);
      return;
    }
    if (justCreatedTextIdRef.current) {
      return;
    }
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const clickX = Math.round((e.clientX - rect.left) / effZoom);
    const clickY = Math.round((e.clientY - rect.top) / effZoom);

    // Selection tools
    if (['marquee-rect', 'marquee-ellipse', 'single-row-marquee', 'single-column-marquee', 'lasso', 'polygonal-lasso', 'magnetic-lasso', 'object-selection'].includes(activeTool)) {
      e.stopPropagation();

      const opMode = (e.shiftKey && e.altKey) ? 'intersect' : e.shiftKey ? 'add' : e.altKey ? 'subtract' : selectionOpMode;

      // Check if clicking inside existing selection to move the selection boundary (Replace mode only)
      if (
        opMode === 'replace' &&
        activeSelection &&
        activeSelection.width > 0 &&
        activeSelection.height > 0 &&
        clickX >= activeSelection.x &&
        clickX <= activeSelection.x + activeSelection.width &&
        clickY >= activeSelection.y &&
        clickY <= activeSelection.y + activeSelection.height &&
        !['single-row-marquee', 'single-column-marquee', 'polygonal-lasso', 'magnetic-lasso', 'object-selection'].includes(activeTool)
      ) {
        selectionMoveRef.current = {
          startX: clickX,
          startY: clickY,
          origX: activeSelection.x,
          origY: activeSelection.y,
          active: true,
        };
        return;
      }

      if (activeTool === 'single-row-marquee') {
        setActiveSelection({
          type: 'rect',
          x: 0,
          y: Math.max(0, Math.min(currentHeight - 1, clickY)),
          width: currentWidth,
          height: 1,
          feather: 0,
        });
        return;
      }

      if (activeTool === 'single-column-marquee') {
        setActiveSelection({
          type: 'rect',
          x: Math.max(0, Math.min(currentWidth - 1, clickX)),
          y: 0,
          width: 1,
          height: currentHeight,
          feather: 0,
        });
        return;
      }

      if (activeTool === 'marquee-rect' && marqueeStyle === 'fixed-size') {
        const rw = Math.max(1, marqueeFixedW || 100);
        const rh = Math.max(1, marqueeFixedH || 100);
        const newSel = { type: 'rect', x: clickX, y: clickY, width: rw, height: rh, feather: selectionFeather };
        setActiveSelection((prev) => combineSelections(prev, newSel, opMode, currentWidth, currentHeight));
        return;
      }

      if (activeTool === 'polygonal-lasso' || activeTool === 'magnetic-lasso') {
        const points = selectionDrawRef.current?.points ? [...selectionDrawRef.current.points] : [];
        if (activeTool === 'magnetic-lasso' && points.length === 0) {
          // Initialize Sobel edge map from composite image
          buildCompositeSelectionCanvas().then((comp) => {
            const cCtx = comp.getContext('2d');
            magneticEdgeMapRef.current = computeEdgeGradientMap(cCtx.getImageData(0, 0, comp.width, comp.height));
          });
        }
        const snapped = activeTool === 'magnetic-lasso' && magneticEdgeMapRef.current
          ? snapToNearestEdge(magneticEdgeMapRef.current, clickX, clickY, magneticWidth, magneticContrast)
          : { x: clickX, y: clickY };

        const isClosingClick = points.length >= 3 && (
          Math.hypot(snapped.x - points[0].x, snapped.y - points[0].y) < 12 || e.detail >= 2
        );
        if (isClosingClick) {
          const minX = Math.min(...points.map((p) => p.x));
          const minY = Math.min(...points.map((p) => p.y));
          const maxX = Math.max(...points.map((p) => p.x));
          const maxY = Math.max(...points.map((p) => p.y));
          const newSel = {
            type: 'polygon',
            points,
            x: minX,
            y: minY,
            width: Math.max(1, maxX - minX),
            height: Math.max(1, maxY - minY),
            feather: selectionFeather,
          };
          const prevSel = selectionDrawRef.current?.prevSelection || activeSelection;
          const prevMode = selectionDrawRef.current?.opMode || opMode;
          setActiveSelection(combineSelections(prevSel, newSel, prevMode, currentWidth, currentHeight));
          selectionDrawRef.current = null;
          setPolyLassoPreview(null);
          magneticEdgeMapRef.current = null;
          return;
        }
        points.push({ x: snapped.x, y: snapped.y });
        selectionDrawRef.current = {
          type: activeTool,
          points,
          prevSelection: selectionDrawRef.current?.prevSelection ?? activeSelection,
          opMode: selectionDrawRef.current?.opMode ?? opMode,
          active: true,
        };
        setPolyLassoPreview({ points, cursorX: snapped.x, cursorY: snapped.y });
        return;
      }

      try {
        if (e.pointerId !== undefined) {
          e.currentTarget?.setPointerCapture?.(e.pointerId);
        }
      } catch {
        // ignore pointer capture error
      }
      selectionOverlayRef.current?.clearPreview();
      selectionDrawRef.current = {
        type: activeTool,
        startX: clickX,
        startY: clickY,
        currentX: clickX,
        currentY: clickY,
        points: [{ x: clickX, y: clickY }],
        prevSelection: activeSelection,
        opMode,
        active: true,
      };
      return;
    }

    if (activeTool === 'magic-wand') {
      e.stopPropagation();
      const opMode = (e.shiftKey && e.altKey) ? 'intersect' : e.shiftKey ? 'add' : e.altKey ? 'subtract' : selectionOpMode;
      handleMagicWandClick(clickX, clickY, opMode);
      return;
    }

    // Pen tool & vector path editing
    if (PEN_FAMILY_TOOLS.includes(activeTool)) {
      e.stopPropagation();

      const curPen = penPathRef.current || penPath;
      const effZoom = zoom && zoom > 0 ? zoom : 1;

      // Case 1: Active drawing in progress
      if (curPen?.points?.length > 0) {
        const first = curPen.startAnchor || curPen.points[0];
        const screenDistToFirst = Math.hypot((clickX - first.x) * effZoom, (clickY - first.y) * effZoom);

        // Check if clicking near first anchor point to close path
        if (curPen.points.length >= 3 && (screenDistToFirst <= 18 || penHoverMode === 'close')) {
          handleClosePenPath();
          return;
        }

        // Prevent duplicate anchor right on top of starting anchor if points < 3
        if (screenDistToFirst < 8) {
          return;
        }

        // Check if clicking an existing anchor point to select/move or delete it
        const existingIdx = curPen.points.findIndex(
          (pt) => Math.hypot((clickX - pt.x) * effZoom, (clickY - pt.y) * effZoom) < 14
        );
        if (existingIdx !== -1) {
          if (e.altKey || penHoverMode === 'delete') {
            if (curPen.points.length > 2) {
              const nextPts = curPen.points.filter((_, i) => i !== existingIdx);
              const updated = { ...curPen, points: nextPts };
              setPenPath(updated);
              penPathRef.current = updated;
            }
            return;
          }
          penDragRef.current = {
            type: 'move-anchor',
            pointIndex: existingIdx,
            startX: clickX,
            startY: clickY,
            active: true,
          };
          return;
        }

        // Check if clicking near segment to insert node
        const segThresh = Math.max(12, 12 / effZoom);
        const segToInsert =
          hoveredSegment || findClosestSegment(curPen.points, clickX, clickY, false, segThresh);
        if (segToInsert) {
          const nextPoints = insertPointOnSegment(
            curPen.points,
            segToInsert.segmentIndex,
            segToInsert.t,
            segToInsert.projectedX,
            segToInsert.projectedY,
            false,
          );
          const updated = { ...curPen, points: nextPoints };
          setPenPath(updated);
          penPathRef.current = updated;
          return;
        }

        // Otherwise append new anchor point and initiate Bézier handle dragging
        const newPtId = `anchor-${Date.now()}-${curPen.points.length}`;
        const currentPoints = [...curPen.points, { id: newPtId, x: clickX, y: clickY, type: 'corner' }];
        const updated = {
          ...curPen,
          points: currentPoints,
          closed: false,
          startAnchorId: curPen.startAnchorId || currentPoints[0]?.id,
          startAnchor: curPen.startAnchor || { x: currentPoints[0].x, y: currentPoints[0].y, id: currentPoints[0].id },
        };
        setPenPath(updated);
        penPathRef.current = updated;
        penDragRef.current = {
          type: 'drag-bezier',
          pointIndex: currentPoints.length - 1,
          anchorX: clickX,
          anchorY: clickY,
          active: true,
        };
        return;
      }

      // Case 2: A vector shape layer is selected in editing mode
      const curShapeLayer = layersRef.current.find((l) => l.id === (selectedLayerId || selectedLayer?.id)) || selectedLayer;
      if (curShapeLayer && curShapeLayer.type === 'shape') {
        const shapePoints = curShapeLayer.points ? [...curShapeLayer.points] : convertShapeLayerToVectorPoints(curShapeLayer);
        const ox = curShapeLayer.x || 0;
        const oy = curShapeLayer.y || 0;
        const localX = clickX - ox;
        const localY = clickY - oy;

        // Check if clicking near anchor point
        const nodeIdx = shapePoints.findIndex((pt) => Math.hypot(localX - pt.x, localY - pt.y) < 14);
        if (nodeIdx >= 0) {
          if (
            activeTool !== 'add-anchor-point' &&
            (e.altKey || penHoverMode === 'delete' || activeTool === 'delete-anchor-point')
          ) {
            handleDeleteVectorNode(nodeIdx);
            return;
          }
          setSelectedVectorNodeIndex(nodeIdx);
          penDragRef.current = {
            type: 'move-vector-node',
            pointIndex: nodeIdx,
            startX: clickX,
            startY: clickY,
            anchorOrigX: shapePoints[nodeIdx].x,
            anchorOrigY: shapePoints[nodeIdx].y,
            active: true,
          };
          return;
        }

        // Check if clicking near segment to add node
        let segToAdd = hoveredSegment;
        if (!segToAdd) {
          const docPoints = shapePoints.map((p) => ({
            x: ox + p.x,
            y: oy + p.y,
            cp1: p.cp1 ? { x: ox + p.cp1.x, y: oy + p.cp1.y } : undefined,
            cp2: p.cp2 ? { x: ox + p.cp2.x, y: oy + p.cp2.y } : undefined,
          }));
          segToAdd = findClosestSegment(docPoints, clickX, clickY, true, 20);
        }

        if (segToAdd) {
          const localProjX = segToAdd.projectedX - ox;
          const localProjY = segToAdd.projectedY - oy;
          const nextShapePoints = insertPointOnSegment(
            shapePoints,
            segToAdd.segmentIndex,
            segToAdd.t,
            localProjX,
            localProjY,
            true
          );
          const updated = normalizeShapeBoundsFromPoints(curShapeLayer, nextShapePoints, curShapeLayer.closed !== false);
          const nextLayers = layersRef.current.map((l) => (l.id === curShapeLayer.id ? updated : l));
          setLayers(nextLayers);
          layersRef.current = nextLayers;
          setSelectedVectorNodeIndex(segToAdd.insertIndex);
          setSelectedVectorNodeIndices([segToAdd.insertIndex]);
          setHoveredSegment(null);
          setPenHoverMode('move-anchor');
          pushHistory(null, nextLayers, 'Add Anchor Point');
          return;
        }

        // Clicked outside existing shape: clear node selection and start new pen path
        setSelectedVectorNodeIndex(null);
      }

      // Case 3: Start brand new pen / path-curve path
      const startAnchorId = `anchor-start-${Date.now()}`;
      const currentPoints = [{ id: startAnchorId, x: clickX, y: clickY, type: 'corner', isStartAnchor: true }];
      const newPath = {
        points: currentPoints,
        closed: false,
        startAnchorId,
        startAnchor: { x: clickX, y: clickY, id: startAnchorId },
      };
      setPenPath(newPath);
      penPathRef.current = newPath;
      const isFreehandTool = activeTool === 'freeform-pen' || activeTool === 'path-curve';
      penDragRef.current = {
        type: activeTool === 'freeform-pen' ? 'freehand-draw' : 'drag-bezier',
        canBecomeFreehand: isFreehandTool,
        freehandSamples: [{ x: clickX, y: clickY }],
        pointIndex: 0,
        anchorX: clickX,
        anchorY: clickY,
        active: true,
      };
      return;
    }

    // Patch tool
    if (activeTool === 'patch') {
      e.stopPropagation();
      const resolved = resolvePatchTargetLayer();
      if (resolved.error) {
        setError(resolved.error);
        setPatchStatusMsg(resolved.error);
        return;
      }
      setError('');

      const curSel = patchStateRef.current?.selection;
      const curOff = patchStateRef.current?.sourceOffset || { x: 0, y: 0 };
      let clickedInsideSelection = false;
      if (curSel?.points?.length >= 3) {
        const testX = clickX - curOff.x;
        const testY = clickY - curOff.y;
        // Point-in-polygon check (with fallback bounding box check)
        let inside = false;
        const vs = curSel.points;
        for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
          const xi = vs[i].x;
          const yi = vs[i].y;
          const xj = vs[j].x;
          const yj = vs[j].y;
          const intersect = yi > testY !== yj > testY && testX < ((xj - xi) * (testY - yi)) / (yj - yi) + xi;
          if (intersect) inside = !inside;
        }
        clickedInsideSelection = inside;
      }

      const attachPatchWindowListeners = () => {
        const handleGlobalPatchMove = (mEvt) => {
          if (!patchDrawRef.current?.active && !patchDragRef.current?.active) {
            window.removeEventListener('pointermove', handleGlobalPatchMove);
            window.removeEventListener('pointerup', handleGlobalPatchUp);
            window.removeEventListener('pointercancel', handleGlobalPatchUp);
            return;
          }
          stagePointerMoveRef.current?.(mEvt);
        };
        const handleGlobalPatchUp = (uEvt) => {
          window.removeEventListener('pointermove', handleGlobalPatchMove);
          window.removeEventListener('pointerup', handleGlobalPatchUp);
          window.removeEventListener('pointercancel', handleGlobalPatchUp);
          if (patchDrawRef.current?.active || patchDragRef.current?.active) {
            stagePointerUpRef.current?.(uEvt);
          }
        };
        window.addEventListener('pointermove', handleGlobalPatchMove);
        window.addEventListener('pointerup', handleGlobalPatchUp);
        window.addEventListener('pointercancel', handleGlobalPatchUp);
      };

      if (curSel && clickedInsideSelection) {
        const baseImg = new Image();
        baseImg.crossOrigin = 'anonymous';
        baseImg.src = resolved.dataUrl;
        patchDragRef.current = {
          startX: clickX,
          startY: clickY,
          baseOffset: { ...curOff },
          currentOffset: { ...curOff },
          layer: resolved.layer,
          baseImg,
          active: true,
        };
        setPatchStatusMsg('Previewing patch — release to apply');
        attachPatchWindowListeners();
      } else {
        setPatchPreviewUrl(null);
        setPatchState({ selection: null, sourceOffset: { x: 0, y: 0 }, isDragging: false });
        patchDrawRef.current = {
          points: [{ x: clickX, y: clickY }],
          active: true,
        };
        setPatchStatusMsg('Drawing selection...');
        attachPatchWindowListeners();
      }
      return;
    }

    // Freeform Crop drawing from any point on the canvas
    if (activeTool === 'crop') {
      e.stopPropagation();
      cropDrawRef.current = {
        startX: Math.max(0, Math.min(currentWidth, clickX)),
        startY: Math.max(0, Math.min(currentHeight, clickY)),
        active: true,
      };
      setCropBox({
        x: Math.max(0, Math.min(currentWidth, clickX)),
        y: Math.max(0, Math.min(currentHeight, clickY)),
        width: 0,
        height: 0,
      });
      return;
    }

    // Gradient Tool canvas drag
    if (activeTool === 'gradient') {
      e.stopPropagation();
      gradientDragRef.current = {
        startX: clickX,
        startY: clickY,
        currentX: clickX,
        currentY: clickY,
        active: true,
      };
      setGradientDragLine({
        startX: clickX,
        startY: clickY,
        currentX: clickX,
        currentY: clickY,
      });
      return;
    }

    if (TYPE_FAMILY_TOOLS.includes(activeTool)) {
      e.stopPropagation();

      // Check if clicking an existing text layer on canvas
      const hitTextLayer = [...layersRef.current].reverse().find((l) => {
        if (l.hidden || l.locked || l.type !== 'text') return false;
        const lx = l.x ?? 0;
        const ly = l.y ?? 0;
        const lw = l.width ?? 100;
        const lh = l.height ?? 30;
        return clickX >= lx && clickX <= lx + lw && clickY >= ly && clickY <= ly + lh;
      });

      if (hitTextLayer && activeTool !== 'text-mask-h') {
        if (activeTextDraftRef.current) {
          commitOrDiscardDraft();
        }
        if (editingTextLayerId && editingTextLayerId !== hitTextLayer.id) {
          finishEditingText(editingTextLayerId);
        }
        startEditingText(hitTextLayer.id, e);
        return;
      }

      if (editingTextLayerId) {
        finishEditingText(editingTextLayerId);
        return;
      }
      if (activeTextDraftRef.current) {
        commitOrDiscardDraft();
        return;
      }

      textDrawRef.current = {
        startX: clickX,
        startY: clickY,
        currentX: clickX,
        currentY: clickY,
        active: true,
        targetLayerId: selectedLayerIdRef.current,
      };
      return;
    }

    // Eyedropper Tool (I)
    if (activeTool === 'eyedropper') {
      e.stopPropagation();
      handleEyedropperSample(e, true);
      return;
    }

    // Spot Healing Brush (J)
    if (activeTool === 'spot-healing') {
      e.stopPropagation();
      handleSpotHealStart(e);
      return;
    }

    // Freehand Vector Pencil & Smooth Arc Tools (create independent editable vector stroke layers)
    if (PENCIL_FAMILY_TOOLS.includes(activeTool)) {
      if (penDragRef.current?.active || e.target?.closest?.('[data-testid="vector-path-overlay"]')) {
        return;
      }
      e.stopPropagation();
      try {
        if (e.pointerId !== undefined) e.currentTarget?.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      const initialPressure = pencilPressure && e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
      const startSamples = [{ x: clickX, y: clickY, pressure: initialPressure }];
      pencilDrawRef.current = {
        active: true,
        samples: startSamples,
        pointerId: e.pointerId,
      };
      setPencilLivePreview({
        d: `M ${clickX} ${clickY} L ${clickX + 0.5} ${clickY + 0.5}`,
      });
      return;
    }

    // Paint tools (Brush, Color Replacement)
    if (activeTool === 'brush') {
      e.stopPropagation();
      handlePaintStart(e);
      return;
    }

    // Eraser family & Smart Background Remover tools
    if (activeTool === 'eraser' || activeTool === 'background-eraser') {
      e.stopPropagation();
      handleEraseStart(e);
      return;
    }
    if (activeTool === 'magic-eraser') {
      e.stopPropagation();
      handleMagicEraseClick(e);
      return;
    }
    if (activeTool === 'fill') {
      e.stopPropagation();
      handlePaintBucketClick(e);
      return;
    }
    if (activeTool === 'smart-bg-remover') {
      e.stopPropagation();
      handleSmartBgCanvasClick(e);
      return;
    }

    // Select tool on canvas: Hit-test layers first before empty stage marquee
    if (activeTool === 'move' || !activeTool) {
      const hitLayers = findHitLayersAtPoint(
        clickX,
        clickY,
        layersRef.current,
        selectedLayerId,
        selectedLayerIds
      );

      let hitLayer = hitLayers[0] || null;
      // Optional Select-Through: Alt + Click cycles through overlapping layers at the same point
      if (hitLayers.length > 1 && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const curIdx = hitLayers.findIndex((l) => l.id === selectedLayerId);
        hitLayer = curIdx >= 0 ? hitLayers[(curIdx + 1) % hitLayers.length] : hitLayers[1];
      }

      if (hitLayer) {
        e.stopPropagation();
        const targetId = resolveSelectionTargetId(hitLayer.id, layersRef.current, selectionModeRef.current);
        handleLayerPointerDown(e, targetId, 'move');
        return;
      }

      e.stopPropagation();
      startCanvasMarquee(e, clickX, clickY);
    }
  };

  const startCanvasMarquee = (e, clickX, clickY) => {
    canvasMarqueeRef.current = {
      startX: clickX,
      startY: clickY,
      currentX: clickX,
      currentY: clickY,
      active: true,
      isShift: Boolean(e.shiftKey),
      isAlt: Boolean(e.altKey),
      isCtrl: Boolean(e.ctrlKey || e.metaKey),
      prevSelectedIds: e.shiftKey ? [...(selectedLayerIdsRef.current || [])] : [],
    };
    setCanvasMarquee({
      startX: clickX,
      startY: clickY,
      currentX: clickX,
      currentY: clickY,
      active: true,
    });

    const handleGlobalMarqueeMove = (mEvt) => {
      if (!canvasMarqueeRef.current?.active) {
        window.removeEventListener('pointermove', handleGlobalMarqueeMove);
        window.removeEventListener('mousemove', handleGlobalMarqueeMove);
        return;
      }
      stagePointerMoveRef.current?.(mEvt);
    };
    const handleGlobalMarqueeUp = (uEvt) => {
      window.removeEventListener('pointerup', handleGlobalMarqueeUp);
      window.removeEventListener('mouseup', handleGlobalMarqueeUp);
      window.removeEventListener('pointermove', handleGlobalMarqueeMove);
      window.removeEventListener('mousemove', handleGlobalMarqueeMove);
      if (canvasMarqueeRef.current?.active) {
        stagePointerUpRef.current?.(uEvt);
      }
    };
    window.addEventListener('pointermove', handleGlobalMarqueeMove);
    window.addEventListener('mousemove', handleGlobalMarqueeMove);
    window.addEventListener('pointerup', handleGlobalMarqueeUp, { once: true });
    window.addEventListener('mouseup', handleGlobalMarqueeUp, { once: true });
  };

  const handleStagePointerMove = (e) => {
    stagePointerMoveRef.current = handleStagePointerMove;
    if (isPanning) {
      handleMouseMoveViewport(e);
      return;
    }
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const curX = Math.round((e.clientX - rect.left) / effZoom);
    const curY = Math.round((e.clientY - rect.top) / effZoom);

    if (spotHealStrokeRef.current?.active) {
      handleSpotHealMove(e);
      return;
    }

    if (activeTool === 'spot-healing') {
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    }

    if (activeTool === 'eyedropper') {
      handleEyedropperSample(e, false);
    }

    if (pencilDrawRef.current?.active) {
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
      const samples = pencilDrawRef.current.samples;
      const last = samples[samples.length - 1];
      if (!last || Math.hypot(curX - last.x, curY - last.y) >= 2) {
        const ptPressure = pencilPressure && e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
        samples.push({ x: curX, y: curY, pressure: ptPressure });
        if (!pencilRafRef.current) {
          pencilRafRef.current = requestAnimationFrame(() => {
            pencilRafRef.current = null;
            if (!pencilDrawRef.current?.active) return;
            const isSmoothArc = activeTool === 'smooth-arc';
            const tol = isSmoothArc
              ? Math.max(4, (pencilSmoothing / 100) * 14)
              : Math.max(0.8, (pencilSmoothing / 100) * 8);
            const smooth = simplifyAndSmoothFreehandPoints(pencilDrawRef.current.samples, tol, isSmoothArc ? 0.32 : 0.28);
            const d = generateSvgPath(smooth, false);
            setPencilLivePreview({ d });
          });
        }
      }
      return;
    }

    if (paintStrokeRef.current?.active) {
      handlePaintMove(e);
      return;
    }

    if (eraserStrokeRef.current?.active) {
      handleEraseMove(e);
      return;
    }

    if (['brush', 'pencil', 'eraser', 'background-eraser'].includes(activeTool)) {
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    }

    // Gradient drag interaction on canvas
    if (gradientDragRef.current?.active) {
      const sX = gradientDragRef.current.startX;
      const sY = gradientDragRef.current.startY;
      gradientDragRef.current.currentX = curX;
      gradientDragRef.current.currentY = curY;
      setGradientDragLine({ startX: sX, startY: sY, currentX: curX, currentY: curY });

      const dx = curX - sX;
      const dy = curY - sY;
      let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      if (deg < 0) deg += 360;

      const nextGradState = {
        ...gradientToolStateRef.current,
        angle: deg,
      };
      setGradientToolState(nextGradState);
      gradientToolStateRef.current = nextGradState;
      return;
    }

    // Moving existing selection boundary
    if (selectionMoveRef.current?.active) {
      const dx = curX - selectionMoveRef.current.startX;
      const dy = curY - selectionMoveRef.current.startY;
      setActiveSelection((prev) =>
        prev
          ? {
            ...prev,
            x: Math.round(selectionMoveRef.current.origX + dx),
            y: Math.round(selectionMoveRef.current.origY + dy),
          }
          : null
      );
      return;
    }

    if (selectionDrawRef.current?.active) {
      if (selectionDrawRef.current.type === 'polygonal-lasso') {
        setPolyLassoPreview({
          points: selectionDrawRef.current.points,
          cursorX: curX,
          cursorY: curY,
        });
        return;
      }
      if (selectionDrawRef.current.type === 'magnetic-lasso') {
        const snapped = magneticEdgeMapRef.current
          ? snapToNearestEdge(magneticEdgeMapRef.current, curX, curY, magneticWidth, magneticContrast)
          : { x: curX, y: curY };
        const pts = selectionDrawRef.current.points;
        const last = pts[pts.length - 1];
        const minStep = Math.max(4, Math.round(120 / Math.max(10, magneticFrequency)));
        if (last && Math.hypot(snapped.x - last.x, snapped.y - last.y) >= minStep) {
          pts.push({ x: snapped.x, y: snapped.y });
        }
        setPolyLassoPreview({
          points: [...pts],
          cursorX: snapped.x,
          cursorY: snapped.y,
        });
        return;
      }
      if (selectionDrawRef.current.type === 'lasso') {
        selectionDrawRef.current.points.push({ x: curX, y: curY });
        const draftLasso = {
          type: 'lasso',
          points: [...selectionDrawRef.current.points],
          x: Math.min(...selectionDrawRef.current.points.map((p) => p.x)),
          y: Math.min(...selectionDrawRef.current.points.map((p) => p.y)),
          width: Math.max(...selectionDrawRef.current.points.map((p) => p.x)) - Math.min(...selectionDrawRef.current.points.map((p) => p.x)),
          height: Math.max(...selectionDrawRef.current.points.map((p) => p.y)) - Math.min(...selectionDrawRef.current.points.map((p) => p.y)),
          feather: selectionFeather,
        };
        selectionDrawRef.current.finalSelection = draftLasso;
        selectionOverlayRef.current?.updatePreview(
          draftLasso,
          selectionDrawRef.current.opMode || 'replace',
          selectionDrawRef.current.prevSelection
        );
      } else {
        selectionDrawRef.current.currentX = curX;
        selectionDrawRef.current.currentY = curY;
        const sX = selectionDrawRef.current.startX;
        const sY = selectionDrawRef.current.startY;

        let rawW = Math.abs(curX - sX);
        let rawH = Math.abs(curY - sY);

        const shouldConstrainSquare =
          (e.shiftKey && selectionDrawRef.current.opMode === 'replace') ||
          (selectionDrawRef.current.type === 'marquee-rect' && marqueeStyle === 'fixed-ratio');
        if (shouldConstrainSquare) {
          const ratio = marqueeStyle === 'fixed-ratio' && marqueeFixedH > 0 ? marqueeFixedW / marqueeFixedH : 1;
          if (rawW / Math.max(1, rawH) > ratio) rawH = Math.round(rawW / ratio);
          else rawW = Math.round(rawH * ratio);
        }

        let minX, minY, w, h;
        if (e.altKey && selectionDrawRef.current.opMode === 'replace') {
          minX = sX - rawW;
          minY = sY - rawH;
          w = rawW * 2;
          h = rawH * 2;
        } else {
          minX = curX >= sX ? sX : sX - rawW;
          minY = curY >= sY ? sY : sY - rawH;
          w = rawW;
          h = rawH;
        }

        const draftShapeSel = {
          type: selectionDrawRef.current.type === 'marquee-ellipse' ? 'ellipse' : 'rect',
          x: Math.round(minX),
          y: Math.round(minY),
          width: Math.round(w),
          height: Math.round(h),
          feather: selectionFeather,
        };
        selectionDrawRef.current.finalSelection = draftShapeSel;
        selectionOverlayRef.current?.updatePreview(
          draftShapeSel,
          selectionDrawRef.current.opMode || 'replace',
          selectionDrawRef.current.prevSelection
        );
      }
      return;
    }

    // Pen tool & Smooth Arc Bézier handle drag / anchor point move
    if (!isCropTool && (VECTOR_PATH_TOOLS.includes(activeTool) || PENCIL_FAMILY_TOOLS.includes(activeTool) || penDragRef.current?.active)) {
      setPenCursorPos({ x: curX, y: curY });

      if (penDragRef.current?.active) {
        const idx = penDragRef.current.pointIndex;
        if (
          penDragRef.current.type === 'freehand-draw' ||
          (penDragRef.current.type === 'drag-bezier' &&
            penDragRef.current.canBecomeFreehand &&
            penDragRef.current.pointIndex === 0 &&
            (penPathRef.current?.points?.length || 0) === 1 &&
            Math.hypot(curX - penDragRef.current.anchorX, curY - penDragRef.current.anchorY) >= 12)
        ) {
          penDragRef.current.type = 'freehand-draw';
          const samples = penDragRef.current.freehandSamples || [];
          const lastSample = samples[samples.length - 1];
          if (!lastSample || Math.hypot(curX - lastSample.x, curY - lastSample.y) >= 4) {
            samples.push({ x: curX, y: curY });
            penDragRef.current.freehandSamples = samples;
            setPenPath((prev) =>
              prev
                ? {
                  ...prev,
                  points: samples.map((pt, i) => ({ id: `fh-${i}`, x: pt.x, y: pt.y, type: 'corner' })),
                }
                : prev
            );
          }
        } else if (penDragRef.current.type === 'drag-bezier') {
          const dx = curX - penDragRef.current.anchorX;
          const dy = curY - penDragRef.current.anchorY;
          setPenPath((prev) => {
            if (!prev?.points || !prev.points[idx]) return prev;
            const nextPoints = [...prev.points];
            nextPoints[idx] = {
              ...nextPoints[idx],
              type: 'smooth',
              cp1: { x: Math.round(nextPoints[idx].x - dx), y: Math.round(nextPoints[idx].y - dy) },
              cp2: { x: Math.round(nextPoints[idx].x + dx), y: Math.round(nextPoints[idx].y + dy) },
            };
            return { ...prev, points: nextPoints };
          });
        } else if (penDragRef.current.type === 'move-anchor') {
          setPenPath((prev) => {
            if (!prev?.points || !prev.points[idx]) return prev;
            const nextPoints = [...prev.points];
            const old = nextPoints[idx];
            const dx = curX - old.x;
            const dy = curY - old.y;
            nextPoints[idx] = {
              ...old,
              x: curX,
              y: curY,
              cp1: old.cp1 ? { x: old.cp1.x + dx, y: old.cp1.y + dy } : undefined,
              cp2: old.cp2 ? { x: old.cp2.x + dx, y: old.cp2.y + dy } : undefined,
            };
            return { ...prev, points: nextPoints };
          });
        } else if (penDragRef.current.type === 'move-vector-node') {
          if (selectedLayer && selectedLayer.type === 'shape') {
            const ox = selectedLayer.x || 0;
            const oy = selectedLayer.y || 0;
            const basePts = selectedLayer.points || convertShapeLayerToVectorPoints(selectedLayer);
            const currentPoints = [...basePts];
            const old = currentPoints[idx];
            if (old) {
              const newLocalX = curX - ox;
              const newLocalY = curY - oy;
              const dLocalX = newLocalX - old.x;
              const dLocalY = newLocalY - old.y;
              const moveIndices =
                penDragRef.current.selectedIndices && penDragRef.current.selectedIndices.length > 1 && penDragRef.current.selectedIndices.includes(idx)
                  ? penDragRef.current.selectedIndices
                  : [idx];

              moveIndices.forEach((mIdx) => {
                const target = currentPoints[mIdx];
                if (!target) return;
                currentPoints[mIdx] = {
                  ...target,
                  x: Math.round(target.x + dLocalX),
                  y: Math.round(target.y + dLocalY),
                  cp1: target.cp1 ? { x: Math.round(target.cp1.x + dLocalX), y: Math.round(target.cp1.y + dLocalY) } : undefined,
                  cp2: target.cp2 ? { x: Math.round(target.cp2.x + dLocalX), y: Math.round(target.cp2.y + dLocalY) } : undefined,
                };
              });
              const updated = normalizeShapeBoundsFromPoints(selectedLayer, currentPoints, selectedLayer.closed !== false);
              setLayers((prev) => prev.map((l) => (l.id === selectedLayer.id ? updated : l)));
              layersRef.current = layersRef.current.map((l) => (l.id === selectedLayer.id ? updated : l));
            }
          }
        } else if (penDragRef.current.type === 'convert-drag') {
          if (selectedLayer && selectedLayer.type === 'shape') {
            const ox = selectedLayer.x || 0;
            const oy = selectedLayer.y || 0;
            const basePts = selectedLayer.points || convertShapeLayerToVectorPoints(selectedLayer);
            const currentPoints = [...basePts];
            const pt = currentPoints[idx];
            if (pt) {
              const dragDist = Math.hypot((curX - penDragRef.current.anchorX) * (zoomRef.current || 1), (curY - penDragRef.current.anchorY) * (zoomRef.current || 1));
              if (dragDist > 3 || penDragRef.current.hasDragged) {
                penDragRef.current.hasDragged = true;
                const localHx = Math.round(curX - ox);
                const localHy = Math.round(curY - oy);
                currentPoints[idx] = {
                  ...pt,
                  type: 'smooth',
                  cp2: { x: localHx, y: localHy },
                  cp1: { x: Math.round(2 * pt.x - localHx), y: Math.round(2 * pt.y - localHy) },
                };
                const updated = normalizeShapeBoundsFromPoints(selectedLayer, currentPoints, selectedLayer.closed !== false);
                setLayers((prev) => prev.map((l) => (l.id === selectedLayer.id ? updated : l)));
                layersRef.current = layersRef.current.map((l) => (l.id === selectedLayer.id ? updated : l));
              }
            }
          }
        } else if (penDragRef.current.type === 'drag-handle') {
          if (selectedLayer && selectedLayer.type === 'shape') {
            const ox = selectedLayer.x || 0;
            const oy = selectedLayer.y || 0;
            const handleName = penDragRef.current.handleName;
            const basePts = selectedLayer.points || convertShapeLayerToVectorPoints(selectedLayer);
            const currentPoints = [...basePts];
            const pt = currentPoints[idx];
            if (pt) {
              const newHx = curX - ox;
              const newHy = curY - oy;
              const breakSym = Boolean(penDragRef.current.breakSymmetry || pt.handlesBroken);
              const updatedPt = {
                ...pt,
                type: breakSym ? 'corner' : pt.type,
                [handleName]: { x: Math.round(newHx), y: Math.round(newHy) },
              };
              if (!breakSym && (pt.type === 'smooth' || pt.type === 'symmetric')) {
                const opp = handleName === 'cp1' ? 'cp2' : 'cp1';
                const dx = newHx - pt.x;
                const dy = newHy - pt.y;
                const dist = Math.hypot(dx, dy) || 1;
                const oppDist = pt.type === 'symmetric'
                  ? dist
                  : (pt[opp] ? Math.hypot(pt[opp].x - pt.x, pt[opp].y - pt.y) : dist);
                updatedPt[opp] = {
                  x: Math.round(pt.x - (dx / dist) * oppDist),
                  y: Math.round(pt.y - (dy / dist) * oppDist),
                };
              }
              currentPoints[idx] = updatedPt;
              const updated = normalizeShapeBoundsFromPoints(selectedLayer, currentPoints, selectedLayer.closed !== false);
              setLayers((prev) => prev.map((l) => (l.id === selectedLayer.id ? updated : l)));
              layersRef.current = layersRef.current.map((l) => (l.id === selectedLayer.id ? updated : l));
            }
          }
        } else if (penDragRef.current.type === 'move-shape-body') {
          if (selectedLayer && selectedLayer.type === 'shape') {
            const dx = curX - penDragRef.current.startX;
            const dy = curY - penDragRef.current.startY;
            const updated = {
              ...selectedLayer,
              x: Math.round(penDragRef.current.origShapeX + dx),
              y: Math.round(penDragRef.current.origShapeY + dy),
            };
            setLayers((prev) => prev.map((l) => (l.id === selectedLayer.id ? updated : l)));
            layersRef.current = layersRef.current.map((l) => (l.id === selectedLayer.id ? updated : l));
          }
        }
        return;
      }

      // Dynamic hover detection when NOT dragging:
      // Case A: Hovering while drawing unclosed penPath
      const curPen = penPathRef.current || penPath;
      if (curPen?.points?.length) {
        const effZoom = zoom && zoom > 0 ? zoom : 1;
        const first = curPen.startAnchor || curPen.points[0];

        // Closing-ready state: pointer is near the starting anchor
        if (curPen.points.length >= 3 && !curPen.closed && first) {
          const screenDist = Math.hypot((curX - first.x) * effZoom, (curY - first.y) * effZoom);
          if (screenDist <= 18) {
            setPenHoverMode('close');
            setHoveredSegment(null);
            return;
          }
        }

        const nearPt = curPen.points.some(
          (pt, i) => (i !== 0 || curPen.points.length < 3) && Math.hypot((curX - pt.x) * effZoom, (curY - pt.y) * effZoom) < 14
        );
        if (activeTool === 'delete-anchor-point' && nearPt) {
          setPenHoverMode('delete');
          setHoveredSegment(null);
          return;
        }

        if (activeTool === 'add-anchor-point') {
          if (nearPt) {
            setPenHoverMode('move-anchor');
            setHoveredSegment(null);
            return;
          }
          const segThresh = Math.max(12, 12 / effZoom);
          const closestSeg = findClosestSegment(curPen.points, curX, curY, false, segThresh);
          if (closestSeg) {
            setPenHoverMode('add');
            setHoveredSegment(closestSeg);
            return;
          }
          setPenHoverMode('add');
          setHoveredSegment(null);
          return;
        }

        setHoveredSegment(null);
        setPenHoverMode('pen');
        return;
      }

      // Case B: Hovering while editing existing vector shape layer
      if (selectedLayer && selectedLayer.type === 'shape') {
        const shapePoints = selectedLayer.points || convertShapeLayerToVectorPoints(selectedLayer);
        const ox = selectedLayer.x || 0;
        const oy = selectedLayer.y || 0;
        const docPoints = shapePoints.map((p) => ({
          x: ox + p.x,
          y: oy + p.y,
          cp1: p.cp1 ? { x: ox + p.cp1.x, y: oy + p.cp1.y } : undefined,
          cp2: p.cp2 ? { x: ox + p.cp2.x, y: oy + p.cp2.y } : undefined,
        }));
        const hitThresh = Math.max(14, 14 / effZoom);
        const nearPt = docPoints.some((pt) => Math.hypot(curX - pt.x, curY - pt.y) < hitThresh);
        const segThresh = Math.max(16, 16 / effZoom);
        const closestSeg = findClosestSegment(docPoints, curX, curY, true, segThresh);

        if (activeTool === 'convert-point') {
          setHoveredSegment(null);
          setPenHoverMode('convert-point');
          return;
        }
        if (activeTool === 'direct-selection') {
          setHoveredSegment(null);
          setPenHoverMode('direct-selection');
          return;
        }
        if (activeTool === 'add-anchor-point') {
          if (nearPt) {
            setPenHoverMode('move-anchor');
            setHoveredSegment(null);
          } else {
            setPenHoverMode('add');
            setHoveredSegment(closestSeg || null);
          }
          return;
        }
        if (activeTool === 'delete-anchor-point') {
          setHoveredSegment(null);
          setPenHoverMode('delete');
          return;
        }

        if (nearPt) {
          setPenHoverMode('delete');
          setHoveredSegment(null);
          return;
        }
        if (closestSeg) {
          setPenHoverMode('add');
          setHoveredSegment(closestSeg);
          return;
        }
        setHoveredSegment(null);
        setPenHoverMode('pen');
        return;
      }

      setHoveredSegment(null);
      setPenHoverMode(activeTool === 'add-anchor-point' ? 'add' : activeTool === 'delete-anchor-point' ? 'delete' : 'pen');
    }

    // Freeform Crop drawing move
    if (cropDrawRef.current?.active) {
      const sX = cropDrawRef.current.startX;
      const sY = cropDrawRef.current.startY;
      const cX = Math.max(0, Math.min(currentWidth, curX));
      const cY = Math.max(0, Math.min(currentHeight, curY));

      let newX = Math.min(sX, cX);
      let newY = Math.min(sY, cY);
      let newW = Math.abs(cX - sX);
      let newH = Math.abs(cY - sY);

      let targetRatio = null;
      if (cropPreset === 'custom') {
        targetRatio = Math.max(1, customRatioW) / Math.max(1, customRatioH);
      } else if (cropPreset !== 'free') {
        const preset = CROP_PRESETS.find((p) => p.id === cropPreset);
        if (preset?.ratio) targetRatio = preset.ratio;
      }

      if (targetRatio && newW > 0) {
        newH = Math.round(newW / targetRatio);
        if (newY + newH > currentHeight) {
          newH = currentHeight - newY;
          newW = Math.round(newH * targetRatio);
        }
      }

      setCropBox({
        x: Math.max(0, Math.min(currentWidth - 1, newX)),
        y: Math.max(0, Math.min(currentHeight - 1, newY)),
        width: Math.max(1, newW),
        height: Math.max(1, newH),
      });
      return;
    }

    // Text Tool drag move (showing live paragraph frame box)
    if (textDrawRef.current?.active) {
      textDrawRef.current.currentX = curX;
      textDrawRef.current.currentY = curY;
      setTextDragBox({
        x: Math.min(textDrawRef.current.startX, curX),
        y: Math.min(textDrawRef.current.startY, curY),
        width: Math.abs(curX - textDrawRef.current.startX),
        height: Math.abs(curY - textDrawRef.current.startY),
      });
      return;
    }

    if (canvasMarqueeRef.current?.active) {
      canvasMarqueeRef.current.currentX = curX;
      canvasMarqueeRef.current.currentY = curY;
      setCanvasMarquee({
        startX: canvasMarqueeRef.current.startX,
        startY: canvasMarqueeRef.current.startY,
        currentX: curX,
        currentY: curY,
        active: true,
      });
      return;
    }

    if (patchDrawRef.current?.active) {
      patchDrawRef.current.points.push({ x: curX, y: curY });
      const pts = patchDrawRef.current.points;
      const minX = Math.min(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxX = Math.max(...pts.map((p) => p.x));
      const maxY = Math.max(...pts.map((p) => p.y));
      setPatchState({
        selection: {
          type: 'lasso',
          points: [...pts],
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY,
        },
        sourceOffset: { x: 0, y: 0 },
        isDragging: false,
      });
      return;
    }

    if (patchDragRef.current?.active) {
      const dx = curX - patchDragRef.current.startX;
      const dy = curY - patchDragRef.current.startY;
      const nextOffset = {
        x: (patchDragRef.current.baseOffset?.x || 0) + dx,
        y: (patchDragRef.current.baseOffset?.y || 0) + dy,
      };
      patchDragRef.current.currentOffset = nextOffset;
      setPatchState((prev) => ({
        ...prev,
        sourceOffset: nextOffset,
        isDragging: true,
      }));

      // Live pixel preview while dragging
      const dragInfo = patchDragRef.current;
      const curSel = patchStateRef.current?.selection;
      if (dragInfo.baseImg?.complete && curSel?.points?.length >= 3 && !patchRafRef.current) {
        patchRafRef.current = requestAnimationFrame(() => {
          patchRafRef.current = null;
          if (!patchDragRef.current?.active) return;
          const img = dragInfo.baseImg;
          const layer = dragInfo.layer;
          const lw = Math.max(1, Math.round(layer.width || img.naturalWidth || currentWidth || 800));
          const lh = Math.max(1, Math.round(layer.height || img.naturalHeight || currentHeight || 600));
          const lx = layer.x || 0;
          const ly = layer.y || 0;
          const off = dragInfo.currentOffset || nextOffset;

          const c = document.createElement('canvas');
          c.width = lw;
          c.height = lh;
          const ctx = c.getContext('2d');
          const tShiftX = patchMode === 'destination' ? off.x : 0;
          const tShiftY = patchMode === 'destination' ? off.y : 0;
          const sShiftX = patchMode === 'destination' ? -off.x : off.x;
          const sShiftY = patchMode === 'destination' ? -off.y : off.y;

          ctx.save();
          ctx.beginPath();
          curSel.points.forEach((p, idx) => {
            const px = p.x - lx + tShiftX;
            const py = p.y - ly + tShiftY;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, -sShiftX, -sShiftY, lw, lh);
          ctx.restore();
          setPatchPreviewUrl({
            url: c.toDataURL('image/png'),
            x: lx,
            y: ly,
            width: lw,
            height: lh,
          });
        });
      }
    }
  };

  const handleStagePointerUp = (e) => {
    stagePointerUpRef.current = handleStagePointerUp;
    if (isPanning) {
      handleMouseUpViewport(e);
      return;
    }
    if (gradientDragRef.current?.active) {
      const { startX, startY, currentX, currentY } = gradientDragRef.current;
      gradientDragRef.current.active = false;
      gradientDragRef.current = null;
      setGradientDragLine(null);

      if (Math.hypot((currentX ?? startX) - startX, (currentY ?? startY) - startY) < 2) {
        return;
      }

      const curLayers = layersRef.current || [];
      const selLayer = curLayers.find((l) => l.id === selectedLayerIdRef.current) || null;
      if (!selLayer) {
        setError('Please select an editable layer.');
        return;
      }
      if (selLayer.locked && selLayer.id !== 'background' && !selLayer.isBackground) {
        setError('Selected layer is locked. Unlock it to edit.');
        return;
      }
      if (selLayer.hidden) {
        setError('Selected layer is hidden. Show it to edit.');
        return;
      }
      if (selLayer.type === 'group' || selLayer.isGroup) {
        setError('Select an editable child layer inside the group.');
        return;
      }
      if (selLayer.type === 'shape') {
        setError('Select a raster layer (vector shapes are preserved).');
        return;
      }
      if (selLayer.type === 'text') {
        setError('Select a raster layer to apply a gradient.');
        return;
      }

      const layerX = Math.round(selLayer.x || 0);
      const layerY = Math.round(selLayer.y || 0);
      const layerW = Math.max(1, Math.round(selLayer.width || currentWidth));
      const layerH = Math.max(1, Math.round(selLayer.height || currentHeight));

      const selMask = activeSelection ? selectionToMask(activeSelection, currentWidth, currentHeight) : null;
      let localSelMask = null;
      if (selMask) {
        localSelMask = new Uint8Array(layerW * layerH);
        for (let ly = 0; ly < layerH; ly++) {
          const dy = ly + layerY;
          if (dy < 0 || dy >= currentHeight) continue;
          const dRow = dy * currentWidth;
          const lRow = ly * layerW;
          for (let lx = 0; lx < layerW; lx++) {
            const dx = lx + layerX;
            if (dx >= 0 && dx < currentWidth) {
              localSelMask[lRow + lx] = selMask[dRow + dx];
            }
          }
        }
      }

      const gradCanvas = renderGradientToCanvas(
        layerW,
        layerH,
        startX - layerX,
        startY - layerY,
        (currentX ?? startX) - layerX,
        (currentY ?? startY) - layerY,
        gradientToolStateRef.current,
        foregroundColor,
        backgroundColor,
        localSelMask
      );

      const compCanvas = document.createElement('canvas');
      compCanvas.width = layerW;
      compCanvas.height = layerH;
      const cCtx = compCanvas.getContext('2d');
      const finalizeComposite = () => {
        cCtx.drawImage(gradCanvas, 0, 0);
        const nextDataUrl = compCanvas.toDataURL('image/png');
        const updated = {
          ...selLayer,
          type: selLayer.type === 'blank' ? 'image' : selLayer.type,
          dataUrl: nextDataUrl,
        };
        const nextLayers = curLayers.map((l) => (l.id === selLayer.id ? updated : l));
        if (selLayer.id === 'background') {
          setCurrentDataUrl(nextDataUrl);
        }
        setLayers(nextLayers);
        layersRef.current = nextLayers;
        pushHistory(null, nextLayers, 'Gradient Fill');
      };

      if (selLayer.id === 'background' && !selLayer.dataUrl) {
        cCtx.fillStyle = selLayer.color || '#ffffff';
        cCtx.fillRect(0, 0, layerW, layerH);
        finalizeComposite();
      } else if (selLayer.dataUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          cCtx.drawImage(img, 0, 0, layerW, layerH);
          finalizeComposite();
        };
        img.onerror = finalizeComposite;
        img.src = selLayer.dataUrl;
      } else {
        finalizeComposite();
      }
      return;
    }

    if (pencilDrawRef.current?.active) {
      const drawState = pencilDrawRef.current;
      pencilDrawRef.current = null;
      if (pencilRafRef.current) {
        cancelAnimationFrame(pencilRafRef.current);
        pencilRafRef.current = null;
      }
      setPencilLivePreview(null);
      try {
        if (e?.pointerId !== undefined) e.currentTarget?.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      if (e?.type === 'pointercancel') return;

      const rawSamples = drawState.samples || [];
      if (rawSamples.length === 0) return;

      const isSmoothArc = activeTool === 'smooth-arc';
      const tol = isSmoothArc
        ? Math.max(4, (pencilSmoothing / 100) * 14)
        : Math.max(0.8, (pencilSmoothing / 100) * 8);
      let docPoints = simplifyAndSmoothFreehandPoints(rawSamples, tol, isSmoothArc ? 0.32 : 0.28);
      if (docPoints.length === 1) {
        docPoints = [
          docPoints[0],
          { ...docPoints[0], id: `${docPoints[0].id}-end`, x: docPoints[0].x + 1, y: docPoints[0].y + 1 },
        ];
      }

      const minX = Math.min(...docPoints.map((pt) => pt.x));
      const minY = Math.min(...docPoints.map((pt) => pt.y));
      const maxX = Math.max(...docPoints.map((pt) => pt.x));
      const maxY = Math.max(...docPoints.map((pt) => pt.y));
      const w = Math.max(2, maxX - minX);
      const h = Math.max(2, maxY - minY);

      const localPoints = docPoints.map((pt) => ({
        ...pt,
        x: pt.x - minX,
        y: pt.y - minY,
        cp1: pt.cp1 ? { x: pt.cp1.x - minX, y: pt.cp1.y - minY } : undefined,
        cp2: pt.cp2 ? { x: pt.cp2.x - minX, y: pt.cp2.y - minY } : undefined,
      }));
      const pathData = generateSvgPath(localPoints, false);

      const avgPressure = pencilPressure
        ? rawSamples.reduce((acc, s) => acc + (s.pressure ?? 1), 0) / rawSamples.length
        : 1;
      const effectiveStrokeW = Math.max(
        0.5,
        Math.round((Number(pencilSize) || 2) * (avgPressure < 0.99 ? Math.max(0.3, avgPressure) : 1) * 2) / 2
      );

      const curLayers = layersRef.current || [];
      const newId = createUniqueLayerId('shape', curLayers);
      const layerBaseName =
        activeTool === 'smooth-arc'
          ? 'Smooth Arc'
          : activeTool === 'pencil-dotted-line' || pencilStrokeType === 'dotted'
            ? 'Dotted Curve'
            : activeTool === 'pencil-dashed-line' || pencilStrokeType === 'dashed'
              ? 'Dashed Line'
              : 'Pencil Stroke';
      const resolvedStrokeType =
        activeTool === 'pencil-solid-line'
          ? 'solid'
          : activeTool === 'pencil-dotted-line'
            ? 'dotted'
            : activeTool === 'pencil-dashed-line'
              ? 'dashed'
              : pencilStrokeType || 'solid';
      const newStrokeLayer = {
        id: newId,
        name: generateNextLayerName(layerBaseName, curLayers),
        type: 'shape',
        shapeType: 'custom-path',
        pathData,
        pathWidth: w,
        pathHeight: h,
        points: localPoints,
        closed: false,
        x: minX,
        y: minY,
        width: w,
        height: h,
        fillColor: 'transparent',
        strokeColor: pencilColor || '#000000',
        strokeWidth: effectiveStrokeW,
        strokeOpacity: pencilOpacity ?? 100,
        strokeType: resolvedStrokeType,
        strokeDashLength: pencilDashConfig.strokeDashLength,
        strokeGapLength: pencilDashConfig.strokeGapLength,
        strokeCustomDash: pencilDashConfig.strokeCustomDash,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        opacity: 100,
        blendMode: 'normal',
        locked: false,
        hidden: false,
      };

      const nextLayers = [...curLayers, newStrokeLayer];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newId], newId, nextLayers);
      setSelectedVectorNodeIndex(localPoints.length >= 3 ? 1 : 0);
      pushHistory(null, nextLayers, 'Pencil Stroke');
      return;
    }

    if (selectionMoveRef.current?.active) {
      selectionMoveRef.current.active = false;
      selectionMoveRef.current = null;
    }

    if (penDragRef.current?.active) {
      const dragType = penDragRef.current.type;
      const dragIdx = penDragRef.current.pointIndex;
      const hasDragged = penDragRef.current.hasDragged;
      const freehandSamples = penDragRef.current.freehandSamples;
      penDragRef.current.active = false;
      penDragRef.current = null;
      if (dragType === 'freehand-draw') {
        if (Array.isArray(freehandSamples) && freehandSamples.length >= 3) {
          const smoothPts = simplifyAndSmoothFreehandPoints(freehandSamples, 5, 0.28);
          handleClosePenPathRef.current?.(smoothPts, false);
        } else {
          setPenPath(null);
          penPathRef.current = null;
        }
        return;
      }
      if (dragType === 'convert-drag') {
        if (!hasDragged) {
          const curShape = selectedLayerRef.current?.type === 'shape' ? selectedLayerRef.current : null;
          if (curShape) {
            const basePts = curShape.points || convertShapeLayerToVectorPoints(curShape);
            const nextPts = basePts.map((p, i) => {
              if (i !== dragIdx) return p;
              const { cp1: _c1, cp2: _c2, ...rest } = p;
              return { ...rest, type: 'corner' };
            });
            const pathData = generateSvgPath(nextPts, curShape.closed !== false);
            const updated = { ...curShape, points: nextPts, pathData };
            const nextLayers = (layersRef.current || []).map((l) => (l.id === curShape.id ? updated : l));
            setLayers(nextLayers);
            layersRef.current = nextLayers;
            pushHistory(null, nextLayers, 'Convert Anchor to Corner');
          }
        } else {
          pushHistory(null, layersRef.current, 'Convert Anchor to Smooth Curve');
        }
      } else if (dragType === 'move-vector-node' || dragType === 'drag-handle') {
        pushHistory(null, layersRef.current, 'Edit Vector Shape');
      } else if (dragType === 'move-shape-body') {
        pushHistory(null, layersRef.current, 'Move Vector Shape');
      }
      return;
    }

    if (selectionDrawRef.current?.active) {
      const drawState = selectionDrawRef.current;
      // Polygonal & Magnetic Lasso remain active across clicks until closed
      if (drawState.type === 'polygonal-lasso' || drawState.type === 'magnetic-lasso') {
        return;
      }
      try {
        if (e?.pointerId !== undefined) {
          e.currentTarget?.releasePointerCapture?.(e.pointerId);
        }
      } catch {
        // ignore pointer release error
      }
      selectionDrawRef.current = null;
      selectionOverlayRef.current?.clearPreview();
      if (e?.type === 'pointercancel') {
        setActiveSelection(drawState.prevSelection || null);
        return;
      }
      const finalSel = drawState.finalSelection;
      if (drawState.type === 'object-selection' && finalSel && finalSel.width >= 4 && finalSel.height >= 4) {
        buildCompositeSelectionCanvas().then((comp) => {
          const ctx = comp.getContext('2d');
          const objSel = objectSelectInRect(ctx, finalSel.x, finalSel.y, finalSel.width, finalSel.height, comp.width, comp.height);
          if (objSel) {
            setActiveSelection(combineSelections(drawState.prevSelection, objSel, drawState.opMode || 'replace', currentWidth, currentHeight));
          }
        });
        return;
      }
      if (finalSel && (finalSel.width >= 2 || finalSel.height >= 2 || finalSel.points?.length >= 3)) {
        setActiveSelection(combineSelections(drawState.prevSelection, finalSel, drawState.opMode || 'replace', currentWidth, currentHeight));
      } else if ((drawState.opMode || 'replace') === 'replace' && drawState.prevSelection) {
        const prevB = getSelectionBounds(drawState.prevSelection, currentWidth, currentHeight) || drawState.prevSelection;
        const tappedInside =
          drawState.startX >= prevB.x &&
          drawState.startX <= prevB.x + prevB.width &&
          drawState.startY >= prevB.y &&
          drawState.startY <= prevB.y + prevB.height;
        if (tappedInside) {
          setActiveSelection(drawState.prevSelection);
        } else {
          setActiveSelection(null);
          setShowStandalonePaste(false);
        }
      } else {
        setActiveSelection(drawState.prevSelection || null);
      }
      return;
    }

    if (cropDrawRef.current?.active) {
      cropDrawRef.current.active = false;
      cropDrawRef.current = null;
      setCropBox((prev) => {
        if (prev.width < 10 || prev.height < 10) {
          return {
            x: 0,
            y: 0,
            width: currentWidth,
            height: currentHeight,
          };
        }
        return prev;
      });
      return;
    }

    if (textDrawRef.current?.active) {
      const { startX, startY, currentX, currentY, targetLayerId: preTypeTargetId } = textDrawRef.current;
      textDrawRef.current = null;
      setTextDragBox(null);

      const dragDist = Math.hypot(currentX - startX, currentY - startY);
      const isParagraph = dragDist > 20;

      const minX = Math.min(startX, currentX);
      const minY = Math.min(startY, currentY);
      const w = Math.max(20, Math.abs(currentX - startX));
      const h = Math.max(20, Math.abs(currentY - startY));

      const isVerticalTool = activeTool === 'text-vertical';
      const isMaskTool = activeTool === 'text-mask-h';
      const activeFont = textSettings.fontFamily || DEFAULT_TEXT_STYLE.fontFamily;
      const defaultFontSize = isParagraph && !isVerticalTool ? 16 : DEFAULT_TEXT_STYLE.fontSize;
      const initialPointDims = !isParagraph && !isVerticalTool
        ? calculateTextDimensions('M', {
          fontSize: defaultFontSize,
          fontFamily: activeFont,
          fontWeight: 'bold',
          fontStyle: DEFAULT_TEXT_STYLE.fontStyle,
          letterSpacing: DEFAULT_TEXT_STYLE.letterSpacing,
          lineHeight: DEFAULT_TEXT_STYLE.lineHeight,
          autoWidth: true,
        })
        : null;
      const defaultWidth = isVerticalTool
        ? 56
        : isParagraph
          ? Math.max(120, w)
          : Math.max(48, initialPointDims?.width || 48);
      const defaultHeight = isVerticalTool
        ? isParagraph
          ? Math.max(140, h)
          : 260
        : isParagraph
          ? Math.max(60, h)
          : Math.max(36, initialPointDims?.height || Math.round(defaultFontSize * 1.5));

      const posX = Math.max(0, Math.min(Math.max(0, (currentWidth || 800) - 40), minX));
      const posY = Math.max(0, Math.min(Math.max(0, (currentHeight || 600) - 20), minY));

      if (!isMaskTool) {
        const prefs = loadTypeToolPreferences();
        const defaultContent = isParagraph ? prefs.paragraphTextDefault : prefs.pointTextDefault;
        const textKind = isParagraph ? 'paragraph' : 'point';
        const isAutoW = !isParagraph && !isVerticalTool;
        const boxW = isVerticalTool ? 56 : isParagraph ? Math.max(120, w) : undefined;
        const measured = calculateTextDimensions(defaultContent, {
          fontSize: defaultFontSize,
          fontFamily: activeFont,
          fontWeight: isParagraph ? 'normal' : 'bold',
          fontStyle: DEFAULT_TEXT_STYLE.fontStyle,
          letterSpacing: DEFAULT_TEXT_STYLE.letterSpacing,
          lineHeight: DEFAULT_TEXT_STYLE.lineHeight,
          width: boxW,
          autoWidth: isAutoW,
        });
        const finalW = isVerticalTool
          ? 56
          : isParagraph
            ? Math.max(120, w)
            : Math.max(48, measured.width);
        const finalH = isVerticalTool
          ? isParagraph
            ? Math.max(140, h)
            : 260
          : isParagraph
            ? Math.max(60, h, measured.height)
            : Math.max(36, measured.height);

        const newId = createUniqueLayerId('text', layersRef.current);
        const firstLine = defaultContent.trim().split('\n')[0].trim();
        const layerName = firstLine.length > 25 ? firstLine.slice(0, 25) + '...' : (firstLine || 'Text Layer');
        const newTextLayer = {
          id: newId,
          name: layerName,
          type: 'text',
          textKind,
          text: defaultContent,
          placeholder: '',
          x: posX,
          y: posY,
          width: finalW,
          height: finalH,
          autoWidth: isAutoW,
          autoHeight: !isParagraph,
          fontFamily: activeFont,
          fontSize: defaultFontSize,
          fontWeight: isParagraph ? 'normal' : 'bold',
          fontStyle: DEFAULT_TEXT_STYLE.fontStyle,
          underline: DEFAULT_TEXT_STYLE.underline,
          color: '#000000',
          align: DEFAULT_TEXT_STYLE.align,
          bgColor: DEFAULT_TEXT_STYLE.bgColor,
          strokeColor: DEFAULT_TEXT_STYLE.strokeColor,
          strokeWidth: DEFAULT_TEXT_STYLE.strokeWidth,
          shadowColor: 'rgba(0,0,0,0.5)',
          shadowBlur: 0,
          shadowOffsetX: 2,
          shadowOffsetY: 2,
          letterSpacing: DEFAULT_TEXT_STYLE.letterSpacing,
          lineHeight: DEFAULT_TEXT_STYLE.lineHeight,
          textMode: isVerticalTool ? 'vertical' : 'horizontal',
          orientation: isVerticalTool ? 'vertical' : 'horizontal',
          isTypeMask: false,
          verticalDirection: 'rtl',
          locked: false,
          hidden: false,
          opacity: DEFAULT_TEXT_STYLE.opacity,
          rotation: 0,
        };

        const nextLayers = [...layersRef.current, newTextLayer];
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        applyLayerSelection([newId], newId, nextLayers);
        markActiveDocDirty();
        pushHistory(null, nextLayers, isParagraph ? 'Create Paragraph Text' : 'Create Point Text');

        const selRange = { start: 0, end: defaultContent.length };
        textSelectionRef.current = selRange;
        setTextSelection(selRange);
        pendingTextCaretOffsetRef.current = defaultContent.length;
        pendingTextFocusRef.current = true;
        setEditingTextLayerId(newId);
        editingStartedAtRef.current = Date.now();
        return;
      }

      const draft = {
        createdAt: Date.now(),
        isParagraph,
        textKind: isParagraph ? 'paragraph' : 'point',
        textMode: isVerticalTool ? 'vertical' : 'horizontal',
        orientation: isVerticalTool ? 'vertical' : 'horizontal',
        isTypeMask: isMaskTool,
        targetLayerId: isMaskTool ? preTypeTargetId || null : null,
        autoHeight: !isParagraph,
        verticalDirection: 'rtl',
        text: '',
        x: posX,
        y: posY,
        width: defaultWidth,
        height: defaultHeight,
        autoWidth: !isParagraph && !isVerticalTool,
        fontFamily: activeFont,
        fontSize: defaultFontSize,
        fontWeight: isParagraph ? 'normal' : 'bold',
        fontStyle: DEFAULT_TEXT_STYLE.fontStyle,
        underline: DEFAULT_TEXT_STYLE.underline,
        color: '#ef4444',
        align: DEFAULT_TEXT_STYLE.align,
        bgColor: DEFAULT_TEXT_STYLE.bgColor,
        strokeColor: DEFAULT_TEXT_STYLE.strokeColor,
        strokeWidth: DEFAULT_TEXT_STYLE.strokeWidth,
        shadowColor: 'rgba(0,0,0,0.5)',
        shadowBlur: 0,
        shadowOffsetX: 2,
        shadowOffsetY: 2,
        letterSpacing: DEFAULT_TEXT_STYLE.letterSpacing,
        lineHeight: DEFAULT_TEXT_STYLE.lineHeight,
        locked: false,
        hidden: false,
        opacity: DEFAULT_TEXT_STYLE.opacity,
        rotation: 0,
      };

      pendingTextCaretOffsetRef.current = 0;
      pendingTextFocusRef.current = true;
      setTextSettings({
        ...DEFAULT_TEXT_STYLE,
        fontSize: defaultFontSize,
        fontWeight: isParagraph ? 'normal' : 'bold',
      });
      setActiveTextDraft(draft);
      activeTextDraftRef.current = draft;
      setEditingTextLayerId(null);
      return;
    }

    if (paintStrokeRef.current?.active) {
      handlePaintEnd(e);
      return;
    }

    if (eraserStrokeRef.current?.active) {
      handleEraseEnd(e);
      return;
    }

    if (canvasMarqueeRef.current?.active) {
      const sX = canvasMarqueeRef.current.startX;
      const sY = canvasMarqueeRef.current.startY;
      if (stageRef.current && e?.clientX !== undefined && e.clientX > 0) {
        const rect = stageRef.current.getBoundingClientRect();
        const effZoom = zoomRef.current || 1;
        canvasMarqueeRef.current.currentX = Math.round((e.clientX - rect.left) / effZoom);
        canvasMarqueeRef.current.currentY = Math.round((e.clientY - rect.top) / effZoom);
      }
      const cX = canvasMarqueeRef.current.currentX;
      const cY = canvasMarqueeRef.current.currentY;
      const isShift = canvasMarqueeRef.current.isShift;
      const isAlt = canvasMarqueeRef.current.isAlt;
      const prevIds = canvasMarqueeRef.current.prevSelectedIds || [];

      const bX = Math.min(sX, cX);
      const bY = Math.min(sY, cY);
      const bW = Math.abs(cX - sX);
      const bH = Math.abs(cY - sY);

      canvasMarqueeRef.current = null;
      setCanvasMarquee(null);
      lastMarqueeDragEndTimeRef.current = Date.now();

      if (editingShapePathLayerId) {
        setEditingShapePathLayerId(null);
        setAnchorContextMenu(null);
      }
      // Simple click on empty canvas without dragging
      if (bW <= 3 && bH <= 3) {
        setEditingTextLayerId(null);
        setSelectedGuideId(null);
        if (activeSelection) {
          const selB = getSelectionBounds(activeSelection, currentWidth, currentHeight) || activeSelection;
          const clickedInsideSel =
            sX >= selB.x && sX <= selB.x + selB.width && sY >= selB.y && sY <= selB.y + selB.height;
          if (!clickedInsideSel) {
            setActiveSelection(null);
            setShowStandalonePaste(false);
            return;
          }
        }
        if (!isShift) {
          handleSelectLayer(null);
        }
        return;
      }

      // Marquee selection calculation (supports both Contained & Intersect modes)
      const currentMode = marqueeSelectionModeRef.current || marqueeSelectionMode || 'intersect';
      const isContained = (currentMode === 'contained') !== isAlt;

      const matchedLayers = layersRef.current.filter((l) => {
        if (isLayerEffectivelyHidden(l, layersRef.current) || l.locked) return false;
        if (l.id === 'background' || l.type === 'group' || l.isGroup) return false;

        const lx = l.x ?? 0;
        const ly = l.y ?? 0;
        const lw = l.width ?? 100;
        const lh = l.height ?? 100;

        if (isContained) {
          return lx >= bX && ly >= bY && (lx + lw) <= (bX + bW) && (ly + lh) <= (bY + bH);
        } else {
          return !(lx + lw < bX || lx > bX + bW || ly + lh < bY || ly > bY + bH);
        }
      });

      const resolvedMatchedIds = matchedLayers.map((l) =>
        selectionModeRef.current === 'group'
          ? resolveSelectionTargetId(l.id, layersRef.current, 'group')
          : l.id
      );
      if (isShift) {
        // Shift + Drag: Add to existing selection
        applyLayerSelection([...prevIds, ...resolvedMatchedIds]);
      } else {
        // Drag without Shift: replace selection
        applyLayerSelection(resolvedMatchedIds);
      }
      return;
    }

    if (patchDrawRef.current?.active) {
      patchDrawRef.current.active = false;
      const pts = patchDrawRef.current.points || [];
      if (pts.length < 3) {
        setPatchState({ selection: null, sourceOffset: { x: 0, y: 0 }, isDragging: false });
        setPatchStatusMsg('Draw a freehand selection around the unwanted area');
      } else {
        setPatchStatusMsg('Drag selection to a clean source area');
      }
    }

    if (patchDragRef.current?.active) {
      const curOffset = patchDragRef.current.currentOffset || patchStateRef.current?.sourceOffset || { x: 0, y: 0 };
      patchDragRef.current.active = false;
      patchDragRef.current = null;
      if (patchRafRef.current) {
        cancelAnimationFrame(patchRafRef.current);
        patchRafRef.current = null;
      }
      setPatchPreviewUrl(null);
      const curPatch = patchStateRef.current;
      if (curPatch?.selection && (Math.abs(curOffset.x) > 1 || Math.abs(curOffset.y) > 1)) {
        handleApplyPatch({ ...curPatch, sourceOffset: curOffset, isDragging: false });
      } else {
        setPatchState((prev) => ({ ...prev, isDragging: false }));
        setPatchStatusMsg('Drag selection to a clean source area');
      }
    }
  };
  stagePointerMoveRef.current = handleStagePointerMove;
  stagePointerUpRef.current = handleStagePointerUp;

  const handleStageClick = (e) => {
    if (activeTool === 'crop' || activeTab === 'crop') return;
    if (justCreatedTextIdRef.current) {
      return;
    }
    if (Date.now() - lastMarqueeDragEndTimeRef.current < 400) {
      return;
    }
    if (TYPE_FAMILY_TOOLS.includes(activeTool)) {
      return;
    }
    if (activeTextDraftRef.current) {
      commitOrDiscardDraft();
    }
    if (editingTextLayerId) {
      finishEditingText(editingTextLayerId);
      return;
    }
    if (Date.now() - layerPointerDownTimeRef.current < 400) {
      return;
    }
    if (
      e.target === viewportRef.current ||
      e.target === stageRef.current ||
      e.target?.dataset?.documentViewport === 'true' ||
      (layersRef.current.length > 1 && e.target?.closest?.('[data-layer-id="background"]'))
    ) {
      if (
        isPenTool ||
        isShapeDrawingTool ||
        isSelectionTool ||
        activeTool === 'brush' ||
        PENCIL_FAMILY_TOOLS.includes(activeTool) ||
        activeTab === 'erase' ||
        ERASER_FAMILY_TOOLS.includes(activeTool)
      ) {
        return;
      }
      if (!activeBlendingLayer) {
        setEditingTextLayerId(null);
        setSelectedGuideId(null);
        handleSelectLayer(null);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // TAB 6: ERASE ENGINE (Real pixel erasure revealing transparency)
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // PAINT ENGINE: Brush (B), Pencil (B), Color Replacement (B)
  // ---------------------------------------------------------------------------
  const syncPaintPreviewToLayer = useCallback((state, forceImmediate = false) => {
    if (!state || !state.previewCanvas) return;
    const flush = () => {
      paintRafRef.current = null;
      if (!paintStrokeRef.current && !forceImmediate) return;
      const previewUrl = state.previewCanvas.toDataURL('image/png');
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === state.layerId
          ? {
            ...l,
            type: 'image',
            dataUrl: previewUrl,
            origWidth: state.layerW,
            origHeight: state.layerH,
          }
          : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
    };

    if (forceImmediate) {
      if (paintRafRef.current) {
        cancelAnimationFrame(paintRafRef.current);
        paintRafRef.current = null;
      }
      flush();
      return;
    }
    if (!paintRafRef.current) {
      paintRafRef.current = requestAnimationFrame(flush);
    }
  }, []);

  const compositePaintStroke = useCallback((state) => {
    if (!state) return;
    const pCtx = state.previewCanvas.getContext('2d');
    pCtx.clearRect(0, 0, state.layerW, state.layerH);
    pCtx.drawImage(state.baseCanvas, 0, 0);

    pCtx.save();
    pCtx.globalAlpha = Math.max(0.01, Math.min(1, state.opacity / 100));
    pCtx.globalCompositeOperation = state.blendMode || 'source-over';
    pCtx.drawImage(state.strokeCanvas, 0, 0);
    pCtx.restore();
  }, []);

  const handlePaintStart = (e) => {
    if (!stageRef.current) return;
    const activeId = selectedLayerIdRef.current || selectedLayerId;
    const targetLayer = (layersRef.current || []).find((l) => l.id === activeId);

    if (!targetLayer) {
      setError('Please select a raster layer to paint.');
      return;
    }
    if (targetLayer.locked) {
      setError('Selected layer is locked.');
      return;
    }
    if (targetLayer.hidden) {
      setError('Selected layer is hidden.');
      return;
    }
    if (targetLayer.type === 'text' || targetLayer.type === 'shape' || targetLayer.type === 'group') {
      setError('Select an editable raster layer to paint.');
      return;
    }

    setError('');
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;
    const lx = docX - (targetLayer.x || 0);
    const ly = docY - (targetLayer.y || 0);

    const layerW = Math.max(1, Math.round(targetLayer.width || currentWidth || 800));
    const layerH = Math.max(1, Math.round(targetLayer.height || currentHeight || 600));

    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = layerW;
    baseCanvas.height = layerH;
    const strokeCanvas = document.createElement('canvas');
    strokeCanvas.width = layerW;
    strokeCanvas.height = layerH;
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = layerW;
    previewCanvas.height = layerH;

    const blendMap = {
      normal: 'source-over',
      multiply: 'multiply',
      screen: 'screen',
      overlay: 'overlay',
      darken: 'darken',
      lighten: 'lighten',
    };

    const toolMode = activeTool;
    const state = {
      active: true,
      toolMode,
      layerId: targetLayer.id,
      layerX: targetLayer.x || 0,
      layerY: targetLayer.y || 0,
      layerW,
      layerH,
      baseCanvas,
      strokeCanvas,
      previewCanvas,
      lastX: lx,
      lastY: ly,
      colorHex: foregroundColorRef.current || '#000000',
      bgHex: backgroundColorRef.current || '#FFFFFF',
      opacity:
        toolMode === 'pencil'
          ? pencilOpacity
          : toolMode === 'color-replacement'
            ? colorReplaceOpacity
            : brushOpacity,
      flow: brushFlow,
      hardness: toolMode === 'color-replacement' ? colorReplaceHardness : brushHardness,
      size:
        toolMode === 'pencil'
          ? pencilSize
          : toolMode === 'color-replacement'
            ? colorReplaceSize
            : brushSize,
      blendMode: toolMode === 'brush' ? (blendMap[brushBlendMode] || 'source-over') : 'source-over',
      tolerance: colorReplaceTolerance,
      sampling: colorReplaceSampling,
      contiguous: colorReplaceLimits === 'contiguous',
      sampledTargetRgb: null,
      imageData: null,
      origData: null,
      visitedMask: null,
      ready: false,
    };

    paintStrokeRef.current = state;

    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    const beginDrawingOnReady = (sourceImg = null) => {
      if (!paintStrokeRef.current || paintStrokeRef.current !== state) return;
      const bCtx = state.baseCanvas.getContext('2d');
      if (sourceImg) {
        bCtx.drawImage(sourceImg, 0, 0, layerW, layerH);
      }
      state.ready = true;

      if (state.toolMode === 'color-replacement') {
        const imageData = bCtx.getImageData(0, 0, layerW, layerH);
        state.imageData = imageData;
        state.origData = new Uint8ClampedArray(imageData.data);
        state.visitedMask = new Uint8Array(layerW * layerH);
        if (state.sampling === 'background') {
          state.sampledTargetRgb = parseHexColor(state.bgHex);
        } else {
          state.sampledTargetRgb = sampleImageDataColor(imageData, state.lastX, state.lastY);
        }
        const fgRgb = parseHexColor(state.colorHex);
        applyColorReplacementDab({
          imageData: state.imageData,
          origData: state.origData,
          visitedMask: state.visitedMask,
          cx: state.lastX,
          cy: state.lastY,
          radius: Math.max(1, state.size / 2),
          hardness: state.hardness,
          tolerance: state.tolerance,
          opacity: state.opacity,
          fgRgb,
          targetRgb: state.sampledTargetRgb,
          contiguous: state.contiguous,
        });
        const pCtx = state.previewCanvas.getContext('2d');
        pCtx.putImageData(state.imageData, 0, 0);
        syncPaintPreviewToLayer(state, true);
        return;
      }

      const sCtx = state.strokeCanvas.getContext('2d');
      const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
      if (state.toolMode === 'pencil') {
        stampPencilDab(sCtx, state.lastX, state.lastY, state.size, state.colorHex);
      } else {
        stampBrushDab(
          sCtx,
          state.lastX,
          state.lastY,
          state.size,
          state.hardness,
          state.flow / 100,
          state.colorHex,
          pressure
        );
      }
      compositePaintStroke(state);
      syncPaintPreviewToLayer(state, true);
    };

    const existingUrl = targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : null);
    if (existingUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => beginDrawingOnReady(img);
      img.onerror = () => beginDrawingOnReady(null);
      img.src = existingUrl;
    } else {
      beginDrawingOnReady(null);
    }

    const handleGlobalPaintMove = (mEvt) => {
      if (!paintStrokeRef.current?.active) {
        window.removeEventListener('pointermove', handleGlobalPaintMove);
        window.removeEventListener('pointerup', handleGlobalPaintUp);
        window.removeEventListener('pointercancel', handleGlobalPaintUp);
        return;
      }
      handlePaintMove(mEvt);
    };
    const handleGlobalPaintUp = (uEvt) => {
      window.removeEventListener('pointermove', handleGlobalPaintMove);
      window.removeEventListener('pointerup', handleGlobalPaintUp);
      window.removeEventListener('pointercancel', handleGlobalPaintUp);
      if (paintStrokeRef.current?.active) {
        handlePaintEnd(uEvt);
      }
    };
    window.addEventListener('pointermove', handleGlobalPaintMove);
    window.addEventListener('pointerup', handleGlobalPaintUp);
    window.addEventListener('pointercancel', handleGlobalPaintUp);
  };

  const handlePaintMove = (e) => {
    const state = paintStrokeRef.current;
    if (!state || !state.active || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;
    const lx = docX - state.layerX;
    const ly = docY - state.layerY;

    setCursorPos({ x: e.clientX, y: e.clientY, visible: true });

    if (!state.ready) {
      state.lastX = lx;
      state.lastY = ly;
      return;
    }

    if (state.toolMode === 'color-replacement') {
      const dist = Math.hypot(lx - state.lastX, ly - state.lastY);
      const step = Math.max(1, state.size / 4);
      const steps = Math.max(1, Math.ceil(dist / step));
      const fgRgb = parseHexColor(state.colorHex);
      let anyChanged = false;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ix = state.lastX + (lx - state.lastX) * t;
        const iy = state.lastY + (ly - state.lastY) * t;
        const targetRgb =
          state.sampling === 'continuous'
            ? sampleImageDataColor(state.imageData, ix, iy)
            : state.sampledTargetRgb;
        if (
          applyColorReplacementDab({
            imageData: state.imageData,
            origData: state.origData,
            visitedMask: state.visitedMask,
            cx: ix,
            cy: iy,
            radius: Math.max(1, state.size / 2),
            hardness: state.hardness,
            tolerance: state.tolerance,
            opacity: state.opacity,
            fgRgb,
            targetRgb,
            contiguous: state.contiguous,
          })
        ) {
          anyChanged = true;
        }
      }
      state.lastX = lx;
      state.lastY = ly;
      if (anyChanged) {
        const pCtx = state.previewCanvas.getContext('2d');
        pCtx.putImageData(state.imageData, 0, 0);
        syncPaintPreviewToLayer(state, false);
      }
      return;
    }

    const sCtx = state.strokeCanvas.getContext('2d');
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
    if (state.toolMode === 'pencil') {
      drawPencilSegment(sCtx, state.lastX, state.lastY, lx, ly, state.size, state.colorHex);
    } else {
      drawBrushSegment(
        sCtx,
        state.lastX,
        state.lastY,
        lx,
        ly,
        state.size,
        state.hardness,
        state.flow / 100,
        state.colorHex,
        pressure
      );
    }
    state.lastX = lx;
    state.lastY = ly;
    compositePaintStroke(state);
    syncPaintPreviewToLayer(state, false);
  };

  const handlePaintEnd = () => {
    const state = paintStrokeRef.current;
    if (!state || !state.active) return;
    state.active = false;
    paintStrokeRef.current = null;

    if (!state.ready) return;
    syncPaintPreviewToLayer(state, true);

    const label =
      state.toolMode === 'pencil'
        ? 'Pencil Stroke'
        : state.toolMode === 'color-replacement'
          ? 'Color Replacement'
          : 'Brush Stroke';
    pushHistory(null, layersRef.current, label);
    markActiveDocDirty();
  };

  // ---------------------------------------------------------------------------
  // EYEDROPPER TOOL (I) & SPOT HEALING BRUSH (J)
  // ---------------------------------------------------------------------------
  const handleEyedropperSample = async (e, updateForeground = true) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = Math.floor((e.clientX - rect.left) / effZoom);
    const docY = Math.floor((e.clientY - rect.top) / effZoom);

    if (docX < 0 || docY < 0 || docX >= (currentWidth || 800) || docY >= (currentHeight || 600)) {
      if (!updateForeground) {
        setEyedropperPreview((p) => (p.visible ? { ...p, visible: false } : p));
      }
      return;
    }

    const regionPad = 7;
    const regionX = Math.max(0, docX - regionPad);
    const regionY = Math.max(0, docY - regionPad);
    const regionW = 15;
    const regionH = 15;

    const scratchCanvas = await renderCompositeRegion({
      layers: layersRef.current || [],
      selectedLayerId: selectedLayerIdRef.current || selectedLayerId,
      sampleMode: eyedropperSampleMode,
      canvasBgOption,
      canvasCustomColor,
      currentWidth,
      currentHeight,
      currentDataUrl,
      regionX,
      regionY,
      regionW,
      regionH,
    });

    const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    const sampled = sampleContextColor(
      ctx,
      docX - regionX,
      docY - regionY,
      regionW,
      regionH,
      eyedropperSampleSize
    );

    if (sampled && sampled.hex) {
      setEyedropperPreview({
        x: e.clientX,
        y: e.clientY,
        color: sampled.hex,
        visible: true,
      });
      if (updateForeground) {
        setForegroundColor(sampled.hex);
      }
    }
  };

  const handleSpotHealStart = (e) => {
    if (!stageRef.current) return;
    const activeId = selectedLayerIdRef.current || selectedLayerId;
    const targetLayer = (layersRef.current || []).find((l) => l.id === activeId);

    if (!targetLayer) {
      setError('Select an unlocked raster layer to use Spot Healing Brush.');
      return;
    }
    if (targetLayer.locked) {
      setError('Selected layer is locked. Unlock it in the Layers panel to heal.');
      return;
    }
    if (targetLayer.hidden) {
      setError('Selected layer is hidden. Show it in the Layers panel to heal.');
      return;
    }
    if (targetLayer.type === 'text' || targetLayer.type === 'shape' || targetLayer.type === 'group') {
      setError('Spot Healing Brush requires a raster layer. Text and vector layers are not modified.');
      return;
    }

    const dataUrl = targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : null);
    if (!dataUrl) {
      setError('Selected layer has no raster pixels to heal.');
      return;
    }

    setError('');
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;
    const lx = docX - (targetLayer.x || 0);
    const ly = docY - (targetLayer.y || 0);

    const layerW = Math.max(1, Math.round(targetLayer.width || currentWidth || 800));
    const layerH = Math.max(1, Math.round(targetLayer.height || currentHeight || 600));
    const mask = new Float32Array(layerW * layerH);
    const radius = Math.max(1, spotHealSize / 2);
    stampMaskCircle(mask, layerW, layerH, lx, ly, radius, spotHealHardness);

    spotHealStrokeRef.current = {
      active: true,
      layerId: targetLayer.id,
      layerX: targetLayer.x || 0,
      layerY: targetLayer.y || 0,
      layerW,
      layerH,
      dataUrl,
      mask,
      radius,
      hardness: spotHealHardness,
      spacing: Math.max(1, (spotHealSize * spotHealSpacing) / 100),
      lastX: lx,
      lastY: ly,
      points: [{ x: docX, y: docY }],
    };

    setSpotHealPreview({
      size: spotHealSize,
      points: [{ x: docX, y: docY }],
    });

    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore
    }

    const handleGlobalHealMove = (mEvt) => {
      if (!spotHealStrokeRef.current?.active) {
        window.removeEventListener('pointermove', handleGlobalHealMove);
        window.removeEventListener('pointerup', handleGlobalHealUp);
        window.removeEventListener('pointercancel', handleGlobalHealUp);
        return;
      }
      handleSpotHealMove(mEvt);
    };
    const handleGlobalHealUp = () => {
      window.removeEventListener('pointermove', handleGlobalHealMove);
      window.removeEventListener('pointerup', handleGlobalHealUp);
      window.removeEventListener('pointercancel', handleGlobalHealUp);
      if (spotHealStrokeRef.current?.active) {
        handleSpotHealEnd();
      }
    };
    if (dist >= Math.max(1, state.spacing * 0.5)) {
      const steps = Math.max(1, Math.ceil(dist / Math.max(1, state.radius * 0.35)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        stampMaskCircle(
          state.mask,
          state.layerW,
          state.layerH,
          state.lastX + (lx - state.lastX) * t,
          state.lastY + (ly - state.lastY) * t,
          state.radius,
          state.hardness
        );
      }
      state.lastX = lx;
      state.lastY = ly;
      state.points.push({ x: docX, y: docY });
      setSpotHealPreview({
        size: state.radius * 2,
        points: [...state.points],
      });
    }
  };

  const handleSpotHealEnd = async () => {
    const state = spotHealStrokeRef.current;
    if (!state || !state.active) return;
    state.active = false;
    spotHealStrokeRef.current = null;
    setSpotHealPreview(null);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const c = document.createElement('canvas');
      c.width = state.layerW;
      c.height = state.layerH;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, state.layerW, state.layerH);
      const targetImageData = ctx.getImageData(0, 0, state.layerW, state.layerH);

      let donorImageData = null;
      if (spotHealSampleAllLayers) {
        const compCanvas = await renderCompositeRegion({
          layers: layersRef.current || [],
          selectedLayerId: state.layerId,
          sampleMode: 'all',
          canvasBgOption,
          canvasCustomColor,
          currentWidth,
          currentHeight,
          currentDataUrl,
          regionX: state.layerX,
          regionY: state.layerY,
          regionW: state.layerW,
          regionH: state.layerH,
        });
        const compCtx = compCanvas.getContext('2d', { willReadFrequently: true });
        donorImageData = compCtx.getImageData(0, 0, state.layerW, state.layerH);
      }

      const applied = applySpotHealingToImageData(
        targetImageData,
        donorImageData,
        state.mask,
        state.layerW,
        state.layerH,
        spotHealMode
      );

      if (!applied) return;
      ctx.putImageData(targetImageData, 0, 0);
      const healedDataUrl = c.toDataURL('image/png');
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === state.layerId ? { ...l, type: 'image', dataUrl: healedDataUrl } : l
      );
      if (state.layerId === 'background') {
        setCurrentDataUrl(healedDataUrl);
      }
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      pushHistory(null, nextLayers, 'Spot Healing Brush');
      markActiveDocDirty();
    };
    img.src = state.dataUrl;
  };

  const {
    eraserStrokeRef,
    handleEraseStart,
    handleEraseMove,
    handleEraseEnd,
    handleMagicEraseClick,
    handleRunSmartBgRemove,
    handleCancelSmartBgRemove,
    handleSmartBgCanvasClick,
    handleToggleLayerMaskEnabled,
    handleInvertLayerMask,
    handleApplyLayerMask,
    handleClearEraserChanges,
  } = useEraserAndSmartBg({
    stageRef,
    zoomRef,
    layersRef,
    setLayers,
    selectedLayerId,
    selectedLayerIdRef,
    activeTool,
    activeSelection,
    activeMaskLayerId,
    setActiveMaskLayerId,
    activeCanvas,
    currentWidth,
    currentHeight,
    currentDataUrl,
    setCurrentDataUrl,
    canvasBgOption,
    setCanvasBgOption,
    canvasCustomColor,
    foregroundColorRef,
    backgroundColorRef,
    eraserSize,
    eraserHardness,
    eraserOpacity,
    bgEraserSize,
    bgEraserHardness,
    bgEraserTolerance,
    bgEraserSampling,
    bgEraserLimits,
    bgEraserProtectFg,
    magicEraserTolerance,
    magicEraserContiguous,
    magicEraserAntiAlias,
    magicEraserFeather,
    magicEraserOpacity,
    magicEraserSampleAllLayers,
    smartBgEdgeRefine,
    setSmartBgStatus,
    history,
    pushHistory,
    applyLayerSelection,
    handleSelectLayer,
    markActiveDocDirty,
    setError,
    setCursorPos,
    findHitLayersAtPoint,
    isLayerEffectivelyHidden,
  });
  handleRunSmartBgRemoveRef.current = handleRunSmartBgRemove;

  // ---------------------------------------------------------------------------
  // PHOTOSHOP-STYLE BLANK LAYER CREATION & STACK OPERATIONS
  // ---------------------------------------------------------------------------
  const handleAddBlankLayer = useCallback(() => {
    // Determine next automatic layer name: Layer 1, Layer 2, Layer 3...
    let maxNum = 0;
    layersRef.current.forEach((l) => {
      const match = (l.name || '').match(/^Layer\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const layerName = `Layer ${maxNum + 1}`;

    const newLayer = {
      id: createUniqueLayerId('layer', layersRef.current),
      name: layerName,
      type: 'blank',
      x: 0,
      y: 0,
      width: currentWidth || 800,
      height: currentHeight || 600,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
    };

    const nextLayers = [...layersRef.current];
    let insertIdx = nextLayers.length;
    if (selectedLayerId) {
      const foundIdx = nextLayers.findIndex((l) => l.id === selectedLayerId);
      if (foundIdx !== -1) {
        insertIdx = foundIdx + 1; // Insert directly above currently selected layer
      }
    }
    nextLayers.splice(insertIdx, 0, newLayer);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Add ${layerName}`);
  }, [currentWidth, currentHeight, selectedLayerId, applyLayerSelection, pushHistory]);

  const handleAddBlankLayerAbove = useCallback((targetId) => {
    let maxNum = 0;
    layersRef.current.forEach((l) => {
      const match = (l.name || '').match(/^Layer\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const layerName = `Layer ${maxNum + 1}`;

    const newLayer = {
      id: createUniqueLayerId('layer', layersRef.current),
      name: layerName,
      type: 'blank',
      x: 0,
      y: 0,
      width: currentWidth || 800,
      height: currentHeight || 600,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
    };

    const nextLayers = [...layersRef.current];
    const targetIdx = targetId ? nextLayers.findIndex((l) => l.id === targetId) : -1;
    const insertIdx = targetIdx !== -1 ? targetIdx + 1 : nextLayers.length;
    nextLayers.splice(insertIdx, 0, newLayer);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Add ${layerName}`);
  }, [currentWidth, currentHeight, applyLayerSelection, pushHistory]);

  const handleAddBlankLayerBelow = useCallback((targetId) => {
    let maxNum = 0;
    layersRef.current.forEach((l) => {
      const match = (l.name || '').match(/^Layer\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const layerName = `Layer ${maxNum + 1}`;

    const newLayer = {
      id: createUniqueLayerId('layer', layersRef.current),
      name: layerName,
      type: 'blank',
      x: 0,
      y: 0,
      width: currentWidth || 800,
      height: currentHeight || 600,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
    };

    const nextLayers = [...layersRef.current];
    const targetIdx = targetId ? nextLayers.findIndex((l) => l.id === targetId) : -1;
    const insertIdx = targetIdx !== -1 ? Math.max(0, targetIdx) : 0;
    nextLayers.splice(insertIdx, 0, newLayer);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newLayer.id], newLayer.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Add ${layerName}`);
  }, [currentWidth, currentHeight, applyLayerSelection, pushHistory]);

  const handleAddShapeLayer = useCallback((shapeType = 'rect') => {
    if (!currentWidth || !currentHeight) return;
    const w = 220;
    const h = 140;
    const shapeName = generateNextShapeLayerName(shapeType, layersRef.current);
    const newShape = {
      id: createUniqueLayerId('shape', layersRef.current),
      name: shapeName,
      type: 'shape',
      shapeType,
      x: Math.max(20, Math.round((currentWidth - w) / 2)),
      y: Math.max(20, Math.round((currentHeight - h) / 2)),
      width: w,
      height: h,
      fillColor: foregroundColor || '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 2,
      borderRadius: shapeType === 'rounded-rect' ? (shapeToolOptions.roundedRectRadius ?? 16) : 0,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
    };
    const nextLayers = [...layersRef.current, newShape];
    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newShape.id], newShape.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Add ${newShape.name}`);
  }, [currentWidth, currentHeight, foregroundColor, shapeToolOptions.roundedRectRadius, applyLayerSelection, pushHistory]);

  const handleAddGroup = useCallback(() => {
    let maxNum = 0;
    layersRef.current.forEach((l) => {
      const match = (l.name || '').match(/^Group\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const groupName = `Group ${maxNum + 1}`;

    const newGroup = {
      id: createUniqueLayerId('group', layersRef.current),
      name: groupName,
      type: 'group',
      x: 0,
      y: 0,
      width: currentWidth || 800,
      height: currentHeight || 600,
      opacity: 100,
      rotation: 0,
      hidden: false,
      locked: false,
    };

    const nextLayers = [...layersRef.current];
    let insertIdx = nextLayers.length;
    if (selectedLayerIds.length > 0) {
      const topSelectedIdx = Math.max(
        ...selectedLayerIds.map((id) => nextLayers.findIndex((l) => l.id === id))
      );
      if (topSelectedIdx >= 0) {
        insertIdx = topSelectedIdx + 1;
      }
    } else if (selectedLayerId) {
      const foundIdx = nextLayers.findIndex((l) => l.id === selectedLayerId);
      if (foundIdx !== -1) {
        insertIdx = foundIdx + 1;
      }
    }
    nextLayers.splice(insertIdx, 0, newGroup);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newGroup.id], newGroup.id, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Create ${groupName}`);
  }, [currentWidth, currentHeight, selectedLayerId, selectedLayerIds, applyLayerSelection, pushHistory]);

  const handleGroupSelectedLayers = useCallback(() => {
    const rawIds =
      (selectedLayerIdsRef.current && selectedLayerIdsRef.current.length > 0)
        ? selectedLayerIdsRef.current
        : selectedLayerIds.length > 0
          ? selectedLayerIds
          : selectedLayerIdRef.current
            ? [selectedLayerIdRef.current]
            : selectedLayerId
              ? [selectedLayerId]
              : [];
    const ids = rawIds.filter((id) => id !== 'background' || layersRef.current.length > 1);

    let maxNum = 0;
    layersRef.current.forEach((l) => {
      const match = (l.name || '').match(/^Group\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const groupName = `Group ${maxNum + 1}`;
    const newGroupId = createUniqueLayerId('group', layersRef.current);

    const newGroup = {
      id: newGroupId,
      name: groupName,
      type: 'group',
      isGroup: true,
      expanded: true,
      hidden: false,
      locked: false,
      opacity: 100,
      rotation: 0,
      x: 0,
      y: 0,
      width: currentWidth || 800,
      height: currentHeight || 600,
      blendMode: 'normal',
      parentId: null,
    };

    if (ids.length === 0) {
      // Create empty group at top of layer stack
      const nextLayers = [...layersRef.current, newGroup];
      setLayers(nextLayers);
      layersRef.current = nextLayers;
      applyLayerSelection([newGroupId], newGroupId, nextLayers);
      pushHistory(null, nextLayers, `Create ${groupName}`);
      return;
    }

    // Determine target insertion index: highest index among selected layers
    const selectedIndices = ids
      .map((id) => layersRef.current.findIndex((l) => l.id === id))
      .filter((idx) => idx !== -1);
    const topIdx = Math.max(...selectedIndices);

    // Collect all selected layers in their original relative order and set parentId
    const selectedLayers = layersRef.current
      .filter((l) => ids.includes(l.id))
      .map((l) => ({
        ...l,
        parentId: newGroupId,
        groupId: newGroupId,
      }));

    // In bottom-to-top array: children come before group so when reversed, group is header above children
    const nonSelectedLayers = layersRef.current.filter((l) => !ids.includes(l.id));
    let insertAt = 0;
    for (let i = 0; i < layersRef.current.length; i++) {
      if (i <= topIdx && !ids.includes(layersRef.current[i].id)) {
        insertAt++;
      }
    }

    const nextLayers = [...nonSelectedLayers];
    nextLayers.splice(insertAt, 0, ...selectedLayers, newGroup);

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    applyLayerSelection([newGroupId], newGroupId, nextLayers);
    setActiveTool('move');
    pushHistory(null, nextLayers, `Group Selected Layers into ${groupName}`);
  }, [selectedLayerIds, selectedLayerId, currentWidth, currentHeight, applyLayerSelection, pushHistory]);

  const handleUngroupSelected = useCallback(() => {
    const rawIds =
      (selectedLayerIdsRef.current && selectedLayerIdsRef.current.length > 0)
        ? selectedLayerIdsRef.current
        : selectedLayerIds.length > 0
          ? selectedLayerIds
          : selectedLayerIdRef.current
            ? [selectedLayerIdRef.current]
            : selectedLayerId
              ? [selectedLayerId]
              : [];
    if (rawIds.length === 0) return;

    // Find groups to ungroup: either selected groups or parents of selected layers
    const groupsToUngroup = new Set();
    rawIds.forEach((id) => {
      const l = layersRef.current.find((x) => x.id === id);
      if (l) {
        if (l.type === 'group' || l.isGroup) {
          groupsToUngroup.add(l.id);
        } else if (l.parentId) {
          groupsToUngroup.add(l.parentId);
        }
      }
    });

    if (groupsToUngroup.size === 0) return;

    const childIdsToSelect = [];
    const nextLayers = layersRef.current
      .filter((l) => !groupsToUngroup.has(l.id))
      .map((l) => {
        if (groupsToUngroup.has(l.parentId) || groupsToUngroup.has(l.groupId)) {
          childIdsToSelect.push(l.id);
          const parentGroup = layersRef.current.find((g) => g.id === l.parentId);
          const newParentId = parentGroup?.parentId || null;
          return {
            ...l,
            parentId: newParentId,
            groupId: newParentId,
          };
        }
        return l;
      });

    setLayers(nextLayers);
    layersRef.current = nextLayers;
    if (childIdsToSelect.length > 0) {
      applyLayerSelection(childIdsToSelect, childIdsToSelect[0], nextLayers);
    } else {
      applyLayerSelection([], null, nextLayers);
    }
    pushHistory(null, nextLayers, 'Ungroup Layers');
  }, [selectedLayerIds, selectedLayerId, applyLayerSelection, pushHistory]);

  handleGroupSelectedLayersRef.current = handleGroupSelectedLayers;
  handleUngroupSelectedRef.current = handleUngroupSelected;

  const handleToggleGroupExpand = useCallback((groupId) => {
    setLayers((prev) => {
      const next = prev.map((l) =>
        l.id === groupId
          ? { ...l, expanded: l.expanded !== false ? false : true }
          : l,
      );
      layersRef.current = next;
      return next;
    });
  }, []);

  const handleExpandAllGroups = useCallback(() => {
    setLayers((prev) => {
      const next = prev.map((l) =>
        l.type === 'group' || l.isGroup ? { ...l, expanded: true } : l,
      );
      layersRef.current = next;
      return next;
    });
  }, []);

  const handleCollapseAllGroups = useCallback(() => {
    setLayers((prev) => {
      const next = prev.map((l) =>
        l.type === 'group' || l.isGroup ? { ...l, expanded: false } : l,
      );
      layersRef.current = next;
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

    if (shapeType === 'rect' || shapeType === 'rounded-rect') {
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
            onRemoveBackground={handleRemoveBackground}
            isRemovingBg={Boolean(bgRemovalProgress)}
            onStartObjectRemoval={handleStartObjectRemoval}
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
              onSelectMobileBottomCategory={(cat) => setMobileBottomCategory((p) => (p === cat ? null : cat))}
              onOpenMobilePanel={(tab) => setMobilePanelTab((p) => (p === tab ? null : tab))}
              onEnterRotateMode={() => enterMobileShapeRotationMode(selectedLayer?.id)}
              onFlipH={handleFlipLayerH}
              onAlignLayers={handleAlignSelectedLayers}
              onDistributeLayers={handleDistributeSelectedLayers}
              onOpenCanvasModal={() => setShowCanvasSizeModal(true)}
              showRulers={showRulers}
              onToggleRulers={() => setShowRulers((p) => !p)}
              showGuides={showGuides}
              onToggleGuides={() => setShowGuides((p) => !p)}
              onRemoveBackground={handleRemoveBackground}
              isRemovingBg={Boolean(bgRemovalProgress)}
              onStartObjectRemoval={handleStartObjectRemoval}
            />
          )}

          {/* 3. Horizontal Contextual Options Toolbar directly below ApplicationMenuBar */}
          {hasImage && (
            <ContextualToolbar
              activeTool={activeTool}
              onSelectTool={handleToolSelect}
              objectRemovalState={objectRemovalState}
              onObjectRemovalToolChange={(nextTool) =>
                setObjectRemovalState((prev) => ({ ...prev, tool: nextTool }))
              }
              onObjectRemovalBrushSizeChange={(nextSize) =>
                setObjectRemovalState((prev) => ({ ...prev, brushSize: nextSize }))
              }
              onObjectRemovalUndo={() => objectRemovalMaskRef.current?.undo()}
              onObjectRemovalRedo={() => objectRemovalMaskRef.current?.redo()}
              onObjectRemovalClear={() => objectRemovalMaskRef.current?.clear()}
              onObjectRemovalCancel={handleCancelObjectRemoval}
              onObjectRemovalExecute={handleExecuteObjectRemoval}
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
                            if (isCropTool || isPenTool || isSelectionTool || objectRemovalState.active) return;
                            if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                            if (isTextTool && layer.type !== 'text') return;
                            e.stopPropagation();
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleLayerPointerDown(e, targetId, 'move');
                          }}
                          onMouseDown={(e) => {
                            if (isCropTool || isPenTool || isSelectionTool || objectRemovalState.active) return;
                            if (isPanActive || activeTool === 'hand' || isSpacePressedRef.current || isSpaceHandActive || e.button === 1) return;
                            if (isTextTool && layer.type !== 'text') return;
                            e.stopPropagation();
                            const targetId = resolveSelectionTargetId(layer.id, layersRef.current, selectionModeRef.current);
                            handleLayerPointerDown(e, targetId, 'move');
                          }}
                          onTouchStart={(e) => {
                            if (isCropTool || isPenTool || isSelectionTool || objectRemovalState.active) return;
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
                                {objectRemovalState.active && objectRemovalState.targetLayerId === layer.id && (
                                  <ObjectRemovalMaskOverlay
                                    ref={objectRemovalMaskRef}
                                    targetLayer={layer}
                                    docWidth={currentWidth || 800}
                                    docHeight={currentHeight || 600}
                                    zoom={zoom}
                                    stageRef={stageRef}
                                    tool={objectRemovalState.tool}
                                    brushSize={objectRemovalState.brushSize}
                                    initialSelection={activeSelection}
                                    disabled={objectRemovalState.isProcessing}
                                    onHistoryChange={handleObjectRemovalHistoryChange}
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

                    {!selectionTransformBox && isMoveTool && !activeTransformMode && !objectRemovalState.active && selectedLayerIds.length <= 1 &&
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
                if (!nextDataUrl || typeof nextDataUrl !== 'string') return;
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
              selectedLayerIds={selectedLayerIds}
              onAlignLayers={handleAlignSelectedLayers}
              onDistributeLayers={handleDistributeSelectedLayers}
              onGroupLayers={handleGroupSelectedLayers}
              onUngroupLayers={handleUngroupSelected}
              isShapeSheetDismissed={Boolean(selectedLayer?.id && dismissedShapeSheetId === selectedLayer.id)}
              onCloseShapeSheet={() => setDismissedShapeSheetId(selectedLayer?.id || '__closed__')}
              onOpenCanvasBgModal={() => setShowCanvasBgModal(true)}
              onUnlockBackground={() => selectedLayer?.id && handleToggleLockLayer(selectedLayer.id)}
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

          {hasImage && (
            <MobileObjectActionsBar
              selectedLayer={selectedLayer}
              selectedLayerIds={selectedLayerIds}
              totalLayers={layers.length}
              layerIndex={selectedLayer ? layers.findIndex((l) => l.id === selectedLayer.id) : -1}
              hasProtectedBackground={isProtectedBackgroundLayer(layers[0])}
              hasClipboardContent={hasClipboardContent}
              hasCopiedStyle={Boolean(copiedLayerStyle)}
              hidden={
                !selectedLayer ||
                Boolean(activeSelection && activeSelection.width > 0 && activeSelection.height > 0) ||
                Boolean(selectionTransformBox) ||
                Boolean(activeTransformMode) ||
                isCropTool ||
                isPerspectiveCropTool ||
                Boolean(mobilePanelTab) ||
                Boolean(editingTextLayerId && editingTextLayerId === selectedLayer?.id) ||
                Boolean(mobileShapeRotationState && mobileShapeRotationState.layerId === selectedLayer?.id)
              }
              onDuplicate={handleDuplicateLayer}
              onCopy={handleCopyLayers}
              onPaste={handlePasteLayers}
              onDelete={handleDeleteLayer}
              onToggleLock={handleToggleLockLayer}
              onRenameLayer={handleRenameLayer}
              onGroupLayers={handleGroupSelectedLayers}
              onUngroupLayers={handleUngroupSelected}
              onBringToFront={handleBringToFront}
              onSendToBack={handleSendToBack}
              onCopyStyle={handleCopyLayerStyle}
              onPasteStyle={handlePasteLayerStyle}
            />
          )}

          {hasImage && objectRemovalState.active && (
            <MobileObjectRemovalBar
              objectRemovalState={objectRemovalState}
              onToolChange={(nextTool) =>
                setObjectRemovalState((prev) => ({ ...prev, tool: nextTool }))
              }
              onBrushSizeChange={(nextSize) =>
                setObjectRemovalState((prev) => ({ ...prev, brushSize: nextSize }))
              }
              onUndo={() => objectRemovalMaskRef.current?.undo()}
              onRedo={() => objectRemovalMaskRef.current?.redo()}
              onClear={() => objectRemovalMaskRef.current?.clear()}
              onCancel={handleCancelObjectRemoval}
              onExecute={handleExecuteObjectRemoval}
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

      {/* Object Removal Download / Processing / Retry Panel */}
      {objectRemovalProgress && (
        <div
          data-testid="object-removal-progress-panel"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            top: 108,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1650,
            width: 'min(392px, calc(100vw - 24px))',
            padding: '14px 16px',
            borderRadius: 12,
            background: 'rgba(17, 19, 36, 0.97)',
            border: objectRemovalProgress.error
              ? '1px solid rgba(239, 68, 68, 0.65)'
              : '1px solid rgba(139, 92, 246, 0.48)',
            color: '#f8fafc',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.58)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, letterSpacing: '-0.01em', color: objectRemovalProgress.error ? '#fca5a5' : '#f3e8ff' }}>
              {objectRemovalProgress.error
                ? 'Object removal failed'
                : objectRemovalProgress.isDownloading
                  ? 'Preparing AI Object Removal'
                  : 'Removing unwanted object'}
            </span>
            {objectRemovalProgress.isDownloading && typeof objectRemovalProgress.downloadPercent === 'number' && (
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#c4b5fd', fontVariantNumeric: 'tabular-nums' }}>
                {objectRemovalProgress.downloadPercent}%
              </span>
            )}
          </div>

          {!objectRemovalProgress.error && (
            <p style={{ margin: '0 0 8px', fontSize: '0.73rem', lineHeight: 1.45, color: '#cbd5e1' }}>
              {objectRemovalProgress.isDownloading
                ? 'Object Removal uses advanced AI technology to reconstruct the area behind unwanted objects. A one-time download of approximately 198.4 MiB is required. The downloaded model is cached in your browser for future use.'
                : 'The selected area is being intelligently filled using surrounding image details. This may take a few moments.'}
            </p>
          )}

          <div style={{ fontSize: '0.72rem', fontWeight: 500, color: objectRemovalProgress.error ? '#fecaca' : '#a78bfa', marginBottom: 10 }}>
            {objectRemovalProgress.detailMessage}
          </div>

          {!objectRemovalProgress.error && (
            <div
              style={{
                width: '100%',
                height: 5,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.12)',
                overflow: 'hidden',
                marginBottom: 12,
              }}
            >
              {objectRemovalProgress.isDownloading && typeof objectRemovalProgress.downloadPercent === 'number' ? (
                <div
                  data-testid="object-removal-download-bar"
                  style={{
                    width: `${Math.max(2, objectRemovalProgress.downloadPercent)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, #8b5cf6, #c084fc)',
                    transition: 'width 200ms ease-out',
                  }}
                />
              ) : (
                <div
                  data-testid="object-removal-indeterminate-bar"
                  style={{
                    width: '45%',
                    height: '100%',
                    borderRadius: 999,
                    background: 'linear-gradient(90deg, #8b5cf6, #c084fc)',
                    animation: 'pulse 1.2s ease-in-out infinite',
                  }}
                />
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            {objectRemovalProgress.error ? (
              <>
                <button
                  type="button"
                  data-testid="object-removal-error-dismiss-btn"
                  onClick={() => setObjectRemovalProgress(null)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 7,
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    background: 'transparent',
                    color: '#cbd5e1',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  data-testid="object-removal-retry-btn"
                  onClick={handleExecuteObjectRemoval}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 7,
                    border: 'none',
                    background: '#7c3aed',
                    color: '#ffffff',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Retry
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="object-removal-run-cancel-btn"
                onClick={handleCancelObjectRemoval}
                style={{
                  padding: '5px 12px',
                  borderRadius: 7,
                  border: '1px solid rgba(148, 163, 184, 0.28)',
                  background: 'rgba(255, 255, 255, 0.07)',
                  color: '#f1f5f9',
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Background Removal Progress Toast */}
      {bgRemovalProgress && (
        <div
          data-testid="bg-removal-progress"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: saveToast ? 76 : 34,
            right: 20,
            zIndex: 1210,
            minWidth: 240,
            maxWidth: 320,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'rgba(20, 22, 42, 0.96)',
            border: '1px solid rgba(168, 85, 247, 0.65)',
            color: '#f3e8ff',
            fontSize: '0.78rem',
            fontWeight: 600,
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.5)',
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
            <span>{bgRemovalProgress.message || 'Removing background…'}</span>
            <span>{Math.round(bgRemovalProgress.percent || 0)}%</span>
          </div>
          <div
            style={{
              width: '100%',
              height: 4,
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.14)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.max(4, Math.min(100, Math.round(bgRemovalProgress.percent || 0)))}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #a855f7, #ec4899)',
                transition: 'width 180ms ease-out',
              }}
            />
          </div>
        </div>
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