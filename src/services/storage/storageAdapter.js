import {
  deleteObject as fbDeleteObject,
  getBytes as fbGetBytes,
  getDownloadURL as fbGetDownloadURL,
  listAll as fbListAll,
  ref as fbRef,
  uploadBytes as fbUploadBytes,
  uploadString as fbUploadString,
} from 'firebase/storage';

import { auth, storage as firebaseStorage } from '@/config/firebase';

async function getBearerToken() {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required for cloud storage operations.');
  }
  return currentUser.getIdToken();
}

async function authedJsonFetch(url, payload) {
  const token = await getBearerToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Storage API error (${res.status})`);
  }
  return data;
}

/**
 * Cloudflare R2 Storage Adapter (via authenticated backend /api/storage/*).
 * Never exposes R2 access keys or secret keys to browser code.
 */
export const r2BackendAdapter = {
  provider: 'r2',

  async upload(key, body, contentType) {
    const blob =
      body instanceof Blob
        ? body
        : typeof body === 'string'
          ? new Blob([body], { type: contentType || 'application/json;charset=utf-8' })
          : new Blob([body], { type: contentType || 'application/octet-stream' });
    const effectiveType = contentType || blob.type || 'application/octet-stream';

    // 1. Prefer short-lived presigned PUT URL directly to R2
    try {
      const { uploadUrl } = await authedJsonFetch('/api/storage/presign-upload', {
        key,
        contentType: effectiveType,
        byteLength: blob.size,
      });
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': effectiveType },
        body: blob,
      });
      if (putRes.ok) {
        return { key, byteLength: blob.size };
      }
    } catch (presignErr) {
      // If server explicitly rejected (4xx/503 R2_NOT_CONFIGURED), rethrow immediately
      if (
        /Forbidden|Disallowed|exceeds|not configured|between 1 byte|already exists/i.test(
          presignErr?.message || ''
        )
      ) {
        throw presignErr;
      }
      // Otherwise fall back to server-proxied upload (e.g. if bucket CORS isn't configured yet)
    }

    // 2. Server-proxied multipart upload fallback
    const token = await getBearerToken();
    const formData = new FormData();
    formData.append('key', key);
    formData.append('contentType', effectiveType);
    formData.append('file', blob, key.split('/').pop() || 'upload.bin');

    const uploadRes = await fetch('/api/storage/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok) {
      throw new Error(uploadData?.error || `Upload failed (${uploadRes.status})`);
    }
    return uploadData;
  },

  async download(key) {
    // 1. Try short-lived presigned GET URL
    try {
      const { downloadUrl } = await authedJsonFetch('/api/storage/presign-download', { key });
      const res = await fetch(downloadUrl);
      if (res.ok) {
        return new Uint8Array(await res.arrayBuffer());
      }
    } catch (err) {
      if (/Forbidden|not configured|Invalid storage key/i.test(err?.message || '')) {
        throw err;
      }
    }

    // 2. Fallback to authenticated proxy download
    const token = await getBearerToken();
    const res = await fetch(`/api/storage/download?key=${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error || `Failed to download "${key}" (${res.status})`);
    }
    return new Uint8Array(await res.arrayBuffer());
  },

  async getDownloadUrl(key) {
    const { downloadUrl } = await authedJsonFetch('/api/storage/presign-download', { key });
    return downloadUrl;
  },

  async deleteObject(key) {
    return authedJsonFetch('/api/storage/delete', { key });
  },

  async deletePrefix(prefix) {
    return authedJsonFetch('/api/storage/delete-prefix', { prefix });
  },

  async list(prefix) {
    const data = await authedJsonFetch('/api/storage/list', { prefix });
    return Array.isArray(data?.keys) ? data.keys : [];
  },

  async copy(sourceKey, targetKey) {
    return authedJsonFetch('/api/storage/copy', { sourceKey, targetKey });
  },
};

/**
 * Legacy Firebase Storage Adapter (retained for read/delete compatibility with
 * any projects previously created with storageProvider === 'firebase').
 */
export const firebaseStorageAdapter = {
  provider: 'firebase',

  async upload(key, body, contentType) {
    if (!firebaseStorage) {
      throw new Error('Firebase Storage is not initialized.');
    }
    const fileRef = fbRef(firebaseStorage, key);
    if (typeof body === 'string') {
      await fbUploadString(fileRef, body, 'raw', { contentType });
      return { key };
    }
    await fbUploadBytes(fileRef, body, { contentType });
    return { key };
  },

  async download(key) {
    if (!firebaseStorage) {
      throw new Error('Firebase Storage is not initialized.');
    }
    const buffer = await fbGetBytes(fbRef(firebaseStorage, key));
    return new Uint8Array(buffer);
  },

  async getDownloadUrl(key) {
    if (!firebaseStorage) return '';
    return fbGetDownloadURL(fbRef(firebaseStorage, key));
  },

  async deleteObject(key) {
    if (!firebaseStorage) return;
    await fbDeleteObject(fbRef(firebaseStorage, key)).catch((err) => {
      if (err?.code !== 'storage/object-not-found') throw err;
    });
  },

  async deletePrefix(prefix) {
    if (!firebaseStorage) return;
    const walk = async (dirRef) => {
      const listing = await fbListAll(dirRef);
      await Promise.all([
        ...listing.items.map((itemRef) =>
          fbDeleteObject(itemRef).catch((err) => {
            if (err?.code !== 'storage/object-not-found') throw err;
          })
        ),
        ...listing.prefixes.map((subRef) => walk(subRef)),
      ]);
    };
    await walk(fbRef(firebaseStorage, prefix)).catch((err) => {
      if (err?.code !== 'storage/object-not-found') throw err;
    });
  },

  async list(prefix) {
    if (!firebaseStorage) return [];
    const out = [];
    const walk = async (dirRef) => {
      const listing = await fbListAll(dirRef);
      for (const item of listing.items) out.push(item.fullPath);
      for (const sub of listing.prefixes) await walk(sub);
    };
    await walk(fbRef(firebaseStorage, prefix));
    return out;
  },

  async copy(sourceKey, targetKey) {
    const bytes = await this.download(sourceKey);
    await this.upload(targetKey, bytes);
    return { key: targetKey };
  },
};

export function getStorageAdapter(provider = 'r2') {
  return provider === 'firebase' ? firebaseStorageAdapter : r2BackendAdapter;
}
