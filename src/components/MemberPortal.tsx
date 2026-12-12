import React, { useState } from 'react';
import { Calendar, Check, CheckCircle2, QrCode, Star } from 'lucide-react';
import type {
  ClassCategory,
  CrmStoreState,
  GymReview,
  MealLog,
  ReviewTargetType,
  WorkoutEntry,
} from '../types/gym';
import {
  calculateAttendanceStreak,
  calculateMacroProgress,
  calculateMacroTotals,
  canBookClass,
  getSubscriptionHealth,
  getTodayIso,
} from '../utils/gymLogic';
import { ImageWithFallback } from './ImageWithFallback';
import { MealPhotoScanner } from './MealPhotoScanner';

export type MemberTab = 'hub' | 'workouts' | 'classes' | 'attendance' | 'nutrition' | 'reviews';

interface MemberPortalProps {
  activeTab: MemberTab;
  onChangeTab: (tab: MemberTab) => void;
  state: CrmStoreState;
  activeMemberId: string;
  onSelectMember: (id: string) => void;
  onBookClass: (classId: string, memberUid: string, memberName: string) => Promise<void>;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onToggleExercise: (workoutId: string, exerciseId: string) => Promise<void>;
  onSaveWorkout: (workout: Omit<WorkoutEntry, 'id'>) => Promise<void>;
  onSelfCheckIn: (memberUid: string) => Promise<void>;
  onLogMeal: (meal: Omit<MealLog, 'id'>) => Promise<void>;
  onDeleteMeal: (mealId: string) => Promise<void>;
  onSubmitReview: (review: Omit<GymReview, 'id' | 'createdAtIso'>) => Promise<void>;
}

