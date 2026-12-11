import { auth } from '@/config/firebase';

const CONSENT_STORAGE_KEY = 'pstudio_analytics_consent';
const VISITOR_STORAGE_KEY = 'pstudio_visitor_id';
const SESSION_STORAGE_KEY = 'pstudio_session_id';

const consentListeners = new Set();

function generateRandomId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function getAnalyticsConsent() {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return val === 'granted' || val === 'denied' ? val : null;
  } catch {
    return null;
  }
}

export function hasAnalyticsConsent() {
  return getAnalyticsConsent() === 'granted';
}

export function setAnalyticsConsent(decision) {
  if (typeof window === 'undefined') return;
  const normalized = decision === 'granted' ? 'granted' : 'denied';
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, normalized);
    if (normalized === 'denied') {
      window.localStorage.removeItem(VISITOR_STORAGE_KEY);
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  consentListeners.forEach((cb) => {
    try {
      cb(normalized);
    } catch {
      // Ignore listener errors
    }
  });
}

export function subscribeAnalyticsConsent(listener) {
  consentListeners.add(listener);

  let handleStorage = null;
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    handleStorage = (event) => {
      if (event?.key && event.key !== CONSENT_STORAGE_KEY) return;
      try {
        listener(getAnalyticsConsent());
      } catch {
        // Ignore listener errors
      }
    };
    window.addEventListener('storage', handleStorage);
  }

  return () => {
    consentListeners.delete(listener);
    if (handleStorage && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

export function getOrCreateVisitorId() {
  if (!hasAnalyticsConsent() || typeof window === 'undefined') return null;
  try {
    let id = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!id) {
      id = generateRandomId('v');
      window.localStorage.setItem(VISITOR_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function getOrCreateSessionId() {
  if (!hasAnalyticsConsent() || typeof window === 'undefined') return null;
  try {
    let id = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!id) {
      id = generateRandomId('s');
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function sanitizeAnalyticsPath(rawPath) {
  if (typeof rawPath !== 'string') return '/';
  const clean = rawPath.split('?')[0].split('#')[0].trim();
  return clean.startsWith('/') ? clean.slice(0, 160) : '/';
}

function getSafeTrafficMetadata() {
  if (typeof window === 'undefined') return {};
  let referrer = '';
  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.origin !== window.location.origin) {
        referrer = refUrl.origin;
      }
    }
  } catch {
    referrer = '';
  }

  let utmSource = '';
  let utmMedium = '';
  try {
    const params = new URLSearchParams(window.location.search);
    utmSource = (params.get('utm_source') || '').slice(0, 60);
    utmMedium = (params.get('utm_medium') || '').slice(0, 60);
  } catch {
    // Ignore
  }

  return { referrer, utmSource, utmMedium };
}

async function getOptionalAuthHeader() {
  try {
    const currentUser = auth?.currentUser;
    if (!currentUser) return {};
    const token = await currentUser.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function postAnalytics(endpoint, payload) {
  if (!hasAnalyticsConsent() || typeof window === 'undefined') return;
  try {
    const authHeader = await getOptionalAuthHeader();
    await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Non-blocking: never interrupt editor or auth flows
  }
}

export async function trackSessionHeartbeat({ path, title } = {}) {
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  if (!visitorId || !sessionId) return;

  const traffic = getSafeTrafficMetadata();
  await postAnalytics('/api/analytics/session', {
    visitorId,
    sessionId,
    path: sanitizeAnalyticsPath(path || window.location.pathname),
    title: String(title || document.title || 'Photoshop Studio').slice(0, 120),
    ...traffic,
  });
}

export async function trackPageView({ path, title, engagementMs = 0 } = {}) {
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  if (!visitorId || !sessionId) return;

  await postAnalytics('/api/analytics/track', {
    kind: 'pageview',
    visitorId,
    sessionId,
    path: sanitizeAnalyticsPath(path || window.location.pathname),
    title: String(title || document.title || 'Photoshop Studio').slice(0, 120),
    engagementMs: Math.max(0, Math.round(Number(engagementMs) || 0)),
  });
}

export async function trackActivityEvent({ eventType, label = '', path } = {}) {
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  if (!visitorId || !sessionId || !eventType) return;

  await postAnalytics('/api/analytics/track', {
    kind: 'activity',
    visitorId,
    sessionId,
    eventType,
    label: String(label || eventType).slice(0, 120),
    path: sanitizeAnalyticsPath(path || window.location.pathname),
  });
}
