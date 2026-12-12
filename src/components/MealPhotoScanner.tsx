import React, { useRef, useState } from 'react';
import { Camera, Check, Plus, Trash2, Upload } from 'lucide-react';
import type { MealLog, MealScanResult, MealType, MemberRecord } from '../types/gym';
import { calculateMacroProgress, calculateMacroTotals, getTodayIso } from '../utils/gymLogic';
import { ImageWithFallback } from './ImageWithFallback';

const SAMPLE_MEAL_PHOTO = '/src/assets/images/meal_macro_bowl_1797047851068.jpg';

const RECOMMENDED_PLAN_MEALS: Array<{
  title: string;
  mealType: MealType;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  items: string[];
}> = [
  {
    title: 'Salmon Quinoa & Avocado Macro Bowl',
    mealType: 'Dinner',
    calories: 640,
    proteinG: 46,
    carbsG: 54,
    fatG: 26,
    items: ['180g grilled salmon', '140g cooked quinoa', '1/2 avocado', 'Roasted sweet potato & edamame'],
  },
  {
    title: 'Post-Lift Whey & Banana Recovery Shake',
    mealType: 'Snack',
    calories: 320,
    proteinG: 34,
    carbsG: 38,
    fatG: 4,
    items: ['1.5 scoops whey isolate', '1 medium banana', '250ml unsweetened almond milk'],
  },
];

interface MealPhotoScannerProps {
  member: MemberRecord;
  mealLogs: MealLog[];
  onLogMeal: (meal: Omit<MealLog, 'id'>) => Promise<void>;
  onDeleteMeal: (mealId: string) => Promise<void>;
}

