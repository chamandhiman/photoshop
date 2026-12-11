import { createDocumentModel, ensureUniqueLayerIds } from './documentManager.js';

export const PROJECT_SCHEMA_VERSION = 1;
export const PROJECT_FORMAT = 'pstudio-json';

const ASSET_REF_PREFIX = '__pstudio_asset__:';
const MIN_EXTRACT_DATA_URL_LENGTH = 2048;

const TRANSIENT_KEYS = new Set([
  'canvas',
  'maskCanvas',
  'imageElement',
  'imgElement',
  'img',
  'domRef',
  'nodeRef',
  'isSelected',
  'selected',
  'isHovered',
  '_transient',
  'fileHandle',
]);

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function sanitizeEditableValue(val, seen = new WeakSet()) {
  if (val === null || val === undefined) return val;
  const t = typeof val;
  if (t === 'string' || t === 'boolean') return val;
  if (t === 'number') return Number.isFinite(val) ? val : null;
  if (t === 'function' || t === 'symbol') return undefined;

  if (typeof HTMLCanvasElement !== 'undefined' && val instanceof HTMLCanvasElement) {
    return undefined;
  }
  if (typeof HTMLImageElement !== 'undefined' && val instanceof HTMLImageElement) {
    return undefined;
  }
  if (typeof OffscreenCanvas !== 'undefined' && val instanceof OffscreenCanvas) {
    return undefined;
  }
  if (typeof HTMLElement !== 'undefined' && val instanceof HTMLElement) {
    return undefined;
  }

  if (seen.has(val)) return undefined;
  seen.add(val);

  if (Array.isArray(val)) {
    return val.map((item) => sanitizeEditableValue(item, seen));
  }

  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (TRANSIENT_KEYS.has(k)) continue;
    const cleaned = sanitizeEditableValue(v, seen);
    if (cleaned !== undefined) {
      out[k] = cleaned;
    }
  }
  return out;
}

export function dataUrlToBlob(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    throw new Error('Invalid Data URL for asset extraction.');
  }
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Malformed Data URL.');
  }
  const header = dataUrl.slice(5, commaIdx);
  const mimeMatch = header.match(/^([^;]+)/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
  const isBase64 = /;base64/i.test(header);
  const rawBody = dataUrl.slice(commaIdx + 1);

  let bytes;
  if (isBase64) {
    if (typeof atob === 'function') {
      const bin = atob(rawBody);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
    } else if (typeof Buffer !== 'undefined') {
      bytes = new Uint8Array(Buffer.from(rawBody, 'base64'));
    } else {
      throw new Error('No base64 decoder available.');
    }
  } else {
    const decoded = decodeURIComponent(rawBody);
    bytes = new TextEncoder().encode(decoded);
  }

  const blob =
    typeof Blob !== 'undefined' ? new Blob([bytes], { type: mimeType }) : bytes;
  return { blob, bytes, mimeType };
}

export function blobOrBytesToDataUrl(input, mimeType = 'image/png') {
  let bytes;
  if (input instanceof Uint8Array) {
    bytes = input;
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else {
    throw new Error('Unsupported binary input for asset rehydration.');
  }

  let base64;
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(bytes).toString('base64');
  } else {
    let bin = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    base64 = btoa(bin);
  }
  return `data:${mimeType};base64,${base64}`;
}

function getExtensionForMime(mimeType) {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/svg+xml') return 'svg';
  return 'png';
}

