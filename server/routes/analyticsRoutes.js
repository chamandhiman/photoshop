import crypto from 'node:crypto';
import express from 'express';
import { FieldValue } from 'firebase-admin/firestore';

import { requireAdmin, requireAuth } from '../authMiddleware.js';
import { getAdminAuth, getAdminDb } from '../firebaseAdmin.js';

const ACTIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes inactivity threshold
const DEFAULT_RETENTION_DAYS = 90;

const ALLOWED_ACTIVITY_EVENTS = new Set([
  'registration',
  'login',
  'logout',
  'project_created',
  'cloud_project_saved',
  'project_opened',
  'template_opened',
]);

// Lightweight in-memory rate limiter & duplicate-event guard (never persists raw IPs)
const EPHEMERAL_RATE_KEY = crypto.randomBytes(32);
const rateBucketMap = new Map();
const clientChurnMap = new Map();
const recentPageviewMap = new Map();
const recentActivityMap = new Map();

function getEphemeralClientBucket(req) {
  const ip =
    req.headers['cf-connecting-ip'] ||
    req.socket?.remoteAddress ||
    'unknown';
  const ua = String(req.headers['user-agent'] || '').slice(0, 80);
  return crypto
    .createHmac('sha256', EPHEMERAL_RATE_KEY)
    .update(`${ip}|${ua}`)
    .digest('hex')
    .slice(0, 24);
}

function checkRateLimit(bucketKey, maxPerMinute = 90) {
  const now = Date.now();
  const entry = rateBucketMap.get(bucketKey);
  if (!entry || now - entry.windowStart > 60_000) {
    if (rateBucketMap.size > 5000) {
      rateBucketMap.clear();
    }
    rateBucketMap.set(bucketKey, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= maxPerMinute) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkClientAbuse(req, visitorId, maxPerMinute = 90, maxDistinctVisitors = 8) {
  const clientBucket = getEphemeralClientBucket(req);
  if (!checkRateLimit(`cli:${clientBucket}`, maxPerMinute)) {
    return false;
  }
  const now = Date.now();
  let churn = clientChurnMap.get(clientBucket);
  if (!churn || now - churn.windowStart > 60_000) {
    if (clientChurnMap.size > 5000) {
      clientChurnMap.clear();
    }
    churn = { windowStart: now, ids: new Set([visitorId]) };
    clientChurnMap.set(clientBucket, churn);
    return true;
  }
  churn.ids.add(visitorId);
  return churn.ids.size <= maxDistinctVisitors;
}

function isPayloadOversized(req, maxBytes = 4096) {
  try {
    return Buffer.byteLength(JSON.stringify(req.body || {}), 'utf8') > maxBytes;
  } catch {
    return true;
  }
}

function isDuplicatePageview(visitorId, path) {
  const now = Date.now();
  const key = `${visitorId}:${path}`;
  const last = recentPageviewMap.get(key);
  if (last && now - last < 1500) {
    return true;
  }
  if (recentPageviewMap.size > 5000) {
    recentPageviewMap.clear();
  }
  recentPageviewMap.set(key, now);
  return false;
}

function isDuplicateActivity(visitorId, eventType, path) {
  const now = Date.now();
  const key = `${visitorId}:${eventType}:${path}`;
  const last = recentActivityMap.get(key);
  if (last && now - last < 1500) {
    return true;
  }
  if (recentActivityMap.size > 5000) {
    recentActivityMap.clear();
  }
  recentActivityMap.set(key, now);
  return false;
}

export function sanitizeUrlPath(rawPath) {
  if (typeof rawPath !== 'string') return '/';
  const withoutQuery = rawPath.split('?')[0].split('#')[0].trim();
  if (!withoutQuery || !withoutQuery.startsWith('/')) return '/';
  return withoutQuery.slice(0, 160);
}

export function parseUserAgent(uaRaw) {
  const ua = typeof uaRaw === 'string' ? uaRaw : '';
  let device = 'Desktop';
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    device = 'Tablet';
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    device = 'Mobile';
  }

  let browser = 'Other';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browser = 'Safari';

  let os = 'Other';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { device, browser, os };
}

export function classifyTrafficSource({ referrer = '', utmSource = '', utmMedium = '' } = {}) {
  const cleanSource = String(utmSource || '').trim().slice(0, 60);
  const cleanMedium = String(utmMedium || '').trim().slice(0, 60);
  if (cleanSource || cleanMedium) {
    return 'Campaign';
  }
  const ref = String(referrer || '').trim().toLowerCase();
  if (!ref) return 'Direct';
  if (/google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\.|baidu\./i.test(ref)) {
    return 'OrganicSearch';
  }
  if (/facebook\.|instagram\.|twitter\.|x\.com|linkedin\.|pinterest\.|tiktok\.|youtube\.|reddit\./i.test(ref)) {
    return 'Social';
  }
  return 'Referral';
}

function safeDecodeHeader(val) {
  if (typeof val !== 'string') return '';
  try {
    return decodeURIComponent(val.trim());
  } catch {
    return val.trim();
  }
}

export function extractTrustedLocation(req) {
  const trustVercel = process.env.TRUST_VERCEL_GEO === '1';
  const rawCountry =
    req.headers['cf-ipcountry'] ||
    (trustVercel ? req.headers['x-vercel-ip-country'] : '') ||
    '';
  const rawCity =
    req.headers['cf-ipcity'] ||
    (trustVercel ? req.headers['x-vercel-ip-city'] : '') ||
    '';

  const countryTrimmed = typeof rawCountry === 'string' ? rawCountry.trim() : '';
  const country =
    countryTrimmed && !['XX', 'T1', 'UNKNOWN'].includes(countryTrimmed.toUpperCase())
      ? countryTrimmed.slice(0, 64)
      : 'Unknown';
  const cityDecoded = safeDecodeHeader(rawCity);
  const city =
    cityDecoded && cityDecoded.toUpperCase() !== 'UNKNOWN'
      ? cityDecoded.slice(0, 80)
      : 'Unknown';

  return { country, city };
}

const MAX_HEARTBEAT_GAP_MS = 5 * 60 * 1000; // 5 min max active credit per heartbeat
const MAX_SESSION_DURATION_MS = 2 * 60 * 60 * 1000; // 2h cap per session

export function computeSessionDurationIncrement({
  prevDurationMs = 0,
  prevLastActivityAt = 0,
  now = Date.now(),
} = {}) {
  const safePrev = Number.isFinite(Number(prevDurationMs)) && Number(prevDurationMs) > 0
    ? Math.min(MAX_SESSION_DURATION_MS, Number(prevDurationMs))
    : 0;
  const safeLast = Number.isFinite(Number(prevLastActivityAt)) && Number(prevLastActivityAt) > 0
    ? Number(prevLastActivityAt)
    : now;
  const rawGap = Math.max(0, now - safeLast);
  const activeIncrement = Math.min(rawGap, MAX_HEARTBEAT_GAP_MS);
  const nextDurationMs = Math.min(MAX_SESSION_DURATION_MS, safePrev + activeIncrement);
  const deltaDurationMs = Math.max(0, nextDurationMs - safePrev);
  return { nextDurationMs, deltaDurationMs };
}

function toDateKey(ts = Date.now()) {
  return new Date(ts).toISOString().slice(0, 10);
}

function encodePageDocId(dateKey, path) {
  const safePath = Buffer.from(path, 'utf8').toString('base64url').slice(0, 120);
  return `${dateKey}__${safePath}`;
}

export function sanitizeVisitorId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{10,40}$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeSessionId(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{10,48}$/.test(trimmed)) return null;
  return trimmed;
}

