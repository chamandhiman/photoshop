import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import express from 'express';
import { BUILTIN_TEMPLATE_IDS } from '../utils/builtinTemplateIds.js';

const mockTemplates = new Map([
  ['custom-1', { name: 'Custom Promo', source: 'firestore', status: 'published' }],
]);
const mockDeletedBuiltins = new Map();

function makeDocSnapshot(id, map) {
  const data = map.get(id);
  return {
    exists: Boolean(data),
    id,
    data: () => data,
  };
}

const mockDb = {
  collection(name) {
    if (name === 'templates') {
      return {
        orderBy() {
          return this;
        },
        limit() {
          return this;
        },
        async get() {
          return {
            docs: [...mockTemplates.entries()].map(([id, data]) => ({
              id,
              data: () => data,
            })),
          };
        },
        doc(id) {
          return {
            id,
            async get() {
              return makeDocSnapshot(id, mockTemplates);
            },
            async delete() {
              mockTemplates.delete(id);
            },
          };
        },
      };
    }
    if (name === 'deleted_builtin_templates') {
      return {
        async get() {
          return {
            docs: [...mockDeletedBuiltins.entries()].map(([id, data]) => ({
              id,
              data: () => data,
            })),
          };
        },
        doc(id) {
          return {
            id,
            async get() {
              return makeDocSnapshot(id, mockDeletedBuiltins);
            },
            async set(payload) {
              mockDeletedBuiltins.set(id, payload);
            },
          };
        },
      };
    }
    throw new Error(`Unexpected collection: ${name}`);
  },
};

globalThis.__mockAdminDb = mockDb;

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
          export function requireAuth(req, res, next) {
            const auth = req.headers.authorization || '';
            if (!auth.startsWith('Bearer ')) {
              return res.status(401).json({ error: 'Authentication required.' });
            }
            const token = auth.slice(7);
            if (token === 'admin-token') {
              req.user = { uid: 'admin-1', email: 'admin@test.local', role: 'admin' };
              return next();
            }
            if (token === 'user-token') {
              req.user = { uid: 'user-1', email: 'user@test.local', role: 'user' };
              return next();
            }
            return res.status(401).json({ error: 'Invalid token.' });
          }
          export function requireAdmin(req, res, next) {
            if (req.user?.role !== 'admin') {
              return res.status(403).json({ error: 'Admin access required.' });
            }
            return next();
          }
        `,
        shortCircuit: true,
      };
    }
    if (url === 'mock://firebase-admin') {
      return {
        format: 'module',
        source: `export function getAdminDb() { return globalThis.__mockAdminDb; }`,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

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

test('Admin can delete both built-in and custom templates; non-admins and invalid IDs are rejected', async () => {
  const { createAdminRouter } = await import('../routes/adminRoutes.js');
  const app = express();
  app.use(express.json());
  app.use('/api/admin', createAdminRouter());

  const [firstBuiltinId, secondBuiltinId] = [...BUILTIN_TEMPLATE_IDS];
  assert.ok(firstBuiltinId && secondBuiltinId);
  assert.equal(BUILTIN_TEMPLATE_IDS.size, 92);

  await withServer(app, async (baseUrl) => {
    // 1. Unauthenticated -> 401
    const unauth = await fetch(`${baseUrl}/api/admin/templates/${firstBuiltinId}`, { method: 'DELETE' });
    assert.equal(unauth.status, 401);

    // 2. Non-admin -> 403
    const nonAdmin = await fetch(`${baseUrl}/api/admin/templates/${firstBuiltinId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer user-token' },
    });
    assert.equal(nonAdmin.status, 403);
    assert.equal(mockDeletedBuiltins.has(firstBuiltinId), false);

    // 3. Invalid / fake ID cannot bypass validation -> 404
    const fakeRes = await fetch(`${baseUrl}/api/admin/templates/fake-not-builtin`, {
      method: 'DELETE',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ source: 'builtin' }),
    });
    assert.equal(fakeRes.status, 404);
    assert.equal(mockDeletedBuiltins.has('fake-not-builtin'), false);

    // 4. Admin deletes built-in template -> 200, recorded in deleted_builtin_templates, others unaffected
    const builtinDelRes = await fetch(`${baseUrl}/api/admin/templates/${firstBuiltinId}`, {
      method: 'DELETE',
      headers: {
        Authorization: 'Bearer admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ source: 'builtin', name: 'First Builtin', category: 'Logo' }),
    });
    assert.equal(builtinDelRes.status, 200);
    assert.deepEqual(await builtinDelRes.json(), {
      ok: true,
      id: firstBuiltinId,
      source: 'builtin',
    });
    assert.equal(mockDeletedBuiltins.has(firstBuiltinId), true);
    assert.equal(mockDeletedBuiltins.has(secondBuiltinId), false);

    // 5. Admin deletes custom template -> 200 and deleted from templates collection
    const customDelRes = await fetch(`${baseUrl}/api/admin/templates/custom-1`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(customDelRes.status, 200);
    assert.deepEqual(await customDelRes.json(), {
      ok: true,
      id: 'custom-1',
      source: 'firestore',
    });
    assert.equal(mockTemplates.has('custom-1'), false);

    // 6. GET /api/admin/templates returns deletedBuiltinIds so deleted built-in stays hidden across refresh
    const listRes = await fetch(`${baseUrl}/api/admin/templates`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.deepEqual(listJson.deletedBuiltinIds, [firstBuiltinId]);
    assert.equal(listJson.templates.length, 0);
  });
});