function sanitizeAssetId(raw) {
  return String(raw || 'asset').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function hashBytesFnv1a(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Extracts large base64 image and mask assets from a document without mutating
 * the live editor document. Returns { assets, serializedProject }.
 */
export function extractProjectAssets(documentModel) {
  const serialized = serializeProject(documentModel);
  const assets = [];
  const dedupeMap = new Map();

  const registerDataUrl = (dataUrl, baseName) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return dataUrl;
    }
    if (dataUrl.length < MIN_EXTRACT_DATA_URL_LENGTH) {
      return dataUrl;
    }
    if (dedupeMap.has(dataUrl)) {
      return `${ASSET_REF_PREFIX}${dedupeMap.get(dataUrl)}`;
    }
    const { blob, bytes, mimeType } = dataUrlToBlob(dataUrl);
    const ext = getExtensionForMime(mimeType);
    const contentHash = hashBytesFnv1a(bytes);
    const assetId = `${sanitizeAssetId(baseName)}_${contentHash}`;
    const fileName = `${assetId}.${ext}`;
    assets.push({
      assetId,
      fileName,
      mimeType,
      blob,
      bytes,
      byteLength: bytes.byteLength,
    });
    dedupeMap.set(dataUrl, assetId);
    return `${ASSET_REF_PREFIX}${assetId}`;
  };

  const nextLayers = (serialized.layers || []).map((layer, index) => {
    const copy = { ...layer };
    const layerTag = layer.id || `layer_${index}`;
    if (typeof copy.dataUrl === 'string' && copy.dataUrl.startsWith('data:')) {
      copy.dataUrl = registerDataUrl(copy.dataUrl, layerTag);
    }
    if (isPlainObject(copy.mask) && typeof copy.mask.dataUrl === 'string') {
      copy.mask = {
        ...copy.mask,
        dataUrl: registerDataUrl(copy.mask.dataUrl, `${layerTag}_mask`),
      };
    }
    if (isPlainObject(copy.imageFill) && typeof copy.imageFill.dataUrl === 'string' && copy.imageFill.dataUrl.startsWith('data:')) {
      copy.imageFill = {
        ...copy.imageFill,
        dataUrl: registerDataUrl(copy.imageFill.dataUrl, `${layerTag}_image_fill`),
      };
    }
    return copy;
  });

  return {
    assets,
    projectData: {
      ...serialized,
      layers: nextLayers,
      assetManifest: assets.map((a) => ({
        assetId: a.assetId,
        fileName: a.fileName,
        mimeType: a.mimeType,
        byteLength: a.byteLength,
      })),
    },
  };
}

/**
 * Rehydrates extracted asset references inside serialized projectData back to
 * original dataUrls using a map of { [assetId]: dataUrl }.
 */
export function rehydrateProjectAssets(projectData, assetReferences = {}) {
  if (!projectData || typeof projectData !== 'object') {
    throw new Error('Invalid project data for asset rehydration.');
  }
  const refs = assetReferences || {};

  const resolveRef = (value) => {
    if (typeof value !== 'string' || !value.startsWith(ASSET_REF_PREFIX)) {
      return value;
    }
    const assetId = value.slice(ASSET_REF_PREFIX.length);
    if (!refs[assetId]) {
      throw new Error(`Missing cloud project asset: "${assetId}".`);
    }
    return refs[assetId];
  };

  const rehydratedLayers = (projectData.layers || []).map((layer) => {
    const copy = { ...layer };
    if (typeof copy.dataUrl === 'string') {
      copy.dataUrl = resolveRef(copy.dataUrl);
    }
    if (isPlainObject(copy.mask) && typeof copy.mask.dataUrl === 'string') {
      copy.mask = {
        ...copy.mask,
        dataUrl: resolveRef(copy.mask.dataUrl),
      };
    }
    if (isPlainObject(copy.imageFill) && typeof copy.imageFill.dataUrl === 'string') {
      copy.imageFill = {
        ...copy.imageFill,
        dataUrl: resolveRef(copy.imageFill.dataUrl),
      };
    }
    return copy;
  });

  return {
    ...projectData,
    layers: rehydratedLayers,
  };
}

