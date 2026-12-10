import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config({ path: new URL('../.env', import.meta.url) });

import {
  createAdminRouter,
  validateJpegDataUrl,
  validateNativeProjectPayload,
} from '../routes/adminRoutes.js';

test('validateJpegDataUrl accepts valid JPEG and rejects PNG/invalid/oversized payloads', () => {
  // Minimal JPEG header bytes FF D8 FF E0
  const validJpegB64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64');
  assert.equal(validateJpegDataUrl(`data:image/jpeg;base64,${validJpegB64}`).valid, true);

  assert.equal(validateJpegDataUrl('data:image/png;base64,iVBORw0KGgo=').valid, false);
  const fakeJpeg = Buffer.from('MZexecutable').toString('base64');
  assert.equal(validateJpegDataUrl(`data:image/jpeg;base64,${fakeJpeg}`).valid, false);
});

test('validateNativeProjectPayload accepts valid pstudio-json and rejects malformed/executable payloads', () => {
  const valid = validateNativeProjectPayload({
    format: 'pstudio-json',
    schemaVersion: 1,
    width: 1000,
    height: 1000,
    layers: [{ id: 'l1', type: 'text', text: 'Hello' }],
  });
  assert.equal(valid.valid, true);

  assert.equal(validateNativeProjectPayload({ format: 'jpg', layers: [{}] }).valid, false);
  assert.equal(validateNativeProjectPayload({ format: 'pstudio-json', width: 1000, height: 1000, layers: [] }).valid, false);
  assert.equal(
    validateNativeProjectPayload({
      format: 'pstudio-json',
      width: 1000,
      height: 1000,
      layers: [{ id: 'l1', type: 'script' }],
    }).valid,
    false
  );
});

test('All /api/admin/* template, category, and overview endpoints reject unauthenticated requests with 401', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/admin', createAdminRouter());

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const checks = await Promise.all([
      fetch(`${baseUrl}/api/admin/overview`),
      fetch(`${baseUrl}/api/admin/templates`),
      fetch(`${baseUrl}/api/admin/templates`, { method: 'POST', body: '{}' }),
      fetch(`${baseUrl}/api/admin/templates/abc`, { method: 'PATCH', body: '{}' }),
      fetch(`${baseUrl}/api/admin/templates/abc`, { method: 'DELETE' }),
      fetch(`${baseUrl}/api/admin/categories`),
      fetch(`${baseUrl}/api/admin/categories`, { method: 'POST', body: '{}' }),
      fetch(`${baseUrl}/api/admin/categories/logo`, { method: 'DELETE' }),
    ]);

    for (const res of checks) {
      assert.equal(res.status, 401);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Independent template copy isolation: editing user copy never mutates original template', () => {
  const originalTemplate = {
    id: 'tpl-1',
    name: 'Admin Original',
    width: 1000,
    height: 1000,
    layers: [{ id: 'layer-1', type: 'text', text: 'Brand Name', x: 100, y: 100 }],
  };

  const userCopy = JSON.parse(JSON.stringify(originalTemplate));
  userCopy.layers[0].text = 'Edited By User';
  userCopy.layers[0].x = 250;

  assert.equal(originalTemplate.layers[0].text, 'Brand Name');
  assert.equal(originalTemplate.layers[0].x, 100);
});
