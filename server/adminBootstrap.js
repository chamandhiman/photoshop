import { FieldValue } from 'firebase-admin/firestore';

import { sanitizeCustomClaims } from './authMiddleware.js';
import { getAdminAuth, getAdminDb } from './firebaseAdmin.js';

/**
 * Secure one-time server-side admin bootstrap.
 * Identifies the target Firebase account strictly from server-side environment
 * variables (ADMIN_BOOTSTRAP_UID or ADMIN_BOOTSTRAP_EMAIL). Never accepts
 * client-supplied roles or triggers from public registration / route visits.
 */
export async function bootstrapAdminFromEnv({ uid, email } = {}) {
  const targetUid = String(uid ?? process.env.ADMIN_BOOTSTRAP_UID ?? '').trim();
  const targetEmail = String(email ?? process.env.ADMIN_BOOTSTRAP_EMAIL ?? '').trim();

  if (!targetUid && !targetEmail) {
    return { status: 'skipped', reason: 'no-bootstrap-target-configured' };
  }

  const adminAuth = getAdminAuth();
  const db = getAdminDb();
  if (!adminAuth || !db) {
    return { status: 'skipped', reason: 'firebase-admin-not-configured' };
  }

  const userRecord = targetUid
    ? await adminAuth.getUser(targetUid)
    : await adminAuth.getUserByEmail(targetEmail);

  const resolvedUid = userRecord.uid;
  const currentClaims = userRecord.customClaims || {};
  const userRef = db.collection('users').doc(resolvedUid);
  const snap = await userRef.get();
  const existingData = snap.exists ? snap.data() : null;

  const claimsNeedUpdate = currentClaims.role !== 'admin';
  const firestoreNeedsUpdate = !existingData || existingData.role !== 'admin';

  if (claimsNeedUpdate) {
    const nextClaims = sanitizeCustomClaims(currentClaims, {
      role: 'admin',
      subscriptionStatus:
        currentClaims.subscriptionStatus || existingData?.subscriptionStatus || 'active',
    });
    await adminAuth.setCustomUserClaims(resolvedUid, nextClaims);
  }

  if (firestoreNeedsUpdate) {
    const profilePatch = {
      uid: resolvedUid,
      email: userRecord.email || existingData?.email || '',
      displayName: userRecord.displayName || existingData?.displayName || '',
      photoURL: userRecord.photoURL || existingData?.photoURL || '',
      role: 'admin',
      subscriptionStatus:
        existingData?.subscriptionStatus || currentClaims.subscriptionStatus || 'active',
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!snap.exists) {
      profilePatch.createdAt = FieldValue.serverTimestamp();
    }
    await userRef.set(profilePatch, { merge: true });
  }

  return {
    status: claimsNeedUpdate || firestoreNeedsUpdate ? 'updated' : 'already-admin',
    uid: resolvedUid,
    claimsUpdated: claimsNeedUpdate,
    firestoreUpdated: firestoreNeedsUpdate,
  };
}
