import { useCallback, useRef } from 'react';
import { renderCompositeRegion } from '../utils/retouchEngine';
import { generateSmartBackgroundMask } from '../utils/smartBgRemover';
import {
  docPointToLayerLocal,
  buildLayerSelectionAlphaMask,
  buildSelectionClipCanvas,
  drawNormalEraserSegment,
  compositeNormalEraserStroke,
  sampleBufferColor,
  computeSobelEdgeMap,
  applyBackgroundEraserDab,
  applyMagicEraserAtPoint,
  parseHexColor,
} from '../utils/eraserEngine';

export function useEraserAndSmartBg({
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
}) {
  const eraserStrokeRef = useRef(null);
  const eraserRafRef = useRef(null);
  const smartBgRunIdRef = useRef(0);

  const resolveEditableEraserTarget = useCallback(
    (docX, docY, allowMaskTarget = false) => {
      const allLayers = layersRef.current || [];
      const activeId = selectedLayerIdRef.current || selectedLayerId;
      let targetLayer = allLayers.find((l) => l.id === activeId) || null;

      if (!targetLayer) {
        const hits = findHitLayersAtPoint(docX, docY, allLayers, null, []);
        targetLayer =
          hits.find(
            (l) =>
              !l.locked &&
              !l.hidden &&
              l.type !== 'text' &&
              l.type !== 'shape' &&
              l.type !== 'group' &&
              !l.isGroup
          ) ||
          allLayers.find((l) => !l.locked && !l.hidden && l.type === 'image') ||
          hits[0] ||
          null;
        if (targetLayer) {
          handleSelectLayer(targetLayer.id, false, false);
        }
      }

      if (!targetLayer) {
        setError('Select an unlocked raster or image layer before using an eraser tool.');
        return null;
      }
      if (targetLayer.locked) {
        setError('Selected layer is locked. Unlock it in the Layers panel to edit.');
        return null;
      }
      if (targetLayer.hidden || isLayerEffectivelyHidden(targetLayer, allLayers)) {
        setError('Selected layer is hidden. Show it in the Layers panel to edit.');
        return null;
      }
      if (
        allowMaskTarget &&
        activeMaskLayerId &&
        activeMaskLayerId === targetLayer.id &&
        targetLayer.mask
      ) {
        return { layer: targetLayer, editingMask: true };
      }
      if (
        targetLayer.type === 'text' ||
        targetLayer.type === 'shape' ||
        targetLayer.type === 'group' ||
        targetLayer.isGroup
      ) {
        setError(
          'Cannot erase directly on a vector, text, or group layer. Rasterize it or add a Layer Mask first.'
        );
        return null;
      }
      return { layer: targetLayer, editingMask: false };
    },
    [
      layersRef,
      selectedLayerIdRef,
      selectedLayerId,
      activeMaskLayerId,
      handleSelectLayer,
      setError,
      findHitLayersAtPoint,
      isLayerEffectivelyHidden,
    ]
  );

  const syncLayerUrlToBackgroundIfNeeded = useCallback(
    (layerId, dataUrl, nextLayers) => {
      if (layerId !== 'background') return;
      setCurrentDataUrl(dataUrl);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (activeCanvas) {
          const ctx = activeCanvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
            ctx.drawImage(img, 0, 0, activeCanvas.width, activeCanvas.height);
          }
        }
      };
      img.src = dataUrl;
      if (canvasBgOption === 'white') {
        const otherOpaqueBg = (nextLayers || []).some(
          (l) =>
            l.id !== 'background' &&
            !l.hidden &&
            l.type === 'image' &&
            (l.width || 0) >= (currentWidth || 0)
        );
        if (!otherOpaqueBg) {
          setCanvasBgOption('transparent');
        }
      }
    },
    [activeCanvas, canvasBgOption, currentWidth, setCanvasBgOption, setCurrentDataUrl]
  );

  const syncEraserPreviewToLayer = useCallback(
    (state, forceImmediate = false) => {
      if (!state || !state.previewCanvas) return;
      const flush = () => {
        eraserRafRef.current = null;
        if (!eraserStrokeRef.current && !forceImmediate) return;
        const previewUrl = state.previewCanvas.toDataURL('image/png');
        const nextLayers = (layersRef.current || []).map((l) => {
          if (l.id !== state.layerId) return l;
          if (state.editingMask && l.mask) {
            return {
              ...l,
              mask: {
                ...l.mask,
                enabled: true,
                dataUrl: previewUrl,
              },
            };
          }
          return {
            ...l,
            type: 'image',
            dataUrl: previewUrl,
            origWidth: state.layerW,
            origHeight: state.layerH,
          };
        });
        layersRef.current = nextLayers;
        setLayers(nextLayers);
      };

      if (forceImmediate) {
        if (eraserRafRef.current) {
          cancelAnimationFrame(eraserRafRef.current);
          eraserRafRef.current = null;
        }
        flush();
        return;
      }
      if (!eraserRafRef.current) {
        eraserRafRef.current = requestAnimationFrame(flush);
      }
    },
    [layersRef, setLayers]
  );

  const advanceEraserStroke = useCallback((state, lx, ly, pressure = 1) => {
    if (!state) return;
    if (state.toolMode === 'background-eraser') {
      const dist = Math.hypot(lx - state.lastX, ly - state.lastY);
      const step = Math.max(1, state.size / 4);
      const steps = Math.max(1, Math.ceil(dist / step));
      let anyChanged = false;

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ix = state.lastX + (lx - state.lastX) * t;
        const iy = state.lastY + (ly - state.lastY) * t;
        const targetRgb =
          state.sampling === 'continuous'
            ? sampleBufferColor(state.origData, state.layerW, state.layerH, ix, iy)
            : state.sampledTargetRgb;
        if (
          applyBackgroundEraserDab({
            imageData: state.imageData,
            origData: state.origData,
            edgeMap: state.edgeMap,
            maxEraseMap: state.maxEraseMap,
            cx: ix,
            cy: iy,
            radius: Math.max(1, state.size / 2),
            hardness: state.hardness,
            tolerance: state.tolerance,
            targetRgb,
            limits: state.limits,
            protectForeground: state.protectFg,
            fgRgb: state.fgRgb,
            selectionMask: state.selectionAlpha,
          })
        ) {
          anyChanged = true;
          state.changed = true;
        }
      }
      state.lastX = lx;
      state.lastY = ly;
      if (anyChanged) {
        const pCtx = state.previewCanvas.getContext('2d');
        pCtx.putImageData(state.imageData, 0, 0);
      }
      return;
    }

    const sCtx = state.strokeCanvas.getContext('2d');
    drawNormalEraserSegment(
      sCtx,
      state.lastX,
      state.lastY,
      lx,
      ly,
      state.size,
      state.hardness,
      pressure
    );
    state.lastX = lx;
    state.lastY = ly;
    compositeNormalEraserStroke(
      state.baseCanvas,
      state.strokeCanvas,
      state.previewCanvas,
      state.opacity,
      state.selectionClipCanvas
    );
    state.changed = true;
  }, []);

  const finalizeEraserStroke = useCallback(
    (state) => {
      if (!state) return;
      state.active = false;
      if (eraserStrokeRef.current === state) {
        eraserStrokeRef.current = null;
      }
      if (!state.ready || !state.changed) return;

      syncEraserPreviewToLayer(state, true);
      const finalUrl = state.previewCanvas.toDataURL('image/png');
      if (!state.editingMask) {
        syncLayerUrlToBackgroundIfNeeded(state.layerId, finalUrl, layersRef.current);
      }

      const label = state.editingMask
        ? 'Erase Layer Mask'
        : state.toolMode === 'background-eraser'
          ? 'Background Eraser'
          : 'Eraser Stroke';
      pushHistory(null, layersRef.current, label);
      markActiveDocDirty();
    },
    [
      syncEraserPreviewToLayer,
      syncLayerUrlToBackgroundIfNeeded,
      layersRef,
      pushHistory,
      markActiveDocDirty,
    ]
  );

  const handleEraseStart = (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;

    const toolMode = activeTool === 'background-eraser' ? 'background-eraser' : 'eraser';
    const resolved = resolveEditableEraserTarget(docX, docY, toolMode === 'eraser');
    if (!resolved) return;

    setError('');
    const { layer: targetLayer, editingMask } = resolved;
    const { x: lx, y: ly } = docPointToLayerLocal(docX, docY, targetLayer);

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

    const selectionAlpha = buildLayerSelectionAlphaMask(activeSelection, {
      ...targetLayer,
      width: layerW,
      height: layerH,
    });
    const selectionClipCanvas = selectionAlpha
      ? buildSelectionClipCanvas(selectionAlpha, layerW, layerH)
      : null;

    const state = {
      active: true,
      toolMode,
      editingMask,
      layerId: targetLayer.id,
      targetLayer,
      layerW,
      layerH,
      baseCanvas,
      strokeCanvas,
      previewCanvas,
      selectionAlpha,
      selectionClipCanvas,
      lastX: lx,
      lastY: ly,
      size: toolMode === 'background-eraser' ? bgEraserSize : eraserSize,
      hardness: toolMode === 'background-eraser' ? bgEraserHardness : eraserHardness,
      opacity: eraserOpacity,
      tolerance: bgEraserTolerance,
      sampling: bgEraserSampling,
      limits: bgEraserLimits,
      protectFg: bgEraserProtectFg,
      fgRgb: parseHexColor(foregroundColorRef.current || '#000000'),
      bgRgb: parseHexColor(backgroundColorRef.current || '#FFFFFF'),
      sampledTargetRgb: null,
      imageData: null,
      origData: null,
      edgeMap: null,
      maxEraseMap: null,
      pendingPoints: [],
      endedEarly: false,
      changed: false,
      ready: false,
    };

    eraserStrokeRef.current = state;

    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    const beginErasingOnReady = (sourceImg = null) => {
      if (eraserStrokeRef.current !== state) return;
      const bCtx = state.baseCanvas.getContext('2d', { willReadFrequently: true });
      if (sourceImg && bCtx) {
        bCtx.drawImage(sourceImg, 0, 0, layerW, layerH);
      }
      state.ready = true;

      if (state.toolMode === 'background-eraser') {
        const imgData = bCtx.getImageData(0, 0, layerW, layerH);
        state.imageData = imgData;
        state.origData = new Uint8ClampedArray(imgData.data);
        state.maxEraseMap = new Float32Array(layerW * layerH);
        if (state.limits === 'find-edges') {
          state.edgeMap = computeSobelEdgeMap(state.origData, layerW, layerH);
        }
        state.sampledTargetRgb =
          state.sampling === 'background'
            ? state.bgRgb
            : sampleBufferColor(state.origData, layerW, layerH, state.lastX, state.lastY);

        const didChange = applyBackgroundEraserDab({
          imageData: state.imageData,
          origData: state.origData,
          edgeMap: state.edgeMap,
          maxEraseMap: state.maxEraseMap,
          cx: state.lastX,
          cy: state.lastY,
          radius: Math.max(1, state.size / 2),
          hardness: state.hardness,
          tolerance: state.tolerance,
          targetRgb: state.sampledTargetRgb,
          limits: state.limits,
          protectForeground: state.protectFg,
          fgRgb: state.fgRgb,
          selectionMask: state.selectionAlpha,
        });
        if (didChange) state.changed = true;
        const pCtx = state.previewCanvas.getContext('2d');
        pCtx.putImageData(state.imageData, 0, 0);
      } else {
        const sCtx = state.strokeCanvas.getContext('2d');
        const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;
        drawNormalEraserSegment(
          sCtx,
          state.lastX,
          state.lastY,
          state.lastX,
          state.lastY,
          state.size,
          state.hardness,
          pressure
        );
        compositeNormalEraserStroke(
          state.baseCanvas,
          state.strokeCanvas,
          state.previewCanvas,
          state.opacity,
          state.selectionClipCanvas
        );
        state.changed = true;
      }

      if (state.pendingPoints.length > 0) {
        const queued = state.pendingPoints;
        state.pendingPoints = [];
        for (const pt of queued) {
          advanceEraserStroke(state, pt.x, pt.y, pt.pressure);
        }
      }

      if (state.endedEarly || !state.active) {
        finalizeEraserStroke(state);
      } else {
        syncEraserPreviewToLayer(state, true);
      }
    };

    const existingUrl = editingMask
      ? targetLayer.mask?.dataUrl
      : targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : null);

    if (existingUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => beginErasingOnReady(img);
      img.onerror = () => beginErasingOnReady(null);
      img.src = existingUrl;
    } else {
      beginErasingOnReady(null);
    }

    const handleGlobalEraseMove = (mEvt) => {
      if (!eraserStrokeRef.current?.active) {
        window.removeEventListener('pointermove', handleGlobalEraseMove);
        window.removeEventListener('pointerup', handleGlobalEraseUp);
        window.removeEventListener('pointercancel', handleGlobalEraseUp);
        return;
      }
      handleEraseMove(mEvt);
    };
    const handleGlobalEraseUp = () => {
      window.removeEventListener('pointermove', handleGlobalEraseMove);
      window.removeEventListener('pointerup', handleGlobalEraseUp);
      window.removeEventListener('pointercancel', handleGlobalEraseUp);
      if (eraserStrokeRef.current?.active) {
        handleEraseEnd();
      }
    };
    window.addEventListener('pointermove', handleGlobalEraseMove);
    window.addEventListener('pointerup', handleGlobalEraseUp);
    window.addEventListener('pointercancel', handleGlobalEraseUp);
  };

  const handleEraseMove = (e) => {
    setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
    const state = eraserStrokeRef.current;
    if (!state || !state.active || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;
    const { x: lx, y: ly } = docPointToLayerLocal(docX, docY, state.targetLayer);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1;

    if (!state.ready) {
      state.pendingPoints.push({ x: lx, y: ly, pressure });
      return;
    }

    advanceEraserStroke(state, lx, ly, pressure);
    if (state.changed) {
      syncEraserPreviewToLayer(state, false);
    }
  };

  const handleEraseEnd = () => {
    const state = eraserStrokeRef.current;
    if (!state || !state.active) return;
    if (!state.ready) {
      state.endedEarly = true;
      state.active = false;
      return;
    }
    finalizeEraserStroke(state);
  };

  const handleMagicEraseClick = async (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;

    const resolved = resolveEditableEraserTarget(docX, docY, false);
    if (!resolved) return;
    const { layer: targetLayer } = resolved;

    const { x: lx, y: ly } = docPointToLayerLocal(docX, docY, targetLayer);
    const layerW = Math.max(1, Math.round(targetLayer.width || currentWidth || 800));
    const layerH = Math.max(1, Math.round(targetLayer.height || currentHeight || 600));

    if (lx < 0 || ly < 0 || lx >= layerW || ly >= layerH) {
      setError('Click inside the selected image layer to apply Magic Eraser.');
      return;
    }

    const existingUrl =
      targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : null);
    if (!existingUrl) return;

    setError('');
    const img = await new Promise((resolve) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = existingUrl;
    });
    if (!img) return;

    const canvas = document.createElement('canvas');
    canvas.width = layerW;
    canvas.height = layerH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, layerW, layerH);
    const targetImageData = ctx.getImageData(0, 0, layerW, layerH);

    let sampleImageData = null;
    if (magicEraserSampleAllLayers) {
      const compCanvas = await renderCompositeRegion({
        layers: layersRef.current || [],
        selectedLayerId: targetLayer.id,
        sampleMode: 'all',
        canvasBgOption,
        canvasCustomColor,
        currentWidth,
        currentHeight,
        currentDataUrl,
        regionX: Math.round(targetLayer.x || 0),
        regionY: Math.round(targetLayer.y || 0),
        regionW: layerW,
        regionH: layerH,
      });
      const compCtx = compCanvas.getContext('2d', { willReadFrequently: true });
      if (compCtx) sampleImageData = compCtx.getImageData(0, 0, layerW, layerH);
    }

    const selectionAlpha = buildLayerSelectionAlphaMask(activeSelection, {
      ...targetLayer,
      width: layerW,
      height: layerH,
    });

    const result = applyMagicEraserAtPoint({
      targetImageData,
      sampleImageData,
      seedX: lx,
      seedY: ly,
      tolerance: magicEraserTolerance,
      contiguous: magicEraserContiguous,
      antiAlias: magicEraserAntiAlias,
      feather: magicEraserFeather,
      opacity: magicEraserOpacity,
      selectionMask: selectionAlpha,
    });

    if (!result.changed) return;

    ctx.putImageData(targetImageData, 0, 0);
    const erasedUrl = canvas.toDataURL('image/png');
    const nextLayers = (layersRef.current || []).map((l) =>
      l.id === targetLayer.id
        ? { ...l, type: 'image', dataUrl: erasedUrl, origWidth: layerW, origHeight: layerH }
        : l
    );
    layersRef.current = nextLayers;
    setLayers(nextLayers);
    syncLayerUrlToBackgroundIfNeeded(targetLayer.id, erasedUrl, nextLayers);
    pushHistory(null, nextLayers, 'Magic Eraser');
    markActiveDocDirty();
  };

  const handleRunSmartBgRemove = useCallback(
    async (explicitLayerId = null) => {
      const allLayers = layersRef.current || [];
      const targetId = explicitLayerId || selectedLayerIdRef.current || selectedLayerId;
      const targetLayer = allLayers.find((l) => l.id === targetId) || null;

      if (!targetLayer) {
        setError(
          'Select an image layer in the Layers panel or click an image on the canvas to remove its background.'
        );
        return;
      }
      if (targetLayer.locked) {
        setError('Selected layer is locked. Unlock it in the Layers panel to remove its background.');
        return;
      }
      if (targetLayer.hidden || isLayerEffectivelyHidden(targetLayer, allLayers)) {
        setError('Selected layer is hidden. Make it visible first.');
        return;
      }
      const sourceUrl =
        targetLayer.dataUrl || (targetLayer.id === 'background' ? currentDataUrl : null);
      if (targetLayer.type !== 'image' || !sourceUrl) {
        setError('Smart Background Remover requires a raster photo or image layer.');
        return;
      }

      const runId = ++smartBgRunIdRef.current;
      setError('');
      setSmartBgStatus({
        active: true,
        progress: 8,
        message: 'Preparing Smart Background Remover...',
        layerId: targetLayer.id,
      });

      try {
        const rawW = Math.max(
          1,
          Math.round(targetLayer.origWidth || targetLayer.width || currentWidth || 800)
        );
        const rawH = Math.max(
          1,
          Math.round(targetLayer.origHeight || targetLayer.height || currentHeight || 600)
        );
        const maxMaskSide = 1400;
        const scale = Math.min(1, maxMaskSide / Math.max(rawW, rawH));
        const maskW = Math.max(32, Math.round(rawW * scale));
        const maskH = Math.max(32, Math.round(rawH * scale));

        const result = await generateSmartBackgroundMask(sourceUrl, {
          edgeRefinement: smartBgEdgeRefine,
          width: maskW,
          height: maskH,
          onProgress: ({ progress, message }) => {
            if (smartBgRunIdRef.current !== runId) return;
            setSmartBgStatus({
              active: true,
              progress: progress ?? 50,
              message: message || 'Processing subject mask...',
              layerId: targetLayer.id,
            });
          },
        });

        if (smartBgRunIdRef.current !== runId) return;

        const latestLayers = layersRef.current || [];
        if (!latestLayers.some((l) => l.id === targetLayer.id)) {
          setSmartBgStatus({ active: false, progress: 0, message: '', layerId: null });
          return;
        }

        const nextLayers = latestLayers.map((l) =>
          l.id === targetLayer.id
            ? {
                ...l,
                mask: {
                  enabled: true,
                  dataUrl: result.maskDataUrl,
                  generator: 'smart-bg-remover',
                  edgeRefinement: smartBgEdgeRefine,
                },
              }
            : l
        );
        layersRef.current = nextLayers;
        setLayers(nextLayers);
        applyLayerSelection([targetLayer.id], targetLayer.id, nextLayers);

        if (targetLayer.id === 'background' && canvasBgOption === 'white') {
          const otherOpaque = nextLayers.some(
            (l) => l.id !== 'background' && !l.hidden && l.type === 'image'
          );
          if (!otherOpaque) {
            setCanvasBgOption('transparent');
          }
        }

        pushHistory(null, nextLayers, 'Smart Background Remover');
        markActiveDocDirty();
      } catch (err) {
        if (smartBgRunIdRef.current === runId) {
          setError(err?.message || 'Smart Background Remover could not isolate the subject.');
        }
      } finally {
        if (smartBgRunIdRef.current === runId) {
          setSmartBgStatus({ active: false, progress: 0, message: '', layerId: null });
        }
      }
    },
    [
      layersRef,
      selectedLayerIdRef,
      selectedLayerId,
      currentDataUrl,
      currentWidth,
      currentHeight,
      smartBgEdgeRefine,
      applyLayerSelection,
      canvasBgOption,
      setCanvasBgOption,
      pushHistory,
      markActiveDocDirty,
      setError,
      setSmartBgStatus,
      setLayers,
      isLayerEffectivelyHidden,
    ]
  );

  const handleCancelSmartBgRemove = useCallback(() => {
    smartBgRunIdRef.current += 1;
    setSmartBgStatus({ active: false, progress: 0, message: '', layerId: null });
  }, [setSmartBgStatus]);

  const handleSmartBgCanvasClick = (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const effZoom = zoomRef.current || 1;
    const docX = (e.clientX - rect.left) / effZoom;
    const docY = (e.clientY - rect.top) / effZoom;

    const allLayers = layersRef.current || [];
    const hits = findHitLayersAtPoint(docX, docY, allLayers, null, []);
    const targetLayer =
      hits.find((l) => l.id !== 'background' && !l.locked && !l.hidden && l.type === 'image') ||
      hits.find((l) => !l.locked && !l.hidden && l.type === 'image') ||
      hits[0] ||
      allLayers.find((l) => l.id === (selectedLayerIdRef.current || selectedLayerId)) ||
      null;

    if (!targetLayer) {
      setError(
        'Click an image layer on the canvas or select one in Layers to remove its background.'
      );
      return;
    }
    handleSelectLayer(targetLayer.id, false, false);
    handleRunSmartBgRemove(targetLayer.id);
  };

  const handleToggleLayerMaskEnabled = useCallback(
    (layerId) => {
      const targetId = layerId || selectedLayerIdRef.current;
      const target = (layersRef.current || []).find((l) => l.id === targetId);
      if (!target?.mask) return;
      const nextEnabled = !target.mask.enabled;
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === targetId ? { ...l, mask: { ...l.mask, enabled: nextEnabled } } : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      pushHistory(null, nextLayers, nextEnabled ? 'Enable Layer Mask' : 'Disable Layer Mask');
      markActiveDocDirty();
    },
    [layersRef, selectedLayerIdRef, setLayers, pushHistory, markActiveDocDirty]
  );

  const handleInvertLayerMask = useCallback(
    async (layerId) => {
      const targetId = layerId || selectedLayerIdRef.current;
      const target = (layersRef.current || []).find((l) => l.id === targetId);
      if (!target?.mask?.dataUrl) return;
      const img = await new Promise((resolve) => {
        const i = new Image();
        i.crossOrigin = 'anonymous';
        i.onload = () => resolve(i);
        i.onerror = () => resolve(null);
        i.src = target.mask.dataUrl;
      });
      if (!img) return;
      const mw = img.naturalWidth || img.width || target.width || 100;
      const mh = img.naturalHeight || img.height || target.height || 100;
      const c = document.createElement('canvas');
      c.width = mw;
      c.height = mh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, mw, mh);
      const imgData = ctx.getImageData(0, 0, mw, mh);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = 255 - d[i + 3];
      }
      ctx.putImageData(imgData, 0, 0);
      const nextUrl = c.toDataURL('image/png');
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === targetId ? { ...l, mask: { ...l.mask, enabled: true, dataUrl: nextUrl } } : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      pushHistory(null, nextLayers, 'Invert Layer Mask');
      markActiveDocDirty();
    },
    [layersRef, selectedLayerIdRef, setLayers, pushHistory, markActiveDocDirty]
  );

  const handleApplyLayerMask = useCallback(
    async (layerId) => {
      const targetId = layerId || selectedLayerIdRef.current;
      const target = (layersRef.current || []).find((l) => l.id === targetId);
      if (!target?.mask?.dataUrl || !target.dataUrl) return;

      const loadImg = (src) =>
        new Promise((resolve) => {
          const i = new Image();
          i.crossOrigin = 'anonymous';
          i.onload = () => resolve(i);
          i.onerror = () => resolve(null);
          i.src = src;
        });
      const [baseImg, maskImg] = await Promise.all([
        loadImg(target.dataUrl),
        loadImg(target.mask.dataUrl),
      ]);
      if (!baseImg || !maskImg) return;

      const w = Math.max(1, Math.round(target.width || baseImg.naturalWidth || 100));
      const h = Math.max(1, Math.round(target.height || baseImg.naturalHeight || 100));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(baseImg, 0, 0, w, h);
      if (target.mask.enabled) {
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(maskImg, 0, 0, w, h);
      }
      const appliedUrl = c.toDataURL('image/png');
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === targetId ? { ...l, type: 'image', dataUrl: appliedUrl, mask: null } : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      if (activeMaskLayerId === targetId) setActiveMaskLayerId(null);
      syncLayerUrlToBackgroundIfNeeded(targetId, appliedUrl, nextLayers);
      pushHistory(null, nextLayers, 'Apply Layer Mask');
      markActiveDocDirty();
    },
    [
      layersRef,
      selectedLayerIdRef,
      activeMaskLayerId,
      setActiveMaskLayerId,
      setLayers,
      syncLayerUrlToBackgroundIfNeeded,
      pushHistory,
      markActiveDocDirty,
    ]
  );

  const handleClearEraserChanges = () => {
    const targetId = selectedLayerIdRef.current || 'background';
    if (history.length === 0) return;
    const baseSnap = history[0];
    if (targetId === 'background' && baseSnap.canvas) {
      const origUrl = baseSnap.canvas.toDataURL('image/png');
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === 'background' ? { ...l, dataUrl: origUrl, mask: null } : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      setCurrentDataUrl(origUrl);
      pushHistory(baseSnap.canvas, nextLayers, 'Reset Eraser Changes');
      markActiveDocDirty();
      return;
    }
    const origLayer = (baseSnap.layers || []).find((l) => l.id === targetId);
    if (origLayer) {
      const nextLayers = (layersRef.current || []).map((l) =>
        l.id === targetId ? { ...origLayer } : l
      );
      layersRef.current = nextLayers;
      setLayers(nextLayers);
      pushHistory(null, nextLayers, 'Reset Eraser Changes');
      markActiveDocDirty();
    }
  };

  return {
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
  };
}