export function buildTemplateJsonFilename(rawName = 'Untitled-1') {
  const base = String(rawName || 'Untitled-1')
    .replace(/\.(psd|psb|json|pstudio|png|jpe?g|webp|svg)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim();
  const safeBase = base || 'Untitled-1';
  return `${safeBase}-template.json`;
}

/**
 * Serializes a Photoshop Studio document model into a pure, lossless JSON object.
 * Excludes transient canvas/DOM refs, local file handles, and undo/redo history.
 * Never mutates the live document.
 */
export function serializeProject(documentModel) {
  if (!documentModel || typeof documentModel !== 'object') {
    throw new Error('Cannot serialize empty document.');
  }

  const rawLayers = Array.isArray(documentModel.layers) ? documentModel.layers : [];
  const cleanLayers = rawLayers
    .filter(Boolean)
    .map((layer) => sanitizeEditableValue(layer));

  const cleanGuides = Array.isArray(documentModel.guides)
    ? documentModel.guides.map((g) => sanitizeEditableValue(g))
    : [];

  return {
    format: PROJECT_FORMAT,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    name: String(documentModel.name || 'Untitled-1.psd'),
    width: Math.max(1, Number(documentModel.width) || Number(documentModel.origWidth) || 800),
    height: Math.max(1, Number(documentModel.height) || Number(documentModel.origHeight) || 600),
    origWidth: Math.max(1, Number(documentModel.origWidth) || Number(documentModel.width) || 800),
    origHeight: Math.max(1, Number(documentModel.origHeight) || Number(documentModel.height) || 600),
    resolution: Number(documentModel.resolution) || 72,
    resolutionUnit: documentModel.resolutionUnit || 'pixelsPerInch',
    colorMode: documentModel.colorMode || 'RGB',
    bitsPerChannel: Number(documentModel.bitsPerChannel) || 8,
    channels: Number(documentModel.channels) || 4,
    isTransparent: Boolean(documentModel.isTransparent),
    canvasBgOption: documentModel.canvasBgOption || (documentModel.isTransparent ? 'transparent' : 'white'),
    canvasCustomColor: documentModel.canvasCustomColor || '#222222',
    selectedLayerId: documentModel.selectedLayerId || null,
    selectedLayerIds: Array.isArray(documentModel.selectedLayerIds)
      ? [...documentModel.selectedLayerIds]
      : [],
    guides: cleanGuides,
    layers: cleanLayers,
    savedAt: new Date().toISOString(),
  };
}

/**
 * Deserializes a saved JSON project payload back into a full Photoshop Studio
 * document model via createDocumentModel().
 */
export function deserializeProject(projectData, overrides = {}) {
  if (!projectData || typeof projectData !== 'object') {
    throw new Error('Project file is empty or corrupt.');
  }
  if (projectData.format && projectData.format !== PROJECT_FORMAT) {
    throw new Error(`Unsupported project format: "${projectData.format}".`);
  }
  const version = Number(projectData.schemaVersion || 1);
  if (!Number.isFinite(version) || version < 1 || version > PROJECT_SCHEMA_VERSION) {
    throw new Error(`Unsupported project schema version: ${projectData.schemaVersion}.`);
  }
  if (!Array.isArray(projectData.layers)) {
    throw new Error('Project file is missing layers array.');
  }

  const width = Math.max(1, Number(projectData.width) || 800);
  const height = Math.max(1, Number(projectData.height) || 600);
  const normalizedLayers = ensureUniqueLayerIds(
    projectData.layers.filter(Boolean).map((l) => sanitizeEditableValue(l))
  );

  let initialCanvas = null;
  if (typeof document !== 'undefined') {
    initialCanvas = document.createElement('canvas');
    initialCanvas.width = width;
    initialCanvas.height = height;
  }

  const docModel = createDocumentModel({
    name: overrides.name || projectData.name || 'Untitled-1.psd',
    width,
    height,
    origWidth: projectData.origWidth || width,
    origHeight: projectData.origHeight || height,
    resolution: projectData.resolution || 72,
    resolutionUnit: projectData.resolutionUnit || 'pixelsPerInch',
    colorMode: projectData.colorMode || 'RGB',
    bitsPerChannel: projectData.bitsPerChannel || 8,
    channels: projectData.channels || 4,
    isTransparent: Boolean(projectData.isTransparent),
    canvasBgOption: projectData.canvasBgOption || 'transparent',
    canvasCustomColor: projectData.canvasCustomColor || '#222222',
    canvas: initialCanvas,
    layers: normalizedLayers,
    selectedLayerId: projectData.selectedLayerId || normalizedLayers[0]?.id || null,
    isDirty: false,
    hasBeenSaved: false,
    saveStatus: 'saved',
    cloudProjectId: overrides.cloudProjectId || null,
    cloudStoragePath: overrides.cloudStoragePath || null,
  });

  if (Array.isArray(projectData.guides)) {
    docModel.guides = projectData.guides.map((g) => sanitizeEditableValue(g));
  }
  if (Array.isArray(projectData.selectedLayerIds) && projectData.selectedLayerIds.length > 0) {
    docModel.selectedLayerIds = [...projectData.selectedLayerIds];
  }

  return docModel;
}
