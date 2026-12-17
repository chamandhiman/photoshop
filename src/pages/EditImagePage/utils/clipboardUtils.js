/**
 * Clipboard image utilities for Photoshop Studio.
 * Supports reading/writing system clipboard images with graceful permission handling
 * and fallback to native paste events (clipboardData.items / clipboardData.files).
 */

export function isEditableElementActive(target = null) {
  const el = target || (typeof document !== 'undefined' ? document.activeElement : null);
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable) return true;
  return false;
}

export function extractImageFileFromClipboardData(clipboardData) {
  if (!clipboardData) return null;

  const items = clipboardData.items;
  if (items && typeof items.length === 'number') {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item && item.kind === 'file' && item.type && item.type.startsWith('image/')) {
        const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null;
        if (file) return file;
      }
    }
  }

  const files = clipboardData.files;
  if (files && typeof files.length === 'number') {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (
        file &&
        ((file.type && file.type.startsWith('image/')) ||
          /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name || ''))
      ) {
        return file;
      }
    }
  }

  return null;
}

export function loadImageDimensionsFromBlob(blob) {
  return new Promise((resolve, reject) => {
    if (!blob || typeof Image === 'undefined' || typeof URL === 'undefined') {
      reject(new Error('Image decoding is unavailable in this environment.'));
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 0;
      const height = img.naturalHeight || img.height || 0;
      URL.revokeObjectURL(objectUrl);
      if (width > 0 && height > 0) {
        resolve({ width, height });
      } else {
        reject(new Error('Clipboard image has invalid dimensions.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode clipboard image.'));
    };
    img.src = objectUrl;
  });
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    if (!blob || typeof FileReader === 'undefined') {
      reject(new Error('FileReader is unavailable.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read clipboard image data.'));
    reader.readAsDataURL(blob);
  });
}

export async function readImageBlobDetails(blob) {
  const [{ width, height }, dataUrl] = await Promise.all([
    loadImageDimensionsFromBlob(blob),
    blobToDataUrl(blob),
  ]);
  return {
    dataUrl,
    width,
    height,
    mimeType: blob.type || 'image/png',
  };
}

export async function readSystemClipboardImage({ includeDataUrl = true } = {}) {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.read !== 'function'
  ) {
    return { status: 'unsupported' };
  }

  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const imageType = (item.types || []).find((t) => t.startsWith('image/'));
      if (!imageType) continue;
      const blob = await item.getType(imageType);
      if (!blob) continue;
      if (!includeDataUrl) {
        const { width, height } = await loadImageDimensionsFromBlob(blob);
        return { status: 'ok', width, height, mimeType: imageType, blob };
      }
      const details = await readImageBlobDetails(blob);
      return { status: 'ok', ...details, blob };
    }
    return { status: 'empty' };
  } catch (err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return { status: 'denied', error: err };
    }
    return { status: 'error', error: err };
  }
}

export async function writeImageDataUrlToSystemClipboard(dataUrl) {
  if (
    !dataUrl ||
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  try {
    const res = await fetch(dataUrl);
    let blob = await res.blob();
    if (blob.type !== 'image/png' && typeof document !== 'undefined') {
      // ClipboardItem image/png has the widest browser support
      const img = new Image();
      const objUrl = URL.createObjectURL(blob);
      blob = await new Promise((resolve, reject) => {
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(objUrl);
          canvas.toBlob((pngBlob) => {
            if (pngBlob) resolve(pngBlob);
            else reject(new Error('PNG conversion failed'));
          }, 'image/png');
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error('Image decode failed'));
        };
        img.src = objUrl;
      });
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
