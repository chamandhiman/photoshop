import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { db } from '@/config/firebase';
import {
  blobOrBytesToDataUrl,
  deserializeProject,
  extractProjectAssets,
  PROJECT_FORMAT,
  PROJECT_SCHEMA_VERSION,
  rehydrateProjectAssets,
} from '@/pages/EditImagePage/utils/projectSerializer';
import { getStorageAdapter } from '@/services/storage/storageAdapter';
import { trackActivityEvent } from '@/utils/firstPartyAnalytics';

export const DEFAULT_STORAGE_PROVIDER = 'r2';
const MAX_CLOUD_FILE_BYTES = 25 * 1024 * 1024;

function sanitizePathSegment(value, label = 'id') {
  const clean = String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean) {
    throw new Error(`Invalid ${label} for cloud storage path.`);
  }
  return clean;
}

export function buildProjectStoragePaths(uid, projectId, revisionId = null) {
  const safeUid = sanitizePathSegment(uid, 'uid');
  const safeProjectId = sanitizePathSegment(projectId, 'projectId');
  const baseDir = `users/${safeUid}/projects/${safeProjectId}`;
  const rev = revisionId ? `.${sanitizePathSegment(revisionId, 'revisionId')}` : '';
  return {
    baseDir,
    projectJsonPath: `${baseDir}/project${rev}.json`,
    thumbnailPath: `${baseDir}/thumbnail${rev}.jpg`,
    assetsDir: `${baseDir}/assets`,
  };
}

function resolveProjectProvider(meta) {
  if (meta?.storageProvider === 'firebase' || meta?.storageProvider === 'r2') {
    return meta.storageProvider;
  }
  if (
    typeof meta?.thumbnailUrl === 'string' &&
    meta.thumbnailUrl.includes('firebasestorage.googleapis.com')
  ) {
    return 'firebase';
  }
  return DEFAULT_STORAGE_PROVIDER;
}

/**
 * Lists projects owned exclusively by the authenticated user (isolated by ownerUid).
 */
export async function listUserProjects(uid) {
  if (!db || !uid) return [];

  const q = query(collection(db, 'projects'), where('ownerUid', '==', uid));
  const snap = await getDocs(q);

  const items = snap.docs.map((d) => {
    const data = d.data() || {};
    const updatedMs =
      data.updatedAt?.toMillis?.() ||
      (typeof data.updatedAt === 'number' ? data.updatedAt : 0) ||
      data.createdAt?.toMillis?.() ||
      0;
    return {
      id: d.id,
      name: data.name || 'Untitled Project',
      thumbnailUrl: data.thumbnailUrl || data.previewUrl || '',
      thumbnailPath: data.thumbnailPath || '',
      storagePath: data.storagePath || '',
      storageProvider: resolveProjectProvider(data),
      assetPaths: Array.isArray(data.assetPaths) ? data.assetPaths : [],
      width: data.width || null,
      height: data.height || null,
      resolution: data.resolution || 72,
      layerCount: data.layerCount || 0,
      format: data.format || PROJECT_FORMAT,
      schemaVersion: data.schemaVersion || PROJECT_SCHEMA_VERSION,
      ownerUid: data.ownerUid,
      updatedAtMs: updatedMs,
      updatedAtLabel: updatedMs
        ? new Date(updatedMs).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })
        : 'Recently',
    };
  });

  items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  return items;
}

/**
 * Resolves a displayable thumbnail URL for private R2 or legacy Firebase thumbnails.
 */
export async function resolveProjectThumbnailUrl(project) {
  if (!project) return '';
  if (project.thumbnailUrl) return project.thumbnailUrl;
  if (!project.thumbnailPath) return '';
  try {
    const adapter = getStorageAdapter(resolveProjectProvider(project));
    return await adapter.getDownloadUrl(project.thumbnailPath);
  } catch {
    return '';
  }
}

/**
 * Saves a new cloud project or updates an existing owned cloud project using
 * versioned project JSON/thumbnail keys so the last committed state is never
 * overwritten before Firestore commits.
 */
