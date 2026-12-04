/**
 * Smart Background Remover Engine
 *
 * Performs genuine client-side neural salient-object segmentation via onnxruntime-web
 * (U2-NetP u2netp.onnx, 320x320 input, 4.57 MB Apache-2.0) paired with full-resolution
 * O(N) edge-aware Fast Guided Filter alpha matting to output non-destructive RGBA layer
 * masks ((255, 255, 255, alpha)) preserving crisp subject edges and fine detail.
 */

import * as ort from 'onnxruntime-web/wasm';

const MODEL_INPUT_SIZE = 320;
const MODEL_CACHE_NAME = 'photoshop-studio-ai-models-v1';

// ImageNet mean/std used by U2-NetP
const MEAN_R = 0.485;
const MEAN_G = 0.456;
const MEAN_B = 0.406;
const STD_R = 0.229;
const STD_G = 0.224;
const STD_B = 0.225;

let ortConfigured = false;
let sessionPromise = null;

function getAssetBase() {
  const raw = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

function configureOrt() {
  if (ortConfigured) return;
  const base = getAssetBase();
  ort.env.wasm.wasmPaths = `${base}onnx/`;
  ort.env.wasm.proxy = false;
  ort.env.wasm.numThreads =
    typeof self !== 'undefined' && self.crossOriginIsolated
      ? Math.max(1, Math.min(4, navigator?.hardwareConcurrency || 2))
      : 1;
  ortConfigured = true;
}

/**
 * Fetch and CacheStorage-persist the U2-NetP ONNX weights so repeat calls start immediately.
 */
async function fetchModelBytes(modelUrl, onProgress) {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(modelUrl);
      if (cached && cached.ok) {
        const buf = await cached.arrayBuffer();
        if (buf.byteLength > 1_000_000) {
          onProgress?.({ stage: 'loading-model', progress: 35, message: 'Loading cached AI segmentation model...' });
          return new Uint8Array(buf);
        }
      }
    } catch {
      // CacheStorage unavailable (e.g. restricted context); fall back to network fetch
    }
  }

  onProgress?.({ stage: 'loading-model', progress: 15, message: 'Downloading AI segmentation model (4.5 MB)...' });
  const response = await fetch(modelUrl, { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error(`Could not load AI segmentation model (HTTP ${response.status}).`);
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      await cache.put(modelUrl, response.clone());
    } catch {
      // Ignore quota/storage errors and proceed with memory buffer
    }
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 1_000_000) {
    throw new Error('Downloaded AI model appears incomplete or invalid.');
  }
  onProgress?.({ stage: 'loading-model', progress: 40, message: 'Initializing neural segmentation engine...' });
  return new Uint8Array(buffer);
}

/**
 * Lazily initialize and cache the singleton ONNX InferenceSession.
 */
async function getSegmentationSession(onProgress) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      configureOrt();
      const base = getAssetBase();
      const modelUrl = `${base}models/u2netp.onnx`;
      const modelBytes = await fetchModelBytes(modelUrl, onProgress);
      const session = await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
      return session;
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  } else {
    onProgress?.({ stage: 'loading-model', progress: 35, message: 'Preparing AI segmentation engine...' });
  }
  return sessionPromise;
}

/**
 * Separable O(N) sliding-window box mean filter for Fast Guided Filter.
 */
function boxFilterMean(src, width, height, radius) {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(src.length);
  const dst = new Float32Array(src.length);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    const xEnd = Math.min(r, width - 1);
    for (let x = 0; x <= xEnd; x++) sum += src[row + x];
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - r);
      const right = Math.min(width - 1, x + r);
      tmp[row + x] = sum / (right - left + 1);
      const nextRight = x + r + 1;
      const oldLeft = x - r;
      if (nextRight < width) sum += src[row + nextRight];
      if (oldLeft >= 0) sum -= src[row + oldLeft];
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = 0;
    const yEnd = Math.min(r, height - 1);
    for (let y = 0; y <= yEnd; y++) sum += tmp[y * width + x];
    for (let y = 0; y < height; y++) {
      const top = Math.max(0, y - r);
      const bottom = Math.min(height - 1, y + r);
      dst[y * width + x] = sum / (bottom - top + 1);
      const nextBottom = y + r + 1;
      const oldTop = y - r;
      if (nextBottom < height) sum += tmp[nextBottom * width + x];
      if (oldTop >= 0) sum -= tmp[oldTop * width + x];
    }
  }

  return dst;
}

/**
 * Bilinear upsample of 320x320 saliency probability map to target (w x h).
 */
