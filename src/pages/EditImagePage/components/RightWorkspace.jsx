import { useState } from 'react';
import {
  SlidersHorizontal,
  Layers as LayersIcon,
  Clock,
  ChevronRight,
  ChevronLeft,
  X,
} from 'lucide-react';
import { LayersPanel } from './LayersPanel';
import { PropertiesPanel } from './PropertiesPanel';
import { HistoryPanel } from './HistoryPanel';
import { useRef } from 'react';
import { DockablePanelHost } from './DockablePanels/DockablePanelHost';
import { useNumericPanelEnhancer } from '../utils/numericInputUtils';
import { FontSettingsModal } from './FontSettingsModal';
import { ChannelsPanel } from './ChannelsPanel';
import { closePanel } from './DockablePanels/panelManagerState';

export function RightWorkspace({
  // Global / Document State
  hasImage = false,
  currentWidth,
  currentHeight,
  zoom = 1,
  // Layers State & Handlers
  layers = [],
  selectedLayer,
  selectedLayerId,
  selectedLayerIds = [],
  onSelectLayers,
  onSelectLayer,
  onUpdateLayer,
  adjustingShapeImageId = null,
  onToggleAdjustShapeImage,
  onOpenWarpText,
  activeMaskLayerId = null,
  onSelectMaskTarget,
  onAddBlankLayer,
  onAddBlankLayerAbove,
  onAddBlankLayerBelow,
  onAddGroup,
  onGroupSelected,
  onUngroup,
  onToggleGroupExpand,
  onExpandAllGroups,
  onCollapseAllGroups,
  onDuplicateLayer,
  onDuplicateLayers,
  onDuplicateInto,
  onDeleteLayer,
  onDeleteLayers,
  onMoveLayer,
  onMoveLayers,
  onBringToFront,
  onSendToBack,
  onToggleLock,
  onToggleHide,
  onRenameLayer,
  onReorderLayers,
  onOpenBlendingOptions,
  onToggleClippingMask,
  onAddLayerMask,
  onDeleteLayerMask,
  onMergeLayers,
  onFreeTransform,
  onRasterizeLayer,
  onConvertToSmartObject,
  sourceDocId = null,
  onTransferLayer = null,
  // History State & Handlers
  history = [],
  historyIndex = -1,
  onJumpToHistory,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onResetOriginal,
  canReset = false,
  // Tools / Canvas Settings for Properties Panel
  activeTool = 'move',
  onSelectTool,
  shapeToolOptions,
  onUpdateShapeToolOptions,
  onAddShape,
  foregroundColor = '#000000',
  onForegroundColorChange,
  backgroundColor = '#FFFFFF',
  onBackgroundColorChange,
  lockAspectRatio = true,
  onToggleLockAspect,
  onScalePreset,
  resizeWidth,
  resizeHeight,
  onResizeWidthChange,
  onResizeHeightChange,
  onApplyResize,
  cropPreset,
  onSelectCropPreset,
  cropBox,
  onApplyCrop,
  onCancelCrop,
  rotateAngle,
  flipH,
  flipV,
  onAngleChange,
  onFlipH,
  onFlipV,
  onResetRotation,
  onApplyRotate,
  canvasWidth,
  canvasHeight,
  onCanvasWidthChange,
  onCanvasHeightChange,
  canvasBgOption,
  onCanvasBgOptionChange,
  canvasCustomColor,
  onCanvasCustomColorChange,
  onApplyCanvas,
  textSettings,
  onUpdateTextSettings,
  inputLanguage = 'en',
  onInputLanguageChange,
  brushSize,
  onBrushSizeChange,
  brushHardness,
  onBrushHardnessChange,
  brushOpacity,
  onBrushOpacityChange,
  eraserSize,
  onEraserSizeChange,
  eraserHardness,
  onEraserHardnessChange,
  eraserOpacity,
  onEraserOpacityChange,
  bgEraserSize,
  onBgEraserSizeChange,
  bgEraserHardness,
  onBgEraserHardnessChange,
  bgEraserTolerance,
  onBgEraserToleranceChange,
  bgEraserSampling,
  onBgEraserSamplingChange,
  bgEraserLimits,
  onBgEraserLimitsChange,
  bgEraserProtectFg,
  onBgEraserProtectFgChange,
  magicEraserTolerance,
  onMagicEraserToleranceChange,
  magicEraserContiguous,
  onMagicEraserContiguousChange,
  magicEraserAntiAlias,
  onMagicEraserAntiAliasChange,
  magicEraserFeather,
  onMagicEraserFeatherChange,
  magicEraserOpacity,
  onMagicEraserOpacityChange,
  magicEraserSampleAllLayers,
  onMagicEraserSampleAllLayersChange,
  smartBgEdgeRefine,
  onSmartBgEdgeRefineChange,
  smartBgProcessing,
  onRunSmartBgRemove,
  onToggleLayerMaskEnabled,
  onInvertLayerMask,
  onApplyLayerMask,
  onClearEraser,
  mobileOpenTab = null,
  onCloseMobilePanel,
  onSelectMobileTab,
  workspaceRef,
  panelState,
  setPanelState,
  activeTextDraft = null,
  editingTextLayerId = null,
  textSelection = null,
  onUpdateTextFormatting,
  isAssetsOpen = false,
  onToggleAssets,
}) {
  const propsPanelRef = useRef(null);
  useNumericPanelEnhancer(propsPanelRef);

  const renderPanelContent = (panelId) => {
    if (panelId === 'properties') {
      return (
        <div ref={propsPanelRef} data-testid="properties-panel" style={{ height: '100%', overflowY: 'auto' }}>
          <PropertiesPanel
            hasImage={hasImage}
            activeTool={activeTool}
            onSelectTool={onSelectTool}
            shapeToolOptions={shapeToolOptions}
            onUpdateShapeToolOptions={onUpdateShapeToolOptions}
            onAddShape={onAddShape}
            selectedLayer={selectedLayer}
            selectedLayerId={selectedLayerId}
            onUpdateLayer={onUpdateLayer}
            onUpdateTextFormatting={onUpdateTextFormatting}
            adjustingShapeImageId={adjustingShapeImageId}
            onToggleAdjustShapeImage={onToggleAdjustShapeImage}
            onOpenWarpText={onOpenWarpText}
            onDeleteLayer={onDeleteLayer}
            onDuplicateLayer={onDuplicateLayer}
            currentWidth={currentWidth}
            currentHeight={currentHeight}
            zoom={zoom}
            layers={layers}
            foregroundColor={foregroundColor}
            onForegroundColorChange={onForegroundColorChange}
            backgroundColor={backgroundColor}
            onBackgroundColorChange={onBackgroundColorChange}
            lockAspectRatio={lockAspectRatio}
            onToggleLockAspect={onToggleLockAspect}
            onScalePreset={onScalePreset}
            resizeWidth={resizeWidth}
            resizeHeight={resizeHeight}
            onResizeWidthChange={onResizeWidthChange}
            onResizeHeightChange={onResizeHeightChange}
            onApplyResize={onApplyResize}
            cropPreset={cropPreset}
            onSelectCropPreset={onSelectCropPreset}
            cropBox={cropBox}
            onApplyCrop={onApplyCrop}
            onCancelCrop={onCancelCrop}
            rotateAngle={rotateAngle}
            flipH={flipH}
            flipV={flipV}
            onAngleChange={onAngleChange}
            onFlipH={onFlipH}
            onFlipV={onFlipV}
            onResetRotation={onResetRotation}
            onApplyRotate={onApplyRotate}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            onCanvasWidthChange={onCanvasWidthChange}
            onCanvasHeightChange={onCanvasHeightChange}
            canvasBgOption={canvasBgOption}
            onCanvasBgOptionChange={onCanvasBgOptionChange}
            canvasCustomColor={canvasCustomColor}
            onCanvasCustomColorChange={onCanvasCustomColorChange}
            onApplyCanvas={onApplyCanvas}
            textSettings={textSettings}
            onUpdateTextSettings={onUpdateTextSettings}
            inputLanguage={inputLanguage}
            onInputLanguageChange={onInputLanguageChange}
            brushSize={brushSize}
            onBrushSizeChange={onBrushSizeChange}
            brushHardness={brushHardness}
            onBrushHardnessChange={onBrushHardnessChange}
            brushOpacity={brushOpacity}
            onBrushOpacityChange={onBrushOpacityChange}
            eraserSize={eraserSize}
            onEraserSizeChange={onEraserSizeChange}
            eraserHardness={eraserHardness}
            onEraserHardnessChange={onEraserHardnessChange}
            eraserOpacity={eraserOpacity}
            onEraserOpacityChange={onEraserOpacityChange}
            bgEraserSize={bgEraserSize}
            onBgEraserSizeChange={onBgEraserSizeChange}
            bgEraserHardness={bgEraserHardness}
            onBgEraserHardnessChange={onBgEraserHardnessChange}
            bgEraserTolerance={bgEraserTolerance}
            onBgEraserToleranceChange={onBgEraserToleranceChange}
            bgEraserSampling={bgEraserSampling}
            onBgEraserSamplingChange={onBgEraserSamplingChange}
            bgEraserLimits={bgEraserLimits}
            onBgEraserLimitsChange={onBgEraserLimitsChange}
            bgEraserProtectFg={bgEraserProtectFg}
            onBgEraserProtectFgChange={onBgEraserProtectFgChange}
            magicEraserTolerance={magicEraserTolerance}
            onMagicEraserToleranceChange={onMagicEraserToleranceChange}
            magicEraserContiguous={magicEraserContiguous}
            onMagicEraserContiguousChange={onMagicEraserContiguousChange}
            magicEraserAntiAlias={magicEraserAntiAlias}
            onMagicEraserAntiAliasChange={onMagicEraserAntiAliasChange}
            magicEraserFeather={magicEraserFeather}
            onMagicEraserFeatherChange={onMagicEraserFeatherChange}
            magicEraserOpacity={magicEraserOpacity}
            onMagicEraserOpacityChange={onMagicEraserOpacityChange}
            magicEraserSampleAllLayers={magicEraserSampleAllLayers}
            onMagicEraserSampleAllLayersChange={onMagicEraserSampleAllLayersChange}
            smartBgEdgeRefine={smartBgEdgeRefine}
            onSmartBgEdgeRefineChange={onSmartBgEdgeRefineChange}
            smartBgProcessing={smartBgProcessing}
            onRunSmartBgRemove={onRunSmartBgRemove}
            onToggleLayerMaskEnabled={onToggleLayerMaskEnabled}
            onInvertLayerMask={onInvertLayerMask}
            onApplyLayerMask={onApplyLayerMask}
            onDeleteLayerMask={onDeleteLayerMask}
            activeMaskLayerId={activeMaskLayerId}
            onClearEraser={onClearEraser}
          />
        </div>
      );
    }

    if (panelId === 'layers') {
      return (
        <LayersPanel
          hasImage={hasImage}
          layers={layers}
          selectedLayerId={selectedLayerId}
          selectedLayerIds={selectedLayerIds}
          onSelectLayers={onSelectLayers}
          onSelectLayer={onSelectLayer}
          onUpdateLayer={onUpdateLayer}
          activeMaskLayerId={activeMaskLayerId}
          onSelectMaskTarget={onSelectMaskTarget}
          onAddBlankLayer={onAddBlankLayer}
          onAddBlankLayerAbove={onAddBlankLayerAbove}
          onAddBlankLayerBelow={onAddBlankLayerBelow}
          onAddGroup={onAddGroup}
          onGroupSelected={onGroupSelected}
          onUngroup={onUngroup}
          onToggleGroupExpand={onToggleGroupExpand}
          onExpandAllGroups={onExpandAllGroups}
          onCollapseAllGroups={onCollapseAllGroups}
          onDuplicateLayer={onDuplicateLayer}
          onDuplicateLayers={onDuplicateLayers}
          onDuplicateInto={onDuplicateInto}
          onDeleteLayer={onDeleteLayer}
          onDeleteLayers={onDeleteLayers}
          onMoveLayer={onMoveLayer}
          onMoveLayers={onMoveLayers}
          onBringToFront={onBringToFront}
          onSendToBack={onSendToBack}
          onToggleLock={onToggleLock}
          onToggleHide={onToggleHide}
          onRenameLayer={onRenameLayer}
          onReorderLayers={onReorderLayers}
          onOpenBlendingOptions={onOpenBlendingOptions}
          onToggleClippingMask={onToggleClippingMask}
          onAddLayerMask={onAddLayerMask}
          onDeleteLayerMask={onDeleteLayerMask}
          onMergeLayers={onMergeLayers}
          onFreeTransform={onFreeTransform}
          onRasterizeLayer={onRasterizeLayer}
          onConvertToSmartObject={onConvertToSmartObject}
          sourceDocId={sourceDocId}
          onTransferLayer={onTransferLayer}
        />
      );
    }

    if (panelId === 'history') {
      return (
        <HistoryPanel
          history={history}
          historyIndex={historyIndex}
          onJumpToHistory={onJumpToHistory}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          onResetOriginal={onResetOriginal}
          canReset={canReset}
        />
      );
    }

    if (panelId === 'character' || panelId === 'paragraph' || panelId === 'effects') {
      const fsTarget = activeTextDraft
        ? { ...activeTextDraft, id: 'draft', type: 'text' }
        : selectedLayer?.type === 'text'
          ? selectedLayer
          : {
              id: '__default_text__',
              type: 'text',
              fontFamily: textSettings?.fontFamily || 'Poppins',
              fontWeight: textSettings?.fontWeight || 'bold',
              fontSize: textSettings?.fontSize || 48,
              lineHeight: textSettings?.lineHeight || 1.2,
              letterSpacing: textSettings?.letterSpacing || 0,
              textAlign: textSettings?.textAlign || 'left',
              color: textSettings?.color || foregroundColor || '#FFFFFF',
              text: '',
            };
      return (
        <FontSettingsModal
          isOpen
          embedded
          forcedTab={panelId === 'character' ? null : panelId}
          layer={fsTarget}
          textSelection={editingTextLayerId === fsTarget.id ? textSelection : null}
          onUpdateCharacter={(changes) => {
            if (fsTarget.id === '__default_text__') {
              onUpdateTextSettings?.(changes);
            } else if (fsTarget.id === 'draft') {
              onUpdateLayer?.('draft', changes, false);
            } else {
              onUpdateTextFormatting?.(changes, false);
            }
          }}
          onUpdateParagraph={(changes) => {
            if (fsTarget.id === '__default_text__') {
              onUpdateTextSettings?.(changes);
            } else if (fsTarget.id === 'draft') {
              onUpdateLayer?.('draft', changes, false);
            } else {
              onUpdateTextFormatting?.(changes, true);
            }
          }}
          onUpdateLayerRaw={(changes, commit = true) => {
            if (fsTarget.id === '__default_text__') {
              onUpdateTextSettings?.(changes);
            } else {
              onUpdateLayer?.(fsTarget.id, changes, commit);
            }
          }}
          onClose={() => setPanelState((prev) => closePanel(prev, panelId))}
        />
      );
    }

    if (panelId === 'channels') {
      return (
        <ChannelsPanel
          hasImage={hasImage}
          currentWidth={currentWidth}
          currentHeight={currentHeight}
          hasAlpha={canvasBgOption === 'transparent' || layers.some((l) => l.opacity < 100 || l.mask?.enabled)}
        />
      );
    }

    return null;
  };

  return (
    <DockablePanelHost
      hasImage={hasImage}
      workspaceRef={workspaceRef}
      panelState={panelState}
      setPanelState={setPanelState}
      renderPanelContent={renderPanelContent}
      isAssetsOpen={isAssetsOpen}
      onToggleAssets={onToggleAssets}
      mobileOpenTab={mobileOpenTab}
      onCloseMobilePanel={onCloseMobilePanel}
      onSelectMobileTab={onSelectMobileTab}
    />
  );
}

export default RightWorkspace;