export async function reconcileCloudSave(uid, clientSaveId) {
  if (!db || !uid || !clientSaveId) return null;
  try {
    const q = query(
      collection(db, 'projects'),
      where('ownerUid', '==', uid),
      where('clientSaveId', '==', String(clientSaveId))
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    const data = d.data() || {};
    return {
      projectId: d.id,
      name: data.name || 'Untitled Project',
      storagePath: data.storagePath || '',
      thumbnailPath: data.thumbnailPath || '',
      storageProvider: data.storageProvider || DEFAULT_STORAGE_PROVIDER,
      assetPaths: Array.isArray(data.assetPaths) ? data.assetPaths : [],
      reconciled: true,
    };
  } catch {
    return null;
  }
}

export async function saveCloudProject({
  uid,
  documentModel,
  projectName,
  thumbnailBlob = null,
  existingProjectId = null,
  clientSaveId = null,
  onProgress = null,
}) {
  if (!db || !uid) {
    throw new Error('Firebase Firestore and an authenticated user are required.');
  }
  if (!documentModel) {
    throw new Error('No active document to save.');
  }

  const cleanName = String(projectName || documentModel.name || 'Untitled Project')
    .trim()
    .slice(0, 120);
  if (!cleanName) {
    throw new Error('Project name cannot be empty.');
  }

  let effectiveExistingId = existingProjectId;
  if (!effectiveExistingId && clientSaveId) {
    const existingByClientId = await reconcileCloudSave(uid, clientSaveId);
    if (existingByClientId?.projectId) {
      effectiveExistingId = existingByClientId.projectId;
    }
  }

  const isUpdate = Boolean(effectiveExistingId);
  const projectRef = isUpdate
    ? doc(db, 'projects', effectiveExistingId)
    : doc(collection(db, 'projects'));
  const projectId = projectRef.id;

  let previousAssetPaths = [];
  let previousStoragePath = '';
  let previousThumbnailPath = '';

  if (isUpdate) {
    const existingSnap = await getDoc(projectRef);
    if (!existingSnap.exists()) {
      throw new Error('Target cloud project no longer exists.');
    }
    const existingData = existingSnap.data();
    if (existingData?.ownerUid !== uid) {
      throw new Error('Permission denied: you do not own this cloud project.');
    }
    previousAssetPaths = Array.isArray(existingData?.assetPaths) ? existingData.assetPaths : [];
    previousStoragePath = existingData?.storagePath || '';
    previousThumbnailPath = existingData?.thumbnailPath || '';
  }

  const adapter = getStorageAdapter(DEFAULT_STORAGE_PROVIDER);
  const revisionId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const previousAssetSet = new Set(previousAssetPaths);
  const paths = buildProjectStoragePaths(uid, projectId, revisionId);
  const newlyUploadedPaths = [];

  try {
    onProgress?.({ stage: 'Serializing document', percent: 15 });
    const { assets, projectData } = extractProjectAssets({
      ...documentModel,
      name: cleanName,
    });

    for (const asset of assets) {
      if (asset.byteLength >= MAX_CLOUD_FILE_BYTES) {
        throw new Error(`Asset "${asset.fileName}" exceeds the 25 MiB cloud file size limit.`);
      }
      if (!String(asset.mimeType || '').startsWith('image/')) {
        throw new Error(`Unsupported asset content type: ${asset.mimeType}`);
      }
    }
    if (thumbnailBlob && thumbnailBlob.size >= MAX_CLOUD_FILE_BYTES) {
      throw new Error('Project thumbnail exceeds the 25 MiB limit.');
    }

    const jsonString = JSON.stringify(projectData);
    const jsonByteLength = new TextEncoder().encode(jsonString).byteLength;
    if (jsonByteLength >= MAX_CLOUD_FILE_BYTES) {
      throw new Error('Serialized project.json exceeds the 25 MiB limit.');
    }

    // 1. Upload new/changed content-hashed assets
    const assetPaths = [];
    for (let i = 0; i < assets.length; i++) {
      const asset = assets[i];
      const assetPath = `${paths.assetsDir}/${asset.fileName}`;
      assetPaths.push(assetPath);
      if (!isUpdate || !previousAssetSet.has(assetPath)) {
        await adapter.upload(assetPath, asset.blob, asset.mimeType);
        newlyUploadedPaths.push(assetPath);
      }
      const pct = 20 + Math.round(((i + 1) / Math.max(1, assets.length)) * 35);
      onProgress?.({ stage: `Uploading assets (${i + 1}/${assets.length})`, percent: pct });
    }

    // 2. Upload versioned JPEG thumbnail (private R2 object — no public URL stored)
    if (thumbnailBlob) {
      onProgress?.({ stage: 'Uploading thumbnail', percent: 65 });
      await adapter.upload(paths.thumbnailPath, thumbnailBlob, 'image/jpeg');
      newlyUploadedPaths.push(paths.thumbnailPath);
    }

    // 3. Upload versioned project.json (never overwrites previous committed revision)
    onProgress?.({ stage: 'Uploading project data', percent: 80 });
    await adapter.upload(paths.projectJsonPath, jsonString, 'application/json;charset=utf-8');
    newlyUploadedPaths.push(paths.projectJsonPath);

    // 4. Commit Firestore metadata
    onProgress?.({ stage: 'Saving metadata', percent: 92 });
    const metadata = {
      id: projectId,
      ownerUid: uid,
      name: cleanName,
      thumbnailUrl: '',
      thumbnailPath: thumbnailBlob ? paths.thumbnailPath : '',
      storagePath: paths.projectJsonPath,
      storageProvider: DEFAULT_STORAGE_PROVIDER,
      assetPaths,
      ...(clientSaveId ? { clientSaveId: String(clientSaveId) } : {}),
      width: projectData.width,
      height: projectData.height,
      resolution: projectData.resolution,
      layerCount: Array.isArray(projectData.layers) ? projectData.layers.length : 0,
      format: PROJECT_FORMAT,
      schemaVersion: PROJECT_SCHEMA_VERSION,
      updatedAt: serverTimestamp(),
      ...(isUpdate ? {} : { createdAt: serverTimestamp() }),
    };

    if (isUpdate) {
      const { ownerUid: _omitOwner, id: _omitId, ...updateFields } = metadata;
      await updateDoc(projectRef, updateFields);

      // Delete obsolete files ONLY after Firestore commit succeeds
      const newAssetSet = new Set(assetPaths);
      const obsoletePaths = previousAssetPaths.filter((p) => !newAssetSet.has(p));
      if (previousStoragePath && previousStoragePath !== paths.projectJsonPath) {
        obsoletePaths.push(previousStoragePath);
      }
      if (previousThumbnailPath && previousThumbnailPath !== paths.thumbnailPath) {
        obsoletePaths.push(previousThumbnailPath);
      }
      if (obsoletePaths.length > 0) {
        await Promise.allSettled(obsoletePaths.map((p) => adapter.deleteObject(p)));
      }
    } else {
      await setDoc(projectRef, metadata);
    }

    onProgress?.({ stage: 'Saved to cloud', percent: 100 });
    trackActivityEvent({
      eventType: 'cloud_project_saved',
      label: cleanName || projectId,
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
    });
    return {
      projectId,
      name: cleanName,
      storagePath: paths.projectJsonPath,
      thumbnailPath: thumbnailBlob ? paths.thumbnailPath : '',
      storageProvider: DEFAULT_STORAGE_PROVIDER,
      assetPaths,
    };
  } catch (err) {
    // Roll back only files uploaded during this failed attempt; previous committed version stays intact
    if (newlyUploadedPaths.length > 0) {
      await Promise.allSettled(newlyUploadedPaths.map((p) => adapter.deleteObject(p)));
    }
    throw err;
  }
}

/**
 * Loads and rehydrates an owned cloud project into a full Photoshop Studio document model.
 */
export async function loadCloudProject(projectId, uid, onProgress = null) {
  if (!db || !uid || !projectId) {
    throw new Error('Authentication and project ID are required to open a cloud project.');
  }

  onProgress?.({ stage: 'Loading project metadata', percent: 15 });
  const metaSnap = await getDoc(doc(db, 'projects', projectId));
  if (!metaSnap.exists()) {
    throw new Error('Cloud project not found.');
  }

  const meta = metaSnap.data() || {};
  if (meta.ownerUid !== uid) {
    throw new Error('Access denied: this project belongs to another account.');
  }
  if (!meta.storagePath) {
    throw new Error('Cloud project is missing its project.json storage path.');
  }

  const adapter = getStorageAdapter(resolveProjectProvider(meta));

  onProgress?.({ stage: 'Downloading project data', percent: 40 });
  const jsonBytes = await adapter.download(meta.storagePath);
  let projectData;
  try {
    projectData = JSON.parse(new TextDecoder().decode(jsonBytes));
  } catch {
    throw new Error('Cloud project data is corrupt or unreadable JSON.');
  }

  const paths = buildProjectStoragePaths(uid, projectId);
  const manifest = Array.isArray(projectData.assetManifest) ? projectData.assetManifest : [];
  const assetRefs = {};

  for (let i = 0; i < manifest.length; i++) {
    const item = manifest[i];
    if (!item?.assetId || !item?.fileName) continue;
    const assetPath = `${paths.assetsDir}/${item.fileName}`;
    const bytes = await adapter.download(assetPath);
    assetRefs[item.assetId] = blobOrBytesToDataUrl(bytes, item.mimeType || 'image/png');
    const pct = 45 + Math.round(((i + 1) / Math.max(1, manifest.length)) * 45);
    onProgress?.({ stage: `Downloading assets (${i + 1}/${manifest.length})`, percent: pct });
  }

  onProgress?.({ stage: 'Reconstructing layers', percent: 95 });
  const rehydrated = rehydrateProjectAssets(projectData, assetRefs);
  const docModel = deserializeProject(rehydrated, {
    name: meta.name || projectData.name,
    cloudProjectId: projectId,
    cloudStoragePath: meta.storagePath,
  });

  onProgress?.({ stage: 'Ready', percent: 100 });
  return docModel;
}

/**
 * Renames a user-owned project in Firestore.
 */
export async function renameUserProject(projectId, uid, newName) {
  if (!db || !uid || !projectId) {
    throw new Error('Missing database or project identifier.');
  }
  const cleanName = String(newName || '').trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Project name cannot be empty.');
  }
  const refDoc = doc(db, 'projects', projectId);
  const snap = await getDoc(refDoc);
  if (!snap.exists()) {
    throw new Error('Project not found.');
  }
  if (snap.data()?.ownerUid !== uid) {
    throw new Error('Permission denied: cannot rename another user’s project.');
  }
  await updateDoc(refDoc, {
    name: cleanName,
    updatedAt: serverTimestamp(),
  });
  return cleanName;
}

