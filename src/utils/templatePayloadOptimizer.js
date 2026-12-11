/**
 * Client-side template payload size measurement and safe embedded-image
 * optimization so Photoshop Studio templates fit within Firestore's 850 KB
 * document margin without discarding layers, masks, text, or editability.
 */

export const MAX_FIRESTORE_TEMPLATE_BYTES = 850 * 1024; // 870,400 bytes

export function getUtf8ByteLength(str) {
  if (typeof str !== 'string') return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return Buffer.byteLength(str, 'utf8');
}

export function formatBytesCompact(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(n / 1024)} KB`;
}

/**
 * Estimates the exact Firestore document payload size (matching server/routes/adminRoutes.js).
 */
export function estimateTemplateDocumentBytes({
  name = '',
  description = '',
  category = 'More',
  tags = [],
  width = 1000,
  height = 1000,
  visibility = 'public',
  status = 'draft',
  thumbnailDataUrl = '',
  projectData = null,
}) {
  if (!projectData || typeof projectData !== 'object') return 0;
  const effectiveVisibility = status === 'published' ? visibility : 'draft';
  const docPayload = {
    name: String(name || '').trim().slice(0, 100) || 'Template',
    description: String(description || '').trim().slice(0, 500),
    category: String(category || 'More').trim().slice(0, 60),
    tags: Array.isArray(tags) ? tags.slice(0, 12) : [],
    width: Math.round(Number(width || projectData.width || 1000)),
    height: Math.round(Number(height || projectData.height || 1000)),
    dpi: Number(projectData.dpi || 72),
    status,
    visibility: effectiveVisibility,
    targetVisibility: visibility,
    thumbnailUrl: thumbnailDataUrl || '',
    background: projectData.background || { type: 'solid', color: '#0f172a' },
    guides: Array.isArray(projectData.guides) ? projectData.guides : [],
    layers: Array.isArray(projectData.layers) ? projectData.layers : [],
    format: 'pstudio-json',
    schemaVersion: Number(projectData.schemaVersion || 1),
    createdByUid: '0000000000000000000000000000',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  return getUtf8ByteLength(JSON.stringify(docPayload));
}

function loadImageInBrowser(src) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hasAlphaChannel(ctx, width, height) {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 250) return true;
    }
    return false;
  } catch {
    return true;
  }
}

async function optimizeImageDataUrl(dataUrl, { maxEdge = 1400, quality = 0.82 } = {}) {
  if (
    typeof document === 'undefined' ||
    typeof dataUrl !== 'string' ||
    !dataUrl.startsWith('data:image/')
  ) {
    return dataUrl;
  }

  const img = await loadImageInBrowser(dataUrl);
  if (!img || !img.naturalWidth || !img.naturalHeight) return dataUrl;

  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const transparent = hasAlphaChannel(ctx, targetW, targetH);
  const candidates = [];
  if (!transparent) {
    candidates.push(canvas.toDataURL('image/jpeg', quality));
  } else {
    candidates.push(canvas.toDataURL('image/webp', quality));
    candidates.push(canvas.toDataURL('image/png'));
  }

  let best = dataUrl;
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.startsWith('data:image/') && cand.length < best.length) {
      best = cand;
    }
  }
  return best;
}

/**
 * Safely optimizes embedded raster images (`layer.dataUrl` and `layer.imageFill.dataUrl`)
 * and/or thumbnail JPEG only when the template exceeds `targetMaxBytes`.
 * Preserves all layers, text, shapes, masks, groups, and editability.
 */
export async function optimizeTemplatePayloadForFirestore({
  projectData,
  thumbnailDataUrl = '',
  meta = {},
  targetMaxBytes = MAX_FIRESTORE_TEMPLATE_BYTES,
}) {
  if (!projectData || typeof projectData !== 'object') {
    return {
      projectData,
      thumbnailDataUrl,
      originalBytes: 0,
      finalBytes: 0,
      optimized: false,
      fitsFirestore: true,
    };
  }

  const originalBytes = estimateTemplateDocumentBytes({
    ...meta,
    thumbnailDataUrl,
    projectData,
  });

  if (originalBytes <= targetMaxBytes) {
    return {
      projectData,
      thumbnailDataUrl,
      originalBytes,
      finalBytes: originalBytes,
      optimized: false,
      fitsFirestore: true,
    };
  }

  let currentThumb = thumbnailDataUrl;
  if (currentThumb && getUtf8ByteLength(currentThumb) > 120 * 1024) {
    currentThumb = await optimizeImageDataUrl(currentThumb, { maxEdge: 480, quality: 0.8 });
  }

  const passes = [
    { maxEdge: 1400, quality: 0.82 },
    { maxEdge: 1000, quality: 0.72 },
    { maxEdge: 720, quality: 0.62 },
  ];

  let currentProject = projectData;
  let finalBytes = estimateTemplateDocumentBytes({
    ...meta,
    thumbnailDataUrl: currentThumb,
    projectData: currentProject,
  });

  for (const pass of passes) {
    if (finalBytes <= targetMaxBytes) break;

    const nextLayers = await Promise.all(
      (currentProject.layers || []).map(async (layer) => {
        if (!layer || typeof layer !== 'object') return layer;
        const copy = { ...layer };

        if (typeof copy.dataUrl === 'string' && copy.dataUrl.length > 48 * 1024) {
          const targetEdge = Math.min(
            pass.maxEdge,
            Math.max(Number(copy.width) || pass.maxEdge, Number(copy.height) || pass.maxEdge, 480)
          );
          copy.dataUrl = await optimizeImageDataUrl(copy.dataUrl, {
            maxEdge: targetEdge,
            quality: pass.quality,
          });
        }

        if (
          copy.imageFill &&
          typeof copy.imageFill === 'object' &&
          typeof copy.imageFill.dataUrl === 'string' &&
          copy.imageFill.dataUrl.length > 48 * 1024
        ) {
          const targetEdge = Math.min(
            pass.maxEdge,
            Math.max(Number(copy.width) || pass.maxEdge, Number(copy.height) || pass.maxEdge, 480)
          );
          copy.imageFill = {
            ...copy.imageFill,
            dataUrl: await optimizeImageDataUrl(copy.imageFill.dataUrl, {
              maxEdge: targetEdge,
              quality: pass.quality,
            }),
          };
        }

        return copy;
      })
    );

    currentProject = { ...currentProject, layers: nextLayers };
    finalBytes = estimateTemplateDocumentBytes({
      ...meta,
      thumbnailDataUrl: currentThumb,
      projectData: currentProject,
    });
  }

  return {
    projectData: currentProject,
    thumbnailDataUrl: currentThumb,
    originalBytes,
    finalBytes,
    optimized: finalBytes < originalBytes,
    fitsFirestore: finalBytes <= targetMaxBytes,
  };
}
