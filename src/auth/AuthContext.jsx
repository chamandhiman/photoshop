import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

import { auth, db, googleProvider, isFirebaseConfigured } from '@/config/firebase';
import { trackActivityEvent } from '@/utils/firstPartyAnalytics';

import {
  canAccessAdmin,
  canAccessPremium,
  canSaveProjects,
  normalizeRole,
  ROLES,
  SUBSCRIPTION_STATUS,
} from './roles';

const isDev = Boolean(import.meta.env?.DEV);
const devLog = (...args) => {
  if (isDev) {
    console.info(`[AuthContext ${new Date().toISOString()}]`, ...args);
  }
};

const AuthContext = createContext(null);

function formatAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google Sign-In in Firebase Console.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup request was cancelled. Please try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Console yet.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

function withTimeout(promise, ms, timeoutMessage) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMessage)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function resolveUserProfileFromServerOrStore(
  firebaseUser,
  displayNameOverride = null,
  { strict = false } = {}
) {
  const tokenResult = await firebaseUser
    .getIdTokenResult(true)
    .catch(() => firebaseUser.getIdTokenResult());
  const idToken = tokenResult.token;
  const claimRole = tokenResult?.claims?.role;
  const claimSubscription = tokenResult?.claims?.subscriptionStatus;

  // 1. Prefer authoritative server sync endpoint
  let serverReachable = false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/auth/sync-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        displayName: displayNameOverride || firebaseUser.displayName || '',
        photoURL: firebaseUser.photoURL || '',
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    // 502/504 from Vite proxy means backend server is not running
    if (res.status !== 502 && res.status !== 504) {
      serverReachable = true;
    }

    if (res.ok) {
      const data = await res.json();
      if (data?.profile) {
        return {
          ...data.profile,
          role: normalizeRole(data.profile.role || claimRole || ROLES.USER),
        };
      }
    } else if (serverReachable) {
      const errBody = await res.json().catch(() => ({}));
      if (strict) {
        throw new Error(
          errBody?.error || `Server profile sync failed (HTTP ${res.status}).`
        );
      }
    }
  } catch (err) {
    if (strict && serverReachable) {
      throw err;
    }
    // Fall back to Firestore read/write when API server is not running
  }

  // 2. Fallback: Firestore users/{uid} (protected by Firestore Security Rules)
  const fallbackProfile = {
    uid: firebaseUser.uid,
    displayName: displayNameOverride || firebaseUser.displayName || '',
    email: firebaseUser.email || '',
    photoURL: firebaseUser.photoURL || '',
    role: normalizeRole(claimRole || ROLES.USER),
    subscriptionStatus: claimSubscription || SUBSCRIPTION_STATUS.FREE,
    createdAt: null,
    updatedAt: null,
  };

  if (!db) {
    if (strict) {
      throw new Error('Firestore client is not initialized.');
    }
    return fallbackProfile;
  }

  try {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await withTimeout(
      getDoc(userRef),
      5000,
      'Timed out connecting to Cloud Firestore. Ensure Firestore is created in Firebase Console or start the backend API server.'
    );

    if (snap.exists()) {
      const data = snap.data();
      const authoritativeRole = claimRole
        ? normalizeRole(claimRole)
        : normalizeRole(data.role || ROLES.USER);
      return {
        uid: firebaseUser.uid,
        displayName: data.displayName ?? fallbackProfile.displayName,
        email: data.email ?? fallbackProfile.email,
        photoURL: data.photoURL ?? fallbackProfile.photoURL,
        role: authoritativeRole,
        subscriptionStatus:
          claimSubscription || data.subscriptionStatus || SUBSCRIPTION_STATUS.FREE,
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
      };
    }

    // Create initial user profile with strictly enforced 'user' role (enforced by Firestore rules)
    const initialDoc = {
      uid: firebaseUser.uid,
      displayName: fallbackProfile.displayName,
      email: fallbackProfile.email,
      photoURL: fallbackProfile.photoURL,
      role: ROLES.USER,
      subscriptionStatus: SUBSCRIPTION_STATUS.FREE,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await withTimeout(
      setDoc(userRef, initialDoc),
      5000,
      'Timed out writing user profile to Cloud Firestore.'
    );
    return fallbackProfile;
  } catch (err) {
    if (strict) {
      throw new Error(
        err?.message ||
          'Failed to create or load user profile in Firestore. Ensure Firestore database exists and security rules are deployed.'
      );
    }
    return fallbackProfile;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isFirebaseConfigured);
  const [oauthRedirectError, setOauthRedirectError] = useState('');
  const authActionInProgressRef = useRef(false);

  const setAuthLoadingWithLog = useCallback((nextVal, reason) => {
    devLog(`isAuthLoading -> ${nextVal} (${reason})`);
    setIsAuthLoading(nextVal);
  }, []);

  useEffect(() => {
    devLog('AuthContext initialized', {
      isFirebaseConfigured,
      initialIsAuthLoading: isFirebaseConfigured,
    });
  }, []);

  const syncUserSession = useCallback(
    async (firebaseUser, displayNameOverride = null, { strict = false } = {}) => {
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        return null;
      }
      const resolvedProfile = await resolveUserProfileFromServerOrStore(
        firebaseUser,
        displayNameOverride,
        { strict }
      );
      setUser(firebaseUser);
      setProfile(resolvedProfile);
      return resolvedProfile;
    },
    []
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoadingWithLog(false, 'firebase not configured');
      return undefined;
    }

    let isMounted = true;
    devLog('Checking getRedirectResult and registering Firebase onAuthStateChanged listener');

    getRedirectResult(auth)
      .then(async (redirectResult) => {
        if (!redirectResult?.user || !isMounted) return;
        devLog('getRedirectResult -> user returned from Google redirect', {
          uid: redirectResult.user.uid,
        });
        authActionInProgressRef.current = true;
        try {
          const resolved = await syncUserSession(redirectResult.user, null, { strict: true });
          devLog('getRedirectResult -> profile synced', {
            uid: redirectResult.user.uid,
            role: resolved?.role,
          });
          trackActivityEvent({ eventType: 'login', label: 'Google redirect login' });
        } catch (syncErr) {
          devLog('getRedirectResult -> profile sync failed', syncErr?.message || syncErr);
          await signOut(auth).catch(() => {});
          if (isMounted) {
            setUser(null);
            setProfile(null);
            setOauthRedirectError(syncErr?.message || 'Google sign-in profile sync failed.');
          }
        } finally {
          authActionInProgressRef.current = false;
          if (isMounted) {
            setAuthLoadingWithLog(false, 'getRedirectResult settled');
          }
        }
      })
      .catch((redirectErr) => {
        devLog('getRedirectResult error:', {
          code: redirectErr?.code,
          message: redirectErr?.message,
        });
        if (isMounted && redirectErr) {
          setOauthRedirectError(formatAuthError(redirectErr));
        }
      });

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        devLog('onAuthStateChanged fired', {
          hasUser: Boolean(firebaseUser),
          uid: firebaseUser?.uid || null,
          authActionInProgress: authActionInProgressRef.current,
        });
        try {
          if (authActionInProgressRef.current) {
            devLog('onAuthStateChanged skipped because active login/register is in progress');
            return;
          }
          if (!firebaseUser) {
            devLog('onAuthStateChanged -> no Firebase user (guest)');
            if (isMounted) {
              setUser(null);
              setProfile(null);
            }
            return;
          }
          devLog('Profile synchronization started (session restore)', { uid: firebaseUser.uid });
          const resolved = await resolveUserProfileFromServerOrStore(firebaseUser, null, {
            strict: false,
          });
          devLog('Profile synchronization completed (session restore)', {
            uid: firebaseUser.uid,
            role: resolved?.role,
          });
          if (isMounted && !authActionInProgressRef.current) {
            setUser(firebaseUser);
            setProfile(resolved);
          }
        } catch (err) {
          devLog('Profile synchronization failed (session restore)', err?.message || err);
          console.error('[Auth] Session restoration error:', err);
          if (isMounted && !authActionInProgressRef.current) {
            setUser(null);
            setProfile(null);
          }
        } finally {
          if (isMounted && !authActionInProgressRef.current) {
            setAuthLoadingWithLog(false, 'onAuthStateChanged settled');
          }
        }
      },
      (listenerErr) => {
        devLog('onAuthStateChanged error callback fired', listenerErr?.message || listenerErr);
        if (isMounted) {
          setUser(null);
          setProfile(null);
          setAuthLoadingWithLog(false, 'onAuthStateChanged error');
        }
      }
    );

    return () => {
      isMounted = false;
      devLog('Unsubscribing Firebase onAuthStateChanged listener');
      unsubscribe();
    };
  }, [setAuthLoadingWithLog]);

  const ensureConfigured = useCallback(() => {
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        'Firebase Authentication is not configured yet. Add your VITE_FIREBASE_* keys to .env.local.'
      );
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email, password) => {
      ensureConfigured();
      authActionInProgressRef.current = true;
      let signedInUser = null;
      try {
        devLog('loginWithEmail -> signing in');
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        signedInUser = cred.user;
        const resolved = await syncUserSession(cred.user, null, { strict: true });
        devLog('loginWithEmail -> success, role:', resolved?.role);
        trackActivityEvent({ eventType: 'login', label: 'Email login' });
        return resolved;
      } catch (err) {
        if (signedInUser) {
          devLog('loginWithEmail -> profile sync failed, rolling back Firebase session');
          await signOut(auth).catch(() => {});
          setUser(null);
          setProfile(null);
        }
        devLog('loginWithEmail -> error:', err?.code || err?.message);
        throw new Error(err?.code ? formatAuthError(err) : err?.message || 'Sign in failed.');
      } finally {
        authActionInProgressRef.current = false;
      }
    },
    [ensureConfigured, syncUserSession]
  );

  const registerWithEmail = useCallback(
    async ({ email, password, displayName }) => {
      ensureConfigured();
      authActionInProgressRef.current = true;
      let createdUser = null;
      try {
        devLog('registerWithEmail -> creating Firebase user');
        const cleanName = (displayName || '').trim();
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        createdUser = cred.user;
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        await cred.user.getIdToken(true);
        const resolved = await syncUserSession(cred.user, cleanName, { strict: true });
        devLog('registerWithEmail -> success, role:', resolved?.role);
        trackActivityEvent({ eventType: 'registration', label: 'Email registration' });
        return resolved;
      } catch (err) {
        if (createdUser) {
          devLog('registerWithEmail -> profile sync failed, signing out partial session');
          await signOut(auth).catch(() => {});
          setUser(null);
          setProfile(null);
        }
        devLog('registerWithEmail -> error:', err?.code || err?.message);
        throw new Error(
          err?.code ? formatAuthError(err) : err?.message || 'Registration failed.'
        );
      } finally {
        authActionInProgressRef.current = false;
      }
    },
    [ensureConfigured, syncUserSession]
  );

  const loginWithGoogle = useCallback(async () => {
    ensureConfigured();
    if (!googleProvider) {
      throw new Error('Google Sign-In provider is not initialized.');
    }
    setOauthRedirectError('');
    authActionInProgressRef.current = true;
    let popupUser = null;
    const popupStartedAt = Date.now();
    try {
      devLog('loginWithGoogle -> opening popup synchronously from user gesture');
      const cred = await signInWithPopup(auth, googleProvider);
      popupUser = cred.user;
      const resolved = await syncUserSession(cred.user, null, { strict: true });
      devLog('loginWithGoogle -> popup success, role:', resolved?.role);
      trackActivityEvent({ eventType: 'login', label: 'Google login' });
      return { redirected: false, profile: resolved };
    } catch (err) {
      const elapsedMs = Date.now() - popupStartedAt;
      devLog('loginWithGoogle -> popup error:', {
        code: err?.code,
        message: err?.message,
        elapsedMs,
      });

      if (popupUser) {
        devLog('loginWithGoogle -> profile sync failed, signing out partial session');
        await signOut(auth).catch(() => {});
        setUser(null);
        setProfile(null);
        throw new Error(
          err?.code ? formatAuthError(err) : err?.message || 'Google sign-in failed.'
        );
      }

      const shouldFallbackToRedirect =
        err?.code === 'auth/popup-blocked' ||
        err?.code === 'auth/operation-not-supported-in-this-environment' ||
        (err?.code === 'auth/popup-closed-by-user' && elapsedMs < 1800);

      if (shouldFallbackToRedirect) {
        devLog('loginWithGoogle -> falling back to signInWithRedirect due to:', err?.code);
        await signInWithRedirect(auth, googleProvider);
        return { redirected: true, profile: null };
      }

      throw new Error(
        err?.code ? formatAuthError(err) : err?.message || 'Google sign-in failed.'
      );
    } finally {
      authActionInProgressRef.current = false;
    }
  }, [ensureConfigured, syncUserSession]);

  const sendPasswordReset = useCallback(
    async (email) => {
      ensureConfigured();
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (err) {
        throw new Error(formatAuthError(err));
      }
    },
    [ensureConfigured]
  );

  const logout = useCallback(async () => {
    if (!auth) return;
    await trackActivityEvent({ eventType: 'logout', label: 'User logout' });
    await signOut(auth);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshSession = useCallback(async () => {
    if (!auth?.currentUser) return null;
    await auth.currentUser.getIdToken(true);
    return syncUserSession(auth.currentUser);
  }, [syncUserSession]);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    if (!auth?.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  }, []);

  const role = user ? (profile?.role ? normalizeRole(profile.role) : null) : ROLES.GUEST;
  const subscriptionStatus = user
    ? profile?.subscriptionStatus || SUBSCRIPTION_STATUS.FREE
    : SUBSCRIPTION_STATUS.FREE;

  const isAuthenticated = Boolean(user && profile);
  const isRoleResolving = Boolean(user && (!profile || !role));
  const effectiveAuthLoading = Boolean(isAuthLoading || isRoleResolving);

  const value = useMemo(
    () => ({
      user,
      profile,
      role,
      subscriptionStatus,
      isAuthenticated,
      isAdmin: Boolean(isAuthenticated && canAccessAdmin(role)),
      isPremium: Boolean(isAuthenticated && canAccessPremium(role)),
      canSaveProjects: Boolean(isAuthenticated && canSaveProjects(role)),
      isAuthLoading: effectiveAuthLoading,
      isFirebaseConfigured,
      oauthRedirectError,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      sendPasswordReset,
      logout,
      refreshSession,
      getIdToken,
    }),
    [
      user,
      profile,
      role,
      subscriptionStatus,
      isAuthenticated,
      effectiveAuthLoading,
      oauthRedirectError,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      sendPasswordReset,
      logout,
      refreshSession,
      getIdToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