async function resolveOptionalAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  const adminAuth = getAdminAuth();
  if (!adminAuth) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      displayName: decoded.name || '',
    };
  } catch {
    return null;
  }
}

export function resolveDateRange({ range = '7d', start = '', end = '' } = {}) {
  const now = new Date();
  const endDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let startDay = new Date(endDay);

  if (range === 'today') {
    // startDay == endDay
  } else if (range === 'yesterday') {
    startDay.setUTCDate(startDay.getUTCDate() - 1);
    endDay.setUTCDate(endDay.getUTCDate() - 1);
  } else if (range === '30d') {
    startDay.setUTCDate(startDay.getUTCDate() - 29);
  } else if (range === '90d') {
    startDay.setUTCDate(startDay.getUTCDate() - 89);
  } else if (range === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}$/.test(end)) {
    const s = new Date(`${start}T00:00:00.000Z`);
    const e = new Date(`${end}T00:00:00.000Z`);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s <= e) {
      startDay = s;
      endDay.setTime(e.getTime());
    } else {
      startDay.setUTCDate(startDay.getUTCDate() - 6);
    }
  } else {
    // default 7d
    startDay.setUTCDate(startDay.getUTCDate() - 6);
  }

  const dayCount = Math.max(
    1,
    Math.min(180, Math.round((endDay.getTime() - startDay.getTime()) / 86_400_000) + 1)
  );

  const dates = [];
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(startDay.getTime() + i * 86_400_000);
    dates.push(d.toISOString().slice(0, 10));
  }

  const prevEnd = new Date(startDay.getTime() - 86_400_000);
  const prevStart = new Date(prevEnd.getTime() - (dayCount - 1) * 86_400_000);
  const prevDates = [];
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(prevStart.getTime() + i * 86_400_000);
    prevDates.push(d.toISOString().slice(0, 10));
  }

  return {
    startDate: dates[0],
    endDate: dates[dates.length - 1],
    startMs: startDay.getTime(),
    endMs: endDay.getTime() + 86_400_000 - 1,
    dates,
    prevDates,
    prevStartMs: prevStart.getTime(),
    prevEndMs: prevEnd.getTime() + 86_400_000 - 1,
  };
}

