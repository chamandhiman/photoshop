import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config({ path: new URL('../.env', import.meta.url) });

import {
  classifyTrafficSource,
  createAnalyticsRouter,
  parseUserAgent,
  resolveDateRange,
  sanitizeSessionId,
  sanitizeUrlPath,
  sanitizeVisitorId,
} from '../routes/analyticsRoutes.js';

test('sanitizeUrlPath strips query strings and hashes', () => {
  assert.equal(sanitizeUrlPath('/admin/analytics?range=30d&token=secret#top'), '/admin/analytics');
  assert.equal(sanitizeUrlPath('/dashboard?tab=projects'), '/dashboard');
  assert.equal(sanitizeUrlPath('invalid-path'), '/');
  assert.equal(sanitizeUrlPath(null), '/');
});

test('sanitizeVisitorId and sanitizeSessionId enforce strict format and length', () => {
  assert.equal(sanitizeVisitorId('short'), null);
  assert.equal(sanitizeVisitorId('bad/id?123456'), null);
  assert.equal(sanitizeVisitorId('v_1234567890abcd'), 'v_1234567890abcd');
  assert.equal(sanitizeSessionId('s_1234567890abcd'), 's_1234567890abcd');
  assert.equal(sanitizeSessionId('x'.repeat(60)), null);
});

test('parseUserAgent detects device, browser, and OS accurately', () => {
  const winChrome = parseUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
  );
  assert.deepEqual(winChrome, { device: 'Desktop', browser: 'Chrome', os: 'Windows' });

  const iphoneSafari = parseUserAgent(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  );
  assert.deepEqual(iphoneSafari, { device: 'Mobile', browser: 'Safari', os: 'iOS' });

  const androidTablet = parseUserAgent(
    'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
  );
  assert.deepEqual(androidTablet, { device: 'Tablet', browser: 'Chrome', os: 'Android' });
});

test('classifyTrafficSource categorizes referrers and UTM sources', () => {
  assert.equal(classifyTrafficSource({ referrer: '', utmSource: '' }), 'Direct');
  assert.equal(
    classifyTrafficSource({ referrer: 'https://www.google.com/search?q=photoshop', utmSource: '' }),
    'OrganicSearch'
  );
  assert.equal(
    classifyTrafficSource({ referrer: 'https://x.com/abc', utmSource: '' }),
    'Social'
  );
  assert.equal(
    classifyTrafficSource({ referrer: 'https://example.org/blog', utmSource: '' }),
    'Referral'
  );
  assert.equal(
    classifyTrafficSource({ referrer: '', utmSource: 'newsletter' }),
    'Campaign'
  );
});

test('resolveDateRange computes current and previous period windows', () => {
  const r7 = resolveDateRange({ range: '7d' });
  assert.equal(r7.dates.length, 7);
  assert.equal(r7.prevDates.length, 7);
  assert.ok(r7.prevDates[r7.prevDates.length - 1] < r7.dates[0]);

  const custom = resolveDateRange({
    range: 'custom',
    start: '2026-01-01',
    end: '2026-01-05',
  });
  assert.equal(custom.dates.length, 5);
  assert.equal(custom.startDate, '2026-01-01');
  assert.equal(custom.endDate, '2026-01-05');
});

