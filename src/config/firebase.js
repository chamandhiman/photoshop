import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

import { env } from './env';

const fbConfig = env.firebase;

export const isFirebaseConfigured = Boolean(
  fbConfig?.apiKey && fbConfig?.authDomain && fbConfig?.projectId && fbConfig?.appId
);

let firebaseApp = null;
let auth = null;
let db = null;
let storage = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  firebaseApp = getApps().length > 0 ? getApp() : initializeApp(fbConfig);
  auth = getAuth(firebaseApp);
  db = getFirestore(firebaseApp);
  storage = getStorage(firebaseApp);

  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[firebase] Failed to enforce browserLocalPersistence:', err);
  });

  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { firebaseApp, auth, db, storage, googleProvider };
