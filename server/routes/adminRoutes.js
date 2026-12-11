import express from 'express';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

import { requireAdmin, requireAuth } from '../authMiddleware.js';
import { getAdminDb } from '../firebaseAdmin.js';
import { BUILTIN_TEMPLATE_IDS } from '../utils/builtinTemplateIds.js';

const DEFAULT_CATEGORIES = [
  { id: 'logo', name: 'Logo', description: 'Logo and brand identity designs', icon: 'Hexagon', displayOrder: 1, active: true, builtIn: true },
  { id: 'banner', name: 'Banner', description: 'Web and ad banner templates', icon: 'Image', displayOrder: 2, active: true, builtIn: true },
  { id: 'flyer', name: 'Flyer', description: 'Event and promotional flyers', icon: 'FileText', displayOrder: 3, active: true, builtIn: true },
  { id: 'social-media', name: 'Social Media', description: 'Social media post and story templates', icon: 'Share2', displayOrder: 4, active: true, builtIn: true },
  { id: 'poster', name: 'Poster', description: 'Posters for events, offers and more', icon: 'Sparkles', displayOrder: 5, active: true, builtIn: true },
  { id: 'business', name: 'Business', description: 'Business and corporate templates', icon: 'Briefcase', displayOrder: 6, active: true, builtIn: true },
  { id: 'one-page', name: 'One Page', description: 'Single-page layouts and resumes', icon: 'Layout', displayOrder: 7, active: true, builtIn: true },
  { id: 'more', name: 'More', description: 'Additional creative templates', icon: 'Layers', displayOrder: 8, active: true, builtIn: true },
];

const MAX_THUMBNAIL_BYTES = 280 * 1024; // ~280 KB base64 JPEG
const MAX_TOTAL_TEMPLATE_BYTES = 850 * 1024; // Safe margin under Firestore 1 MiB doc limit

export function validateJpegDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/jpeg;base64,')) {
    return { valid: false, error: 'Thumbnail must be a valid JPG image (data:image/jpeg;base64,...).' };
  }
  const base64 = dataUrl.slice('data:image/jpeg;base64,'.length);
  if (!base64 || base64.length > MAX_THUMBNAIL_BYTES * 1.4) {
    return { valid: false, error: 'JPG thumbnail exceeds maximum allowed size (280 KB).' };
  }
  try {
    const buf = Buffer.from(base64, 'base64');
    // Check JPEG SOI magic bytes (0xFF 0xD8 0xFF)
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      return { valid: false, error: 'Uploaded thumbnail is not a valid JPEG file.' };
    }
    return { valid: true, byteLength: buf.length };
  } catch {
    return { valid: false, error: 'Malformed base64 thumbnail payload.' };
  }
}

export function validateNativeProjectPayload(projectData) {
  if (!projectData || typeof projectData !== 'object' || Array.isArray(projectData)) {
    return { valid: false, error: 'Native project must be a valid JSON object.' };
  }
  if (projectData.format !== 'pstudio-json') {
    return {
      valid: false,
      error: 'Unsupported project format. Expected native Photoshop Studio project (format: "pstudio-json").',
    };
  }
  if (!Array.isArray(projectData.layers) || projectData.layers.length === 0) {
    return { valid: false, error: 'Project must contain at least one editable layer.' };
  }
  const w = Number(projectData.width);
  const h = Number(projectData.height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 16 || h < 16 || w > 10000 || h > 10000) {
    return { valid: false, error: 'Project canvas dimensions must be between 16 and 10000 px.' };
  }
  const hasExecutableScript = projectData.layers.some(
    (l) => typeof l?.type === 'string' && /script|executable|html/i.test(l.type)
  );
  if (hasExecutableScript) {
    return { valid: false, error: 'Unsupported or unsafe layer type in project file.' };
  }
  return { valid: true };
}

function toTimestampMs(val) {
  if (!val) return null;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val === 'number') return val;
  if (val?._seconds) return val._seconds * 1000;
  return null;
}

