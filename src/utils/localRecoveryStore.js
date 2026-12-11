/**
 * Local Unsaved-Work & Recovery Store (IndexedDB primary, localStorage fallback).
 * Preserves full native Photoshop Studio serialized documents locally so user edits
 * are never lost if the backend is sleeping, timed out, or offline.
 */

const DB_NAME = 'pstudio_recovery_db';
const DB_VERSION = 1;
const STORE_NAME = 'unsaved_docs';
const LS_FALLBACK_KEY = 'pstudio_recovery_fallback_v1';

let memoryStoreForTest = null;

export function setRecoveryStoreForTest(mockMap) {
  memoryStoreForTest = mockMap;
}

function openRecoveryDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'docId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLsFallback() {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    return JSON.parse(window.localStorage.getItem(LS_FALLBACK_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeLsFallback(mapObj) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(mapObj));
  } catch {
    // Ignore quota errors
  }
}

export async function saveLocalRecoveryRecord(record) {
  if (!record?.docId) return;
  const entry = {
    docId: String(record.docId),
    cloudProjectId: record.cloudProjectId || null,
    clientSaveId: record.clientSaveId || null,
    name: record.name || 'Untitled Project',
    syncStatus: record.syncStatus || 'unsaved', // 'unsaved' | 'not_synced' | 'synced'
    lastError: record.lastError || '',
    updatedAtMs: record.updatedAtMs || Date.now(),
    serializedProject: record.serializedProject || null,
  };

  if (memoryStoreForTest) {
    memoryStoreForTest.set(entry.docId, entry);
    return;
  }

  const db = await openRecoveryDb();
  if (db) {
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  const all = readLsFallback();
  all[entry.docId] = entry;
  writeLsFallback(all);
}

export async function getLocalRecoveryRecord(docId) {
  if (!docId) return null;
  if (memoryStoreForTest) {
    return memoryStoreForTest.get(String(docId)) || null;
  }

  const db = await openRecoveryDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(String(docId));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  const all = readLsFallback();
  return all[String(docId)] || null;
}

export async function listRecoverableDocuments() {
  if (memoryStoreForTest) {
    return Array.from(memoryStoreForTest.values())
      .filter((r) => r.syncStatus === 'unsaved' || r.syncStatus === 'not_synced')
      .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  }

  const db = await openRecoveryDb();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          resolve(
            rows
              .filter((r) => r.syncStatus === 'unsaved' || r.syncStatus === 'not_synced')
              .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
          );
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  const all = readLsFallback();
  return Object.values(all)
    .filter((r) => r.syncStatus === 'unsaved' || r.syncStatus === 'not_synced')
    .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}

export async function markLocalRecoverySynced(docId) {
  if (!docId) return;
  if (memoryStoreForTest) {
    memoryStoreForTest.delete(String(docId));
    return;
  }

  const db = await openRecoveryDb();
  if (db) {
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(String(docId));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }

  const all = readLsFallback();
  delete all[String(docId)];
  writeLsFallback(all);
}
