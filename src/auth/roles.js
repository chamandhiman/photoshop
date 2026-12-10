/**
 * Role and Permission definitions for Photoshop Studio.
 * Authoritative roles are enforced server-side via Firebase Admin custom claims
 * and Firestore security rules. Client code uses these helpers for UI gating only.
 */

export const ROLES = Object.freeze({
  GUEST: 'guest',
  USER: 'user',
  PREMIUM: 'premium',
  ADMIN: 'admin',
});

export const VALID_ASSIGNABLE_ROLES = Object.freeze([
  ROLES.USER,
  ROLES.PREMIUM,
  ROLES.ADMIN,
]);

export const SUBSCRIPTION_STATUS = Object.freeze({
  FREE: 'free',
  ACTIVE: 'active',
  PAST_DUE: 'past_due',
  CANCELED: 'canceled',
});

const ROLE_WEIGHT = Object.freeze({
  [ROLES.GUEST]: 0,
  [ROLES.USER]: 1,
  [ROLES.PREMIUM]: 2,
  [ROLES.ADMIN]: 3,
});

export function normalizeRole(role) {
  if (typeof role === 'string' && Object.prototype.hasOwnProperty.call(ROLE_WEIGHT, role)) {
    return role;
  }
  return ROLES.USER;
}

export function isRoleAtLeast(currentRole, requiredRole) {
  const currentWeight = ROLE_WEIGHT[normalizeRole(currentRole)] ?? 0;
  const requiredWeight = ROLE_WEIGHT[normalizeRole(requiredRole)] ?? 0;
  return currentWeight >= requiredWeight;
}

export function canAccessEditor() {
  return true;
}

export function canSaveProjects(role) {
  return isRoleAtLeast(role, ROLES.USER);
}

export function canAccessPremium(role) {
  return role === ROLES.PREMIUM || role === ROLES.ADMIN;
}

export function canAccessAdmin(role) {
  return role === ROLES.ADMIN;
}
