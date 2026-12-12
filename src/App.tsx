import React, { useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  QrCode,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MemberPortal, type MemberTab } from './components/MemberPortal';
import { OwnerConsole, type OwnerTab } from './components/OwnerConsole';
import { TrainerWorkspace, type TrainerTab } from './components/TrainerWorkspace';
import { useCrmStore } from './hooks/useCrmStore';
import type { UserRole } from './types/gym';

function GymCrmWorkspace() {
  const store = useCrmStore();
  const [role, setRole] = useState<UserRole>('owner');
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('overview');
  const [trainerTab, setTrainerTab] = useState<TrainerTab>('students');
  const [memberTab, setMemberTab] = useState<MemberTab>('hub');

  const [activeTrainerId, setActiveTrainerId] = useState(
    store.state.trainers[0]?.id || 'trn_marcus'
  );
  const [activeMemberId, setActiveMemberId] = useState(
    store.state.members[0]?.id || 'mem_jordan'
  );
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const ownerNav: Array<{ id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'members', label: 'Members & Billing', icon: Users },
    { id: 'classes', label: 'Classes & Coaches', icon: Calendar },
    { id: 'attendance', label: 'Attendance Desk', icon: CheckCircle2 },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  ];

  const trainerNav: Array<{ id: TrainerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'students', label: 'My Students', icon: Users },
    { id: 'workouts', label: 'Workout Builder', icon: Dumbbell },
    { id: 'diet', label: 'Diet & Macros', icon: Utensils },
    { id: 'roster', label: 'Class Roster', icon: ClipboardList },
  ];

  const memberNav: Array<{ id: MemberTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'hub', label: 'My Hub', icon: LayoutDashboard },
    { id: 'workouts', label: 'Workouts', icon: Dumbbell },
    { id: 'classes', label: 'Book Classes', icon: Calendar },
    { id: 'attendance', label: 'Attendance & QR', icon: QrCode },
    { id: 'nutrition', label: 'Diet & Meal Scanner', icon: Camera },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  ];

  const currentTabLabel =
    role === 'owner'
      ? ownerNav.find((n) => n.id === ownerTab)?.label
      : role === 'trainer'
        ? trainerNav.find((n) => n.id === trainerTab)?.label
        : memberNav.find((n) => n.id === memberTab)?.label;

  const roleDisplayName =
    role === 'owner' ? 'Owner Console' : role === 'trainer' ? 'Trainer Workspace' : 'Member Portal';

  const handlePrimaryCta = () => {
    if (role === 'owner') {
      setShowAddMemberModal(true);
    } else if (role === 'trainer') {
      setTrainerTab('workouts');
    } else {
      setMemberTab('nutrition');
    }
  };

  const primaryCtaLabel =
    role === 'owner'
      ? 'Add Member'
      : role === 'trainer'
        ? 'Program Workout'
        : 'Scan Meal Photo';

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        {/* Brand Wordmark */}
        <div className="px-2 pt-1 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            IronLedger
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Role Switcher inside Sidebar */}
        <div>
          <p className="px-2 text-xs font-medium text-slate-500 mb-2">Workspace Role</p>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['owner', 'trainer', 'member'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  setMobileMenuOpen(false);
                }}
                className={`py-1.5 px-2 text-xs font-medium rounded-md capitalize whitespace-nowrap transition-colors ${
                  role === r
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Role-Specific Navigation */}
        <nav aria-label={`${roleDisplayName} navigation`} className="space-y-1">
          {role === 'owner' &&
            ownerNav.map((item) => {
              const Icon = item.icon;
              const active = ownerTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOwnerTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

          {role === 'trainer' &&
            trainerNav.map((item) => {
              const Icon = item.icon;
              const active = trainerTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTrainerTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

          {role === 'member' &&
            memberNav.map((item) => {
              const Icon = item.icon;
              const active = memberTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMemberTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      {/* Cloud Sync / Google Auth Footer */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        {store.user ? (
          <div className="space-y-2 px-1">
            <p className="text-xs font-medium text-slate-900 truncate">
              {store.user.displayName || store.user.email}
            </p>
            <p className="text-xs text-emerald-700">
              {store.loadingCloud ? 'Syncing Firestore...' : 'Cloud Sync Active'}
            </p>
            {store.cloudSynced && store.state.members.length === 0 && (
              <button
                type="button"
                onClick={store.seedCloudFromDemo}
                className="w-full px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
              >
                Seed Gym Data
              </button>
            )}
            <button
              type="button"
              onClick={store.signOutUser}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-2 px-1">
            <p className="text-xs text-slate-500">
              Preview workspace active. Sign in to sync across devices.
            </p>
            <button
              type="button"
              onClick={store.signInWithGoogle}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign in with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 z-10">
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb trail left, 1 primary action right */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline font-semibold text-slate-900 whitespace-nowrap">
                IronLedger
              </span>
              <span className="hidden sm:inline text-slate-400" aria-hidden="true">/</span>
              <span className="hidden md:inline text-slate-600 whitespace-nowrap">
                {roleDisplayName}
              </span>
              <span className="hidden md:inline text-slate-400" aria-hidden="true">/</span>
              <span className="text-slate-900 font-medium truncate">{currentTabLabel}</span>
            </nav>
          </div>

          <button
            type="button"
            onClick={handlePrimaryCta}
            className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {primaryCtaLabel}
          </button>
        </header>

        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto">
          {role === 'owner' && (
            <OwnerConsole
              activeTab={ownerTab}
              onChangeTab={setOwnerTab}
              state={store.state}
              onAddMember={store.addMember}
              onUpdateSubscription={store.updateMemberSubscription}
              onCheckInMember={store.checkInMember}
              onCreateClass={store.createClass}
              showAddMemberModal={showAddMemberModal}
              setShowAddMemberModal={setShowAddMemberModal}
            />
          )}

          {role === 'trainer' && (
            <TrainerWorkspace
              activeTab={trainerTab}
              onChangeTab={setTrainerTab}
              state={store.state}
              activeTrainerId={activeTrainerId}
              onSelectTrainer={setActiveTrainerId}
              onSaveWorkout={store.saveWorkout}
              onUpdateMacroTargets={store.updateMemberMacroTargets}
              onCheckInMember={(uid) => store.checkInMember(uid, 'Class Check-In')}
            />
          )}

          {role === 'member' && (
            <MemberPortal
              activeTab={memberTab}
              onChangeTab={setMemberTab}
              state={store.state}
              activeMemberId={activeMemberId}
              onSelectMember={setActiveMemberId}
              onBookClass={store.bookClass}
              onCancelBooking={store.cancelBooking}
              onToggleExercise={store.toggleExerciseComplete}
              onSaveWorkout={store.saveWorkout}
              onSelfCheckIn={(uid) => store.checkInMember(uid, 'QR Pass')}
              onLogMeal={store.logMeal}
              onDeleteMeal={store.deleteMeal}
              onSubmitReview={store.submitReview}
            />
          )}
        </main>
      </div>

      {/* Action Confirmation Toast */}
      {store.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg border border-slate-800"
        >
          {store.toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GymCrmWorkspace />
    </ErrorBoundary>
  );
}