test('AdminTemplatesPage, UserDashboardPage, WelcomeScreen, TemplatesModal, and firestore.rules handle persistent built-in deletion', () => {
  const adminPageSrc = fs.readFileSync(
    new URL('../../src/pages/Admin/AdminTemplatesPage.jsx', import.meta.url),
    'utf8'
  );
  const dashboardSrc = fs.readFileSync(
    new URL('../../src/pages/Dashboard/UserDashboardPage.jsx', import.meta.url),
    'utf8'
  );
  const modalSrc = fs.readFileSync(
    new URL('../../src/pages/EditImagePage/components/WelcomeScreen/TemplatesModal.jsx', import.meta.url),
    'utf8'
  );
  const welcomeSrc = fs.readFileSync(
    new URL('../../src/pages/EditImagePage/components/WelcomeScreen/WelcomeScreen.jsx', import.meta.url),
    'utf8'
  );
  const rulesSrc = fs.readFileSync(
    new URL('../../firestore.rules', import.meta.url),
    'utf8'
  );

  // AdminTemplatesPage shows Delete for all templates, Built-in/Custom badge, and no window.confirm
  assert.equal(adminPageSrc.includes('window.confirm'), false);
  assert.ok(adminPageSrc.includes('data-testid="delete-template-modal"'));
  assert.ok(adminPageSrc.includes('data-testid="delete-template-source-badge"'));
  assert.ok(adminPageSrc.includes('!deletedSet.has(t.id)'));

  // User-facing galleries filter out deleted built-in templates
  assert.ok(dashboardSrc.includes('listDeletedBuiltinTemplateIds'));
  assert.ok(dashboardSrc.includes('!deletedBuiltinIds.has(t.id)'));
  assert.ok(modalSrc.includes('listDeletedBuiltinTemplateIds'));
  assert.ok(modalSrc.includes('!deletedBuiltinIds.has(t.id)'));
  assert.ok(welcomeSrc.includes('listDeletedBuiltinTemplateIds'));
  assert.ok(welcomeSrc.includes('!deletedBuiltinIds.has(t.id)'));

  // Firestore rules protect deleted_builtin_templates writes to admin only
  assert.ok(rulesSrc.includes('match /deleted_builtin_templates/{templateId}'));
  assert.ok(rulesSrc.includes('allow write: if isAdmin();'));
});