export function MemberPortal({
  activeTab,
  onChangeTab,
  state,
  activeMemberId,
  onSelectMember,
  onBookClass,
  onCancelBooking,
  onToggleExercise,
  onSaveWorkout,
  onSelfCheckIn,
  onLogMeal,
  onDeleteMeal,
  onSubmitReview,
}: MemberPortalProps) {
  const today = getTodayIso();
  const member = state.members.find((m) => m.id === activeMemberId) || state.members[0];
  const [classCategoryFilter, setClassCategoryFilter] = useState<'All' | ClassCategory>('All');

  // Quick custom workout log state
  const [customWorkoutTitle, setCustomWorkoutTitle] = useState('');
  const [customExerciseName, setCustomExerciseName] = useState('');
  const [customSets, setCustomSets] = useState('3');
  const [customReps, setCustomReps] = useState('10');
  const [customWeight, setCustomWeight] = useState('40');

  // Review form state
  const [reviewTargetType, setReviewTargetType] = useState<ReviewTargetType>('Trainer');
  const [reviewTargetName, setReviewTargetName] = useState(
    state.trainers[0]?.name || 'Marcus Vance'
  );
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');

  if (!member) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
        No member profile available. Add a member in the Owner Console first.
      </div>
    );
  }

  const subHealth = getSubscriptionHealth(
    member.subscriptionEndDate,
    member.subscriptionStatus,
    today
  );
  const myAttendance = state.attendance.filter((a) => a.memberUid === member.uid);
  const streak = calculateAttendanceStreak(myAttendance, today);
  const myWorkouts = state.workouts.filter((w) => w.memberUid === member.uid);
  const myBookings = state.bookings.filter(
    (b) => b.memberUid === member.uid && b.status === 'confirmed'
  );
  const todaysMeals = state.mealLogs.filter(
    (m) => m.memberUid === member.uid && m.logDate === today
  );
  const macroTotals = calculateMacroTotals(todaysMeals);
  const macroProgress = calculateMacroProgress(macroTotals, {
    targetCalories: member.targetCalories,
    targetProtein: member.targetProtein,
    targetCarbs: member.targetCarbs,
    targetFat: member.targetFat,
  });

  const handleLogCustomWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customWorkoutTitle.trim() || !customExerciseName.trim()) return;
    await onSaveWorkout({
      memberUid: member.uid,
      trainerId: member.assignedTrainerId,
      title: customWorkoutTitle.trim(),
      splitDay: 'Member Self-Logged',
      scheduledDate: today,
      status: 'completed',
      exercises: [
        {
          id: `ex_self_${Date.now()}`,
          name: customExerciseName.trim(),
          sets: Math.max(1, Number(customSets) || 3),
          reps: customReps.trim() || '10',
          weightKg: Math.max(0, Number(customWeight) || 0),
          completed: true,
        },
      ],
    });
    setCustomWorkoutTitle('');
    setCustomExerciseName('');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewComment.trim().length < 5) return;
    await onSubmitReview({
      authorUid: member.uid,
      authorName: member.fullName,
      targetType: reviewTargetType,
      targetName: reviewTargetName.trim() || 'IronLedger Main Studio',
      rating: reviewRating,
      comment: reviewComment.trim(),
    });
    setReviewComment('');
  };

  return (
    <div className="space-y-8">
      {/* Member Identity & Subscription Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">Member Training & Nutrition Hub</p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
            {member.fullName} · {member.planName} Plan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Coach: {member.assignedTrainerName} · Renewal: {member.subscriptionEndDate} ·{' '}
            <span
              className={
                subHealth.status === 'expiring'
                  ? 'text-amber-700 font-medium'
                  : subHealth.status === 'paused'
                    ? 'text-slate-600 font-medium'
                    : 'text-emerald-700 font-medium'
              }
            >
              {subHealth.status === 'expiring'
                ? `Expiring in ${Math.max(0, subHealth.daysRemaining)} days`
                : `${subHealth.status.charAt(0).toUpperCase() + subHealth.status.slice(1)} (${Math.max(0, subHealth.daysRemaining)}d left)`}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="active-member-select" className="text-xs font-medium text-slate-600">
            Member Profile
          </label>
          <select
            id="active-member-select"
            value={member.id}
            onChange={(e) => onSelectMember(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {state.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </select>
        </div>
      </section>

      {activeTab === 'hub' && (
        <>
          {/* 4-Column Member KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Subscription Status</p>
              <p className="text-xl font-semibold text-slate-900 mt-2 capitalize">
                {subHealth.status}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                ${member.monthlyRate}/mo · {Math.max(0, subHealth.daysRemaining)} days remaining
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Attendance Streak</p>
              <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {streak} {streak === 1 ? 'day' : 'days'}
              </p>
              <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                {member.attendanceCount} total studio visits
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Today&apos;s Calories</p>
              <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {macroProgress.totals.calories} / {member.targetCalories}
              </p>
              <p className="text-xs font-mono tabular-nums text-emerald-700 mt-1">
                {macroProgress.totals.proteinG}g / {member.targetProtein}g protein
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Upcoming Bookings</p>
              <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {myBookings.length}
              </p>
              <p className="text-xs text-slate-500 mt-1 truncate">
                {myBookings[0]?.classTitle || 'No class booked yet'}
              </p>
            </div>
          </section>

          {/* Hub Split: Workout + Photo Meal Scanner Callout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Today&apos;s Assigned Workout</h2>
                <button
                  type="button"
                  onClick={() => onChangeTab('workouts')}
                  className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
                >
                  Open Workout Tracker
                </button>
              </div>
              {myWorkouts[0] ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{myWorkouts[0].title}</p>
                    <p className="text-xs text-slate-500">
                      {myWorkouts[0].splitDay} · {myWorkouts[0].scheduledDate}
                    </p>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {myWorkouts[0].exercises.map((ex) => (
                      <div key={ex.id} className="py-2.5 flex items-center justify-between gap-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ex.completed}
                            onChange={() => onToggleExercise(myWorkouts[0].id, ex.id)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                          />
                          <span
                            className={`text-sm ${
                              ex.completed ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {ex.name}
                          </span>
                        </label>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {ex.sets}×{ex.reps} @ {ex.weightKg}kg
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-4">
                  No workout assigned yet. Head to Workouts to log a training session.
                </p>
              )}
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <ImageWithFallback
                src="/src/assets/images/meal_macro_bowl_1797047851068.jpg"
                alt="High-protein meal macro bowl"
                className="w-full h-40 object-cover"
                fallbackLabel="Meal Macro Scanner"
              />
              <div className="p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Photo Meal & Diet Planner
                </h2>
                <p className="text-sm text-slate-600">
                  Snap a picture of any meal or printed meal plan to extract items and track daily macros automatically.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeTab('nutrition')}
                  className="w-full px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  Open Meal Photo Scanner
                </button>
              </div>
            </section>
          </div>
        </>
      )}

      {activeTab === 'workouts' && (
        <div className="space-y-6">
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Workout Programs & Tracking</h2>
            {myWorkouts.map((wrk) => {
              const done = wrk.exercises.filter((e) => e.completed).length;
              return (
                <article key={wrk.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{wrk.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {wrk.splitDay} · {wrk.scheduledDate}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
                      {done} / {wrk.exercises.length} exercises completed
                    </span>
                  </div>

                  {wrk.notes && <p className="text-xs text-slate-600">{wrk.notes}</p>}

                  <div className="divide-y divide-slate-100">
                    {wrk.exercises.map((ex) => (
                      <div key={ex.id} className="py-2.5 flex items-center justify-between gap-4">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ex.completed}
                            onChange={() => onToggleExercise(wrk.id, ex.id)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                          />
                          <span
                            className={`text-sm font-medium ${
                              ex.completed ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {ex.name}
                          </span>
                        </label>
                        <span className="text-xs font-mono tabular-nums text-slate-600">
                          {ex.sets} sets × {ex.reps} · {ex.weightKg} kg
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">Log Extra Training Session</h3>
            <form onSubmit={handleLogCustomWorkout} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <label className="sm:col-span-2 block">
                <span className="text-xs font-medium text-slate-700">Session Name</span>
                <input
                  type="text"
                  required
                  value={customWorkoutTitle}
                  onChange={(e) => setCustomWorkoutTitle(e.target.value)}
                  placeholder="e.g. Zone 2 Erg + Core"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="sm:col-span-1 block">
                <span className="text-xs font-medium text-slate-700">Primary Exercise</span>
                <input
                  type="text"
                  required
                  value={customExerciseName}
                  onChange={(e) => setCustomExerciseName(e.target.value)}
                  placeholder="Deadlift"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Sets</span>
                  <input
                    type="number"
                    min={1}
                    value={customSets}
                    onChange={(e) => setCustomSets(e.target.value)}
                    className="mt-1 w-full px-2 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Reps</span>
                  <input
                    type="text"
                    value={customReps}
                    onChange={(e) => setCustomReps(e.target.value)}
                    className="mt-1 w-full px-2 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">kg</span>
                  <input
                    type="number"
                    min={0}
                    value={customWeight}
                    onChange={(e) => setCustomWeight(e.target.value)}
                    className="mt-1 w-full px-2 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                Log Workout
              </button>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-slate-900">Book Studio Classes</h2>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['All', 'Strength', 'Conditioning', 'Mobility', 'Olympic Lifting'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setClassCategoryFilter(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                        classCategoryFilter === cat
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {state.classes
                .filter((c) => classCategoryFilter === 'All' || c.category === classCategoryFilter)
                .map((cls) => {
                  const eligibility = canBookClass(cls, state.bookings, member.uid);
                  const imgSrc =
                    cls.category === 'Mobility'
                      ? '/src/assets/images/class_mobility_flow_1797047849597.jpg'
                      : '/src/assets/images/class_strength_conditioning_1797047850688.jpg';

                  return (
                    <article
                      key={cls.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <ImageWithFallback
                        src={imgSrc}
                        alt={cls.title}
                        className="w-full h-44 object-cover"
                        fallbackLabel={cls.category}
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <p className="text-xs text-slate-500">
                            {cls.category} · {cls.studioRoom}
                          </p>
                          <h3 className="text-base font-semibold text-slate-900 mt-1">{cls.title}</h3>
                          <p className="text-sm text-slate-600 mt-1">
                            Coach {cls.trainerName} · {cls.scheduleDay} at {cls.startTime} ({cls.durationMin}m)
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                          <span className="text-xs font-mono tabular-nums text-slate-700">
                            {cls.bookedCount}/{cls.capacity} booked
                          </span>
                          <button
                            type="button"
                            disabled={!eligibility.allowed}
                            onClick={() => onBookClass(cls.id, member.uid, member.fullName)}
                            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                              eligibility.allowed
                                ? 'bg-slate-900 text-white hover:bg-slate-800'
                                : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {eligibility.allowed ? 'Book Class' : eligibility.reason?.includes('Already') ? 'Booked' : 'Full'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">My Confirmed Reservations</h3>
            {myBookings.length === 0 ? (
              <p className="text-sm text-slate-500">You have no upcoming class reservations.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myBookings.map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Calendar className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{b.classTitle}</p>
                        <p className="text-xs text-slate-500 font-mono">{b.sessionDate} · Confirmed</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCancelBooking(b.id)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                    >
                      Cancel Booking
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Digital Check-In Pass</h2>
            <p className="text-sm text-slate-600">
              Scan at the front desk kiosk or tap below for instant studio check-in.
            </p>
            <div
              data-testid="member-qr-pass"
              className="p-6 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center gap-3"
            >
              <QrCode className="w-24 h-24 text-slate-900" aria-hidden="true" />
              <p className="text-xs font-mono text-slate-600">PASS ID: {member.uid.toUpperCase()}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelfCheckIn(member.uid)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Check In Now (QR Pass)
            </button>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">My Attendance History</h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {myAttendance.length} logged visits
              </span>
            </div>
            {myAttendance.length === 0 ? (
              <p className="text-sm text-slate-500">No check-ins recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 px-3">Time</th>
                      <th className="py-2 pl-3">Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {myAttendance.map((att) => (
                      <tr key={att.id}>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-900">
                          {att.checkInDate}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                          {att.checkInTime}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-700">{att.method}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'nutrition' && (
        <MealPhotoScanner
          member={member}
          mealLogs={state.mealLogs}
          onLogMeal={onLogMeal}
          onDeleteMeal={onDeleteMeal}
        />
      )}

      {activeTab === 'reviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Write a Review</h2>
            <p className="text-sm text-slate-500">
              Share feedback on coaching, classes, or gym facilities.
            </p>
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Category</span>
                <select
                  value={reviewTargetType}
                  onChange={(e) => {
                    const nextType = e.target.value as ReviewTargetType;
                    setReviewTargetType(nextType);
                    if (nextType === 'Trainer') setReviewTargetName(state.trainers[0]?.name || 'Marcus Vance');
                    if (nextType === 'Class') setReviewTargetName(state.classes[0]?.title || 'Barbell Foundations');
                    if (nextType === 'Gym') setReviewTargetName('IronLedger Main Studio');
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Trainer">Trainer</option>
                  <option value="Class">Class</option>
                  <option value="Gym">Gym</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Target</span>
                <input
                  type="text"
                  required
                  value={reviewTargetName}
                  onChange={(e) => setReviewTargetName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>

              <div>
                <span className="text-xs font-medium text-slate-700 block mb-1.5">Rating</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setReviewRating(num)}
                      aria-label={`Rate ${num} stars`}
                      className={`p-2 rounded-lg border ${
                        reviewRating >= num
                          ? 'border-amber-300 bg-amber-50 text-amber-600'
                          : 'border-slate-200 text-slate-300'
                      }`}
                    >
                      <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Review</span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share specific feedback..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                Publish Review
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Community Reviews</h3>
            <div className="divide-y divide-slate-100">
              {state.reviews.map((rev) => (
                <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {rev.targetName}{' '}
                      <span className="text-xs font-normal text-slate-500">· {rev.targetType}</span>
                    </p>
                    <span className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                      {rev.rating}.0 / 5.0
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1.5">{rev.comment}</p>
                  <p className="text-xs text-slate-500 mt-1.5">
                    {rev.authorName} · {rev.createdAtIso}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
