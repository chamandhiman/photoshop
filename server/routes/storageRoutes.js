import express from 'express';
import multer from 'multer';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { requireAuth } from '../authMiddleware.js';
import { getR2BucketName, getR2Client, isR2Configured } from '../r2Client.js';

export const MAX_STORAGE_OBJECT_BYTES = 25 * 1024 * 1024; // 25 MiB

const ALLOWED_MIME_PREFIXES = [
  'application/json',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
];

const USER_PROJECT_OBJECT_KEY_RE =
  /^users\/([a-zA-Z0-9_-]+)\/projects\/([a-zA-Z0-9_-]+)\/(?:project(?:\.[a-zA-Z0-9_-]+)?\.json|thumbnail(?:\.[a-zA-Z0-9_-]+)?\.jpg|assets\/[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp|svg))$/;

const USER_PROJECT_PREFIX_RE =
  /^users\/([a-zA-Z0-9_-]+)\/projects\/([a-zA-Z0-9_-]+)\/?$/;

export function isAllowedContentType(contentType) {
  if (typeof contentType !== 'string' || !contentType.trim()) return false;
  const base = contentType.split(';')[0].trim().toLowerCase();
  return ALLOWED_MIME_PREFIXES.includes(base);
}

/**
 * Validates that a storage key is a safe user project object path and belongs
 * strictly to the verified Firebase UID (no path traversal, no cross-user access).
 */
export function validateUserProjectObjectKey(rawKey, authenticatedUid) {
  if (typeof rawKey !== 'string' || !authenticatedUid) {
    return { valid: false, error: 'Missing storage key or user identity.' };
  }
  const key = rawKey.trim();
  if (
    !key ||
    key.startsWith('/') ||
    key.includes('\\') ||
    key.includes('..') ||
    key.includes('//')
  ) {
    return { valid: false, error: 'Invalid storage key format.' };
  }

  const match = USER_PROJECT_OBJECT_KEY_RE.exec(key);
  if (!match) {
    return { valid: false, error: 'Storage key does not match allowed user project layout.' };
  }

  const [, keyUid, projectId] = match;
  if (keyUid !== authenticatedUid) {
    return { valid: false, error: 'Forbidden: cannot access another user’s project storage.' };
  }

  return { valid: true, key, uid: keyUid, projectId };
}

/**
 * Validates that a storage prefix belongs strictly to the verified Firebase UID.
 */
export function validateUserProjectPrefix(rawPrefix, authenticatedUid) {
  if (typeof rawPrefix !== 'string' || !authenticatedUid) {
    return { valid: false, error: 'Missing storage prefix or user identity.' };
  }
  const prefix = rawPrefix.trim();
  if (
    !prefix ||
    prefix.startsWith('/') ||
    prefix.includes('\\') ||
    prefix.includes('..') ||
    prefix.includes('//')
  ) {
    return { valid: false, error: 'Invalid storage prefix format.' };
  }

  const match = USER_PROJECT_PREFIX_RE.exec(prefix);
  if (!match) {
    return { valid: false, error: 'Storage prefix must target a single user project folder.' };
  }

  const [, keyUid, projectId] = match;
  if (keyUid !== authenticatedUid) {
    return { valid: false, error: 'Forbidden: cannot access another user’s project folder.' };
  }

  const normalized = prefix.endsWith('/') ? prefix : `${prefix}/`;
  return { valid: true, prefix: normalized, uid: keyUid, projectId };
}

/**
 * Builds a canonical user-isolated R2 object key from validated components using
 * the server-verified Firebase UID.
 */
export function buildCanonicalUserProjectKey({ uid, projectId, kind, revisionId, fileName }) {
  const safeUid = String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeProjectId = String(projectId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid || !safeProjectId) {
    return { valid: false, error: 'Invalid user or project identifier.' };
  }
  const rev = revisionId ? `.${String(revisionId).replace(/[^a-zA-Z0-9_-]/g, '')}` : '';
  let candidate = '';
  if (kind === 'project') {
    candidate = `users/${safeUid}/projects/${safeProjectId}/project${rev}.json`;
  } else if (kind === 'thumbnail') {
    candidate = `users/${safeUid}/projects/${safeProjectId}/thumbnail${rev}.jpg`;
  } else if (kind === 'asset') {
    const safeFile = String(fileName || '').replace(/[^a-zA-Z0-9_.-]/g, '');
    candidate = `users/${safeUid}/projects/${safeProjectId}/assets/${safeFile}`;
  } else {
    return { valid: false, error: 'Unsupported storage object kind.' };
  }
  return validateUserProjectObjectKey(candidate, safeUid);
}