test('Admin auth, payload validation, and visitorId rotation abuse protection work', async () => {
  const app = express();
  app.use(express.json());
  const analyticsRouter = createAnalyticsRouter();
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/admin/analytics', (req, res, next) => {
    req.url = `/admin${req.url === '/' ? '' : req.url}`;
    return analyticsRouter(req, res, next);
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const adminOverviewRes = await fetch(`${baseUrl}/api/admin/analytics/overview`);
    assert.equal(adminOverviewRes.status, 401);

    const adminCleanupRes = await fetch(`${baseUrl}/api/admin/analytics/cleanup`, { method: 'POST' });
    assert.equal(adminCleanupRes.status, 401);

    const badTrackRes = await fetch(`${baseUrl}/api/analytics/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'v_1234567890ab', sessionId: 's_1234567890ab', kind: 'invalid' }),
    });
    assert.equal(badTrackRes.status, 400);

    const badSessionRes = await fetch(`${baseUrl}/api/analytics/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: 'short', sessionId: 'short' }),
    });
    assert.equal(badSessionRes.status, 400);

    const oversizedRes = await fetch(`${baseUrl}/api/analytics/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId: 'v_1234567890ab',
        sessionId: 's_1234567890ab',
        kind: 'pageview',
        title: 'A'.repeat(5000),
      }),
    });
    assert.equal(oversizedRes.status, 413);

    // Rotating visitorIds from the same client must hit 429 churn limit
    let hit429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${baseUrl}/api/analytics/track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'AbuseRotationTestAgent/1.0',
        },
        body: JSON.stringify({
          visitorId: `v_rotate_${String(i).padStart(4, '0')}`,
          sessionId: `s_rotate_${String(i).padStart(4, '0')}`,
          kind: 'activity',
          eventType: 'invalid_so_no_db_needed',
        }),
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('firstPartyAnalytics enforces consent gating, withdrawal cleanup, and object eventType payloads', async () => {
  const storageMap = new Map();
  const fetchCalls = [];

  const localStorageMock = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };
  const sessionStorageMock = {
    getItem: (k) => (storageMap.has(`s:${k}`) ? storageMap.get(`s:${k}`) : null),
    setItem: (k, v) => storageMap.set(`s:${k}`, String(v)),
    removeItem: (k) => storageMap.delete(`s:${k}`),
  };

  globalThis.window = {
    location: { search: '', pathname: '/' },
    localStorage: localStorageMock,
    sessionStorage: sessionStorageMock,
    addEventListener: () => {},
    dispatchEvent: () => {},
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
  };
  globalThis.localStorage = localStorageMock;
  globalThis.sessionStorage = sessionStorageMock;
  globalThis.document = {
    title: 'Photoshop Studio',
    referrer: '',
    visibilityState: 'visible',
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    fetchCalls.push({ url, opts });
    return { ok: true, json: async () => ({ ok: true }) };
  };

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === '@/config/firebase') {
        return { url: 'mock://firebase-auth', shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url === 'mock://firebase-auth') {
        return {
          format: 'module',
          source: 'export const auth = { currentUser: null };',
          shortCircuit: true,
        };
      }
      return nextLoad(url, context);
    },
  });

  try {
    const mod = await import('../../src/utils/firstPartyAnalytics.js');
    assert.equal(mod.getAnalyticsConsent(), null);

    await mod.trackPageView({ path: '/dashboard' });
    assert.equal(fetchCalls.length, 0);
    assert.equal(storageMap.has('pstudio_visitor_id'), false);

    mod.setAnalyticsConsent('granted');
    assert.equal(mod.getAnalyticsConsent(), 'granted');

    await mod.trackPageView({ path: '/dashboard?secret=123' });
    await mod.trackActivityEvent({
      eventType: 'cloud_project_saved',
      label: 'Banner',
      path: '/?secret=1',
    });

    assert.equal(storageMap.has('pstudio_visitor_id'), true);
    assert.equal(storageMap.has('s:pstudio_session_id'), true);

    const pvCall = fetchCalls.find((c) => c.opts.body.includes('"pageview"'));
    const actCall = fetchCalls.find((c) => c.opts.body.includes('"activity"'));
    assert.equal(JSON.parse(pvCall.opts.body).path, '/dashboard');
    assert.deepEqual(JSON.parse(actCall.opts.body).eventType, 'cloud_project_saved');
    assert.deepEqual(JSON.parse(actCall.opts.body).path, '/');

    // Consent withdrawal clears identifiers and stops further requests
    const countBeforeDeny = fetchCalls.length;
    mod.setAnalyticsConsent('denied');
    assert.equal(storageMap.has('pstudio_visitor_id'), false);
    assert.equal(storageMap.has('s:pstudio_session_id'), false);
    await mod.trackPageView({ path: '/dashboard' });
    assert.equal(fetchCalls.length, countBeforeDeny);
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.window;
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
    delete globalThis.document;
  }
});

test('Source wiring verification: activity payloads, eventType mapping, cleanup scope, and session auth sync', () => {
  const editPageSrc = fs.readFileSync(
    new URL('../../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );
  const dashboardSrc = fs.readFileSync(
    new URL('../../src/services/dashboardService.js', import.meta.url),
    'utf8'
  );
  const adminPageSrc = fs.readFileSync(
    new URL('../../src/pages/Admin/AdminAnalyticsPage.jsx', import.meta.url),
    'utf8'
  );
  const routesSrc = fs.readFileSync(
    new URL('../routes/analyticsRoutes.js', import.meta.url),
    'utf8'
  );
  const trackerSrc = fs.readFileSync(
    new URL('../../src/components/analytics/AnalyticsTracker.jsx', import.meta.url),
    'utf8'
  );

  // No positional string calls to trackActivityEvent remain
  assert.equal(/trackActivityEvent\(\s*['"]/.test(editPageSrc), false);
  assert.equal(/trackActivityEvent\(\s*['"]/.test(dashboardSrc), false);
  assert.match(editPageSrc, /eventType:\s*'project_created'/);
  assert.match(editPageSrc, /eventType:\s*'template_opened'/);
  assert.match(editPageSrc, /eventType:\s*'project_opened'/);
  assert.match(dashboardSrc, /eventType:\s*'cloud_project_saved'/);

  // AdminAnalyticsPage uses eventType, not eventName
  assert.match(adminPageSrc, /ev\.eventType/);
  assert.equal(/ev\.eventName/.test(adminPageSrc), false);

  // Cleanup covers all 5 retention collections and never deletes users/projects/templates
  const cleanupSection = routesSrc.slice(routesSrc.indexOf("router.post('/admin/cleanup'"));
  assert.match(cleanupSection, /analytics_activity/);
  assert.match(cleanupSection, /analytics_sessions/);
  assert.match(cleanupSection, /analytics_daily/);
  assert.match(cleanupSection, /analytics_pages/);
  assert.match(cleanupSection, /analytics_visitors/);
  assert.equal(/collection\(['"](users|projects|templates)['"]\)/.test(cleanupSection), false);

  // AnalyticsTracker syncs session on auth state changes without duplicating pageviews
  assert.match(trackerSrc, /lastAuthUidRef/);
  assert.match(trackerSrc, /if \(pathChanged\)/);
});
