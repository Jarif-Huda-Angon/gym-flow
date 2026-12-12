import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceStreak,
  calculateMacroProgress,
  calculateMacroTotals,
  calculateMonthlyRevenue,
  canBookClass,
  computeAverageRating,
  getSubscriptionHealth,
} from './gymLogic';

test('calculateMacroTotals sums calories, protein, carbs, and fat accurately', () => {
  const totals = calculateMacroTotals([
    { calories: 520, proteinG: 42, carbsG: 48, fatG: 16 },
    { calories: 380, proteinG: 31, carbsG: 24, fatG: 14 },
  ]);
  assert.deepEqual(totals, { calories: 900, proteinG: 73, carbsG: 72, fatG: 30 });
});

test('calculateMacroProgress computes remaining macros and clamped percentages', () => {
  const progress = calculateMacroProgress(
    { calories: 1800, proteinG: 170, carbsG: 150, fatG: 50 },
    { targetCalories: 2400, targetProtein: 160, targetCarbs: 250, targetFat: 70 }
  );
  assert.equal(progress.remaining.calories, 600);
  assert.equal(progress.remaining.proteinG, 0);
  assert.equal(progress.percentages.calories, 75);
  assert.equal(progress.percentages.protein, 100);
});

test('getSubscriptionHealth flags expiring, expired, active, and paused subscriptions', () => {
  assert.deepEqual(getSubscriptionHealth('2026-12-15', 'active', '2026-12-11'), {
    status: 'expiring',
    daysRemaining: 4,
  });
  assert.deepEqual(getSubscriptionHealth('2026-12-09', 'active', '2026-12-11'), {
    status: 'expired',
    daysRemaining: -2,
  });
  assert.deepEqual(getSubscriptionHealth('2027-01-10', 'active', '2026-12-11'), {
    status: 'active',
    daysRemaining: 30,
  });
  assert.deepEqual(getSubscriptionHealth('2026-12-20', 'paused', '2026-12-11'), {
    status: 'paused',
    daysRemaining: 9,
  });
});

test('canBookClass enforces capacity and duplicate booking checks', () => {
  const cls = { id: 'cls_1', capacity: 12, bookedCount: 11 };
  assert.deepEqual(canBookClass(cls, [], 'mem_1'), { allowed: true });
  assert.equal(
    canBookClass(cls, [{ classId: 'cls_1', memberUid: 'mem_1', status: 'confirmed' }], 'mem_1').allowed,
    false
  );
  assert.equal(
    canBookClass({ id: 'cls_1', capacity: 12, bookedCount: 12 }, [], 'mem_2').allowed,
    false
  );
});

test('calculateAttendanceStreak counts consecutive days ending today or yesterday', () => {
  const streak = calculateAttendanceStreak(
    [
      { checkInDate: '2026-12-11' },
      { checkInDate: '2026-12-10' },
      { checkInDate: '2026-12-09' },
      { checkInDate: '2026-12-06' },
    ],
    '2026-12-11'
  );
  assert.equal(streak, 3);
});

test('calculateMonthlyRevenue and computeAverageRating aggregate accurately', () => {
  const rev = calculateMonthlyRevenue([
    { monthlyRate: 249, subscriptionStatus: 'active' },
    { monthlyRate: 129, subscriptionStatus: 'expiring' },
    { monthlyRate: 79, subscriptionStatus: 'paused' },
    { monthlyRate: 129, subscriptionStatus: 'expired' },
  ]);
  assert.equal(rev, 378);
  assert.equal(computeAverageRating([{ rating: 5 }, { rating: 4 }, { rating: 5 }]), 4.7);
});