async function ensureObjectDoesNotExist(r2, key) {
  try {
    await r2.client.send(
      new HeadObjectCommand({
        Bucket: r2.bucket,
        Key: key,
      })
    );
    return false; // Object already exists
  } catch (err) {
    if (err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404) {
      return true;
    }
    throw err;
  }
}

function ensureR2Ready(res) {
  if (!isR2Configured()) {
    res.status(503).json({
      error:
        'Cloudflare R2 storage is not configured on the server yet. Populate R2_* variables in server/.env.',
      code: 'R2_NOT_CONFIGURED',
    });
    return null;
  }
  const client = getR2Client();
  const bucket = getR2BucketName();
  if (!client || !bucket) {
    res.status(503).json({
      error: 'Cloudflare R2 client could not be initialized.',
      code: 'R2_NOT_CONFIGURED',
    });
    return null;
  }
  return { client, bucket };
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_STORAGE_OBJECT_BYTES },
});

export function createStorageRouter() {
  const router = express.Router();

  // Every storage route requires a verified Firebase ID token
  router.use(requireAuth);

  // 1. Short-lived presigned PUT URL for direct browser -> R2 upload
  router.post('/presign-upload', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = req.body?.kind
      ? buildCanonicalUserProjectKey({
          uid: req.user.uid,
          projectId: req.body?.projectId,
          kind: req.body?.kind,
          revisionId: req.body?.revisionId,
          fileName: req.body?.fileName,
        })
      : validateUserProjectObjectKey(req.body?.key, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    const contentType = req.body?.contentType;
    if (!isAllowedContentType(contentType)) {
      return res.status(400).json({ error: `Disallowed content type: ${contentType}` });
    }

    const byteLength = Number(req.body?.byteLength);
    if (!Number.isFinite(byteLength) || byteLength <= 0 || byteLength >= MAX_STORAGE_OBJECT_BYTES) {
      return res.status(400).json({ error: 'File size must be between 1 byte and 25 MiB.' });
    }

    try {
      const isNewKey = await ensureObjectDoesNotExist(r2, check.key);
      if (!isNewKey) {
        return res.status(409).json({
          error: 'Target object key already exists and cannot be overwritten.',
          code: 'OBJECT_EXISTS',
        });
      }

      const command = new PutObjectCommand({
        Bucket: r2.bucket,
        Key: check.key,
        ContentType: contentType,
        ContentLength: byteLength,
      });
      const uploadUrl = await getSignedUrl(r2.client, command, { expiresIn: 60 });
      return res.json({ uploadUrl, key: check.key, expiresIn: 60 });
    } catch (err) {
      console.error('[R2] presign-upload error:', err?.message);
      return res.status(500).json({ error: 'Failed to generate presigned upload URL.' });
    }
  });

  // 2. Short-lived presigned GET URL for private object / thumbnail access
  router.post('/presign-download', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = validateUserProjectObjectKey(req.body?.key, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    try {
      const command = new GetObjectCommand({
        Bucket: r2.bucket,
        Key: check.key,
      });
      const downloadUrl = await getSignedUrl(r2.client, command, { expiresIn: 180 });
      return res.json({ downloadUrl, key: check.key, expiresIn: 180 });
    } catch (err) {
      console.error('[R2] presign-download error:', err?.message);
      return res.status(500).json({ error: 'Failed to generate presigned download URL.' });
    }
  });

  // 3. Server-proxied upload fallback (works even before bucket CORS is configured)
  router.post('/upload', uploadMiddleware.single('file'), async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = req.body?.kind
      ? buildCanonicalUserProjectKey({
          uid: req.user.uid,
          projectId: req.body?.projectId,
          kind: req.body?.kind,
          revisionId: req.body?.revisionId,
          fileName: req.body?.fileName,
        })
      : validateUserProjectObjectKey(req.body?.key, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    const file = req.file;
    if (!file || !file.buffer) {
      return res.status(400).json({ error: 'Missing uploaded file payload.' });
    }

    const contentType = req.body?.contentType || file.mimetype;
    if (!isAllowedContentType(contentType)) {
      return res.status(400).json({ error: `Disallowed content type: ${contentType}` });
    }

    if (file.buffer.byteLength >= MAX_STORAGE_OBJECT_BYTES) {
      return res.status(413).json({ error: 'Uploaded file exceeds 25 MiB limit.' });
    }

    try {
      const isNewKey = await ensureObjectDoesNotExist(r2, check.key);
      if (!isNewKey) {
        return res.status(409).json({
          error: 'Target object key already exists and cannot be overwritten.',
          code: 'OBJECT_EXISTS',
        });
      }

      await r2.client.send(
        new PutObjectCommand({
          Bucket: r2.bucket,
          Key: check.key,
          Body: file.buffer,
          ContentType: contentType,
        })
      );
      return res.json({ ok: true, key: check.key, byteLength: file.buffer.byteLength });
    } catch (err) {
      console.error('[R2] upload error:', err?.message);
      return res.status(500).json({ error: 'Failed to upload file to R2 storage.' });
    }
  });

  // 4. Server-proxied download (works cleanly without exposing bucket or requiring CORS)
  router.get('/download', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = validateUserProjectObjectKey(req.query?.key, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    try {
      const result = await r2.client.send(
        new GetObjectCommand({
          Bucket: r2.bucket,
          Key: check.key,
        })
      );
      const chunks = [];
      for await (const chunk of result.Body) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      res.setHeader('Content-Type', result.ContentType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'private, max-age=60');
      return res.send(buffer);
    } catch (err) {
      if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) {
        return res.status(404).json({ error: 'Storage object not found.' });
      }
      console.error('[R2] download error:', err?.message);
      return res.status(500).json({ error: 'Failed to download file from R2 storage.' });
    }
  });

  // 5. List objects under a single owned project prefix
  router.post('/list', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = validateUserProjectPrefix(req.body?.prefix, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    try {
      const keys = [];
      let continuationToken;
      do {
        const resp = await r2.client.send(
          new ListObjectsV2Command({
            Bucket: r2.bucket,
            Prefix: check.prefix,
            ContinuationToken: continuationToken,
          })
        );
        for (const item of resp.Contents || []) {
          if (item.Key) keys.push(item.Key);
        }
        continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
      } while (continuationToken);

      return res.json({ keys });
    } catch (err) {
      console.error('[R2] list error:', err?.message);
      return res.status(500).json({ error: 'Failed to list project storage objects.' });
    }
  });

  // 6. Server-side copy within the authenticated user's own project space
  router.post('/copy', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const srcCheck = validateUserProjectObjectKey(req.body?.sourceKey, req.user.uid);
    if (!srcCheck.valid) {
      return res
        .status(srcCheck.error.startsWith('Forbidden') ? 403 : 400)
        .json({ error: srcCheck.error });
    }
    const dstCheck = validateUserProjectObjectKey(req.body?.targetKey, req.user.uid);
    if (!dstCheck.valid) {
      return res
        .status(dstCheck.error.startsWith('Forbidden') ? 403 : 400)
        .json({ error: dstCheck.error });
    }

    try {
      await r2.client.send(
        new CopyObjectCommand({
          Bucket: r2.bucket,
          CopySource: `${r2.bucket}/${srcCheck.key}`,
          Key: dstCheck.key,
        })
      );
      return res.json({ ok: true, key: dstCheck.key });
    } catch (err) {
      console.error('[R2] copy error:', err?.message);
      return res.status(500).json({ error: 'Failed to copy storage object.' });
    }
  });

  // 7. Delete a single owned object
  router.post('/delete', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = validateUserProjectObjectKey(req.body?.key, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    try {
      await r2.client.send(
        new DeleteObjectCommand({
          Bucket: r2.bucket,
          Key: check.key,
        })
      );
      return res.json({ ok: true, key: check.key });
    } catch (err) {
      console.error('[R2] delete error:', err?.message);
      return res.status(500).json({ error: 'Failed to delete storage object.' });
    }
  });

  // 8. Delete all objects under a single owned project prefix
  router.post('/delete-prefix', async (req, res) => {
    const r2 = ensureR2Ready(res);
    if (!r2) return;

    const check = validateUserProjectPrefix(req.body?.prefix, req.user.uid);
    if (!check.valid) {
      return res.status(check.error.startsWith('Forbidden') ? 403 : 400).json({ error: check.error });
    }

    try {
      const keysToDelete = [];
      let continuationToken;
      do {
        const resp = await r2.client.send(
          new ListObjectsV2Command({
            Bucket: r2.bucket,
            Prefix: check.prefix,
            ContinuationToken: continuationToken,
          })
        );
        for (const item of resp.Contents || []) {
          if (item.Key) keysToDelete.push({ Key: item.Key });
        }
        continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
      } while (continuationToken);

      for (let i = 0; i < keysToDelete.length; i += 1000) {
        const batch = keysToDelete.slice(i, i + 1000);
        await r2.client.send(
          new DeleteObjectsCommand({
            Bucket: r2.bucket,
            Delete: { Objects: batch, Quiet: true },
          })
        );
      }

      return res.json({ ok: true, deletedCount: keysToDelete.length });
    } catch (err) {
      console.error('[R2] delete-prefix error:', err?.message);
      return res.status(500).json({ error: 'Failed to delete project storage folder.' });
    }
  });

  return router;
}
