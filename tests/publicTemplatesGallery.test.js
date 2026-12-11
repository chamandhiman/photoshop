import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

const mockFirestoreDocs = [
  {
    id: 'hMwF8sDPm2hFcZleiiPb',
    data: () => ({
      name: 'test123',
      status: 'published',
      visibility: 'public',
      targetVisibility: 'public',
      category: 'Logo',
      width: 1000,
      height: 1000,
      thumbnailUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      layers: [{ id: 'l1', type: 'text', text: 'test123' }],
    }),
  },
  {
    id: 'draft-1',
    data: () => ({
      name: 'Secret Draft',
      status: 'draft',
      visibility: 'draft',
      targetVisibility: 'public',
      category: 'Logo',
      layers: [{ id: 'l1', type: 'text', text: 'Draft' }],
    }),
  },
  {
    id: 'unpub-1',
    data: () => ({
      name: 'Unpublished Template',
      status: 'draft',
      visibility: 'draft',
      targetVisibility: 'public',
      category: 'Banner',
      layers: [{ id: 'l1', type: 'text', text: 'Unpublished' }],
    }),
  },
  {
    id: 'prem-1',
    data: () => ({
      name: 'Premium Only',
      status: 'published',
      visibility: 'premium',
      targetVisibility: 'premium',
      category: 'Flyer',
      layers: [{ id: 'l1', type: 'text', text: 'Premium' }],
    }),
  },
];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/config/firebase') return { url: 'mock://firebase-client', shortCircuit: true };
    if (specifier.startsWith('@/services/') || specifier.startsWith('@/pages/') || specifier.startsWith('@/utils/')) {
      return { url: 'mock://generic-stub', shortCircuit: true };
    }
    if (specifier === 'firebase/firestore') return { url: 'mock://firestore-sdk', shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://generic-stub') {
      return {
        format: 'module',
        source: `
          export const blobOrBytesToDataUrl = async () => '';
          export const getStorageAdapter = () => ({});
          export const trackActivityEvent = async () => {};
          export const PROJECT_FORMAT = 'pstudio-json';
          export const PROJECT_SCHEMA_VERSION = 1;
          export const serializeProject = (d) => d;
          export const deserializeProject = (d) => d;
          export const apiRequest = async () => ({});
          export const extractProjectAssets = () => ({});
          export const rehydrateProjectAssets = (d) => d;
          export const loadProjectAssetRefs = async () => ({});
          export const saveProjectAssetRefs = async () => {};
          export const deleteProjectAssetRefs = async () => {};
          export const isR2StorageUrl = () => false;
          export const getCloudConnectionState = () => ({ status: 'connected' });
          export const markLocalRecoverySynced = async () => {};
          export const saveLocalRecoveryRecord = async () => {};
        `,
        shortCircuit: true,
      };
    }
    if (url === 'mock://firebase-client') {
      return { format: 'module', source: 'export const db = { __isMock: true };', shortCircuit: true };
    }
    if (url === 'mock://api-client') {
      return {
        format: 'module',
        source: 'export const apiRequest = async () => ({});',
        shortCircuit: true,
      };
    }
    if (url === 'mock://firestore-sdk') {
      return {
        format: 'module',
        source: `
          export const addDoc = async () => ({});
          export const collection = (_db, name) => ({ name });
          export const deleteDoc = async () => {};
          export const doc = () => ({});
          export const getDoc = async () => ({ exists: () => false });
          export const getDocs = async (q) => {
            const docs = globalThis.__mockTplDocs || [];
            if (q && q.whereVis === 'public') {
              return { docs: docs.filter((d) => d.data().visibility === 'public') };
            }
            return { docs };
          };
          export const orderBy = () => ({});
          export const query = (col, ...clauses) => {
            const out = { col };
            for (const c of clauses) {
              if (c && c.field === 'visibility') out.whereVis = c.val;
            }
            return out;
          };
          export const serverTimestamp = () => 0;
          export const setDoc = async () => {};
          export const updateDoc = async () => {};
          export const where = (field, _op, val) => ({ field, val });
        `,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

globalThis.__mockTplDocs = mockFirestoreDocs;

test('listPublishedTemplates returns Published+Public templates for logged-out visitors and excludes drafts/unpublished', async () => {
  const { listPublishedTemplates, mergeTemplatesCatalog } = await import(
    '../src/services/dashboardService.js'
  );

  // Logged-out / free visitor (canAccessPremium = false)
  const publicList = await listPublishedTemplates(false);
  assert.deepEqual(
    publicList.map((t) => t.name),
    ['test123']
  );

  // Admin / Premium user (canAccessPremium = true) still never sees drafts/unpublished
  const premiumList = await listPublishedTemplates(true);
  assert.deepEqual(
    premiumList.map((t) => t.name),
    ['test123', 'Premium Only']
  );

  // Merging with built-in templates avoids duplicates and excludes deleted built-ins
  const builtInSample = [
    { id: 'hMwF8sDPm2hFcZleiiPb', name: 'Duplicate Builtin' },
    { id: 'builtin-keep', name: 'Keep Builtin' },
    { id: 'builtin-deleted', name: 'Deleted Builtin' },
  ];
  const merged = mergeTemplatesCatalog(publicList, new Set(['builtin-deleted']), builtInSample);
  assert.deepEqual(
    merged.map((t) => t.id),
    ['hMwF8sDPm2hFcZleiiPb', 'builtin-keep']
  );
});

test('Public galleries (WelcomeScreen and TemplatesModal) and firestore.rules wire public template visibility', () => {
  const modalSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/WelcomeScreen/TemplatesModal.jsx', import.meta.url),
    'utf8'
  );
  const welcomeSrc = fs.readFileSync(
    new URL('../src/pages/EditImagePage/components/WelcomeScreen/WelcomeScreen.jsx', import.meta.url),
    'utf8'
  );
  const rulesSrc = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

  for (const src of [modalSrc, welcomeSrc]) {
    assert.ok(src.includes('listPublishedTemplates'));
    assert.ok(src.includes('mergeTemplatesCatalog'));
    assert.ok(src.includes('tpl.thumbnailUrl'));
  }

  assert.ok(rulesSrc.includes("(resource.data.status == 'published' || !('status' in resource.data))"));
  assert.ok(rulesSrc.includes("(resource.data.visibility == 'public' || isPremium())"));
});
