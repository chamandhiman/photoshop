import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import express from 'express';
import {
  MAX_FIRESTORE_TEMPLATE_BYTES,
  estimateTemplateDocumentBytes,
  optimizeTemplatePayloadForFirestore,
} from '../../src/utils/templatePayloadOptimizer.js';

const savedTemplates = new Map();

const mockDb = {
  collection(name) {
    assert.equal(name, 'templates');
    return {
      doc() {
        const id = `tpl-${savedTemplates.size + 1}`;
        return {
          id,
          async set(payload) {
            savedTemplates.set(id, payload);
          },
        };
      },
    };
  },
};

globalThis.__mockUploadDb = mockDb;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '../authMiddleware.js') {
      return { url: 'mock://auth-middleware', shortCircuit: true };
    }
    if (specifier === '../firebaseAdmin.js') {
      return { url: 'mock://firebase-admin', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://auth-middleware') {
      return {
        format: 'module',
        source: `
          export function requireAuth(req, _res, next) {
            req.user = { uid: 'admin-1', email: 'admin@test.local', role: 'admin' };
            return next();
          }
          export function requireAdmin(_req, _res, next) {
            return next();
          }
        `,
        shortCircuit: true,
      };
    }
    if (url === 'mock://firebase-admin') {
      return {
        format: 'module',
        source: `export function getAdminDb() { return globalThis.__mockUploadDb; }`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

// Minimal valid 4-byte JPEG SOI data URL
const VALID_JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString('base64')}`;

async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('POST /api/admin/templates accepts small templates and rejects >850KB payloads with structured 413', async () => {
  const { createAdminRouter } = await import('../routes/adminRoutes.js');
  const app = express();
  app.use('/api/admin/templates', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '2mb' }));
  app.use('/api/admin', createAdminRouter());

  await withServer(app, async (baseUrl) => {
    // 1. Small upload succeeds (201)
    const smallRes = await fetch(`${baseUrl}/api/admin/templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Small Template',
        category: 'Logo',
        width: 1000,
        height: 1000,
        status: 'draft',
        thumbnailDataUrl: VALID_JPEG_DATA_URL,
        projectData: {
          format: 'pstudio-json',
          schemaVersion: 1,
          width: 1000,
          height: 1000,
          layers: [{ id: 'txt-1', type: 'text', text: 'Hello' }],
        },
      }),
    });
    assert.equal(smallRes.status, 201);
    const smallJson = await smallRes.json();
    assert.equal(smallJson.template.name, 'Small Template');
    assert.equal(savedTemplates.size, 1);

    // 2. Oversized image-heavy upload (> 850 KB, e.g. 950 KB) returns structured 413
    const largeImage = `data:image/png;base64,${'A'.repeat(950 * 1024)}`;
    const largeRes = await fetch(`${baseUrl}/api/admin/templates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Huge Template',
        category: 'Banner',
        width: 1200,
        height: 600,
        status: 'published',
        thumbnailDataUrl: VALID_JPEG_DATA_URL,
        projectData: {
          format: 'pstudio-json',
          schemaVersion: 1,
          width: 1200,
          height: 600,
          layers: [{ id: 'img-1', type: 'image', dataUrl: largeImage }],
        },
      }),
    });
    assert.equal(largeRes.status, 413);
    const largeJson = await largeRes.json();
    assert.equal(largeJson.code, 'TEMPLATE_TOO_LARGE_FOR_FIRESTORE');
    assert.ok(largeJson.actualBytes > MAX_FIRESTORE_TEMPLATE_BYTES);
    assert.equal(largeJson.maxBytes, MAX_FIRESTORE_TEMPLATE_BYTES);
    assert.equal(savedTemplates.size, 1);
  });
});

test('templatePayloadOptimizer measures payload size accurately and preserves all layers/masks', async () => {
  const smallProject = {
    format: 'pstudio-json',
    schemaVersion: 1,
    width: 800,
    height: 600,
    layers: [
      { id: 'txt-1', type: 'text', text: 'Title' },
      { id: 'img-1', type: 'image', dataUrl: 'data:image/png;base64,AAAA', mask: { enabled: true, dataUrl: 'data:image/png;base64,BBBB' } },
    ],
  };

  const smallBytes = estimateTemplateDocumentBytes({
    name: 'Test',
    thumbnailDataUrl: VALID_JPEG_DATA_URL,
    projectData: smallProject,
  });
  assert.ok(smallBytes > 0 && smallBytes < MAX_FIRESTORE_TEMPLATE_BYTES);

  const smallOpt = await optimizeTemplatePayloadForFirestore({
    projectData: smallProject,
    thumbnailDataUrl: VALID_JPEG_DATA_URL,
    meta: { name: 'Test' },
  });
  assert.equal(smallOpt.optimized, false);
  assert.equal(smallOpt.fitsFirestore, true);
  assert.equal(smallOpt.projectData.layers.length, 2);

  // Image-heavy project in non-DOM Node environment preserves all layers & flags fitsFirestore: false
  const heavyProject = {
    format: 'pstudio-json',
    schemaVersion: 1,
    width: 1200,
    height: 1200,
    layers: [
      { id: 'txt-1', type: 'text', text: 'Keep Me' },
      { id: 'img-1', type: 'image', dataUrl: `data:image/png;base64,${'A'.repeat(920 * 1024)}` },
    ],
  };
  const heavyOpt = await optimizeTemplatePayloadForFirestore({
    projectData: heavyProject,
    thumbnailDataUrl: VALID_JPEG_DATA_URL,
    meta: { name: 'Heavy' },
  });
  assert.equal(heavyOpt.fitsFirestore, false);
  assert.ok(heavyOpt.finalBytes > MAX_FIRESTORE_TEMPLATE_BYTES);
  assert.equal(heavyOpt.projectData.layers.length, 2);
  assert.equal(heavyOpt.projectData.layers[0].text, 'Keep Me');
});

test('server/index.js scopes 10mb body limit to /api/admin/templates while keeping 2mb default', () => {
  const indexSrc = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.ok(indexSrc.includes("app.use('/api/admin/templates', express.json({ limit: '10mb' }))"));
  assert.ok(indexSrc.includes("app.use(express.json({ limit: '2mb' }))"));
});
