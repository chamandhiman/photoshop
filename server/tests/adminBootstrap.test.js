import test from 'node:test';
import assert from 'node:assert/strict';

import { bootstrapAdminFromEnv } from '../adminBootstrap.js';
import { sanitizeCustomClaims } from '../authMiddleware.js';
import { isRoleAtLeast, normalizeRole, ROLES } from '../../src/auth/roles.js';

test('bootstrapAdminFromEnv skips when no ADMIN_BOOTSTRAP_UID or ADMIN_BOOTSTRAP_EMAIL is set', async () => {
  const prevUid = process.env.ADMIN_BOOTSTRAP_UID;
  const prevEmail = process.env.ADMIN_BOOTSTRAP_EMAIL;
  delete process.env.ADMIN_BOOTSTRAP_UID;
  delete process.env.ADMIN_BOOTSTRAP_EMAIL;

  try {
    const res = await bootstrapAdminFromEnv({ uid: '', email: '' });
    assert.equal(res.status, 'skipped');
    assert.equal(res.reason, 'no-bootstrap-target-configured');
  } finally {
    if (prevUid !== undefined) process.env.ADMIN_BOOTSTRAP_UID = prevUid;
    if (prevEmail !== undefined) process.env.ADMIN_BOOTSTRAP_EMAIL = prevEmail;
  }
});

test('sanitizeCustomClaims strips reserved Firebase claims and preserves role', () => {
  const cleaned = sanitizeCustomClaims(
    { aud: 'x', iat: 123, exp: 456, sub: 'u1', firebase: {}, tier: 'legacy' },
    { role: 'admin', subscriptionStatus: 'active' }
  );
  assert.deepEqual(cleaned, {
    tier: 'legacy',
    role: 'admin',
    subscriptionStatus: 'active',
  });
});

test('Role helpers enforce admin vs normal user access accurately', () => {
  assert.equal(isRoleAtLeast(ROLES.USER, ROLES.ADMIN), false);
  assert.equal(isRoleAtLeast(ROLES.PREMIUM, ROLES.ADMIN), false);
  assert.equal(isRoleAtLeast(ROLES.ADMIN, ROLES.ADMIN), true);
  assert.equal(normalizeRole(undefined), ROLES.USER);
  assert.equal(normalizeRole(''), ROLES.USER);
  assert.equal(normalizeRole('admin'), ROLES.ADMIN);
});
