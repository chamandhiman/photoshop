import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('../.env', import.meta.url) });
dotenv.config({ path: new URL('../../.env.local', import.meta.url) });

import worker from '../../worker.js';
import { getAdminAuth } from '../firebaseAdmin.js';

test('Worker returns 503 JSON (not 405) when API_ORIGIN is not configured and delegates static routes to ASSETS', async () => {
  let assetCalled = false;
  const mockAssets = {
    async fetch() {
      assetCalled = true;
      return new Response('<html>SPA</html>', { status: 200 });
    },
  };

  const apiRes = await worker.fetch(
    new Request('https://photoshop.webtoolocean.com/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'pageview' }),
    }),
    { ASSETS: mockAssets }
  );
  assert.equal(apiRes.status, 503);
  const apiJson = await apiRes.json();
  assert.equal(apiJson.code, 'API_ORIGIN_NOT_CONFIGURED');

  const staticRes = await worker.fetch(
    new Request('https://photoshop.webtoolocean.com/dashboard'),
    { ASSETS: mockAssets }
  );
  assert.equal(assetCalled, true);
  assert.equal(staticRes.status, 200);
});

test('Worker forwards POST/GET /api/* with Authorization headers and bodies to Express API_ORIGIN', async () => {
  let apiOrigin = 'http://127.0.0.1:3001';
  let childProc = null;

  const existingHealth = await fetch(`${apiOrigin}/api/health`).catch(() => null);
  if (!existingHealth || !existingHealth.ok) {
    const testPort = '3099';
    apiOrigin = `http://127.0.0.1:${testPort}`;
    childProc = spawn(process.execPath, ['server/index.js'], {
      cwd: new URL('../../', import.meta.url),
      env: { ...process.env, AI_API_PORT: testPort },
      stdio: 'ignore',
    });
    for (let i = 0; i < 30; i++) {
      const h = await fetch(`${apiOrigin}/api/health`).catch(() => null);
      if (h && h.ok) break;
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  try {
    const healthCheck = await fetch(`${apiOrigin}/api/health`).catch(() => null);
    assert.ok(healthCheck && healthCheck.ok, 'Express server must be reachable');

    const auth = getAdminAuth();
    const list = await auth.listUsers(20);
    const adminUser = list.users.find((u) => u.customClaims?.role === 'admin');
    assert.ok(adminUser, 'Admin user must exist for live token test');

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
    assert.ok(idToken, 'Expected valid Firebase ID token');

    const env = {
      API_ORIGIN: apiOrigin,
      ASSETS: { fetch: () => new Response('Not used', { status: 404 }) },
    };

    // 1. Unauthenticated admin check -> 401 preserved through Worker
    const unauthRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/admin/overview'),
      env
    );
    assert.equal(unauthRes.status, 401);

    // 2. POST /api/analytics/session -> 200
    const sessRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/analytics/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId: 'v_workerproxytest1',
          sessionId: 's_workerproxytest1',
          path: '/',
          title: 'Photoshop Studio',
        }),
      }),
      env
    );
    assert.equal(sessRes.status, 200);
    assert.equal((await sessRes.json()).ok, true);

    // 3. POST /api/analytics/track -> 200
    const trackRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/analytics/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'pageview',
          visitorId: 'v_workerproxytest1',
          sessionId: 's_workerproxytest1',
          path: '/dashboard',
          title: 'Dashboard',
        }),
      }),
      env
    );
    assert.equal(trackRes.status, 200);
    assert.equal((await trackRes.json()).ok, true);

    // 4. GET /api/admin/overview -> 200
    const ovRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/admin/overview', {
        headers: { Authorization: `Bearer ${idToken}` },
      }),
      env
    );
    assert.equal(ovRes.status, 200);
    const ovJson = await ovRes.json();
    assert.ok(ovJson.kpis);

    // 5. GET /api/admin/analytics/overview -> 200
    const anRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/admin/analytics/overview?range=7d', {
        headers: { Authorization: `Bearer ${idToken}` },
      }),
      env
    );
    assert.equal(anRes.status, 200);
    const anJson = await anRes.json();
    assert.ok(anJson.kpis);

    // 6. POST /api/auth/sync-profile -> 200
    const syncRes = await worker.fetch(
      new Request('https://photoshop.webtoolocean.com/api/auth/sync-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ displayName: adminUser.displayName || '' }),
      }),
      env
    );
    assert.equal(syncRes.status, 200);
    const syncJson = await syncRes.json();
    assert.equal(syncJson.profile?.role, 'admin');
  } finally {
    if (childProc) {
      childProc.kill();
    }
  }
});