async function ensureDefaultCategories(db) {
  const col = db.collection('categories');
  const existing = await col.limit(1).get();
  if (!existing.empty) return;
  const batch = db.batch();
  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(col.doc(cat.id), {
      ...cat,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
}

export function createAdminRouter() {
  const router = express.Router();

  router.use(requireAuth, requireAdmin);

  // =========================================================================
  // 1. ADMIN OVERVIEW (Efficient Firestore .count() + top-5 recent lists)
  // =========================================================================
  router.get('/overview', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const thirtyDaysAgo = Timestamp.fromMillis(Date.now() - 30 * 86_400_000);

      const [
        totalUsersSnap,
        newUsersSnap,
        totalProjectsSnap,
        totalCustomTplSnap,
        publishedCustomTplSnap,
        draftCustomTplSnap,
        recentUsersSnap,
        recentTplSnap,
      ] = await Promise.all([
        db.collection('users').count().get(),
        db.collection('users').where('createdAt', '>=', thirtyDaysAgo).count().get(),
        db.collection('projects').count().get(),
        db.collection('templates').count().get(),
        db.collection('templates').where('status', '==', 'published').count().get(),
        db.collection('templates').where('status', '==', 'draft').count().get(),
        db.collection('users').orderBy('createdAt', 'desc').limit(6).get(),
        db.collection('templates').orderBy('createdAt', 'desc').limit(5).get(),
      ]);

      const recentRegistrations = recentUsersSnap.docs.map((d) => {
        const u = d.data() || {};
        return {
          uid: u.uid || d.id,
          displayName: u.displayName || '',
          email: u.email || '',
          role: u.role || 'user',
          subscriptionStatus: u.subscriptionStatus || 'free',
          createdAtMs: toTimestampMs(u.createdAt),
        };
      });

      const recentTemplates = recentTplSnap.docs.map((d) => {
        const t = d.data() || {};
        return {
          id: d.id,
          name: t.name || 'Untitled Template',
          category: t.category || 'More',
          width: t.width || 1000,
          height: t.height || 1000,
          status: t.status || 'published',
          thumbnailUrl: t.thumbnailUrl || '',
          createdAtMs: toTimestampMs(t.createdAt),
        };
      });

      return res.json({
        kpis: {
          totalUsers: Number(totalUsersSnap.data()?.count || 0),
          newUsers30d: Number(newUsersSnap.data()?.count || 0),
          totalCloudProjects: Number(totalProjectsSnap.data()?.count || 0),
          customTemplatesTotal: Number(totalCustomTplSnap.data()?.count || 0),
          customTemplatesPublished: Number(publishedCustomTplSnap.data()?.count || 0),
          customTemplatesDraft: Number(draftCustomTplSnap.data()?.count || 0),
        },
        recentRegistrations,
        recentTemplates,
      });
    } catch (err) {
      console.error('[admin/overview] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  // =========================================================================
  // 2. TEMPLATE MANAGEMENT (CRUD + Publish/Unpublish)
  // =========================================================================
  router.get('/templates', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const [snap, deletedSnap] = await Promise.all([
        db.collection('templates').orderBy('createdAt', 'desc').limit(200).get(),
        db.collection('deleted_builtin_templates').get(),
      ]);
      const deletedBuiltinIds = deletedSnap.docs.map((d) => d.id);
      const templates = snap.docs.map((d) => {
        const t = d.data() || {};
        return {
          id: d.id,
          name: t.name || 'Untitled Template',
          description: t.description || '',
          category: t.category || 'More',
          tags: Array.isArray(t.tags) ? t.tags : [],
          width: Number(t.width || 1000),
          height: Number(t.height || 1000),
          dpi: Number(t.dpi || 72),
          status: t.status || 'published',
          visibility: t.visibility || 'public',
          thumbnailUrl: t.thumbnailUrl || '',
          layersCount: Array.isArray(t.layers) ? t.layers.length : 0,
          createdAtMs: toTimestampMs(t.createdAt),
          updatedAtMs: toTimestampMs(t.updatedAt),
          source: 'firestore',
        };
      });
      return res.json({ templates, deletedBuiltinIds });
    } catch (err) {
      console.error('[admin/templates] list error:', err?.message);
      return res.status(500).json({ error: 'Failed to load templates.' });
    }
  });

  router.get('/templates/:id', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      const snap = await db.collection('templates').doc(req.params.id).get();
      if (!snap.exists) return res.status(404).json({ error: 'Template not found.' });
      const t = snap.data() || {};
      return res.json({
        template: {
          id: snap.id,
          ...t,
          createdAtMs: toTimestampMs(t.createdAt),
          updatedAtMs: toTimestampMs(t.updatedAt),
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to load template.' });
    }
  });

  router.post('/templates', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const name = String(req.body?.name || '').trim().slice(0, 100);
      const description = String(req.body?.description || '').trim().slice(0, 500);
      const category = String(req.body?.category || 'More').trim().slice(0, 60);
      const tags = Array.isArray(req.body?.tags)
        ? req.body.tags.map((t) => String(t || '').trim().slice(0, 32)).filter(Boolean).slice(0, 12)
        : [];
      const status = req.body?.status === 'published' ? 'published' : 'draft';
      const requestedVisibility = req.body?.visibility === 'premium' ? 'premium' : 'public';
      const effectiveVisibility = status === 'published' ? requestedVisibility : 'draft';

      if (!name) {
        return res.status(400).json({ error: 'Template name is required.' });
      }

      const thumbCheck = validateJpegDataUrl(req.body?.thumbnailDataUrl);
      if (!thumbCheck.valid) {
        return res.status(400).json({ error: thumbCheck.error });
      }

      const projectData = req.body?.projectData;
      const projCheck = validateNativeProjectPayload(projectData);
      if (!projCheck.valid) {
        return res.status(400).json({ error: projCheck.error });
      }

      const width = Math.round(Number(req.body?.width || projectData.width));
      const height = Math.round(Number(req.body?.height || projectData.height));

      const docPayload = {
        name,
        description,
        category,
        tags,
        width,
        height,
        dpi: Number(projectData.dpi || 72),
        status,
        visibility: effectiveVisibility,
        targetVisibility: requestedVisibility,
        thumbnailUrl: req.body.thumbnailDataUrl,
        background: projectData.background || { type: 'solid', color: '#0f172a' },
        guides: Array.isArray(projectData.guides) ? projectData.guides : [],
        layers: projectData.layers,
        format: 'pstudio-json',
        schemaVersion: Number(projectData.schemaVersion || 1),
        createdByUid: req.user.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      const serializedBytes = Buffer.byteLength(JSON.stringify(docPayload), 'utf8');
      if (serializedBytes > MAX_TOTAL_TEMPLATE_BYTES) {
        return res.status(413).json({
          error: `Template is ${Math.round(serializedBytes / 1024)} KB, which exceeds the ${Math.round(MAX_TOTAL_TEMPLATE_BYTES / 1024)} KB Firestore document limit. Reduce embedded image sizes or layer count in the project.`,
          code: 'TEMPLATE_TOO_LARGE_FOR_FIRESTORE',
          actualBytes: serializedBytes,
          maxBytes: MAX_TOTAL_TEMPLATE_BYTES,
        });
      }

      const ref = db.collection('templates').doc();
      await ref.set({ id: ref.id, ...docPayload });

      return res.status(201).json({
        template: {
          id: ref.id,
          name,
          description,
          category,
          tags,
          width,
          height,
          status,
          visibility: effectiveVisibility,
          thumbnailUrl: req.body.thumbnailDataUrl,
          layersCount: projectData.layers.length,
          createdAtMs: Date.now(),
          source: 'firestore',
        },
      });
    } catch (err) {
      console.error('[admin/templates] create error:', err?.message);
      return res.status(500).json({ error: err?.message || 'Failed to save template.' });
    }
  });

  router.patch('/templates/:id', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const ref = db.collection('templates').doc(req.params.id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ error: 'Template not found.' });
      const existing = snap.data() || {};

      const updates = { updatedAt: FieldValue.serverTimestamp() };
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        updates.name = req.body.name.trim().slice(0, 100);
      }
      if (typeof req.body?.description === 'string') {
        updates.description = req.body.description.trim().slice(0, 500);
      }
      if (typeof req.body?.category === 'string' && req.body.category.trim()) {
        updates.category = req.body.category.trim().slice(0, 60);
      }
      if (Array.isArray(req.body?.tags)) {
        updates.tags = req.body.tags.map((t) => String(t || '').trim().slice(0, 32)).filter(Boolean).slice(0, 12);
      }

      const nextStatus =
        req.body?.status === 'published' || req.body?.status === 'draft'
          ? req.body.status
          : existing.status || 'published';
      const nextTargetVis =
        req.body?.visibility === 'premium' || req.body?.visibility === 'public'
          ? req.body.visibility
          : existing.targetVisibility || 'public';

      updates.status = nextStatus;
      updates.targetVisibility = nextTargetVis;
      updates.visibility = nextStatus === 'published' ? nextTargetVis : 'draft';

      if (req.body?.thumbnailDataUrl) {
        const thumbCheck = validateJpegDataUrl(req.body.thumbnailDataUrl);
        if (!thumbCheck.valid) return res.status(400).json({ error: thumbCheck.error });
        updates.thumbnailUrl = req.body.thumbnailDataUrl;
      }

      await ref.update(updates);
      return res.json({ ok: true, id: ref.id, status: updates.status, visibility: updates.visibility });
    } catch (err) {
      console.error('[admin/templates] update error:', err?.message);
      return res.status(500).json({ error: err?.message || 'Failed to update template.' });
    }
  });

  router.delete('/templates/:id', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      const id = String(req.params.id || '').trim();
      if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) {
        return res.status(400).json({ error: 'Invalid template ID.' });
      }

      const ref = db.collection('templates').doc(id);
      const snap = await ref.get();
      if (snap.exists) {
        const existing = snap.data() || {};
        if (existing.source === 'builtin' || existing.builtIn === true) {
          if (!BUILTIN_TEMPLATE_IDS.has(id)) {
            return res.status(403).json({ error: 'Invalid built-in template record.' });
          }
          await db.collection('deleted_builtin_templates').doc(id).set({
            templateId: id,
            name: String(req.body?.name || existing.name || id).slice(0, 140),
            category: String(req.body?.category || existing.category || '').slice(0, 80),
            deletedByUid: req.user?.uid || '',
            deletedByEmail: req.user?.email || '',
            deletedAt: FieldValue.serverTimestamp(),
          });
          return res.json({ ok: true, id, source: 'builtin' });
        }
        await ref.delete();
        return res.json({ ok: true, id, source: 'firestore' });
      }

      if (BUILTIN_TEMPLATE_IDS.has(id)) {
        await db.collection('deleted_builtin_templates').doc(id).set({
          templateId: id,
          name: String(req.body?.name || id).slice(0, 140),
          category: String(req.body?.category || '').slice(0, 80),
          deletedByUid: req.user?.uid || '',
          deletedByEmail: req.user?.email || '',
          deletedAt: FieldValue.serverTimestamp(),
        });
        return res.json({ ok: true, id, source: 'builtin' });
      }

      return res.status(404).json({ error: 'Template not found.' });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to delete template.' });
    }
  });

  // =========================================================================
  // 3. CATEGORY MANAGEMENT
  // =========================================================================
  router.get('/categories', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      await ensureDefaultCategories(db);
      const [catSnap, tplSnap] = await Promise.all([
        db.collection('categories').orderBy('displayOrder', 'asc').get(),
        db.collection('templates').get(),
      ]);

      const customCounts = {};
      tplSnap.forEach((d) => {
        const cat = d.data()?.category || 'More';
        customCounts[cat] = (customCounts[cat] || 0) + 1;
      });

      const categories = catSnap.docs.map((d) => {
        const c = d.data() || {};
        return {
          id: d.id,
          name: c.name || d.id,
          description: c.description || '',
          icon: c.icon || 'Layers',
          displayOrder: Number(c.displayOrder || 99),
          active: c.active !== false,
          builtIn: Boolean(c.builtIn),
          customTemplateCount: customCounts[c.name] || 0,
        };
      });

      return res.json({ categories });
    } catch (err) {
      console.error('[admin/categories] list error:', err?.message);
      return res.status(500).json({ error: 'Failed to load categories.' });
    }
  });

  router.post('/categories', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const name = String(req.body?.name || '').trim().slice(0, 50);
      if (!name) return res.status(400).json({ error: 'Category name is required.' });

      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `cat-${Date.now()}`;

      const existing = await db.collection('categories').doc(slug).get();
      if (existing.exists) {
        return res.status(409).json({ error: `Category "${name}" already exists.` });
      }

      const payload = {
        id: slug,
        name,
        description: String(req.body?.description || '').trim().slice(0, 200),
        icon: String(req.body?.icon || 'Layers').trim().slice(0, 40),
        displayOrder: Number(req.body?.displayOrder || 10),
        active: req.body?.active !== false,
        builtIn: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      await db.collection('categories').doc(slug).set(payload);
      return res.status(201).json({ category: payload });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to create category.' });
    }
  });

  router.patch('/categories/:id', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const ref = db.collection('categories').doc(req.params.id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ error: 'Category not found.' });
      const prev = snap.data() || {};

      const updates = { updatedAt: FieldValue.serverTimestamp() };
      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        updates.name = req.body.name.trim().slice(0, 50);
      }
      if (typeof req.body?.description === 'string') {
        updates.description = req.body.description.trim().slice(0, 200);
      }
      if (typeof req.body?.icon === 'string' && req.body.icon.trim()) {
        updates.icon = req.body.icon.trim().slice(0, 40);
      }
      if (req.body?.displayOrder !== undefined) {
        updates.displayOrder = Number(req.body.displayOrder);
      }
      if (typeof req.body?.active === 'boolean') {
        updates.active = req.body.active;
      }

      await ref.update(updates);

      // Keep custom templates aligned if category name changed
      if (updates.name && updates.name !== prev.name) {
        const affected = await db.collection('templates').where('category', '==', prev.name).get();
        if (!affected.empty) {
          const batch = db.batch();
          affected.forEach((docSnap) => batch.update(docSnap.ref, { category: updates.name }));
          await batch.commit();
        }
      }

      return res.json({ ok: true, id: ref.id });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to update category.' });
    }
  });

  router.delete('/categories/:id', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const ref = db.collection('categories').doc(req.params.id);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ error: 'Category not found.' });
      const cat = snap.data() || {};

      const reassignTo = String(req.query?.reassignTo || '').trim();
      const dependentSnap = await db
        .collection('templates')
        .where('category', '==', cat.name)
        .get();

      const publishedDependents = dependentSnap.docs.filter(
        (d) => (d.data()?.status || 'published') === 'published'
      );

      if (publishedDependents.length > 0 && !reassignTo) {
        return res.status(409).json({
          error: `Cannot delete "${cat.name}" while ${publishedDependents.length} published template(s) depend on it. Reassign them first.`,
          dependentCount: publishedDependents.length,
        });
      }

      if (!dependentSnap.empty && reassignTo) {
        const batch = db.batch();
        dependentSnap.forEach((d) => batch.update(d.ref, { category: reassignTo }));
        await batch.commit();
      }

      await ref.delete();
      return res.json({ ok: true, id: req.params.id });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to delete category.' });
    }
  });

  return router;
}
