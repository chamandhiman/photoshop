/**
 * Document Manager Utilities for Photoshop-Style Multi-Document Editing
 * Provides independent document state models, deep cloning, and cross-document transfer operations.
 */

let layerIdSeq = 0;

export function generateDocId() {
  layerIdSeq += 1;
  return `doc_${Date.now()}_${layerIdSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export function generateLayerId(prefix = 'layer') {
  layerIdSeq += 1;
  const safePrefix = String(prefix || 'layer').replace(/[^a-z0-9_-]/gi, '') || 'layer';
  return `${safePrefix}_${Date.now()}_${layerIdSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Generates a collision-free layer ID against existing layers.
 */
export function createUniqueLayerId(prefix = 'layer', existingLayers = []) {
  const existingIds = new Set((existingLayers || []).map((l) => l?.id).filter(Boolean));
  let candidate = generateLayerId(prefix);
  while (existingIds.has(candidate)) {
    candidate = generateLayerId(prefix);
  }
  return candidate;
}

/**
 * Ensures every layer in a layer array has a unique ID.
 */
export function ensureUniqueLayerIds(layers = []) {
  const seen = new Set();
  return (layers || []).map((l) => {
    if (!l) return l;
    let id = l.id;
    if (!id || seen.has(id)) {
      do {
        id = generateLayerId(l.type || 'layer');
      } while (seen.has(id));
    }
    seen.add(id);
    return id === l.id ? l : { ...l, id };
  });
}

/**
 * Returns true only for a document's protected (locked) Background layer,
 * identified by layer model metadata (isBackground / id === 'background') rather than name.
 * Explicitly unlocked (locked === false) or converted (isBackground === false) layers
 * are treated as normal editable layers.
 */
export function isProtectedBackgroundLayer(layer) {
  if (!layer) return false;
  const hasBgMetadata = Boolean(layer.isBackground) || layer.id === 'background';
  if (!hasBgMetadata) return false;
  return layer.locked !== false;
}

/**
 * Returns true when a layer has copyable appearance properties (fill, stroke, opacity,
 * blend mode, corner radius, blur/noise, or enabled layer styles).
 */
export function hasCopyableStyle(layer) {
  if (!layer) return false;
  if (layer.type === 'shape') return true;
  if ((layer.opacity ?? 100) !== 100) return true;
  if (layer.blendMode && layer.blendMode !== 'normal') return true;
  if ((layer.borderRadius ?? 0) > 0) return true;
  if ((layer.strokeWidth ?? 0) > 0) return true;
  if ((layer.blur ?? 0) > 0 || (layer.noise ?? 0) > 0) return true;
  if (layer.styles && Object.values(layer.styles).some((s) => s && s.enabled)) return true;
  return false;
}

/**
 * Extracts supported appearance properties from a layer without copying pixel/image content.
 */
export function extractLayerStyle(layer) {
  if (!layer) return null;
  const stylePatch = {
    opacity: layer.opacity ?? 100,
    blendMode: layer.blendMode || 'normal',
  };
  if (layer.fillColor !== undefined) stylePatch.fillColor = layer.fillColor;
  if (layer.color !== undefined && layer.type === 'text') stylePatch.color = layer.color;
  if (layer.strokeColor !== undefined) stylePatch.strokeColor = layer.strokeColor;
  if (layer.strokeWidth !== undefined) stylePatch.strokeWidth = layer.strokeWidth;
  if (layer.strokeType !== undefined) stylePatch.strokeType = layer.strokeType;
  if (layer.borderRadius !== undefined) stylePatch.borderRadius = layer.borderRadius;
  if (layer.cornerRadii !== undefined) stylePatch.cornerRadii = JSON.parse(JSON.stringify(layer.cornerRadii));
  if (layer.blur !== undefined) stylePatch.blur = layer.blur;
  if (layer.noise !== undefined) stylePatch.noise = layer.noise;
  if (layer.styles !== undefined) stylePatch.styles = JSON.parse(JSON.stringify(layer.styles));
  return stylePatch;
}

/**
 * Safely deep-clone a layer object, preserving all creative properties and assigning a new ID.
 */
export function cloneLayerData(layer, newId = null, existingLayers = []) {
  if (!layer) return null;

  const cloned = {
    ...JSON.parse(JSON.stringify(layer)),
    id: newId || createUniqueLayerId(layer.type || 'layer', existingLayers),
  };

  // Ensure isBackground is false on transferred/copied layers so they remain movable
  if (cloned.isBackground) {
    cloned.isBackground = false;
    cloned.name = (cloned.name || 'Image') + ' (Transferred)';
  }

  return cloned;
}

/**
 * Duplicates a layer or group (including all nested descendants) immediately above
 * the original in a bottom-to-top layer stack, assigning collision-free IDs and
 * remapping internal parentId / groupId / clipping references.
 */
export function duplicateLayerHierarchy(layers = [], targetId, options = {}) {
  if (!Array.isArray(layers) || !targetId) return null;
  const target = layers.find((l) => l && l.id === targetId);
  if (!target) return null;

  const {
    offsetX = 24,
    offsetY = 24,
    generateName = null,
  } = options;

  const isGroup = Boolean(target.type === 'group' || target.isGroup);
  const cloneIds = new Set([target.id]);

  if (isGroup) {
    const queue = [target.id];
    while (queue.length > 0) {
      const curId = queue.shift();
      for (const item of layers) {
        if (!item) continue;
        if (item.parentId === curId || (!item.parentId && item.groupId === curId)) {
          if (!cloneIds.has(item.id)) {
            cloneIds.add(item.id);
            if (item.type === 'group' || item.isGroup) {
              queue.push(item.id);
            }
          }
        }
      }
    }
  }

  let maxIdx = -1;
  const itemsToClone = [];
  for (let i = 0; i < layers.length; i++) {
    const item = layers[i];
    if (item && cloneIds.has(item.id)) {
      maxIdx = i;
      itemsToClone.push(item);
    }
  }
  if (itemsToClone.length === 0 || maxIdx === -1) return null;

  const runningLayers = [...layers];
  const idMap = new Map();
  for (const item of itemsToClone) {
    const newId = createUniqueLayerId(item.type || 'layer', runningLayers);
    idMap.set(item.id, newId);
    runningLayers.push({ id: newId });
  }

  const topDuplicateName = generateName
    ? generateName(target.name || 'Layer', layers)
    : `${target.name || 'Layer'} Copy`;

  const clonedItems = itemsToClone.map((item) => {
    const cloned = JSON.parse(JSON.stringify(item));
    cloned.id = idMap.get(item.id);
    if (item.id === target.id) {
      cloned.name = topDuplicateName;
    }
    cloned.isBackground = false;
    cloned.x = Math.round((item.x || 0) + offsetX);
    cloned.y = Math.round((item.y || 0) + offsetY);

    if (item.parentId && idMap.has(item.parentId)) {
      cloned.parentId = idMap.get(item.parentId);
    }
    if (item.groupId && idMap.has(item.groupId)) {
      cloned.groupId = idMap.get(item.groupId);
    }
    if (item.textClipTargetId && idMap.has(item.textClipTargetId)) {
      cloned.textClipTargetId = idMap.get(item.textClipTargetId);
    }
    if (item.clipTargetId && idMap.has(item.clipTargetId)) {
      cloned.clipTargetId = idMap.get(item.clipTargetId);
    }

    return cloned;
  });

  const nextLayers = [...layers];
  nextLayers.splice(maxIdx + 1, 0, ...clonedItems);

  return {
    nextLayers,
    duplicatedTopId: idMap.get(target.id),
    duplicatedIds: clonedItems.map((c) => c.id),
    idMap,
  };
}

let canvasObjectIdSeq = 0;
const canvasObjectIdMap = new WeakMap();
const longStringHashCache = new Map();

function getObjectRefId(obj) {
  if (!obj || typeof obj !== 'object') return null;
  let id = canvasObjectIdMap.get(obj);
  if (!id) {
    canvasObjectIdSeq += 1;
    id = canvasObjectIdSeq;
    canvasObjectIdMap.set(obj, id);
  }
  return id;
}

function hashLongString(str) {
  const cached = longStringHashCache.get(str);
  if (cached !== undefined) return cached;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const digest = `len:${str.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
  if (longStringHashCache.size >= 64) {
    const firstKey = longStringHashCache.keys().next().value;
    longStringHashCache.delete(firstKey);
  }
  longStringHashCache.set(str, digest);
  return digest;
}

const TRANSIENT_LAYER_KEYS = new Set([
  'isSelected',
  'selected',
  'isHovered',
  'domRef',
  'nodeRef',
  '_transient',
  'imageElement',
  'imgElement',
  'img',
]);

function serializeEditableValue(val, seen = new WeakSet()) {
  if (val === null || val === undefined) return val;
  const t = typeof val;
  if (t === 'string') {
    return val.length > 256 ? hashLongString(val) : val;
  }
  if (t === 'number' || t === 'boolean') return Number.isNaN(val) ? null : val;
  if (t === 'function' || t === 'symbol') return undefined;

  if (typeof HTMLCanvasElement !== 'undefined' && val instanceof HTMLCanvasElement) {
    return `canvas#${getObjectRefId(val)}:${val.width}x${val.height}`;
  }
  if (typeof HTMLImageElement !== 'undefined' && val instanceof HTMLImageElement) {
    return `img#${getObjectRefId(val)}:${val.src ? hashLongString(val.src) : ''}`;
  }
  if (typeof OffscreenCanvas !== 'undefined' && val instanceof OffscreenCanvas) {
    return `offscreen#${getObjectRefId(val)}:${val.width}x${val.height}`;
  }
  if (typeof HTMLElement !== 'undefined' && val instanceof HTMLElement) {
    return undefined;
  }

  if (seen.has(val)) return undefined;
  seen.add(val);

  if (Array.isArray(val)) {
    return val.map((item) => serializeEditableValue(item, seen));
  }

  const keys = Object.keys(val).sort();
  const out = {};
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (TRANSIENT_LAYER_KEYS.has(k)) continue;
    const serialized = serializeEditableValue(val[k], seen);
    if (serialized !== undefined) {
      out[k] = serialized;
    }
  }
  return out;
}

