import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  ApiClientError,
  apiRequest,
  getCloudConnectionState,
  resetCloudConnectionStateForTest,
} from '../../src/services/apiClient.js';
import {
  getLocalRecoveryRecord,
  listRecoverableDocuments,
  markLocalRecoverySynced,
  saveLocalRecoveryRecord,
  setRecoveryStoreForTest,
} from '../../src/utils/localRecoveryStore.js';

function makeJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

test('1. Successful API request updates connection state to connected', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => makeJsonResponse(200, { ok: true, items: [1, 2] });
  try {
    const res = await apiRequest('/api/test/ok');
    assert.deepEqual(res, { ok: true, items: [1, 2] });
    assert.equal(getCloudConnectionState().status, 'connected');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('2 & 3. Temporary 503 and 502 are classified as backend unavailable', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => makeJsonResponse(502, { error: 'Bad Gateway' });
  try {
    await assert.rejects(
      () => apiRequest('/api/test/502', { method: 'POST', retryOnUnavailable: false }),
      (err) => err instanceof ApiClientError && err.isBackendUnavailable && err.status === 502
    );
    assert.equal(getCloudConnectionState().status, 'disconnected');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('4. API_ORIGIN_NOT_CONFIGURED is classified as config_error and never retried', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return makeJsonResponse(503, {
      error: 'API_ORIGIN missing',
      code: 'API_ORIGIN_NOT_CONFIGURED',
    });
  };
  try {
    await assert.rejects(
      () => apiRequest('/api/test/cfg', { method: 'GET' }),
      (err) => err instanceof ApiClientError && err.isConfigError && !err.isBackendUnavailable
    );
    assert.equal(calls, 1);
    assert.equal(getCloudConnectionState().status, 'config_error');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('5. GET request retries automatically on 503 and succeeds when backend wakes up', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  const origSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, _ms, ...args) => origSetTimeout(fn, 0, ...args);

  let calls = 0;
  const retryEvents = [];
  globalThis.fetch = async () => {
    calls += 1;
    if (calls < 3) {
      return makeJsonResponse(503, { error: 'Waking up' });
    }
    return makeJsonResponse(200, { awake: true });
  };

  try {
    const res = await apiRequest('/api/test/wake', {
      method: 'GET',
      onRetry: (info) => retryEvents.push(info.attempt),
    });
    assert.deepEqual(res, { awake: true });
    assert.equal(calls, 3);
    assert.deepEqual(retryEvents, [1, 2]);
    assert.equal(getCloudConnectionState().status, 'connected');
  } finally {
    globalThis.fetch = origFetch;
    globalThis.setTimeout = origSetTimeout;
  }
});

test('6. GET request retry exhaustion throws ApiClientError and marks disconnected', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  const origSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, _ms, ...args) => origSetTimeout(fn, 0, ...args);

  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return makeJsonResponse(503, { error: 'Still sleeping' });
  };

  try {
    await assert.rejects(
      () => apiRequest('/api/test/exhaust', { method: 'GET' }),
      (err) => err instanceof ApiClientError && err.isBackendUnavailable
    );
    assert.equal(calls, 7); // 1 initial + 6 backoff retries
    assert.equal(getCloudConnectionState().status, 'disconnected');
  } finally {
    globalThis.fetch = origFetch;
    globalThis.setTimeout = origSetTimeout;
  }
});

test('7. POST mutation is NOT automatically retried on 503', async () => {
  resetCloudConnectionStateForTest();
  const origFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return makeJsonResponse(503, { error: 'Sleeping' });
  };
  try {
    await assert.rejects(
      () =>
        apiRequest('/api/admin/templates', {
          method: 'POST',
          body: JSON.stringify({ name: 'Test' }),
        }),
      (err) => err instanceof ApiClientError && err.isBackendUnavailable
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('9 & 10. Local recovery store preserves unsynced work across failures and clears only after sync', async () => {
  const mem = new Map();
  setRecoveryStoreForTest(mem);
  try {
    const docPayload = {
      format: 'pstudio-json',
      schemaVersion: 1,
      width: 1200,
      height: 800,
      layers: [{ id: 'l1', type: 'text', text: 'Unsaved Work' }],
    };

    await saveLocalRecoveryRecord({
      docId: 'doc_1',
      cloudProjectId: 'proj_1',
      clientSaveId: 'cs_123',
      name: 'Hero Banner',
      syncStatus: 'not_synced',
      lastError: '503 Service Unavailable',
      serializedProject: docPayload,
    });

    const recoverable = await listRecoverableDocuments();
    assert.equal(recoverable.length, 1);
    assert.equal(recoverable[0].docId, 'doc_1');
    assert.equal(recoverable[0].serializedProject.layers[0].text, 'Unsaved Work');

    const fetched = await getLocalRecoveryRecord('doc_1');
    assert.equal(fetched.syncStatus, 'not_synced');

    await markLocalRecoverySynced('doc_1');
    assert.equal((await listRecoverableDocuments()).length, 0);
  } finally {
    setRecoveryStoreForTest(null);
  }
});

test('8, 11, 12, 13. Source wiring: duplicate save guard, dashboard error gating, admin unavailable metrics, and AuthContext outage resilience', () => {
  const editSrc = fs.readFileSync(
    new URL('../../src/pages/EditImagePage/EditImagePage.jsx', import.meta.url),
    'utf8'
  );
  const dashServiceSrc = fs.readFileSync(
    new URL('../../src/services/dashboardService.js', import.meta.url),
    'utf8'
  );
  const dashPageSrc = fs.readFileSync(
    new URL('../../src/pages/Dashboard/UserDashboardPage.jsx', import.meta.url),
    'utf8'
  );
  const adminOverviewSrc = fs.readFileSync(
    new URL('../../src/pages/Admin/AdminOverviewPage.jsx', import.meta.url),
    'utf8'
  );
  const adminAnalyticsSrc = fs.readFileSync(
    new URL('../../src/pages/Admin/AdminAnalyticsPage.jsx', import.meta.url),
    'utf8'
  );
  const authSrc = fs.readFileSync(
    new URL('../../src/auth/AuthContext.jsx', import.meta.url),
    'utf8'
  );

  // Duplicate save prevention & reconciliation
  assert.match(editSrc, /isSavingCloudRef\.current/);
  assert.match(editSrc, /Changes not synced to cloud/);
  assert.match(dashServiceSrc, /reconcileCloudSave/);
  assert.match(dashServiceSrc, /clientSaveId/);

  // Project list never shows empty state on API failure
  assert.match(dashPageSrc, /!projectsError && projects\.length === 0/);
  assert.match(dashPageSrc, /Connecting to cloud services\. Your projects will appear shortly\./);

  // Admin pages show unavailable state instead of fake zeros
  assert.match(adminOverviewSrc, /unavailable \? '—'/);
  assert.match(adminAnalyticsSrc, /unavailable\s*\?\s*'—'/);

  // AuthContext preserves Firebase session on transient backend unavailability
  assert.match(authSrc, /isTransientBackend/);
  assert.match(authSrc, /retryOnUnavailable:\s*false/);
});
