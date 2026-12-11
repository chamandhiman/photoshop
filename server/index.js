import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fetch from 'node-fetch';
import FormData from 'form-data';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FieldValue } from 'firebase-admin/firestore';

import {
  requireAdmin,
  requireAuth,
  sanitizeCustomClaims,
  VALID_ROLES,
  VALID_SUBSCRIPTION_STATUSES,
} from './authMiddleware.js';
import { getAdminAuth, getAdminDb, isAdminSdkConfigured } from './firebaseAdmin.js';
import { isR2Configured } from './r2Client.js';
import { createStorageRouter } from './routes/storageRoutes.js';
import { createAnalyticsRouter } from './routes/analyticsRoutes.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { bootstrapAdminFromEnv } from './adminBootstrap.js';

const app = express();
const PORT = process.env.AI_API_PORT || 3001;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = join(__dirname, '.env');

config({ path: envPath });

app.use(cors());
// Scoped higher body limit for Admin template uploads so oversized payloads reach
// adminRoutes for structured 413 Firestore-limit reporting without inflating all routes.
app.use('/api/admin/templates', express.json({ limit: '10mb' }));
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

const STABILITY_API_KEY = process.env.AI_IMAGE_API_KEY;
const STABILITY_API_URL = 'https://api.stability.ai/v2beta/stable-image/edit/inpaint';

if (!STABILITY_API_KEY) {
  console.warn('[server] AI_IMAGE_API_KEY is not set. Generative fill will fail until it is configured.');
} else {
  console.log(`[server] AI_IMAGE_API_KEY loaded: yes`);
  console.log(`[server] AI_IMAGE_API_KEY length: ${STABILITY_API_KEY.length}`);
}

app.get('/api/health', (req, res) => {
  const hasKey = Boolean(process.env.AI_IMAGE_API_KEY);
  res.json({
    status: hasKey ? 'ready' : 'missing-key',
    hasKey,
    keyLength: process.env.AI_IMAGE_API_KEY ? process.env.AI_IMAGE_API_KEY.length : 0,
    firebaseAdminConfigured: isAdminSdkConfigured(),
    r2Configured: isR2Configured(),
  });
});

app.use('/api/storage', createStorageRouter());
const analyticsRouter = createAnalyticsRouter();
app.use('/api/analytics', analyticsRouter);
app.use('/api/admin/analytics', (req, res, next) => {
  req.url = `/admin${req.url}`;
  return analyticsRouter(req, res, next);
});
app.use('/api/admin', createAdminRouter());

// =============================================================================
// AUTHENTICATION & SERVER-SIDE ROLE MANAGEMENT ROUTES (PHASE 1)
// =============================================================================

/**
 * Ensures the authenticated user has a Firestore profile with server-controlled
 * role and subscriptionStatus. Never trusts role/subscription fields from req.body.
 */
