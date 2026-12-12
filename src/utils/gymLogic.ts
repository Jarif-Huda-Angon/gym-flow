import type {
  AttendanceLog,
  ClassBooking,
  GymClass,
  GymReview,
  MealLog,
  MemberRecord,
  PlanName,
  SubscriptionStatus,
} from '../types/gym';

export interface MacroTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface MacroTargets {
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
}

export interface MacroProgress {
  totals: MacroTotals;
  remaining: MacroTotals;
  percentages: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export function getTodayIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPlanMonthlyRate(planName: PlanName): number {
  switch (planName) {
    case 'Essential':
      return 79;
    case 'Performance':
      return 129;
    case 'Elite Coaching':
      return 249;
  }
}

export function calculateMacroTotals(meals: Pick<MealLog, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>[]): MacroTotals {
  return meals.reduce<MacroTotals>(
    (acc, meal) => ({
      calories: acc.calories + Math.max(0, Math.round(meal.calories)),
      proteinG: acc.proteinG + Math.max(0, Math.round(meal.proteinG)),
      carbsG: acc.carbsG + Math.max(0, Math.round(meal.carbsG)),
      fatG: acc.fatG + Math.max(0, Math.round(meal.fatG)),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );
}

export function calculateMacroProgress(totals: MacroTotals, targets: MacroTargets): MacroProgress {
  const pct = (value: number, target: number) =>
    target <= 0 ? 0 : Math.min(100, Math.round((value / target) * 100));

  return {
    totals,
    remaining: {
      calories: Math.max(0, targets.targetCalories - totals.calories),
      proteinG: Math.max(0, targets.targetProtein - totals.proteinG),
      carbsG: Math.max(0, targets.targetCarbs - totals.carbsG),
      fatG: Math.max(0, targets.targetFat - totals.fatG),
    },
    percentages: {
      calories: pct(totals.calories, targets.targetCalories),
      protein: pct(totals.proteinG, targets.targetProtein),
      carbs: pct(totals.carbsG, targets.targetCarbs),
      fat: pct(totals.fatG, targets.targetFat),
    },
  };
}

export function getSubscriptionHealth(
  endDateIso: string,
  currentStatus: SubscriptionStatus,
  todayIso: string
): { status: SubscriptionStatus; daysRemaining: number } {
  const endMs = Date.parse(`${endDateIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const diffDays = Number.isFinite(endMs) && Number.isFinite(todayMs)
    ? Math.round((endMs - todayMs) / (1000 * 60 * 60 * 24))
    : 0;

  if (currentStatus === 'paused') {
    return { status: 'paused', daysRemaining: Math.max(0, diffDays) };
  }
  if (diffDays < 0) {
    return { status: 'expired', daysRemaining: diffDays };
  }
  if (diffDays <= 7) {
    return { status: 'expiring', daysRemaining: diffDays };
  }
  return { status: 'active', daysRemaining: diffDays };
}

export function calculateMonthlyRevenue(members: Pick<MemberRecord, 'monthlyRate' | 'subscriptionStatus'>[]): number {
  return members.reduce((sum, m) => {
    if (m.subscriptionStatus === 'active' || m.subscriptionStatus === 'expiring') {
      return sum + m.monthlyRate;
    }
    return sum;
  }, 0);
}

export function canBookClass(
  gymClass: Pick<GymClass, 'id' | 'capacity' | 'bookedCount'>,
  bookings: Pick<ClassBooking, 'classId' | 'memberUid' | 'status'>[],
  memberUid: string
): { allowed: boolean; reason?: string } {
  const alreadyBooked = bookings.some(
    (b) => b.classId === gymClass.id && b.memberUid === memberUid && b.status === 'confirmed'
  );
  if (alreadyBooked) {
    return { allowed: false, reason: 'Already booked for this session.' };
  }
  if (gymClass.bookedCount >= gymClass.capacity) {
    return { allowed: false, reason: 'Class is currently at full capacity.' };
  }
  return { allowed: true };
}

export function calculateAttendanceStreak(logs: Pick<AttendanceLog, 'checkInDate'>[], todayIso: string): number {
  const uniqueDates = Array.from(new Set(logs.map((l) => l.checkInDate))).sort((a, b) => b.localeCompare(a));
  if (uniqueDates.length === 0) return 0;

  let streak = 0;
  let cursorMs = Date.parse(`${todayIso}T00:00:00Z`);
  const firstMs = Date.parse(`${uniqueDates[0]}T00:00:00Z`);
  const gapFromToday = Math.round((cursorMs - firstMs) / (1000 * 60 * 60 * 24));
  if (gapFromToday > 1) return 0;
  cursorMs = firstMs;

  for (const dateStr of uniqueDates) {
    const ms = Date.parse(`${dateStr}T00:00:00Z`);
    if (ms === cursorMs) {
      streak += 1;
      cursorMs -= 1000 * 60 * 60 * 24;
    } else if (ms < cursorMs) {
      break;
    }
  }
  return streak;
}

export function computeAverageRating(reviews: Pick<GymReview, 'rating'>[]): number {
  if (reviews.length === 0) return 0;
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return Math.round((total / reviews.length) * 10) / 10;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}
