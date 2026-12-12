import React, { useState } from 'react';
import { Dumbbell, Plus, Trash2 } from 'lucide-react';
import type { CrmStoreState, ExerciseItem, WorkoutEntry } from '../types/gym';
import { calculateMacroTotals, getSubscriptionHealth, getTodayIso } from '../utils/gymLogic';

export type TrainerTab = 'students' | 'workouts' | 'diet' | 'roster';

interface TrainerWorkspaceProps {
  activeTab: TrainerTab;
  onChangeTab: (tab: TrainerTab) => void;
  state: CrmStoreState;
  activeTrainerId: string;
  onSelectTrainer: (id: string) => void;
  onSaveWorkout: (workout: Omit<WorkoutEntry, 'id'> & { id?: string }) => Promise<void>;
  onUpdateMacroTargets: (
    memberId: string,
    targets: {
      targetCalories: number;
      targetProtein: number;
      targetCarbs: number;
      targetFat: number;
      goal?: string;
    }
  ) => Promise<void>;
  onCheckInMember: (memberUid: string) => Promise<void>;
}

export function TrainerWorkspace({
  activeTab,
  onChangeTab,
  state,
  activeTrainerId,
  onSelectTrainer,
  onSaveWorkout,
  onUpdateMacroTargets,
  onCheckInMember,
}: TrainerWorkspaceProps) {
  const today = getTodayIso();
  const trainer = state.trainers.find((t) => t.id === activeTrainerId) || state.trainers[0];
  const myStudents = state.members.filter((m) => m.assignedTrainerId === trainer.id);
  const myClasses = state.classes.filter((c) => c.trainerId === trainer.id);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(myStudents[0]?.id || '');
  const activeStudent =
    myStudents.find((s) => s.id === selectedStudentId) || myStudents[0] || state.members[0];

  // Workout builder form state
  const [workoutTitle, setWorkoutTitle] = useState('');
  const [splitDay, setSplitDay] = useState('Day 1 · Strength');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<ExerciseItem[]>([
    { id: 'ex_draft_1', name: 'Back Squat', sets: 4, reps: '6', weightKg: 90, completed: false },
  ]);

  // Diet target editor state synced when student changes
  const [calTarget, setCalTarget] = useState(String(activeStudent?.targetCalories ?? 2200));
  const [protTarget, setProtTarget] = useState(String(activeStudent?.targetProtein ?? 165));
  const [carbTarget, setCarbTarget] = useState(String(activeStudent?.targetCarbs ?? 230));
  const [fatTarget, setFatTarget] = useState(String(activeStudent?.targetFat ?? 65));
  const [goalDraft, setGoalDraft] = useState(activeStudent?.goal || '');

  const selectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const found = state.members.find((m) => m.id === studentId);
    if (found) {
      setCalTarget(String(found.targetCalories));
      setProtTarget(String(found.targetProtein));
      setCarbTarget(String(found.targetCarbs));
      setFatTarget(String(found.targetFat));
      setGoalDraft(found.goal || '');
    }
  };

  const handleAddExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      {
        id: `ex_draft_${Date.now()}`,
        name: '',
        sets: 3,
        reps: '10',
        weightKg: 20,
        completed: false,
      },
    ]);
  };

  const handleAssignWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !workoutTitle.trim()) return;
    const validExercises = exercises.filter((ex) => ex.name.trim().length > 0);
    if (validExercises.length === 0) return;

    await onSaveWorkout({
      memberUid: activeStudent.uid,
      trainerId: trainer.id,
      title: workoutTitle.trim(),
      splitDay: splitDay.trim() || 'Training Day',
      scheduledDate,
      status: 'assigned',
      notes: notes.trim(),
      exercises: validExercises.slice(0, 15),
    });
    setWorkoutTitle('');
    setNotes('');
  };

  const handleSaveMacroTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    await onUpdateMacroTargets(activeStudent.id, {
      targetCalories: Math.max(800, Math.min(6000, Number(calTarget) || 2200)),
      targetProtein: Math.max(20, Math.min(500, Number(protTarget) || 165)),
      targetCarbs: Math.max(20, Math.min(800, Number(carbTarget) || 230)),
      targetFat: Math.max(10, Math.min(300, Number(fatTarget) || 65)),
      goal: goalDraft.trim().slice(0, 160),
    });
  };

  const studentMealsToday = activeStudent
    ? state.mealLogs.filter((m) => m.memberUid === activeStudent.uid && m.logDate === today)
    : [];
  const studentTotals = calculateMacroTotals(studentMealsToday);

  return (
    <div className="space-y-8">
      {/* Trainer Selector Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">Trainer Coaching Workspace</p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5">
            {trainer.name} · {trainer.specialty}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {myStudents.length} assigned students · {myClasses.length} studio classes
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="active-trainer-select" className="text-xs font-medium text-slate-600">
            Coach Profile
          </label>
          <select
            id="active-trainer-select"
            value={trainer.id}
            onChange={(e) => {
              const nextId = e.target.value;
              onSelectTrainer(nextId);
              const firstStudent = state.members.find((m) => m.assignedTrainerId === nextId);
              if (firstStudent) selectStudent(firstStudent.id);
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {state.trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {activeTab === 'students' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Assigned Student Roster</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {myStudents.length} athletes
            </span>
          </div>

          {myStudents.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No students assigned to this trainer yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {myStudents.map((student) => {
                const health = getSubscriptionHealth(
                  student.subscriptionEndDate,
                  student.subscriptionStatus,
                  today
                );
                return (
                  <div
                    key={student.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1 max-w-xl">
                      <div className="flex items-center gap-2.5">
                        <p className="text-base font-semibold text-slate-900">{student.fullName}</p>
                        <span className="text-xs text-slate-500">· {student.planName}</span>
                        <span
                          className={`text-xs font-medium ${
                            health.status === 'expiring'
                              ? 'text-amber-700'
                              : health.status === 'paused'
                                ? 'text-slate-500'
                                : 'text-emerald-700'
                          }`}
                        >
                          · {health.status === 'expiring' ? `Expiring in ${health.daysRemaining}d` : health.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">{student.goal || 'General strength & conditioning'}</p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        Targets: {student.targetCalories} kcal · {student.targetProtein}g P / {student.targetCarbs}g C / {student.targetFat}g F · {student.attendanceCount} gym visits
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          selectStudent(student.id);
                          onChangeTab('workouts');
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                      >
                        Program Workout
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          selectStudent(student.id);
                          onChangeTab('diet');
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        Edit Macros
                      </button>
                      <button
                        type="button"
                        onClick={() => onCheckInMember(student.uid)}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        Mark Attended
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'workouts' && activeStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Assign Workout Plan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Build structured strength blocks for your assigned students.
                </p>
              </div>
              <select
                aria-label="Select student for workout"
                value={activeStudent.id}
                onChange={(e) => selectStudent(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {myStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleAssignWorkout} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="sm:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Workout Title</span>
                  <input
                    type="text"
                    required
                    value={workoutTitle}
                    onChange={(e) => setWorkoutTitle(e.target.value)}
                    placeholder="e.g. Posterior Chain & Core Block"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Scheduled Date</span>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Split Label</span>
                <input
                  type="text"
                  value={splitDay}
                  onChange={(e) => setSplitDay(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Exercises</span>
                  <button
                    type="button"
                    onClick={handleAddExerciseRow}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add Exercise
                  </button>
                </div>

                {exercises.map((ex, idx) => (
                  <div key={ex.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      placeholder="Exercise name"
                      aria-label={`Exercise ${idx + 1} name`}
                      value={ex.name}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((item) =>
                            item.id === ex.id ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="col-span-5 px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      aria-label={`Exercise ${idx + 1} sets`}
                      value={ex.sets}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((item) =>
                            item.id === ex.id ? { ...item, sets: Number(e.target.value) || 1 } : item
                          )
                        )
                      }
                      className="col-span-2 px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      aria-label={`Exercise ${idx + 1} reps`}
                      value={ex.reps}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((item) =>
                            item.id === ex.id ? { ...item, reps: e.target.value } : item
                          )
                        )
                      }
                      className="col-span-2 px-2 py-1.5 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      aria-label={`Exercise ${idx + 1} weight kg`}
                      value={ex.weightKg}
                      onChange={(e) =>
                        setExercises((prev) =>
                          prev.map((item) =>
                            item.id === ex.id
                              ? { ...item, weightKg: Number(e.target.value) || 0 }
                              : item
                          )
                        )
                      }
                      className="col-span-2 px-2 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={exercises.length === 1}
                      onClick={() =>
                        setExercises((prev) => prev.filter((item) => item.id !== ex.id))
                      }
                      aria-label={`Remove exercise ${idx + 1}`}
                      className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Coach Cues & Notes</span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tempo, RPE target, or mobility warmup notes..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  <Dumbbell className="w-4 h-4" aria-hidden="true" />
                  Assign to {activeStudent.fullName}
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {activeStudent.fullName}&apos;s Programmed Sessions
            </h3>
            <div className="divide-y divide-slate-100">
              {state.workouts
                .filter((w) => w.memberUid === activeStudent.uid)
                .map((wrk) => (
                  <div key={wrk.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{wrk.title}</p>
                      <span className="text-xs font-mono text-slate-500 capitalize">
                        {wrk.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {wrk.splitDay} · {wrk.scheduledDate}
                    </p>
                    <p className="text-xs text-slate-600">
                      {wrk.exercises
                        .map((e) => `${e.name} (${e.sets}×${e.reps} @ ${e.weightKg}kg)`)
                        .join(' · ')}
                    </p>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'diet' && activeStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Student Diet & Macro Targets</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure daily nutrition guidelines for your student&apos;s meal tracker.
                </p>
              </div>
              <select
                aria-label="Select student for macro targets"
                value={activeStudent.id}
                onChange={(e) => selectStudent(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {myStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSaveMacroTargets} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Calories</span>
                  <input
                    type="number"
                    min={800}
                    max={6000}
                    value={calTarget}
                    onChange={(e) => setCalTarget(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Protein (g)</span>
                  <input
                    type="number"
                    min={20}
                    max={500}
                    value={protTarget}
                    onChange={(e) => setProtTarget(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Carbs (g)</span>
                  <input
                    type="number"
                    min={20}
                    max={800}
                    value={carbTarget}
                    onChange={(e) => setCarbTarget(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Fat (g)</span>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={fatTarget}
                    onChange={(e) => setFatTarget(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Nutrition & Training Goal</span>
                <input
                  type="text"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                >
                  Save Macro Targets
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {activeStudent.fullName}&apos;s Logged Meals Today
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {studentTotals.calories} kcal · {studentTotals.proteinG}g P
              </span>
            </div>
            {studentMealsToday.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No meals logged today by {activeStudent.fullName}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {studentMealsToday.map((meal) => (
                  <div key={meal.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex justify-between gap-4">
                      <p className="text-sm font-medium text-slate-900">{meal.title}</p>
                      <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                        {meal.calories} kcal
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {meal.mealType} · {meal.proteinG}g P / {meal.carbsG}g C / {meal.fatG}g F
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'roster' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">My Coached Class Sessions</h2>
          <div className="divide-y divide-slate-100">
            {myClasses.map((cls) => {
              const classBookings = state.bookings.filter(
                (b) => b.classId === cls.id && b.status === 'confirmed'
              );
              return (
                <div key={cls.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{cls.title}</h3>
                    <span className="text-xs font-mono tabular-nums text-slate-600">
                      {cls.bookedCount} / {cls.capacity} booked
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {cls.scheduleDay} · {cls.startTime} · {cls.studioRoom}
                  </p>
                  <p className="text-xs text-slate-700">
                    Confirmed roster:{' '}
                    {classBookings.length > 0
                      ? classBookings.map((b) => b.memberName).join(', ')
                      : 'Open studio signups'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