app.post('/api/auth/sync-profile', requireAuth, async (req, res) => {
  try {
    const db = getAdminDb();
    const adminAuth = getAdminAuth();
    const { uid, email, claims } = req.user;

    const incomingDisplayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 120) : '';
    const incomingPhotoURL =
      typeof req.body?.photoURL === 'string' ? req.body.photoURL.trim().slice(0, 500) : '';

    if (!db) {
      return res.json({
        profile: {
          uid,
          email,
          displayName: incomingDisplayName || req.user.displayName || '',
          photoURL: incomingPhotoURL || req.user.photoURL || '',
          role: req.user.role,
          subscriptionStatus: req.user.subscriptionStatus,
          createdAt: null,
          updatedAt: null,
        },
      });
    }

    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();

    if (!snap.exists) {
      const assignedRole = VALID_ROLES.includes(claims?.role) ? claims.role : 'user';
      const assignedSubscription = VALID_SUBSCRIPTION_STATUSES.includes(claims?.subscriptionStatus)
        ? claims.subscriptionStatus
        : 'free';

      const newProfile = {
        uid,
        displayName: incomingDisplayName || req.user.displayName || '',
        email: email || '',
        photoURL: incomingPhotoURL || req.user.photoURL || '',
        role: assignedRole,
        subscriptionStatus: assignedSubscription,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      await userRef.set(newProfile);

      if (adminAuth && !claims?.role) {
        const userRecord = await adminAuth.getUser(uid);
        await adminAuth.setCustomUserClaims(
          uid,
          sanitizeCustomClaims(userRecord.customClaims, {
            role: assignedRole,
            subscriptionStatus: assignedSubscription,
          })
        );
      }

      const freshSnap = await userRef.get();
      return res.json({ profile: freshSnap.data() });
    }

    const existing = snap.data();
    const authoritativeRole = VALID_ROLES.includes(claims?.role)
      ? claims.role
      : VALID_ROLES.includes(existing?.role)
        ? existing.role
        : 'user';
    const authoritativeSubscription = VALID_SUBSCRIPTION_STATUSES.includes(claims?.subscriptionStatus)
      ? claims.subscriptionStatus
      : existing?.subscriptionStatus || 'free';

    const updates = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (incomingDisplayName && incomingDisplayName !== existing?.displayName) {
      updates.displayName = incomingDisplayName;
    }
    if (email && email !== existing?.email) {
      updates.email = email;
    }
    if (incomingPhotoURL && incomingPhotoURL !== existing?.photoURL) {
      updates.photoURL = incomingPhotoURL;
    }

    await userRef.update(updates);

    if (adminAuth && claims?.role !== authoritativeRole) {
      const userRecord = await adminAuth.getUser(uid);
      await adminAuth.setCustomUserClaims(
        uid,
        sanitizeCustomClaims(userRecord.customClaims, {
          role: authoritativeRole,
          subscriptionStatus: authoritativeSubscription,
        })
      );
    }

    const updatedSnap = await userRef.get();
    const updatedData = updatedSnap.data() || {};
    return res.json({
      profile: {
        ...updatedData,
        role: authoritativeRole,
        subscriptionStatus: authoritativeSubscription,
      },
    });
  } catch (err) {
    console.error('[server] /api/auth/sync-profile error:', err?.code, err?.message);
    if (err?.code === 5 || String(err?.message || '').includes('NOT_FOUND')) {
      return res.status(503).json({
        error:
          'Cloud Firestore database is not created yet in Firebase Console. Create the (default) Firestore database to store user profiles.',
        code: 'FIRESTORE_NOT_INITIALIZED',
      });
    }
    return res.status(500).json({ error: err?.message || 'Failed to synchronize user profile.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({
    user: {
      uid: req.user.uid,
      email: req.user.email,
      displayName: req.user.displayName,
      photoURL: req.user.photoURL,
      role: req.user.role,
      subscriptionStatus: req.user.subscriptionStatus,
    },
  });
});

app.get('/api/admin/status', requireAuth, requireAdmin, (req, res) => {
  return res.json({
    ok: true,
    uid: req.user.uid,
    role: req.user.role,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/admin/users/:uid/role', requireAuth, requireAdmin, async (req, res) => {
  try {
    const targetUid = String(req.params.uid || '').trim();
    const nextRole = req.body?.role;
    const nextSub = req.body?.subscriptionStatus;

    if (!targetUid) {
      return res.status(400).json({ error: 'Target user uid is required.' });
    }
    if (!VALID_ROLES.includes(nextRole)) {
      return res.status(400).json({ error: `Invalid role. Must be one of: ${VALID_ROLES.join(', ')}` });
    }
    if (nextSub !== undefined && !VALID_SUBSCRIPTION_STATUSES.includes(nextSub)) {
      return res.status(400).json({
        error: `Invalid subscriptionStatus. Must be one of: ${VALID_SUBSCRIPTION_STATUSES.join(', ')}`,
      });
    }

    const adminAuth = getAdminAuth();
    const db = getAdminDb();
    const userRecord = await adminAuth.getUser(targetUid);
    const prevClaims = userRecord.customClaims || {};
    const finalSub = nextSub ?? prevClaims.subscriptionStatus ?? 'free';

    await adminAuth.setCustomUserClaims(
      targetUid,
      sanitizeCustomClaims(prevClaims, {
        role: nextRole,
        subscriptionStatus: finalSub,
      })
    );

    if (db) {
      await db.collection('users').doc(targetUid).set(
        {
          uid: targetUid,
          email: userRecord.email || '',
          role: nextRole,
          subscriptionStatus: finalSub,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    return res.json({
      ok: true,
      uid: targetUid,
      role: nextRole,
      subscriptionStatus: finalSub,
    });
  } catch (err) {
    console.error('[server] /api/admin/users/:uid/role error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to update user role.' });
  }
});

app.post('/api/generative-fill', upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'mask', maxCount: 1 },
]), async (req, res) => {
  try {
    if (!STABILITY_API_KEY) {
      return res.status(500).json({ error: 'AI_IMAGE_API_KEY is not configured on the server.' });
    }

    const imageFile = req.files?.image?.[0];
    const maskFile = req.files?.mask?.[0];
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';

    console.log(`[server] Received generative fill request: prompt="${prompt.slice(0, 80)}", imageSize=${imageFile?.size}, maskSize=${maskFile?.size}`);

    if (!imageFile) {
      return res.status(400).json({ error: 'Missing image file.' });
    }
    if (!maskFile) {
      return res.status(400).json({ error: 'Missing mask file.' });
    }
    if (!prompt) {
      return res.status(400).json({ error: 'Missing prompt.' });
    }

    const form = new FormData();
    form.append('image', imageFile.buffer, {
      filename: 'image.png',
      contentType: imageFile.mimetype || 'image/png',
    });
    form.append('mask', maskFile.buffer, {
      filename: 'mask.png',
      contentType: maskFile.mimetype || 'image/png',
    });
    form.append('prompt', prompt);
    form.append('output_format', 'png');
    form.append('strength', 0.75);

    console.log(`[server] Sending to Stability AI: prompt="${prompt.slice(0, 80)}" imageType=${imageFile.mimetype} maskType=${maskFile.mimetype} imageBytes=${imageFile.buffer.length} maskBytes=${maskFile.buffer.length}`);

    const response = await fetch(STABILITY_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${STABILITY_API_KEY}`,
        ...form.getHeaders(),
      },
      body: form,
    });

    console.log(`[server] Stability AI response status: ${response.status}`);
    const responseText = await response.text();

    if (!response.ok) {
      console.error('[server] Stability AI error body:', responseText.slice(0, 1000));
      let errorMessage = `Stability AI API error: ${response.status} ${response.statusText}`;
      try {
        const json = JSON.parse(responseText);
        errorMessage = json?.message || json?.error?.message || json?.errors?.join(', ') || errorMessage;
      } catch {
        if (responseText) errorMessage = responseText.slice(0, 500);
      }
      return res.status(502).json({ error: errorMessage });
    }

    const buffer = Buffer.from(responseText);
    console.log(`[server] Stability AI returned image: ${buffer.length} bytes`);

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', buffer.length);
    return res.send(buffer);
  } catch (err) {
    console.error('[server] Generative fill error:', err);
    return res.status(500).json({ error: err?.message || 'Unexpected server error during generation.' });
  }
});

const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;
const UNSPLASH_API_BASE = 'https://api.unsplash.com';

function normalizeUnsplashPhoto(photo) {
  return {
    id: photo.id,
    width: photo.width,
    height: photo.height,
    color: photo.color || '#e2e8f0',
    alt: photo.alt_description || photo.description || 'Unsplash photo',
    thumbUrl: photo.urls?.small || photo.urls?.thumb,
    regularUrl: photo.urls?.regular || photo.urls?.full,
    fullUrl: photo.urls?.full || photo.urls?.regular,
    downloadLocation: photo.links?.download_location || null,
    htmlLink: photo.links?.html || 'https://unsplash.com',
    photographerName: photo.user?.name || 'Unsplash Photographer',
    photographerUsername: photo.user?.username || '',
    photographerUrl: photo.user?.links?.html || 'https://unsplash.com',
  };
}

app.get('/api/unsplash/status', (req, res) => {
  res.json({ configured: Boolean(UNSPLASH_ACCESS_KEY) });
});

app.get('/api/unsplash/photos', async (req, res) => {
  try {
    if (!UNSPLASH_ACCESS_KEY) {
      return res.status(503).json({
        error: 'UNSPLASH_ACCESS_KEY is not configured on the server.',
        code: 'UNSPLASH_NOT_CONFIGURED',
      });
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(30, Math.max(1, parseInt(req.query.per_page, 10) || 24));
    const orderBy = req.query.order_by === 'latest' ? 'latest' : 'popular';

    const url = `${UNSPLASH_API_BASE}/photos?page=${page}&per_page=${perPage}&order_by=${orderBy}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
        'Accept-Version': 'v1',
      },
    });
    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText || 'Unsplash API error' });
    }
    const photos = await response.json();
    return res.json({
      results: Array.isArray(photos) ? photos.map(normalizeUnsplashPhoto) : [],
      page,
      totalPages: 20,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to fetch Unsplash photos.' });
  }
});

