import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('../.env', import.meta.url) });
dotenv.config({ path: new URL('../../.env.local', import.meta.url) });

import worker from '../../worker.js';
import { getAdminAuth } from '../firebaseAdmin.js';
import {
  classifyTrafficSource,
  computeSessionDurationIncrement,
  extractTrustedLocation,
  parseUserAgent,
} from '../routes/analyticsRoutes.js';

test('extractTrustedLocation extracts cf-ipcountry and cf-ipcity safely without throwing', () => {
  assert.deepEqual(
    extractTrustedLocation({
      headers: { 'cf-ipcountry': 'US', 'cf-ipcity': 'New%20York' },
    }),
    { country: 'US', city: 'New York' }
  );

  assert.deepEqual(
    extractTrustedLocation({
      headers: { 'cf-ipcountry': 'XX', 'cf-ipcity': '%E0%A4%A' },
    }),
    { country: 'Unknown', city: '%E0%A4%A' }
  );

  // Untrusted x-vercel headers are ignored unless TRUST_VERCEL_GEO === '1'
  assert.deepEqual(
    extractTrustedLocation({
      headers: { 'x-vercel-ip-country': 'FR', 'x-vercel-ip-city': 'Paris' },
    }),
    { country: 'Unknown', city: 'Unknown' }
  );
});

test('computeSessionDurationIncrement caps idle gaps at 5m and ignores negative/invalid inputs', () => {
  // 4-hour idle gap only credits 5 minutes (300_000 ms), preventing 227m 1s spikes
  const idleRes = computeSessionDurationIncrement({
    prevDurationMs: 60_000,
    prevLastActivityAt: 1_000_000,
    now: 1_000_000 + 4 * 3600_000,
  });
  assert.equal(idleRes.deltaDurationMs, 300_000);
  assert.equal(idleRes.nextDurationMs, 360_000);

  // Negative/NaN values are safely ignored
  const badRes = computeSessionDurationIncrement({
    prevDurationMs: -500,
    prevLastActivityAt: Number.NaN,
    now: 2_000_000,
  });
  assert.equal(badRes.deltaDurationMs, 0);
  assert.equal(badRes.nextDurationMs, 0);
});

test('parseUserAgent and classifyTrafficSource handle malformed/empty inputs', () => {
  assert.deepEqual(parseUserAgent(null), { device: 'Desktop', browser: 'Other', os: 'Other' });
  assert.equal(classifyTrafficSource({ referrer: '', utmSource: '' }), 'Direct');
  assert.equal(
    classifyTrafficSource({ referrer: 'https://partner.example.com', utmSource: '' }),
    'Referral'
  );
});

test('End-to-end Worker -> Express -> Firestore -> Admin Analytics (live dedup, geo, devices, sources, duration)', async () => {
  const testPort = '3098';
  const apiOrigin = `http://127.0.0.1:${testPort}`;
  const childProc = spawn(process.execPath, ['server/index.js'], {
    cwd: new URL('../../', import.meta.url),
    env: { ...process.env, AI_API_PORT: testPort },
    stdio: 'ignore',
  });
  for (let i = 0; i < 40; i++) {
    const h = await fetch(`${apiOrigin}/api/health`).catch(() => null);
    if (h && h.ok) break;
    await new Promise((r) => setTimeout(r, 250));
  }

  try {
    const auth = getAdminAuth();
    const list = await auth.listUsers(20);
    const adminUser = list.users.find((u) => u.customClaims?.role === 'admin');
    assert.ok(adminUser);

    const customToken = await auth.createCustomToken(adminUser.uid, { role: 'admin' });
    const exRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.VITE_FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: customToken, returnSecureToken: true }),
      }
    );
    const { idToken } = await exRes.json();

    const env = {
      API_ORIGIN: apiOrigin,
      ASSETS: { fetch: () => new Response('Not used', { status: 404 }) },
    };

    const visitorId = `v_e2e_${Date.now().toString(36)}`;
    // Send two sessions for the same visitorId to verify live dedup + nested map aggregation
    for (const sessSuffix of ['a', 'b']) {
      const req = new Request('https://photoshop.webtoolocean.com/api/analytics/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          'cf-ipcountry': 'IN',
          'cf-ipcity': 'New Delhi',
        },
        body: JSON.stringify({
          visitorId,
          sessionId: `s_e2e_${Date.now().toString(36)}_${sessSuffix}`,
          path: '/',
          title: 'Photoshop Studio',
          referrer: '',
        }),
      });
      const r = await worker.fetch(req, env);
      assert.equal(r.status, 200);
    }

    const [liveRes, geoRes, devRes, ovRes] = await Promise.all([
      worker.fetch(
        new Request('https://photoshop.webtoolocean.com/api/admin/analytics/live', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        env
      ),
      worker.fetch(
        new Request('https://photoshop.webtoolocean.com/api/admin/analytics/geography?range=today', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        env
      ),
      worker.fetch(
        new Request('https://photoshop.webtoolocean.com/api/admin/analytics/devices?range=today', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        env
      ),
      worker.fetch(
        new Request('https://photoshop.webtoolocean.com/api/admin/analytics/overview?range=today', {
          headers: { Authorization: `Bearer ${idToken}` },
        }),
        env
      ),
    ]);

    assert.equal(liveRes.status, 200);
    assert.equal(geoRes.status, 200);
    assert.equal(devRes.status, 200);
    assert.equal(ovRes.status, 200);

    const [liveJson, geoJson, devJson, ovJson] = await Promise.all([
      liveRes.json(),
      geoRes.json(),
      devRes.json(),
      ovRes.json(),
    ]);

    const matchingVisitorEntries = liveJson.visitors.filter((v) => v.visitorId === visitorId);
    assert.equal(matchingVisitorEntries.length, 1);
    assert.ok(liveJson.updatedAt);

    assert.ok(geoJson.countries.some((c) => c.name === 'IN'));
    assert.ok(geoJson.cities.some((c) => c.name === 'New Delhi'));

    assert.ok(devJson.devices.some((d) => d.name === 'Desktop'));
    assert.ok(devJson.browsers.some((b) => b.name === 'Chrome'));
    assert.ok(devJson.os.some((o) => o.name === 'Windows'));
    assert.ok(devJson.sources.some((s) => s.name === 'Direct'));

    assert.ok(ovJson.kpis.avgSessionDurationSec.value >= 0);
    assert.ok(ovJson.kpis.avgSessionDurationSec.value < 7200);
  } finally {
    childProc.kill();
  }
});

test('AdminAnalyticsPage polls live count every 15s, cleans up on unmount, and shows error/timestamp', () => {
  const src = fs.readFileSync(
    new URL('../../src/pages/Admin/AdminAnalyticsPage.jsx', import.meta.url),
    'utf8'
  );
  assert.match(src, /15_000/);
  assert.match(src, /clearInterval\(timer\)/);
  assert.match(src, /Live unavailable/);
  assert.match(src, /liveUpdatedAt/);
});