/**
 * Computes a deterministic signature of a document's actual editable content.
 * Excludes transient UI/selection/zoom/pan state so only real document edits change it.
 */
export function computeDocumentContentSignature({
  layers = [],
  width = 0,
  height = 0,
  canvasBgOption = 'transparent',
  canvasCustomColor = '#222222',
  resolution = 72,
  canvas = null,
} = {}) {
  const payload = {
    width: Number(width) || 0,
    height: Number(height) || 0,
    canvasBgOption: canvasBgOption || 'transparent',
    canvasCustomColor: canvasCustomColor || '#222222',
    resolution: Number(resolution) || 72,
    canvasId: canvas ? getObjectRefId(canvas) : null,
    layers: (layers || []).map((l) => serializeEditableValue(l)),
  };
  return JSON.stringify(payload);
}

/**
 * Create a new Document Model
 */
export function createDocumentModel({
  id = null,
  name = 'Untitled-1',
  originalFile = null,
  width: explicitWidth,
  height: explicitHeight,
  origWidth = 800,
  origHeight = 600,
  origSize = 0,
  canvas = null,
  layers = [],
  resolution = 72,
  resolutionUnit = 'pixelsPerInch',
  colorMode = 'RGB',
  bitsPerChannel = 8,
  channels = 3,
  isTransparent = false,
  selectedLayerId = null,
  activeTool = 'move',
  zoom = 1,
  pan = { x: 0, y: 0 },
  canvasBgOption = 'transparent',
  canvasCustomColor = '#222222',
  history = null,
  historyIndex = 0,
  isDirty = false,
  fileHandle = null,
  fileFormat = 'psd',
  hasBeenSaved = false,
  lastSavedAt = null,
  saveStatus = 'unsaved',
  cloudProjectId = null,
  cloudStoragePath = null,
}) {
  const docId = id || generateDocId();
  const width =
    explicitWidth !== undefined && explicitWidth !== null
      ? explicitWidth
      : canvas
        ? canvas.width
        : origWidth || 800;
  const height =
    explicitHeight !== undefined && explicitHeight !== null
      ? explicitHeight
      : canvas
        ? canvas.height
        : origHeight || 600;

  // Ensure canvas dimensions match document model if canvas is provided
  if (canvas && (canvas.width !== width || canvas.height !== height)) {
    try {
      canvas.width = width;
      canvas.height = height;
    } catch { }
  }

  const initialHistory =
    history && history.length > 0
      ? history
      : [
        {
          canvas:
            canvas ||
            (() => {
              if (typeof document !== 'undefined') {
                const c = document.createElement('canvas');
                c.width = width;
                c.height = height;
                return c;
              }
              return null;
            })(),
          width,
          height,
          layers: layers.map((l) => ({ ...l })),
          label: 'Original',
          timestamp: Date.now(),
        },
      ];

  const normalizedLayers = ensureUniqueLayerIds(layers.map((l) => ({ ...l })));
  const activeEntryCanvas =
    initialHistory[Math.max(0, initialHistory.length - 1)]?.canvas || canvas;
  const savedContentSignature = isDirty
    ? null
    : computeDocumentContentSignature({
      layers: normalizedLayers,
      width,
      height,
      canvasBgOption,
      canvasCustomColor,
      resolution,
      canvas: activeEntryCanvas,
    });

  return {
    id: docId,
    name,
    originalFile,
    origWidth: width,
    origHeight: height,
    origSize,
    canvas,
    width,
    height,
    resolution,
    resolutionUnit,
    colorMode,
    bitsPerChannel,
    channels,
    isTransparent,
    layers: normalizedLayers,
    selectedLayerId: selectedLayerId || (normalizedLayers[0] ? normalizedLayers[0].id : null),
    selectedLayerIds: selectedLayerId ? [selectedLayerId] : normalizedLayers[0] ? [normalizedLayers[0].id] : [],
    activeMaskLayerId: null,
    activeTool,
    zoom,
    pan: { ...pan },
    activeSelection: null,
    selectionFeather: 0,
    selectionTolerance: 32,
    penPath: null,
    patchState: { selection: null, sourceOffset: { x: 0, y: 0 }, isDragging: false },
    guides: [],
    selectedGuideId: null,
    showGuides: true,
    resizeWidth: '',
    resizeHeight: '',
    lockAspectRatio: true,
    cropPreset: 'free',
    cropBox: { x: 0, y: 0, width: 0, height: 0 },
    rotateAngle: 0,
    flipH: false,
    flipV: false,
    canvasWidth: '',
    canvasHeight: '',
    canvasBgOption,
    canvasCustomColor,
    history: initialHistory,
    historyIndex: Math.max(0, initialHistory.length - 1),
    isDirty,
    savedContentSignature,
    fileHandle,
    fileFormat,
    hasBeenSaved,
    lastSavedAt,
    saveStatus,
    cloudProjectId,
    cloudStoragePath,
    createdAt: Date.now(),
  };
}