function pctChange(current, previous) {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function createAnalyticsRouter() {
  const router = express.Router();

  // =========================================================================
  // PUBLIC TRACKING ENDPOINTS (Privacy-first: zero IP persistence, verified auth)
  // =========================================================================

  router.post('/session', async (req, res) => {
    try {
      if (isPayloadOversized(req)) {
        return res.status(413).json({ error: 'Analytics payload too large.' });
      }
      const visitorId = sanitizeVisitorId(req.body?.visitorId);
      const sessionId = sanitizeSessionId(req.body?.sessionId);
      if (!visitorId || !sessionId) {
        return res.status(400).json({ error: 'Valid visitorId and sessionId are required.' });
      }
      if (!checkRateLimit(`sess:${visitorId}`, 40) || !checkClientAbuse(req, visitorId, 60, 8)) {
        return res.status(429).json({ error: 'Rate limit exceeded.' });
      }
      const db = getAdminDb();
      if (!db) return res.json({ ok: true, skipped: 'db-unavailable' });

      const authedUser = await resolveOptionalAuthenticatedUser(req);
      const visitorType = authedUser ? 'registered' : 'guest';
      const path = sanitizeUrlPath(req.body?.path || '/');
      const title = String(req.body?.title || 'Photoshop Studio').trim().slice(0, 120);
      const { device, browser, os } = parseUserAgent(req.headers['user-agent']);
      const { country, city } = extractTrustedLocation(req);
      const source = classifyTrafficSource({
        referrer: req.body?.referrer,
        utmSource: req.body?.utmSource,
        utmMedium: req.body?.utmMedium,
      });

      const now = Date.now();
      const dateKey = toDateKey(now);

      const visitorRef = db.collection('analytics_visitors').doc(visitorId);
      const sessionRef = db.collection('analytics_sessions').doc(sessionId);
      const dailyRef = db.collection('analytics_daily').doc(dateKey);

      const [visitorSnap, sessionSnap] = await Promise.all([visitorRef.get(), sessionRef.get()]);

      const isNewVisitorOverall = !visitorSnap.exists;
      const prevVisitor = visitorSnap.exists ? visitorSnap.data() : {};
      const isNewVisitorToday = prevVisitor?.lastVisitDate !== dateKey;
      const isReturning = !isNewVisitorOverall && Boolean(prevVisitor?.firstVisitAt);
      const isNewSession = !sessionSnap.exists;

      const prevData = sessionSnap.exists ? sessionSnap.data() || {} : {};
      const prevDuration = Number(prevData.durationMs || 0);
      const prevLastActivityAt = Number(prevData.lastActivityAt || now);
      const startedAt = sessionSnap.exists ? Number(prevData.startedAt || now) : now;
      const { nextDurationMs: nextDuration, deltaDurationMs: deltaDuration } =
        computeSessionDurationIncrement({
          prevDurationMs: prevDuration,
          prevLastActivityAt,
          now,
        });

      const visitorUpdate = {
        visitorId,
        visitorType: authedUser ? 'registered' : prevVisitor?.visitorType || 'guest',
        ...(authedUser
          ? {
              linkedUid: authedUser.uid,
              displayName: authedUser.displayName || prevVisitor?.displayName || '',
              email: authedUser.email || prevVisitor?.email || '',
            }
          : {}),
        firstVisitAt: prevVisitor?.firstVisitAt || now,
        lastVisitAt: now,
        lastVisitDate: dateKey,
        lastVisitedPage: path,
        country: country !== 'Unknown' ? country : prevVisitor?.country || 'Unknown',
        city: city !== 'Unknown' ? city : prevVisitor?.city || 'Unknown',
        device,
        browser,
        os,
        isReturning,
        totalSessions: isNewSession
          ? Number(prevVisitor?.totalSessions || 0) + 1
          : Number(prevVisitor?.totalSessions || 1),
      };

      await visitorRef.set(visitorUpdate, { merge: true });

      const sessionPayload = {
        sessionId,
        visitorId,
        visitorType,
        ...(authedUser ? { displayName: authedUser.displayName || '' } : {}),
        currentPage: path,
        currentTitle: title,
        startedAt,
        lastActivityAt: now,
        durationMs: nextDuration,
        device,
        browser,
        os,
        country,
        city,
        source,
        date: dateKey,
      };
      await sessionRef.set(sessionPayload, { merge: true });

      const dailyUpdates = {
        date: dateKey,
        updatedAt: now,
      };
      if (isNewSession) {
        dailyUpdates.totalSessions = FieldValue.increment(1);
        dailyUpdates.durationSamples = FieldValue.increment(1);
        dailyUpdates[authedUser ? 'loggedInSessions' : 'guestSessions'] = FieldValue.increment(1);
        dailyUpdates.sources = { [source]: FieldValue.increment(1) };
        dailyUpdates.devices = { [device]: FieldValue.increment(1) };
        dailyUpdates.browsers = { [browser]: FieldValue.increment(1) };
        dailyUpdates.os = { [os]: FieldValue.increment(1) };
        if (country) {
          dailyUpdates.countries = { [country.replace(/[.$/[\]#]/g, '_')]: FieldValue.increment(1) };
        }
        if (city) {
          dailyUpdates.cities = { [city.replace(/[.$/[\]#]/g, '_')]: FieldValue.increment(1) };
        }
      }
      if (isNewVisitorToday) {
        dailyUpdates.uniqueVisitors = FieldValue.increment(1);
        dailyUpdates[authedUser ? 'loggedInUniqueVisitors' : 'guestUniqueVisitors'] =
          FieldValue.increment(1);
        if (isReturning) {
          dailyUpdates.returningVisitors = FieldValue.increment(1);
        }
      }
      if (deltaDuration > 0) {
        dailyUpdates.totalDurationMs = FieldValue.increment(deltaDuration);
      }
      await dailyRef.set(dailyUpdates, { merge: true });

      return res.json({ ok: true });
    } catch (err) {
      console.error('[analytics/session] error:', err?.message);
      return res.status(500).json({ error: 'Failed to update analytics session.' });
    }
  });

  router.post('/track', async (req, res) => {
    try {
      if (isPayloadOversized(req)) {
        return res.status(413).json({ error: 'Analytics payload too large.' });
      }
      const visitorId = sanitizeVisitorId(req.body?.visitorId);
      const sessionId = sanitizeSessionId(req.body?.sessionId);
      const kind = req.body?.kind; // 'pageview' | 'activity'
      if (!visitorId || !sessionId || !['pageview', 'activity'].includes(kind)) {
        return res.status(400).json({ error: 'Invalid tracking payload.' });
      }
      if (!checkRateLimit(`trk:${visitorId}`, 90) || !checkClientAbuse(req, visitorId, 120, 8)) {
        return res.status(429).json({ error: 'Rate limit exceeded.' });
      }
      const db = getAdminDb();
      if (!db) return res.json({ ok: true, skipped: 'db-unavailable' });

      const authedUser = await resolveOptionalAuthenticatedUser(req);
      const visitorType = authedUser ? 'registered' : 'guest';
      const path = sanitizeUrlPath(req.body?.path || '/');
      const title = String(req.body?.title || 'Photoshop Studio').trim().slice(0, 120);
      const now = Date.now();
      const dateKey = toDateKey(now);

      if (kind === 'pageview') {
        if (isDuplicatePageview(visitorId, path)) {
          return res.json({ ok: true, deduped: true });
        }

        const engagementMs = Math.max(0, Math.min(600_000, Number(req.body?.engagementMs || 0)));
        const pageDocId = encodePageDocId(dateKey, path);

        const visitorRef = db.collection('analytics_visitors').doc(visitorId);
        const vSnap = await visitorRef.get();
        const prevRecent = Array.isArray(vSnap.data()?.recentPages) ? vSnap.data().recentPages : [];
        const nextRecent = [{ path, title, timestamp: now }, ...prevRecent].slice(0, 25);

        await Promise.all([
          db.collection('analytics_daily').doc(dateKey).set(
            {
              date: dateKey,
              totalPageViews: FieldValue.increment(1),
              updatedAt: now,
            },
            { merge: true }
          ),
          db.collection('analytics_pages').doc(pageDocId).set(
            {
              date: dateKey,
              path,
              title,
              views: FieldValue.increment(1),
              totalDurationMs: FieldValue.increment(engagementMs),
              durationSamples: FieldValue.increment(engagementMs > 0 ? 1 : 0),
              updatedAt: now,
            },
            { merge: true }
          ),
          visitorRef.set(
            {
              visitorId,
              lastVisitAt: now,
              lastVisitedPage: path,
              totalPageViews: FieldValue.increment(1),
              recentPages: nextRecent,
            },
            { merge: true }
          ),
          db.collection('analytics_sessions').doc(sessionId).set(
            {
              sessionId,
              visitorId,
              currentPage: path,
              currentTitle: title,
              lastActivityAt: now,
              pageViews: FieldValue.increment(1),
            },
            { merge: true }
          ),
        ]);

        return res.json({ ok: true });
      }

      // kind === 'activity'
      const eventType = String(req.body?.eventType || '');
      if (!ALLOWED_ACTIVITY_EVENTS.has(eventType)) {
        return res.status(400).json({ error: `Unsupported activity event: ${eventType}` });
      }
      if (isDuplicateActivity(visitorId, eventType, path)) {
        return res.json({ ok: true, deduped: true });
      }

      const safeLabel = String(req.body?.label || eventType).trim().slice(0, 120);
      await db.collection('analytics_activity').add({
        eventType,
        visitorId,
        visitorType,
        displayName: authedUser?.displayName || '',
        email: authedUser?.email || '',
        label: safeLabel,
        path,
        date: dateKey,
        createdAt: now,
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('[analytics/track] error:', err?.message);
      return res.status(500).json({ error: 'Failed to record analytics event.' });
    }
  });

  // =========================================================================
  // PROTECTED ADMIN ANALYTICS ENDPOINTS (requireAuth + requireAdmin)
  // =========================================================================

  router.use('/admin', requireAuth, requireAdmin);

  router.get('/admin/overview', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const [curSnap, prevSnap, liveSnap] = await Promise.all([
        db
          .collection('analytics_daily')
          .where('date', '>=', rangeInfo.startDate)
          .where('date', '<=', rangeInfo.endDate)
          .get(),
        db
          .collection('analytics_daily')
          .where('date', '>=', rangeInfo.prevDates[0])
          .where('date', '<=', rangeInfo.prevDates[rangeInfo.prevDates.length - 1])
          .get(),
        db
          .collection('analytics_sessions')
          .where('lastActivityAt', '>=', Date.now() - ACTIVE_WINDOW_MS)
          .get(),
      ]);

      const sumDaily = (snap) => {
        const acc = {
          uniqueVisitors: 0,
          totalPageViews: 0,
          totalSessions: 0,
          loggedInSessions: 0,
          guestSessions: 0,
          loggedInUniqueVisitors: 0,
          guestUniqueVisitors: 0,
          returningVisitors: 0,
          totalDurationMs: 0,
          durationSamples: 0,
        };
        snap.forEach((doc) => {
          const d = doc.data() || {};
          acc.uniqueVisitors += Number(d.uniqueVisitors || 0);
          acc.totalPageViews += Number(d.totalPageViews || 0);
          acc.totalSessions += Number(d.totalSessions || 0);
          acc.loggedInSessions += Number(d.loggedInSessions || 0);
          acc.guestSessions += Number(d.guestSessions || 0);
          acc.loggedInUniqueVisitors += Number(d.loggedInUniqueVisitors || 0);
          acc.guestUniqueVisitors += Number(d.guestUniqueVisitors || 0);
          acc.returningVisitors += Number(d.returningVisitors || 0);
          acc.totalDurationMs += Number(d.totalDurationMs || 0);
          acc.durationSamples += Number(d.durationSamples || 0);
        });
        return acc;
      };

      const cur = sumDaily(curSnap);
      const prev = sumDaily(prevSnap);
      const avgDurationSec = cur.durationSamples
        ? Math.round(cur.totalDurationMs / cur.durationSamples / 1000)
        : 0;
      const prevAvgDurationSec = prev.durationSamples
        ? Math.round(prev.totalDurationMs / prev.durationSamples / 1000)
        : 0;

      const totalVisitors = cur.uniqueVisitors + cur.returningVisitors;
      const prevTotalVisitors = prev.uniqueVisitors + prev.returningVisitors;

      const liveUniqueVisitors = new Set();
      liveSnap.forEach((d) => {
        const s = d.data() || {};
        liveUniqueVisitors.add(s.visitorId || d.id);
      });

      return res.json({
        range: { startDate: rangeInfo.startDate, endDate: rangeInfo.endDate },
        kpis: {
          totalVisitors: { value: totalVisitors, changePct: pctChange(totalVisitors, prevTotalVisitors) },
          uniqueVisitors: { value: cur.uniqueVisitors, changePct: pctChange(cur.uniqueVisitors, prev.uniqueVisitors) },
          totalPageViews: { value: cur.totalPageViews, changePct: pctChange(cur.totalPageViews, prev.totalPageViews) },
          totalSessions: { value: cur.totalSessions, changePct: pctChange(cur.totalSessions, prev.totalSessions) },
          loggedInVisitors: { value: cur.loggedInUniqueVisitors, changePct: pctChange(cur.loggedInUniqueVisitors, prev.loggedInUniqueVisitors) },
          guestVisitors: { value: cur.guestUniqueVisitors, changePct: pctChange(cur.guestUniqueVisitors, prev.guestUniqueVisitors) },
          avgSessionDurationSec: { value: avgDurationSec, changePct: pctChange(avgDurationSec, prevAvgDurationSec) },
          returningVisitors: { value: cur.returningVisitors, changePct: pctChange(cur.returningVisitors, prev.returningVisitors) },
        },
        liveActiveCount: liveUniqueVisitors.size,
      });
    } catch (err) {
      console.error('[admin/analytics/overview] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load analytics overview.' });
    }
  });

  router.get('/admin/traffic', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const granularity = ['daily', 'weekly', 'monthly'].includes(req.query?.granularity)
        ? req.query.granularity
        : 'daily';

      const snap = await db
        .collection('analytics_daily')
        .where('date', '>=', rangeInfo.startDate)
        .where('date', '<=', rangeInfo.endDate)
        .get();

      const byDate = new Map();
      snap.forEach((doc) => {
        byDate.set(doc.id, doc.data() || {});
      });

      const buckets = new Map();
      for (const dateStr of rangeInfo.dates) {
        const d = byDate.get(dateStr) || {};
        let bucketKey = dateStr;
        if (granularity === 'weekly') {
          const dt = new Date(`${dateStr}T00:00:00.000Z`);
          const day = dt.getUTCDay();
          const monday = new Date(dt.getTime() - ((day + 6) % 7) * 86_400_000);
          bucketKey = monday.toISOString().slice(0, 10);
        } else if (granularity === 'monthly') {
          bucketKey = dateStr.slice(0, 7);
        }

        const prev = buckets.get(bucketKey) || {
          label: bucketKey,
          visitors: 0,
          pageViews: 0,
          sessions: 0,
        };
        prev.visitors += Number(d.uniqueVisitors || 0);
        prev.pageViews += Number(d.totalPageViews || 0);
        prev.sessions += Number(d.totalSessions || 0);
        buckets.set(bucketKey, prev);
      }

      return res.json({
        granularity,
        series: Array.from(buckets.values()),
      });
    } catch (err) {
      console.error('[admin/analytics/traffic] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load traffic series.' });
    }
  });

  router.get('/admin/live', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const cutoff = Date.now() - ACTIVE_WINDOW_MS;
      const snap = await db
        .collection('analytics_sessions')
        .where('lastActivityAt', '>=', cutoff)
        .get();

      const byVisitor = new Map();
      snap.docs.forEach((d) => {
        const s = d.data() || {};
        const vKey = s.visitorId || d.id;
        const prev = byVisitor.get(vKey);
        if (!prev || Number(s.lastActivityAt || 0) > Number(prev.lastActivityAt || 0)) {
          byVisitor.set(vKey, {
            sessionId: s.sessionId,
            visitorId: s.visitorId,
            visitorType: s.visitorType || 'guest',
            displayName: s.visitorType === 'registered' ? s.displayName || '' : '',
            currentPage: s.currentPage || '/',
            startedAt: s.startedAt || null,
            lastActivityAt: s.lastActivityAt || null,
            device: s.device || 'Desktop',
            browser: s.browser || 'Other',
            country: s.country || 'Unknown',
            city: s.city || 'Unknown',
          });
        }
      });

      const activeVisitors = Array.from(byVisitor.values()).sort(
        (a, b) => (b.lastActivityAt || 0) - (a.lastActivityAt || 0)
      );

      const loggedInCount = activeVisitors.filter((v) => v.visitorType === 'registered').length;
      const guestCount = activeVisitors.length - loggedInCount;

      return res.json({
        inactivityThresholdSec: ACTIVE_WINDOW_MS / 1000,
        isEstimate: true,
        updatedAt: Date.now(),
        activeCount: activeVisitors.length,
        loggedInCount,
        guestCount,
        visitors: activeVisitors,
      });
    } catch (err) {
      console.error('[admin/analytics/live] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load live visitors.' });
    }
  });

  router.get('/admin/visitors', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const filter = req.query?.filter || 'all';
      const search = String(req.query?.search || '').trim().toLowerCase();
      const sortBy = req.query?.sortBy || 'lastVisitAt';
      const sortDir = req.query?.sortDir === 'asc' ? 'asc' : 'desc';
      const page = Math.max(1, Number(req.query?.page || 1));
      const limit = Math.max(5, Math.min(50, Number(req.query?.limit || 15)));

      const formatVisitorDoc = (d) => {
        const v = d.data() || {};
        const isReg = v.visitorType === 'registered';
        return {
          visitorId: v.visitorId || d.id,
          visitorType: isReg ? 'Registered User' : 'Guest',
          rawType: isReg ? 'registered' : 'guest',
          displayName: isReg ? v.displayName || '' : '',
          email: isReg ? v.email || '' : '',
          firstVisitAt: v.firstVisitAt || null,
          lastVisitAt: v.lastVisitAt || null,
          totalSessions: Number(v.totalSessions || 1),
          totalPageViews: Number(v.totalPageViews || 0),
          lastVisitedPage: v.lastVisitedPage || '/',
          country: v.country || 'Unknown',
          city: v.city || 'Unknown',
          device: v.device || 'Desktop',
          browser: v.browser || 'Other',
          isReturning: Boolean(v.isReturning),
        };
      };

      // Use indexed Firestore pagination on the default unfiltered view to avoid loading 500 docs
      if (filter === 'all' && !search && sortBy === 'lastVisitAt') {
        const colRef = db.collection('analytics_visitors');
        const [countSnap, pageSnap] = await Promise.all([
          colRef.count().get(),
          colRef
            .orderBy('lastVisitAt', sortDir)
            .offset((page - 1) * limit)
            .limit(limit)
            .get(),
        ]);
        return res.json({
          total: Number(countSnap.data()?.count || 0),
          page,
          limit,
          visitors: pageSnap.docs.map(formatVisitorDoc),
        });
      }

      const snap = await db
        .collection('analytics_visitors')
        .orderBy('lastVisitAt', 'desc')
        .limit(250)
        .get();
      let rows = snap.docs.map(formatVisitorDoc);

      if (filter === 'guests') rows = rows.filter((r) => r.rawType === 'guest');
      else if (filter === 'registered') rows = rows.filter((r) => r.rawType === 'registered');
      else if (filter === 'new') rows = rows.filter((r) => !r.isReturning);
      else if (filter === 'returning') rows = rows.filter((r) => r.isReturning);

      if (search) {
        rows = rows.filter((r) =>
          `${r.visitorId} ${r.displayName} ${r.email} ${r.country} ${r.city} ${r.lastVisitedPage} ${r.browser}`
            .toLowerCase()
            .includes(search)
        );
      }

      rows.sort((a, b) => {
        const av = a[sortBy] ?? 0;
        const bv = b[sortBy] ?? 0;
        if (typeof av === 'string' && typeof bv === 'string') {
          return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        }
        return sortDir === 'asc' ? av - bv : bv - av;
      });

      const total = rows.length;
      const startIdx = (page - 1) * limit;
      return res.json({
        total,
        page,
        limit,
        visitors: rows.slice(startIdx, startIdx + limit),
      });
    } catch (err) {
      console.error('[admin/analytics/visitors] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load visitors.' });
    }
  });

  router.get('/admin/visitors/:visitorId', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const visitorId = sanitizeVisitorId(req.params.visitorId);
      if (!visitorId) return res.status(400).json({ error: 'Invalid visitorId.' });

      const [vSnap, sSnap] = await Promise.all([
        db.collection('analytics_visitors').doc(visitorId).get(),
        db.collection('analytics_sessions').where('visitorId', '==', visitorId).limit(30).get(),
      ]);

      if (!vSnap.exists) {
        return res.status(404).json({ error: 'Visitor record not found.' });
      }

      const v = vSnap.data() || {};
      const isReg = v.visitorType === 'registered';
      const sessions = sSnap.docs
        .map((d) => d.data() || {})
        .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));

      return res.json({
        visitor: {
          visitorId: v.visitorId || visitorId,
          visitorType: isReg ? 'Registered User' : 'Guest',
          displayName: isReg ? v.displayName || '' : '',
          email: isReg ? v.email || '' : '',
          firstVisitAt: v.firstVisitAt || null,
          lastVisitAt: v.lastVisitAt || null,
          totalSessions: Number(v.totalSessions || 1),
          totalPageViews: Number(v.totalPageViews || 0),
          lastVisitedPage: v.lastVisitedPage || '/',
          country: v.country || 'Unknown',
          city: v.city || 'Unknown',
          device: v.device || 'Desktop',
          browser: v.browser || 'Other',
          os: v.os || 'Other',
          recentPages: Array.isArray(v.recentPages) ? v.recentPages : [],
        },
        sessions,
      });
    } catch (err) {
      console.error('[admin/analytics/visitorDetail] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load visitor details.' });
    }
  });

  router.get('/admin/pages', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const snap = await db
        .collection('analytics_pages')
        .where('date', '>=', rangeInfo.startDate)
        .where('date', '<=', rangeInfo.endDate)
        .get();

      const agg = new Map();
      snap.forEach((doc) => {
        const d = doc.data() || {};
        const key = d.path || '/';
        const prev = agg.get(key) || {
          path: key,
          title: d.title || 'Photoshop Studio',
          views: 0,
          totalDurationMs: 0,
          durationSamples: 0,
        };
        prev.views += Number(d.views || 0);
        prev.totalDurationMs += Number(d.totalDurationMs || 0);
        prev.durationSamples += Number(d.durationSamples || 0);
        if (d.title) prev.title = d.title;
        agg.set(key, prev);
      });

      const pages = Array.from(agg.values())
        .map((p) => ({
          path: p.path,
          title: p.title,
          views: p.views,
          avgEngagementSec: p.durationSamples
            ? Math.round(p.totalDurationMs / p.durationSamples / 1000)
            : 0,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);

      return res.json({ pages });
    } catch (err) {
      console.error('[admin/analytics/pages] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load popular pages.' });
    }
  });

  router.get('/admin/geography', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const snap = await db
        .collection('analytics_daily')
        .where('date', '>=', rangeInfo.startDate)
        .where('date', '<=', rangeInfo.endDate)
        .get();

      const mergeDim = (target, docData, prefix) => {
        for (const [k, v] of Object.entries(docData[prefix] || {})) {
          target[k] = (target[k] || 0) + Number(v || 0);
        }
        const dotPrefix = `${prefix}.`;
        for (const [k, v] of Object.entries(docData)) {
          if (k.startsWith(dotPrefix)) {
            const subKey = k.slice(dotPrefix.length);
            target[subKey] = (target[subKey] || 0) + Number(v || 0);
          }
        }
      };

      const countries = {};
      const cities = {};
      snap.forEach((doc) => {
        const d = doc.data() || {};
        mergeDim(countries, d, 'countries');
        mergeDim(cities, d, 'cities');
      });

      const toSorted = (mapObj) =>
        Object.entries(mapObj)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count);

      return res.json({
        countries: toSorted(countries),
        cities: toSorted(cities),
      });
    } catch (err) {
      console.error('[admin/analytics/geography] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load geographic analytics.' });
    }
  });

  router.get('/admin/devices', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const snap = await db
        .collection('analytics_daily')
        .where('date', '>=', rangeInfo.startDate)
        .where('date', '<=', rangeInfo.endDate)
        .get();

      const devices = {};
      const browsers = {};
      const os = {};
      const sources = {};

      const mergeDim = (target, docData, prefix) => {
        for (const [k, v] of Object.entries(docData[prefix] || {})) {
          target[k] = (target[k] || 0) + Number(v || 0);
        }
        const dotPrefix = `${prefix}.`;
        for (const [k, v] of Object.entries(docData)) {
          if (k.startsWith(dotPrefix)) {
            const subKey = k.slice(dotPrefix.length);
            target[subKey] = (target[subKey] || 0) + Number(v || 0);
          }
        }
      };

      snap.forEach((doc) => {
        const d = doc.data() || {};
        mergeDim(devices, d, 'devices');
        mergeDim(browsers, d, 'browsers');
        mergeDim(os, d, 'os');
        mergeDim(sources, d, 'sources');
      });

      const toSorted = (mapObj) =>
        Object.entries(mapObj)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count);

      return res.json({
        devices: toSorted(devices),
        browsers: toSorted(browsers),
        os: toSorted(os),
        sources: toSorted(sources),
      });
    } catch (err) {
      console.error('[admin/analytics/devices] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load device and source analytics.' });
    }
  });

  router.get('/admin/activity', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });

      const rangeInfo = resolveDateRange(req.query);
      const page = Math.max(1, Number(req.query?.page || 1));
      const limit = Math.max(5, Math.min(50, Number(req.query?.limit || 15)));

      const snap = await db
        .collection('analytics_activity')
        .where('createdAt', '>=', rangeInfo.startMs)
        .where('createdAt', '<=', rangeInfo.endMs)
        .limit(300)
        .get();

      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() || {}) }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      const startIdx = (page - 1) * limit;
      return res.json({
        total: rows.length,
        page,
        limit,
        events: rows.slice(startIdx, startIdx + limit),
      });
    } catch (err) {
      console.error('[admin/analytics/activity] error:', err?.message);
      return res.status(500).json({ error: 'Failed to load user activity.' });
    }
  });

  router.get('/admin/retention', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      const snap = await db.collection('analytics_config').doc('retention').get();
      const retentionDays = snap.exists
        ? Number(snap.data()?.retentionDays || DEFAULT_RETENTION_DAYS)
        : DEFAULT_RETENTION_DAYS;
      return res.json({ retentionDays });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to read retention policy.' });
    }
  });

  router.post('/admin/retention', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      const days = Math.max(7, Math.min(365, Math.round(Number(req.body?.retentionDays || 90))));
      await db.collection('analytics_config').doc('retention').set({
        retentionDays: days,
        updatedAt: Date.now(),
      });
      return res.json({ ok: true, retentionDays: days });
    } catch (err) {
      return res.status(500).json({ error: err?.message || 'Failed to update retention policy.' });
    }
  });

  router.post('/admin/cleanup', async (req, res) => {
    try {
      const db = getAdminDb();
      if (!db) return res.status(503).json({ error: 'Database unavailable.' });
      const cfgSnap = await db.collection('analytics_config').doc('retention').get();
      const retentionDays = cfgSnap.exists
        ? Number(cfgSnap.data()?.retentionDays || DEFAULT_RETENTION_DAYS)
        : DEFAULT_RETENTION_DAYS;
      const cutoffMs = Date.now() - retentionDays * 86_400_000;
      const cutoffDate = toDateKey(cutoffMs);

      const batchLimit = 80; // 5 * 80 = 400 max ops per batch (< Firestore 500 batch limit)
      const [oldActivity, oldSessions, oldDaily, oldPages, oldVisitors] = await Promise.all([
        db.collection('analytics_activity').where('createdAt', '<', cutoffMs).limit(batchLimit).get(),
        db.collection('analytics_sessions').where('lastActivityAt', '<', cutoffMs).limit(batchLimit).get(),
        db.collection('analytics_daily').where('date', '<', cutoffDate).limit(batchLimit).get(),
        db.collection('analytics_pages').where('date', '<', cutoffDate).limit(batchLimit).get(),
        db.collection('analytics_visitors').where('lastVisitAt', '<', cutoffMs).limit(batchLimit).get(),
      ]);

      const batch = db.batch();
      oldActivity.forEach((d) => batch.delete(d.ref));
      oldSessions.forEach((d) => batch.delete(d.ref));
      oldDaily.forEach((d) => batch.delete(d.ref));
      oldPages.forEach((d) => batch.delete(d.ref));
      oldVisitors.forEach((d) => batch.delete(d.ref));

      const deletedCount =
        oldActivity.size +
        oldSessions.size +
        oldDaily.size +
        oldPages.size +
        oldVisitors.size;

      if (deletedCount > 0) {
        await batch.commit();
      }

      const hasMore =
        oldActivity.size === batchLimit ||
        oldSessions.size === batchLimit ||
        oldDaily.size === batchLimit ||
        oldPages.size === batchLimit ||
        oldVisitors.size === batchLimit;

      return res.json({
        ok: true,
        retentionDays,
        cutoffDate,
        deletedCount,
        hasMore,
        breakdown: {
          activity: oldActivity.size,
          sessions: oldSessions.size,
          daily: oldDaily.size,
          pages: oldPages.size,
          visitors: oldVisitors.size,
        },
      });
    } catch (err) {
      console.error('[admin/analytics/cleanup] error:', err?.message);
      return res.status(500).json({ error: 'Failed to clean up expired analytics records.' });
    }
  });

  return router;
}
