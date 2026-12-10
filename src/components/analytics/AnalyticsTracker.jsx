import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { useAuth } from '@/auth/AuthContext';
import {
  getAnalyticsConsent,
  sanitizeAnalyticsPath,
  subscribeAnalyticsConsent,
  trackPageView,
  trackSessionHeartbeat,
} from '@/utils/firstPartyAnalytics';

const HEARTBEAT_INTERVAL_MS = 60_000;

export function AnalyticsTracker() {
  const location = useLocation();
  const { user, isAuthLoading } = useAuth();
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  const lastTrackedPathRef = useRef('');
  const lastAuthUidRef = useRef(undefined);
  const pageEnteredAtRef = useRef(Date.now());

  useEffect(() => {
    return subscribeAnalyticsConsent(setConsent);
  }, []);

  // Track SPA route changes and immediate auth state transitions without duplicating pageviews
  useEffect(() => {
    if (consent !== 'granted' || isAuthLoading) return;
    const cleanPath = sanitizeAnalyticsPath(location.pathname);
    const currentUid = user?.uid || null;
    const pathChanged = lastTrackedPathRef.current !== cleanPath;
    const authChanged =
      lastAuthUidRef.current !== undefined && lastAuthUidRef.current !== currentUid;

    if (!pathChanged && !authChanged) return;

    lastAuthUidRef.current = currentUid;
    trackSessionHeartbeat({ path: cleanPath, title: document.title });

    if (pathChanged) {
      const now = Date.now();
      const prevEngagementMs = lastTrackedPathRef.current
        ? Math.max(0, now - pageEnteredAtRef.current)
        : 0;

      lastTrackedPathRef.current = cleanPath;
      pageEnteredAtRef.current = now;

      trackPageView({
        path: cleanPath,
        title: document.title,
        engagementMs: prevEngagementMs,
      });
    }
  }, [consent, isAuthLoading, location.pathname, user?.uid]);

  // Throttled 60-second heartbeat while tab is visible
  useEffect(() => {
    if (consent !== 'granted') return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        trackSessionHeartbeat({
          path: sanitizeAnalyticsPath(window.location.pathname),
          title: document.title,
        });
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [consent]);

  return null;
}

export default AnalyticsTracker;