/**
 * Safely transfers a layer into a target document model
 */
export function transferLayerToDocument(
  targetDoc,
  sourceLayer,
  dropX = null,
  dropY = null,
  targetIndex = null
) {
  if (!targetDoc || !sourceLayer) return targetDoc;

  const newLayer = cloneLayerData(sourceLayer);

  // Position calculation
  if (dropX !== null && dropY !== null) {
    newLayer.x = Math.round(dropX);
    newLayer.y = Math.round(dropY);
  } else {
    // Center in target canvas
    const targetW = targetDoc.width || 800;
    const targetH = targetDoc.height || 600;
    const layerW = newLayer.width || 100;
    const layerH = newLayer.height || 100;
    newLayer.x = Math.max(10, Math.round((targetW - layerW) / 2));
    newLayer.y = Math.max(10, Math.round((targetH - layerH) / 2));
  }

  // Insert into target document layers array
  let nextLayers = [...targetDoc.layers];
  if (targetIndex !== null && targetIndex >= 0 && targetIndex <= nextLayers.length) {
    nextLayers.splice(targetIndex, 0, newLayer);
  } else {
    // Default: append above the active/selected layer
    const activeIdx = nextLayers.findIndex((l) => l.id === targetDoc.selectedLayerId);
    if (activeIdx !== -1) {
      nextLayers.splice(activeIdx + 1, 0, newLayer);
    } else {
      nextLayers.push(newLayer);
    }
  }

  // Push entry into target doc history
  const activeCanvas =
    targetDoc.history && targetDoc.history[targetDoc.historyIndex]
      ? targetDoc.history[targetDoc.historyIndex].canvas
      : targetDoc.canvas;

  const historyEntry = {
    canvas: activeCanvas,
    width: targetDoc.width,
    height: targetDoc.height,
    layers: nextLayers.map((l) => ({ ...l })),
    label: `Transfer Layer (${newLayer.name || 'Layer'})`,
    timestamp: Date.now(),
  };

  const curHistory = targetDoc.history || [];
  const sliced = curHistory.slice(0, Math.max(0, targetDoc.historyIndex + 1));
  const nextHistory = [...sliced, historyEntry];

  return {
    ...targetDoc,
    layers: nextLayers,
    selectedLayerId: newLayer.id,
    selectedLayerIds: [newLayer.id],
    history: nextHistory,
    historyIndex: nextHistory.length - 1,
    isDirty: true,
  };
}