/**
 * Duplicates a user-owned cloud project with independent copies of project.json,
 * thumbnail.jpg, and all assets in Cloudflare R2.
 */
export async function duplicateUserProject(project, uid) {
  if (!db || !uid || !project) {
    throw new Error('Missing database or project data.');
  }
  if (project.ownerUid && project.ownerUid !== uid) {
    throw new Error('Cannot duplicate a project owned by another user.');
  }

  const copyName = `${project.name || 'Untitled Project'} (Copy)`.slice(0, 120);
  const sourceProvider = resolveProjectProvider(project);
  const sourceAdapter = getStorageAdapter(sourceProvider);

  if (project.storagePath) {
    const loadedDoc = await loadCloudProject(project.id, uid);
    let thumbBlob = null;
    if (project.thumbnailPath) {
      try {
        const thumbBytes = await sourceAdapter.download(project.thumbnailPath);
        thumbBlob = new Blob([thumbBytes], { type: 'image/jpeg' });
      } catch {
        thumbBlob = null;
      }
    }
    const saved = await saveCloudProject({
      uid,
      documentModel: { ...loadedDoc, name: copyName },
      projectName: copyName,
      thumbnailBlob: thumbBlob,
      existingProjectId: null,
    });
    return {
      ...project,
      id: saved.projectId,
      name: saved.name,
      storagePath: saved.storagePath,
      thumbnailPath: saved.thumbnailPath,
      thumbnailUrl: '',
      storageProvider: saved.storageProvider,
      assetPaths: saved.assetPaths,
      updatedAtMs: Date.now(),
      updatedAtLabel: 'Just now',
    };
  }

  const newRef = doc(collection(db, 'projects'));
  await setDoc(newRef, {
    id: newRef.id,
    ownerUid: uid,
    name: copyName,
    thumbnailUrl: project.thumbnailUrl || '',
    width: project.width || null,
    height: project.height || null,
    format: PROJECT_FORMAT,
    schemaVersion: PROJECT_SCHEMA_VERSION,
    storageProvider: DEFAULT_STORAGE_PROVIDER,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    ...project,
    id: newRef.id,
    name: copyName,
    storageProvider: DEFAULT_STORAGE_PROVIDER,
    updatedAtMs: Date.now(),
    updatedAtLabel: 'Just now',
  };
}

/**
 * Deletes a user-owned project and all associated R2 / Storage files safely.
 */
export async function deleteUserProject(projectId, uid) {
  if (!db || !uid || !projectId) {
    throw new Error('Missing database or project identifier.');
  }
  const projRef = doc(db, 'projects', projectId);
  const snap = await getDoc(projRef);
  if (!snap.exists()) {
    return;
  }
  const data = snap.data();
  if (data?.ownerUid !== uid) {
    throw new Error('Permission denied: cannot delete another user’s project.');
  }

  const adapter = getStorageAdapter(resolveProjectProvider(data));
  const paths = buildProjectStoragePaths(uid, projectId);
  await adapter.deletePrefix(paths.baseDir);
  await deleteDoc(projRef);
}

/**
 * Lists admin-published templates from Firestore respecting visibility rules.
 */
export async function listPublishedTemplates(canAccessPremium = false) {
  if (!db) return [];

  const q = canAccessPremium
    ? query(collection(db, 'templates'))
    : query(collection(db, 'templates'), where('visibility', '==', 'public'));

  const snap = await getDocs(q);
  return snap.docs
    .filter((d) => {
      const data = d.data() || {};
      const statusOk = (data.status || 'published') === 'published';
      const visOk = canAccessPremium || (data.visibility || 'public') === 'public';
      return statusOk && visOk;
    })
    .map((d) => {
      const data = d.data() || {};
      return {
        id: d.id,
        name: data.name || 'Untitled Template',
        category: data.category || 'More',
        width: data.width || 1000,
        height: data.height || 1000,
        dpi: data.dpi || 72,
        description: data.description || '',
        thumbnailUrl: data.thumbnailUrl || '',
        visibility: data.visibility || 'public',
        format: data.format || 'pstudio-json',
        background: data.background || { type: 'solid', color: '#0f172a' },
        guides: Array.isArray(data.guides) ? data.guides : [],
        layers: Array.isArray(data.layers) ? data.layers : [],
        createdAtMs:
          typeof data.createdAt?.toMillis === 'function'
            ? data.createdAt.toMillis()
            : Number(data.createdAtMs || 0),
        source: 'firestore',
      };
    })
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

/**
 * Merges published custom Firestore templates with built-in templates without duplicates,
 * excluding any built-in template IDs deleted by an admin.
 */
export function mergeTemplatesCatalog(
  publishedTemplates = [],
  deletedBuiltinIds = new Set(),
  builtInTemplates = []
) {
  const firestoreIds = new Set(publishedTemplates.map((t) => t.id));
  const deletedSet =
    deletedBuiltinIds instanceof Set ? deletedBuiltinIds : new Set(deletedBuiltinIds || []);
  const builtIn = builtInTemplates
    .filter((t) => !firestoreIds.has(t.id) && !deletedSet.has(t.id))
    .map((t) => ({
      ...t,
      source: t.source || 'studio',
    }));
  return [...publishedTemplates, ...builtIn];
}

/**
 * Lists active template categories from Firestore ordered by displayOrder.
 */
export async function listActiveCategories() {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, 'categories'));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() || {}) }))
      .filter((c) => c.active !== false)
      .sort((a, b) => Number(a.displayOrder || 99) - Number(b.displayOrder || 99));
  } catch {
    return [];
  }
}

/**
 * Lists IDs of built-in templates that have been permanently deleted by an admin.
 */
export async function listDeletedBuiltinTemplateIds() {
  if (!db) return new Set();
  try {
    const snap = await getDocs(collection(db, 'deleted_builtin_templates'));
    return new Set(snap.docs.map((d) => d.id));
  } catch {
    return new Set();
  }
}
