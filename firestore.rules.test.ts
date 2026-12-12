import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Security Rule Invariant Verification Suite (Dirty Dozen)
 * Mirrors the exact validation predicates enforced in firestore.rules
 */

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_RE.test(id);
}

function validateUserCreate(
  payload: Record<string, unknown>,
  auth: { uid: string; emailVerified: boolean; isAdmin: boolean }
): boolean {
  if (!auth.emailVerified) return false;
  const req = ['uid', 'displayName', 'role', 'createdAt', 'updatedAt'];
  const allowed = [...req, 'trainerId'];
  const keys = Object.keys(payload);
  if (!req.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.includes(k))) return false;
  if (!isValidId(payload.uid)) return false;
  if (!['owner', 'trainer', 'member'].includes(String(payload.role))) return false;
  return auth.isAdmin || (payload.uid === auth.uid && payload.role === 'member');
}

function validateMealLogCreate(
  payload: Record<string, unknown>,
  auth: { uid: string; emailVerified: boolean }
): boolean {
  if (!auth.emailVerified) return false;
  const req = [
    'id', 'memberUid', 'mealType', 'title', 'logDate',
    'calories', 'proteinG', 'carbsG', 'fatG', 'items',
    'source', 'createdAt', 'updatedAt',
  ];
  const allowed = [...req, 'trainerId', 'notes'];
  const keys = Object.keys(payload);
  if (!req.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowed.includes(k))) return false;
  if (!isValidId(payload.id) || !isValidId(payload.memberUid)) return false;
  if (payload.memberUid !== auth.uid) return false;
  if (!Array.isArray(payload.items) || payload.items.length > 20) return false;
  return true;
}

test('Dirty Dozen #1: non-admin cannot self-assign owner role', () => {
  const denied = validateUserCreate(
    { uid: 'u1', displayName: 'Alex', role: 'owner', createdAt: 1, updatedAt: 1 },
    { uid: 'u1', emailVerified: true, isAdmin: false }
  );
  assert.equal(denied, false);
});

test('Dirty Dozen #2: shadow field injection on mealLog is rejected', () => {
  const denied = validateMealLogCreate(
    {
      id: 'm1', memberUid: 'u1', mealType: 'Lunch', title: 'Bowl', logDate: '2026-12-11',
      calories: 550, proteinG: 42, carbsG: 50, fatG: 18, items: ['Salmon'],
      source: 'photo_scan', createdAt: 1, updatedAt: 1, isVerified: true,
    },
    { uid: 'u1', emailVerified: true }
  );
  assert.equal(denied, false);
});

test('Dirty Dozen #3: unverified email is rejected', () => {
  const denied = validateUserCreate(
    { uid: 'u1', displayName: 'Alex', role: 'member', createdAt: 1, updatedAt: 1 },
    { uid: 'u1', emailVerified: false, isAdmin: false }
  );
  assert.equal(denied, false);
});

test('Dirty Dozen #8 & #12: invalid ID or unbounded array is rejected', () => {
  assert.equal(isValidId('bad/id with spaces'), false);
  const deniedArray = validateMealLogCreate(
    {
      id: 'm1', memberUid: 'u1', mealType: 'Lunch', title: 'Bowl', logDate: '2026-12-11',
      calories: 550, proteinG: 42, carbsG: 50, fatG: 18,
      items: Array.from({ length: 21 }, (_, i) => `item_${i}`),
      source: 'photo_scan', createdAt: 1, updatedAt: 1,
    },
    { uid: 'u1', emailVerified: true }
  );
  assert.equal(deniedArray, false);
});