/**
 * Creates clipboard package from layers
 */
export function copyLayersToClipboard(layers, sourceDocId) {
  if (!layers || layers.length === 0) return null;
  return {
    type: 'layers',
    sourceDocId,
    timestamp: Date.now(),
    layers: layers.map((l) => JSON.parse(JSON.stringify(l))),
  };
}

/**
 * Pastes clipboard package into target document
 */
export function pasteClipboardIntoDocument(clipboard, targetDoc) {
  if (!clipboard || !clipboard.layers || clipboard.layers.length === 0 || !targetDoc) {
    return null;
  }

  const isSameDoc = clipboard.sourceDocId === targetDoc.id;
  const targetW = targetDoc.width || 800;
  const targetH = targetDoc.height || 600;

  const pastedLayers = clipboard.layers.map((srcLayer, idx) => {
    const newL = cloneLayerData(srcLayer);
    if (isSameDoc) {
      // Offset slightly if pasted in same doc
      newL.x = (newL.x || 0) + 24;
      newL.y = (newL.y || 0) + 24;
    } else {
      // Center in target canvas
      const w = newL.width || 100;
      const h = newL.height || 100;
      newL.x = Math.max(10, Math.round((targetW - w) / 2) + idx * 10);
      newL.y = Math.max(10, Math.round((targetH - h) / 2) + idx * 10);
    }
    return newL;
  });

  const nextLayers = [...targetDoc.layers, ...pastedLayers];
  const activeCanvas =
    targetDoc.history && targetDoc.history[targetDoc.historyIndex]
      ? targetDoc.history[targetDoc.historyIndex].canvas
      : targetDoc.canvas;

  const historyEntry = {
    canvas: activeCanvas,
    width: targetDoc.width,
    height: targetDoc.height,
    layers: nextLayers.map((l) => ({ ...l })),
    label: `Paste ${pastedLayers.length} Layer(s)`,
    timestamp: Date.now(),
  };

  const curHistory = targetDoc.history || [];
  const sliced = curHistory.slice(0, Math.max(0, targetDoc.historyIndex + 1));
  const nextHistory = [...sliced, historyEntry];

  return {
    ...targetDoc,
    layers: nextLayers,
    selectedLayerId: pastedLayers[pastedLayers.length - 1].id,
    selectedLayerIds: pastedLayers.map((l) => l.id),
    history: nextHistory,
    historyIndex: nextHistory.length - 1,
    isDirty: true,
    newLayerIds: pastedLayers.map((l) => l.id),
  };
}

