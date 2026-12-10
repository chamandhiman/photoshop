import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let adminApp = null;
let initAttempted = false;

function loadServiceAccountCredential() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (inlineJson && inlineJson.trim()) {
    const raw = inlineJson.trim().startsWith('{')
      ? inlineJson.trim()
      : Buffer.from(inlineJson.trim(), 'base64').toString('utf8');
    return cert(JSON.parse(raw));
  }

  const serviceAccountPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (serviceAccountPath && serviceAccountPath.trim()) {
    const resolved = path.isAbsolute(serviceAccountPath.trim())
      ? serviceAccountPath.trim()
      : path.resolve(__dirname, serviceAccountPath.trim());
    if (!fs.existsSync(resolved)) {
      throw new Error(`Firebase service account file not found at: ${resolved}`);
    }
    const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    return cert(parsed);
  }

  return null;
}

export function initFirebaseAdmin() {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApps()[0];
    return adminApp;
  }
  if (initAttempted) return null;
  initAttempted = true;

  try {
    const credential = loadServiceAccountCredential();
    const projectId = process.env.FIREBASE_PROJECT_ID || undefined;

    if (!credential) {
      console.warn(
        '[server] Firebase Admin SDK credentials not configured (set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON).'
      );
      return null;
    }

    adminApp = initializeApp({
      credential,
      ...(projectId ? { projectId } : {}),
    });
    console.log('[server] Firebase Admin SDK initialized.');
    return adminApp;
  } catch (err) {
    console.error('[server] Failed to initialize Firebase Admin SDK:', err.message);
    return null;
  }
}

export function isAdminSdkConfigured() {
  return Boolean(initFirebaseAdmin());
}

export function getAdminAuth() {
  const app = initFirebaseAdmin();
  return app ? getAuth(app) : null;
}

export function getAdminDb() {
  const app = initFirebaseAdmin();
  return app ? getFirestore(app) : null;
}