function upsampleBilinear(src320, targetW, targetH) {
  const dst = new Float32Array(targetW * targetH);
  const scaleX = MODEL_INPUT_SIZE / targetW;
  const scaleY = MODEL_INPUT_SIZE / targetH;
  const maxSrc = MODEL_INPUT_SIZE - 1;

  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(maxSrc, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(maxSrc, y0 + 1);
    const wy = sy - y0;
    const row = y * targetW;
    const sRow0 = y0 * MODEL_INPUT_SIZE;
    const sRow1 = y1 * MODEL_INPUT_SIZE;

    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(maxSrc, Math.max(0, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(maxSrc, x0 + 1);
      const wx = sx - x0;

      const v00 = src320[sRow0 + x0];
      const v10 = src320[sRow0 + x1];
      const v01 = src320[sRow1 + x0];
      const v11 = src320[sRow1 + x1];

      const top = v00 + (v10 - v00) * wx;
      const bot = v01 + (v11 - v01) * wx;
      dst[row + x] = top + (bot - top) * wy;
    }
  }
  return dst;
}

/**
 * Grayscale Edge-Aware Guided Filter (He et al.) to align low-res neural matte
 * onto full-resolution object edges cleanly without halo artifacts.
 */
function applyGuidedFilterMatte(guideLuma, coarseMatte, width, height, radius, eps = 0.0025) {
  const n = width * height;
  const II = new Float32Array(n);
  const IP = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const g = guideLuma[i];
    II[i] = g * g;
    IP[i] = g * coarseMatte[i];
  }

  const meanI = boxFilterMean(guideLuma, width, height, radius);
  const meanP = boxFilterMean(coarseMatte, width, height, radius);
  const corrI = boxFilterMean(II, width, height, radius);
  const corrIP = boxFilterMean(IP, width, height, radius);

  const a = new Float32Array(n);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const mi = meanI[i];
    const mp = meanP[i];
    const varI = Math.max(0, corrI[i] - mi * mi);
    const covIP = corrIP[i] - mi * mp;
    const ai = covIP / (varI + eps);
    a[i] = ai;
    b[i] = mp - ai * mi;
  }

  const meanA = boxFilterMean(a, width, height, radius);
  const meanB = boxFilterMean(b, width, height, radius);

  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const val = meanA[i] * guideLuma[i] + meanB[i];
    q[i] = val < 0 ? 0 : val > 1 ? 1 : val;
  }
  return q;
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode layer image for Smart Background Remover.'));
    img.src = src;
  });
}

/**
 * Run neural subject segmentation on an image dataUrl / image element.
 * Returns a non-destructive RGBA mask dataUrl where (255,255,255,alpha) encodes
 * foreground visibility, keeping all original image pixels untouched.
 */