/**
 * Computes the tight content bounding rectangle { x, y, width, height }
 * from RGBA pixel data for the given Trim mode ('transparent' | 'white' | 'topLeft').
 * Returns null when the image is completely empty/uniform.
 */
export function computeTrimRectFromImageData(data, width, height, mode = 'transparent') {
  if (!data || !width || !height) return null;

  const baseR = data[0];
  const baseG = data[1];
  const baseB = data[2];
  const baseA = data[3];
  const isTransparentBase = baseA <= 10;
  const tolerance = 12;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];

      let isContent = false;
      if (mode === 'white') {
        const isWhite = a > 200 && r > 240 && g > 240 && b > 240;
        const isTransparent = a <= 10;
        isContent = !isWhite && !isTransparent;
      } else if (mode === 'topLeft') {
        const diff = Math.hypot(r - baseR, g - baseG, b - baseB, a - baseA);
        isContent = diff > 18;
      } else {
        isContent = isTransparentBase
          ? a > 10
          : a > 10 &&
            (Math.abs(r - baseR) > tolerance ||
              Math.abs(g - baseG) > tolerance ||
              Math.abs(b - baseB) > tolerance ||
              Math.abs(a - baseA) > tolerance);
      }

      if (isContent) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/**
 * Applies a document crop rectangle to all layers:
 * - Protected (locked) Background layer is updated to the cropped document-space canvas.
 * - All other layers (including unlocked Background layers) are shifted by (-cropX, -cropY)
 *   so their pixels, dimensions, and relative positions are preserved without distortion.
 */
export function applyCropToLayers(layers = [], { cropX = 0, cropY = 0, cropW = 1, cropH = 1, croppedDataUrl = null } = {}) {
  return (layers || []).map((l) => {
    if (isProtectedBackgroundLayer(l)) {
      return {
        ...l,
        x: 0,
        y: 0,
        width: cropW,
        height: cropH,
        origWidth: cropW,
        origHeight: cropH,
        ...(croppedDataUrl ? { dataUrl: croppedDataUrl } : {}),
      };
    }
    return {
      ...l,
      x: (l.x || 0) - cropX,
      y: (l.y || 0) - cropY,
    };
  });
}