export function MealPhotoScanner({
  member,
  mealLogs,
  onLogMeal,
  onDeleteMeal,
}: MealPhotoScannerProps) {
  const today = getTodayIso();
  const todaysMeals = mealLogs.filter((m) => m.memberUid === member.uid && m.logDate === today);
  const totals = calculateMacroTotals(todaysMeals);
  const progress = calculateMacroProgress(totals, {
    targetCalories: member.targetCalories,
    targetProtein: member.targetProtein,
    targetCarbs: member.targetCarbs,
    targetFat: member.targetFat,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [entryMode, setEntryMode] = useState<'photo' | 'manual'>('photo');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [mealContext, setMealContext] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [draftScan, setDraftScan] = useState<MealScanResult | null>(null);

  // Manual form state
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<MealType>('Lunch');
  const [manualCalories, setManualCalories] = useState('520');
  const [manualProtein, setManualProtein] = useState('42');
  const [manualCarbs, setManualCarbs] = useState('48');
  const [manualFat, setManualFat] = useState('16');
  const [manualItems, setManualItems] = useState('');

  const downscaleDataUrl = (rawUrl: string): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setDraftScan(null);
    setMimeType('image/jpeg');
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compact = await downscaleDataUrl(reader.result);
        setPreviewDataUrl(compact);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSamplePhoto = async () => {
    setScanError(null);
    setDraftScan(null);
    try {
      const res = await fetch(SAMPLE_MEAL_PHOTO);
      const blob = await res.blob();
      setMimeType('image/jpeg');
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const compact = await downscaleDataUrl(reader.result);
          setPreviewDataUrl(compact);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setScanError('Could not load sample meal image.');
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!previewDataUrl) {
      setScanError('Upload a meal or meal-plan photo first.');
      return;
    }
    setAnalyzing(true);
    setScanError(null);
    try {
      const response = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewDataUrl,
          mimeType,
          mealContext,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setScanError(data.error || 'Failed to analyze meal photo.');
        return;
      }
      setDraftScan(data as MealScanResult);
    } catch {
      setScanError('Network error while analyzing meal image.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCommitScannedMeal = async () => {
    if (!draftScan) return;
    await onLogMeal({
      memberUid: member.uid,
      trainerId: member.assignedTrainerId,
      mealType: draftScan.mealType,
      title: draftScan.title,
      logDate: today,
      calories: draftScan.calories,
      proteinG: draftScan.proteinG,
      carbsG: draftScan.carbsG,
      fatG: draftScan.fatG,
      items: draftScan.items,
      source: 'photo_scan',
      notes: draftScan.notes,
    });
    setDraftScan(null);
    setPreviewDataUrl(null);
    setMealContext('');
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    await onLogMeal({
      memberUid: member.uid,
      trainerId: member.assignedTrainerId,
      mealType: manualType,
      title: manualTitle.trim(),
      logDate: today,
      calories: Math.max(0, Number(manualCalories) || 0),
      proteinG: Math.max(0, Number(manualProtein) || 0),
      carbsG: Math.max(0, Number(manualCarbs) || 0),
      fatG: Math.max(0, Number(manualFat) || 0),
      items: manualItems
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
      source: 'manual',
    });
    setManualTitle('');
    setManualItems('');
  };

  const macroBars = [
    {
      label: 'Calories',
      current: progress.totals.calories,
      target: member.targetCalories,
      unit: 'kcal',
      pct: progress.percentages.calories,
      barClass: 'bg-slate-900',
    },
    {
      label: 'Protein',
      current: progress.totals.proteinG,
      target: member.targetProtein,
      unit: 'g',
      pct: progress.percentages.protein,
      barClass: 'bg-emerald-600',
    },
    {
      label: 'Carbohydrates',
      current: progress.totals.carbsG,
      target: member.targetCarbs,
      unit: 'g',
      pct: progress.percentages.carbs,
      barClass: 'bg-sky-600',
    },
    {
      label: 'Dietary Fat',
      current: progress.totals.fatG,
      target: member.targetFat,
      unit: 'g',
      pct: progress.percentages.fat,
      barClass: 'bg-amber-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Daily Macro Progress Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daily Nutrition & Macro Targets</h2>
            <p className="text-sm text-slate-500 mt-1">
              Assigned by {member.assignedTrainerName} · {today} ·{' '}
              <span className="font-mono tabular-nums text-slate-700">
                {progress.remaining.calories} kcal remaining
              </span>
            </p>
          </div>
          <div className="text-sm text-slate-600 font-mono tabular-nums">
            {progress.totals.calories} / {member.targetCalories} kcal
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {macroBars.map((m) => (
            <div key={m.label} className="space-y-2">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-slate-700">{m.label}</span>
                <span className="font-mono tabular-nums text-xs text-slate-600">
                  {m.current} / {m.target} {m.unit}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${m.barClass} transition-all duration-200`}
                  style={{ width: `${m.pct}%` }}
                />
              </div>
              <p className="text-xs font-mono tabular-nums text-slate-500">{m.pct}% of daily target</p>
            </div>
          ))}
        </div>
      </section>

      {/* Split Workspace: Photo Meal & Meal Plan Scanner + Recommended Diet Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Log Meal or Meal Plan Photo</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Snap a picture of your plate or printed meal plan to extract items and macros automatically.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setEntryMode('photo')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  entryMode === 'photo'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Photo Scanner
              </button>
              <button
                type="button"
                onClick={() => setEntryMode('manual')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  entryMode === 'manual'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual Entry
              </button>
            </div>
          </div>

          {entryMode === 'photo' ? (
            <div className="pt-5 space-y-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
                id="meal-photo-upload"
                aria-label="Upload meal or meal plan photo"
              />

              {!previewDataUrl ? (
                <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center bg-slate-50/70">
                  <Camera className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-800 mb-1">
                    Upload a meal photograph or printed meal plan sheet
                  </p>
                  <p className="text-xs text-slate-500 mb-5">
                    Supports JPEG, PNG, and WEBP images from camera or gallery.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      Choose Photo
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSamplePhoto}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      Use Sample Meal Photo
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    <img
                      src={previewDataUrl}
                      alt="Selected meal or meal plan preview"
                      className="w-full h-56 object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-[200px]">
                      <label htmlFor="meal-context-note" className="sr-only">
                        Optional meal context note
                      </label>
                      <input
                        id="meal-context-note"
                        type="text"
                        value={mealContext}
                        onChange={(e) => setMealContext(e.target.value)}
                        placeholder="Optional context (e.g. Lunch portion, added 1 tbsp olive oil)"
                        className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAnalyzePhoto}
                      disabled={analyzing}
                      className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      {analyzing ? 'Analyzing Macros...' : 'Analyze Photo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewDataUrl(null);
                        setDraftScan(null);
                        setScanError(null);
                      }}
                      className="px-3.5 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {scanError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                >
                  {scanError}
                </div>
              )}

              {draftScan && (
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-emerald-700">Macro Extraction Ready</p>
                      <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                        {draftScan.title}
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">{draftScan.mealType}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="block">
                      <span className="text-xs text-slate-500">Calories (kcal)</span>
                      <input
                        type="number"
                        value={draftScan.calories}
                        onChange={(e) =>
                          setDraftScan({ ...draftScan, calories: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-slate-500">Protein (g)</span>
                      <input
                        type="number"
                        value={draftScan.proteinG}
                        onChange={(e) =>
                          setDraftScan({ ...draftScan, proteinG: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-slate-500">Carbs (g)</span>
                      <input
                        type="number"
                        value={draftScan.carbsG}
                        onChange={(e) =>
                          setDraftScan({ ...draftScan, carbsG: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-slate-500">Fat (g)</span>
                      <input
                        type="number"
                        value={draftScan.fatG}
                        onChange={(e) =>
                          setDraftScan({ ...draftScan, fatG: Number(e.target.value) || 0 })
                        }
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </label>
                  </div>

                  {draftScan.items.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-slate-600 mb-1.5">Detected Items</p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {draftScan.items.join(' · ')}
                      </p>
                    </div>
                  )}

                  {draftScan.notes && (
                    <p className="text-xs text-slate-500">{draftScan.notes}</p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCommitScannedMeal}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      Log to Daily Macros
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="pt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="sm:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Meal Name</span>
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="e.g. Turkey Sweet Potato Skillet"
                    className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Meal Type</span>
                  <select
                    value={manualType}
                    onChange={(e) => setManualType(e.target.value as MealType)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Snack">Snack</option>
                    <option value="Meal Plan">Meal Plan</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Calories</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    required
                    value={manualCalories}
                    onChange={(e) => setManualCalories(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Protein (g)</span>
                  <input
                    type="number"
                    min={0}
                    max={400}
                    required
                    value={manualProtein}
                    onChange={(e) => setManualProtein(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Carbs (g)</span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    required
                    value={manualCarbs}
                    onChange={(e) => setManualCarbs(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Fat (g)</span>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    required
                    value={manualFat}
                    onChange={(e) => setManualFat(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Ingredients (comma-separated)</span>
                <input
                  type="text"
                  value={manualItems}
                  onChange={(e) => setManualItems(e.target.value)}
                  placeholder="180g ground turkey, 200g sweet potato, spinach"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add Meal Entry
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Trainer Diet Planner Suggestions */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <ImageWithFallback
            src={SAMPLE_MEAL_PHOTO}
            alt="High-protein salmon quinoa macro bowl from the member diet planner"
            className="w-full h-44 object-cover"
            fallbackLabel="Trainer Diet Planner"
          />
          <div className="p-6 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Trainer Diet Planner</h3>
              <p className="text-xs text-slate-500 mt-1">
                Goal: {member.goal || 'Lean performance nutrition'}
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {RECOMMENDED_PLAN_MEALS.map((plan) => (
                <div key={plan.title} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{plan.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {plan.mealType} · {plan.calories} kcal · {plan.proteinG}g P / {plan.carbsG}g C / {plan.fatG}g F
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onLogMeal({
                        memberUid: member.uid,
                        trainerId: member.assignedTrainerId,
                        mealType: plan.mealType,
                        title: plan.title,
                        logDate: today,
                        calories: plan.calories,
                        proteinG: plan.proteinG,
                        carbsG: plan.carbsG,
                        fatG: plan.fatG,
                        items: plan.items,
                        source: 'diet_plan',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium text-emerald-700 border border-emerald-200 bg-emerald-50/50 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
                  >
                    Log Meal
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Today's Logged Meals Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900">Today&apos;s Meal Log</h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {todaysMeals.length} {todaysMeals.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {todaysMeals.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No meals logged for today yet. Scan a meal photo or pick a meal from your diet planner above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Meal</th>
                  <th className="py-2.5 px-3">Type & Source</th>
                  <th className="py-2.5 px-3 text-right">Calories</th>
                  <th className="py-2.5 px-3 text-right">Protein</th>
                  <th className="py-2.5 px-3 text-right">Carbs</th>
                  <th className="py-2.5 px-3 text-right">Fat</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {todaysMeals.map((meal) => (
                  <tr key={meal.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{meal.title}</p>
                      {meal.items.length > 0 && (
                        <p className="text-xs text-slate-500 truncate max-w-md">
                          {meal.items.join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {meal.mealType} ·{' '}
                      {meal.source === 'photo_scan'
                        ? 'Photo Scan'
                        : meal.source === 'diet_plan'
                          ? 'Diet Plan'
                          : 'Manual'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {meal.calories}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {meal.proteinG}g
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {meal.carbsG}g
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {meal.fatG}g
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteMeal(meal.id)}
                        aria-label={`Delete meal ${meal.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
