import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { useAuth } from '@/auth/AuthContext';
import {
  getAnalyticsConsent,
  getOrCreateSessionId,
  sanitizeAnalyticsPath,
  subscribeAnalyticsConsent,
  trackPageView,
  trackSessionHeartbeat,
} from '@/utils/firstPartyAnalytics';

const HEARTBEAT_INTERVAL_MS = 60_000;
const REMOUNT_DEDUP_WINDOW_MS = 2_000;

// Module-level deduplication guard to prevent duplicate initial pageviews on
// React StrictMode double-mounts or layout remounts on the same session + path.
let lastTrackedSnapshot = null;

export function resetAnalyticsTrackerDedup() {
  lastTrackedSnapshot = null;
}

export function AnalyticsTracker() {
  const location = useLocation();
  const { user, isAuthLoading } = useAuth();
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  const lastTrackedPathRef = useRef('');
  const lastAuthUidRef = useRef(undefined);
  const pageEnteredAtRef = useRef(Date.now());

  useEffect(() => {
    setConsent(getAnalyticsConsent());
    return subscribeAnalyticsConsent((nextConsent) => {
      if (nextConsent !== 'granted') {
        lastTrackedSnapshot = null;
      }
      setConsent(nextConsent);
    });
  }, []);

  // Track initial load, consent grant, and SPA route changes immediately when consent === 'granted'
  // without blocking on asynchronous Firebase auth initialization.
  useEffect(() => {
    if (consent !== 'granted') {
      lastTrackedPathRef.current = '';
      lastAuthUidRef.current = undefined;
      return;
    }

    const cleanPath = sanitizeAnalyticsPath(location.pathname);
    const currentUid = isAuthLoading ? undefined : user?.uid || null;
    const pathChanged = lastTrackedPathRef.current !== cleanPath;
    const authResolvedToNewUser =
      !isAuthLoading &&
      currentUid !== null &&
      lastAuthUidRef.current !== currentUid;

    if (!pathChanged && !authResolvedToNewUser) return;

    const sessionId = getOrCreateSessionId();
    const now = Date.now();
    const isDuplicateMount =
      pathChanged &&
      !lastTrackedPathRef.current &&
      lastTrackedSnapshot &&
      lastTrackedSnapshot.sessionId === sessionId &&
      lastTrackedSnapshot.path === cleanPath &&
      now - lastTrackedSnapshot.at < REMOUNT_DEDUP_WINDOW_MS;

    if (!isAuthLoading) {
      lastAuthUidRef.current = currentUid;
    }

    if (isDuplicateMount) {
      lastTrackedPathRef.current = cleanPath;
      return;
    }

    const title = typeof document !== 'undefined' ? document.title : 'Photoshop Studio';
    trackSessionHeartbeat({ path: cleanPath, title });

    if (pathChanged) {
      const prevEngagementMs = lastTrackedPathRef.current
        ? Math.max(0, now - pageEnteredAtRef.current)
        : 0;

      lastTrackedPathRef.current = cleanPath;
      pageEnteredAtRef.current = now;
      lastTrackedSnapshot = { sessionId, path: cleanPath, at: now };

      trackPageView({
        path: cleanPath,
        title,
        engagementMs: prevEngagementMs,
      });
    }
  }, [consent, isAuthLoading, location.pathname, user?.uid]);

  // Throttled 60-second heartbeat while tab is visible
  useEffect(() => {
    if (consent !== 'granted') return undefined;
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        trackSessionHeartbeat({
          path: sanitizeAnalyticsPath(window.location.pathname),
          title: typeof document !== 'undefined' ? document.title : 'Photoshop Studio',
        });
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [consent]);

  return null;
}

export default AnalyticsTracker;