export async function generateSmartBackgroundMask(
  sourceDataUrl,
  { edgeRefinement = 75, width: targetWidth, height: targetHeight, onProgress } = {}
) {
  if (!sourceDataUrl) {
    throw new Error('Select a valid image layer before running Smart Background Remover.');
  }

  const t0 = performance.now();
  const img = await loadImageElement(sourceDataUrl);
  const w = Math.max(1, Math.round(targetWidth || img.naturalWidth || img.width || 1));
  const h = Math.max(1, Math.round(targetHeight || img.naturalHeight || img.height || 1));

  // Read full-resolution pixels for source-alpha preservation & Guided Filter luma
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new Error('Canvas 2D context unavailable.');
  srcCtx.drawImage(img, 0, 0, w, h);
  const srcImgData = srcCtx.getImageData(0, 0, w, h);
  const srcPixels = srcImgData.data;

  let opaqueCount = 0;
  let minLum = 255;
  let maxLum = 0;
  for (let i = 0; i < srcPixels.length; i += 4) {
    if (srcPixels[i + 3] > 5) {
      opaqueCount++;
      const lum = 0.299 * srcPixels[i] + 0.587 * srcPixels[i + 1] + 0.114 * srcPixels[i + 2];
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }
  }
  if (opaqueCount === 0) {
    throw new Error('Selected layer is empty or completely transparent.');
  }
  if (maxLum - minLum < 3) {
    throw new Error('Selected layer is a solid uniform color with no subject to isolate.');
  }

  // Load ONNX Runtime & U2-NetP session
  const session = await getSegmentationSession(onProgress);

  onProgress?.({ stage: 'segmenting', progress: 60, message: 'Analyzing image and isolating main subject...' });

  // Prepare 320x320 input canvas (fill any pre-transparent corners with neutral white so model focuses on subject)
  const netCanvas = document.createElement('canvas');
  netCanvas.width = MODEL_INPUT_SIZE;
  netCanvas.height = MODEL_INPUT_SIZE;
  const netCtx = netCanvas.getContext('2d');
  if (!netCtx) throw new Error('Unable to allocate inference canvas.');
  netCtx.fillStyle = '#ffffff';
  netCtx.fillRect(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
  netCtx.imageSmoothingEnabled = true;
  netCtx.imageSmoothingQuality = 'high';
  netCtx.drawImage(srcCanvas, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);

  const netPixels = netCtx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE).data;
  const hw = MODEL_INPUT_SIZE * MODEL_INPUT_SIZE;
  const inputFloat = new Float32Array(3 * hw);
  for (let i = 0; i < hw; i++) {
    const p = i * 4;
    inputFloat[i] = (netPixels[p] / 255 - MEAN_R) / STD_R;
    inputFloat[hw + i] = (netPixels[p + 1] / 255 - MEAN_G) / STD_G;
    inputFloat[2 * hw + i] = (netPixels[p + 2] / 255 - MEAN_B) / STD_B;
  }

  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];
  const inputTensor = new ort.Tensor('float32', inputFloat, [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE]);
  const outputs = await session.run({ [inputName]: inputTensor });
  const rawPred = outputs[outputName]?.data;
  inputTensor.dispose?.();

  if (!rawPred || rawPred.length < hw) {
    throw new Error('AI segmentation model returned an unexpected output tensor.');
  }

  // Normalize predicted saliency only if range collapsed, keeping true probability dynamics
  let minVal = 1;
  let maxVal = 0;
  for (let i = 0; i < hw; i++) {
    const v = rawPred[i];
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }

  if (maxVal < 0.12 || maxVal - minVal < 0.04) {
    throw new Error('Could not detect a distinct foreground subject in the selected image.');
  }

  onProgress?.({ stage: 'refining-edges', progress: 85, message: 'Refining subject edges & creating non-destructive mask...' });

  const coarse320 = new Float32Array(hw);
  const invSpan = maxVal - minVal > 0.25 ? 1 / (maxVal - minVal) : 1;
  for (let i = 0; i < hw; i++) {
    const v = maxVal - minVal > 0.25 ? (rawPred[i] - minVal) * invSpan : rawPred[i];
    coarse320[i] = v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // Build grayscale guide buffer at full working resolution
  const totalPixels = w * h;
  const guideLuma = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    guideLuma[i] = (0.299 * srcPixels[p] + 0.587 * srcPixels[p + 1] + 0.114 * srcPixels[p + 2]) / 255;
  }

  const coarseFull = upsampleBilinear(coarse320, w, h);
  const refineStrength = Math.max(0, Math.min(1, edgeRefinement / 100));
  const guidedRadius = Math.max(3, Math.min(14, Math.round(Math.min(w, h) * 0.015)));
  const guided = refineStrength > 0.02
    ? applyGuidedFilterMatte(guideLuma, coarseFull, w, h, guidedRadius, 0.0022)
    : coarseFull;

  // Build RGBA mask (255, 255, 255, alpha) compatible with CSS maskImage, PNG export, & PSD UserMask
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) throw new Error('Unable to create mask output canvas.');
  const maskImgData = maskCtx.createImageData(w, h);
  const mOut = maskImgData.data;

  // Mild S-curve removes faint background haze while preserving anti-aliased boundary hair/edges
  const lowCut = 0.06 + refineStrength * 0.12;
  const highCut = 0.94 - refineStrength * 0.10;
  const cutRange = Math.max(0.15, highCut - lowCut);

  let fgPixels = 0;
  for (let i = 0; i < totalPixels; i++) {
    const srcAlpha = srcPixels[i * 4 + 3] / 255;
    const blended = coarseFull[i] * (1 - refineStrength) + guided[i] * refineStrength;
    const norm = Math.max(0, Math.min(1, (blended - lowCut) / cutRange));
    // Smoothstep polish for crisp silhouette without binary jagged steps
    const polished = norm * norm * (3 - 2 * norm);
    const alphaFloat = polished * srcAlpha;
    const alphaByte = alphaFloat < 0.015 ? 0 : alphaFloat > 0.985 ? 255 : Math.round(alphaFloat * 255);

    if (alphaByte > 127) fgPixels++;

    const p = i * 4;
    mOut[p] = 255;
    mOut[p + 1] = 255;
    mOut[p + 2] = 255;
    mOut[p + 3] = alphaByte;
  }

  maskCtx.putImageData(maskImgData, 0, 0);
  const maskDataUrl = maskCanvas.toDataURL('image/png');
  const elapsedMs = Math.round(performance.now() - t0);

  onProgress?.({ stage: 'complete', progress: 100, message: 'Background removed cleanly.' });

  return {
    maskDataUrl,
    width: w,
    height: h,
    foregroundRatio: fgPixels / totalPixels,
    elapsedMs,
    modelName: 'U²-NetP (u2netp.onnx)',
  };
}