app.get('/api/unsplash/search', async (req, res) => {
  try {
    if (!UNSPLASH_ACCESS_KEY) {
      return res.status(503).json({
        error: 'UNSPLASH_ACCESS_KEY is not configured on the server.',
        code: 'UNSPLASH_NOT_CONFIGURED',
      });
    }
    const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
    if (!query) {
      return res.status(400).json({ error: 'Missing search query.' });
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(30, Math.max(1, parseInt(req.query.per_page, 10) || 24));
    const orientation = ['landscape', 'portrait', 'squarish'].includes(req.query.orientation)
      ? req.query.orientation
      : '';

    const params = new URLSearchParams({
      query,
      page: String(page),
      per_page: String(perPage),
    });
    if (orientation) params.set('orientation', orientation);

    const url = `${UNSPLASH_API_BASE}/search/photos?${params.toString()}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
        'Accept-Version': 'v1',
      },
    });
    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText || 'Unsplash search error' });
    }
    const data = await response.json();
    return res.json({
      results: Array.isArray(data.results) ? data.results.map(normalizeUnsplashPhoto) : [],
      total: data.total || 0,
      totalPages: data.total_pages || 1,
      page,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to search Unsplash photos.' });
  }
});

app.post('/api/unsplash/download', async (req, res) => {
  try {
    if (!UNSPLASH_ACCESS_KEY) {
      return res.status(503).json({
        error: 'UNSPLASH_ACCESS_KEY is not configured on the server.',
        code: 'UNSPLASH_NOT_CONFIGURED',
      });
    }
    const downloadLocation = req.body?.downloadLocation;
    if (!downloadLocation || typeof downloadLocation !== 'string' || !downloadLocation.startsWith('https://api.unsplash.com/')) {
      return res.status(400).json({ error: 'Invalid Unsplash download_location URL.' });
    }
    const response = await fetch(downloadLocation, {
      headers: {
        Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
        'Accept-Version': 'v1',
      },
    });
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to trigger Unsplash download tracking.' });
    }
    const data = await response.json();
    return res.json({ ok: true, url: data?.url || null });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to track Unsplash download.' });
  }
});

app.listen(PORT, () => {
  console.log(`[server] Image Convert API listening on http://localhost:${PORT}`);
  bootstrapAdminFromEnv()
    .then((res) => {
      if (res?.status === 'updated') {
        console.log(`[server] Admin bootstrap applied for uid=${res.uid}`);
      }
    })
    .catch((err) => {
      console.warn('[server] Admin bootstrap skipped/failed:', err?.message || err);
    });
});
