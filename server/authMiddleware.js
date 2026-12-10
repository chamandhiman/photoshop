import { getAdminAuth, getAdminDb } from './firebaseAdmin.js';

export const VALID_ROLES = ['user', 'premium', 'admin'];
export const VALID_SUBSCRIPTION_STATUSES = ['free', 'active', 'past_due', 'canceled'];

/**
 * Firebase reserved OIDC / system JWT claims that must NEVER be passed to
 * adminAuth.setCustomUserClaims().
 */
export const RESERVED_FIREBASE_CLAIMS = new Set([
  'acr',
  'amr',
  'at_hash',
  'aud',
  'auth_time',
  'azp',
  'cnf',
  'c_hash',
  'email',
  'email_verified',
  'exp',
  'firebase',
  'iat',
  'iss',
  'jti',
  'name',
  'nbf',
  'nonce',
  'phone_number',
  'picture',
  'sub',
  'uid',
  'user_id',
]);

/**
 * Strips all reserved Firebase system claims from a claims object before
 * passing it to setCustomUserClaims(), preserving legitimate custom claims.
 */
export function sanitizeCustomClaims(sourceClaims = {}, overrides = {}) {
  const clean = {};
  if (sourceClaims && typeof sourceClaims === 'object') {
    for (const [key, value] of Object.entries(sourceClaims)) {
      if (!RESERVED_FIREBASE_CLAIMS.has(key) && value !== undefined) {
        clean[key] = value;
      }
    }
  }
  if (overrides && typeof overrides === 'object') {
    for (const [key, value] of Object.entries(overrides)) {
      if (!RESERVED_FIREBASE_CLAIMS.has(key) && value !== undefined) {
        clean[key] = value;
      }
    }
  }
  return clean;
}

function sanitizeRole(role) {
  return VALID_ROLES.includes(role) ? role : 'user';
}

/**
 * Verifies the Firebase ID token from Authorization: Bearer <token>.
 * Resolves authoritative role from Firebase custom claims / Firestore (never from request body).
 */
export async function requireAuth(req, res, next) {
  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return res.status(503).json({
      error: 'Authentication service is not configured on the server.',
      code: 'AUTH_NOT_CONFIGURED',
    });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Missing or invalid Authorization header.',
      code: 'UNAUTHORIZED',
    });
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return res.status(401).json({
      error: 'Missing authentication token.',
      code: 'UNAUTHORIZED',
    });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken, true);
    let authoritativeRole = decoded.role ? sanitizeRole(decoded.role) : null;
    let subscriptionStatus = decoded.subscriptionStatus || 'free';

    const db = getAdminDb();
    if (db) {
      const snap = await db.collection('users').doc(decoded.uid).get();
      if (snap.exists) {
        const data = snap.data();
        if (!authoritativeRole && data?.role) {
          authoritativeRole = sanitizeRole(data.role);
        }
        if (!decoded.subscriptionStatus && data?.subscriptionStatus) {
          subscriptionStatus = data.subscriptionStatus;
        }
      }
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      displayName: decoded.name || '',
      photoURL: decoded.picture || '',
      role: sanitizeRole(authoritativeRole || 'user'),
      subscriptionStatus,
      claims: decoded,
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      error: 'Invalid or expired authentication token.',
      code: err?.code || 'INVALID_TOKEN',
    });
  }
}

/**
 * Requires that req.user.role is one of the allowed roles.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required.',
        code: 'UNAUTHORIZED',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Insufficient permissions for this resource.',
        code: 'FORBIDDEN',
      });
    }
    return next();
  };
}

export const requireAdmin = requireRole('admin');
