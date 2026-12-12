import React, { useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import type {
  CheckInMethod,
  ClassCategory,
  CrmStoreState,
  GymClass,
  MemberRecord,
  PlanName,
  SubscriptionStatus,
} from '../types/gym';
import {
  calculateMonthlyRevenue,
  computeAverageRating,
  getSubscriptionHealth,
  getTodayIso,
} from '../utils/gymLogic';
import { ImageWithFallback } from './ImageWithFallback';

export type OwnerTab = 'overview' | 'members' | 'classes' | 'attendance' | 'reviews';

interface OwnerConsoleProps {
  activeTab: OwnerTab;
  onChangeTab: (tab: OwnerTab) => void;
  state: CrmStoreState;
  onAddMember: (input: {
    fullName: string;
    email: string;
    phone: string;
    planName: PlanName;
    assignedTrainerId: string;
    goal: string;
    subscriptionEndDate: string;
  }) => Promise<MemberRecord>;
  onUpdateSubscription: (
    memberId: string,
    status: SubscriptionStatus,
    planName?: PlanName
  ) => Promise<void>;
  onCheckInMember: (memberUid: string, method: CheckInMethod) => Promise<void>;
  onCreateClass: (input: Omit<GymClass, 'id' | 'bookedCount'>) => Promise<void>;
  showAddMemberModal: boolean;
  setShowAddMemberModal: (open: boolean) => void;
}

export function OwnerConsole({
  activeTab,
  onChangeTab,
  state,
  onAddMember,
  onUpdateSubscription,
  onCheckInMember,
  onCreateClass,
  showAddMemberModal,
  setShowAddMemberModal,
}: OwnerConsoleProps) {
  const today = getTodayIso();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [reviewFilter, setReviewFilter] = useState<'All' | 'Gym' | 'Trainer' | 'Class'>('All');

  // Add member form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [planName, setPlanName] = useState<PlanName>('Performance');
  const [assignedTrainerId, setAssignedTrainerId] = useState(state.trainers[0]?.id || 'trn_marcus');
  const [goal, setGoal] = useState('');
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return getTodayIso(d);
  });

  // Check-in desk state
  const [checkInMemberUid, setCheckInMemberUid] = useState(state.members[0]?.uid || '');
  const [checkInMethod, setCheckInMethod] = useState<CheckInMethod>('Front Desk');

  // Create class state
  const [classTitle, setClassTitle] = useState('');
  const [classCategory, setClassCategory] = useState<ClassCategory>('Strength');
  const [classTrainerId, setClassTrainerId] = useState(state.trainers[0]?.id || 'trn_marcus');
  const [classDay, setClassDay] = useState('Friday');
  const [classTime, setClassTime] = useState('17:30');
  const [classCapacity, setClassCapacity] = useState('14');
  const [classRoom, setClassRoom] = useState('Main Lifting Bay');

  const monthlyRevenue = calculateMonthlyRevenue(state.members);
  const activeMembersCount = state.members.filter(
    (m) => m.subscriptionStatus === 'active' || m.subscriptionStatus === 'expiring'
  ).length;
  const todaysCheckIns = state.attendance.filter((a) => a.checkInDate === today).length;
  const avgRating = computeAverageRating(state.reviews);

  const filteredMembers = state.members.filter((m) => {
    const matchesSearch =
      m.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.assignedTrainerName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || m.subscriptionStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleAddMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    await onAddMember({
      fullName,
      email,
      phone,
      planName,
      assignedTrainerId,
      goal,
      subscriptionEndDate: endDate,
    });
    setFullName('');
    setEmail('');
    setPhone('');
    setGoal('');
    setShowAddMemberModal(false);
  };

  const handleCreateClassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classTitle.trim()) return;
    const trainer = state.trainers.find((t) => t.id === classTrainerId) || state.trainers[0];
    await onCreateClass({
      title: classTitle.trim(),
      category: classCategory,
      trainerId: trainer.id,
      trainerName: trainer.name,
      scheduleDay: classDay.trim() || 'Monday',
      startTime: classTime.trim() || '18:00',
      durationMin: 60,
      capacity: Math.max(1, Math.min(100, Number(classCapacity) || 12)),
      studioRoom: classRoom.trim() || 'Main Studio',
    });
    setClassTitle('');
  };

  const renderStatusText = (member: MemberRecord) => {
    const health = getSubscriptionHealth(member.subscriptionEndDate, member.subscriptionStatus, today);
    if (health.status === 'active') {
      return <span className="text-xs font-medium text-emerald-700">Active · {health.daysRemaining}d left</span>;
    }
    if (health.status === 'expiring') {
      return <span className="text-xs font-medium text-amber-700">Expiring in {Math.max(0, health.daysRemaining)}d</span>;
    }
    if (health.status === 'paused') {
      return <span className="text-xs font-medium text-slate-600">Paused</span>;
    }
    return <span className="text-xs font-medium text-red-700">Expired</span>;
  };

  return (
    <div className="space-y-8">
      {activeTab === 'overview' && (
        <>
          {/* Facility Hero Strip */}
          <section className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
            <ImageWithFallback
              src="/src/assets/images/gym_studio_hero_1797047850187.jpg"
              alt="IronLedger main strength and conditioning studio floor"
              className="w-full h-56 sm:h-64 object-cover"
              fallbackLabel="IronLedger Main Studio"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent flex flex-col justify-end p-6 sm:p-8">
              <p className="text-xs font-medium text-emerald-300">Owner Operations Console</p>
              <div className="flex flex-wrap items-end justify-between gap-4 mt-1">
                <h1 className="text-2xl sm:text-3xl font-semibold text-white max-w-xl">
                  Studio Performance, Memberships & Coaching Overview
                </h1>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onChangeTab('attendance')}
                    className="px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Check-In Desk
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTab('members')}
                    className="px-4 py-2 text-sm font-medium bg-white/15 text-white border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    Members & Billing
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4-Column KPI Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Monthly Recurring Revenue</p>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                ${monthlyRevenue.toLocaleString()}
              </p>
              <p className="text-xs text-emerald-700 mt-1">Across active subscriptions</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Active Members</p>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {activeMembersCount} / {state.members.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">{state.trainers.length} coaches assigned</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Today&apos;s Check-Ins</p>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {todaysCheckIns}
              </p>
              <p className="text-xs text-slate-500 mt-1">Front desk, QR & class scans</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Average Member Rating</p>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {avgRating} / 5.0
              </p>
              <p className="text-xs text-slate-500 mt-1">{state.reviews.length} verified reviews</p>
            </div>
          </section>

          {/* Two-Column Operational Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Subscription Renewals & Member Roster
                </h2>
                <button
                  type="button"
                  onClick={() => onChangeTab('members')}
                  className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Manage All Members
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {state.members.slice(0, 5).map((member) => (
                  <div
                    key={member.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{member.fullName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {member.planName} (${member.monthlyRate}/mo) · Coach: {member.assignedTrainerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      {renderStatusText(member)}
                      <button
                        type="button"
                        onClick={() => onCheckInMember(member.uid, 'Front Desk')}
                        className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                      >
                        Check In
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900">Upcoming Studio Classes</h2>
                <button
                  type="button"
                  onClick={() => onChangeTab('classes')}
                  className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Class Schedule
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {state.classes.map((cls) => (
                  <div key={cls.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{cls.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {cls.scheduleDay} · {cls.startTime} · {cls.trainerName}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                      {cls.bookedCount}/{cls.capacity} spots
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {activeTab === 'members' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Members & Subscriptions CRM</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Manage billing tiers, trainer assignments, and subscription status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddMemberModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Member
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="member-search" className="sr-only">
                Search members
              </label>
              <input
                id="member-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, or coach..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'active', 'expiring', 'paused'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 transition-colors ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Member</th>
                  <th className="py-2.5 px-3">Plan & Rate</th>
                  <th className="py-2.5 px-3">Assigned Coach</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Visits</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{member.fullName}</p>
                      <p className="text-xs text-slate-500">{member.email}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="text-slate-800">{member.planName}</span>{' '}
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        (${member.monthlyRate}/mo)
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {member.assignedTrainerName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{renderStatusText(member)}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {member.attendanceCount}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onCheckInMember(member.uid, 'Front Desk')}
                          className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                        >
                          Check In
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSubscription(
                              member.id,
                              member.subscriptionStatus === 'paused' ? 'active' : 'paused'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                        >
                          {member.subscriptionStatus === 'paused' ? 'Resume' : 'Pause'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'classes' && (
        <div className="space-y-8">
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {state.classes.map((cls) => {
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
                    alt={`${cls.title} studio session`}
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
                        Coach: {cls.trainerName} · {cls.scheduleDay} at {cls.startTime} ({cls.durationMin}m)
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-mono tabular-nums text-slate-700">
                      <span>Booked: {cls.bookedCount} / {cls.capacity}</span>
                      <span>{cls.capacity - cls.bookedCount} spots open</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">Schedule New Group Class</h3>
            <form onSubmit={handleCreateClassSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Class Title</span>
                <input
                  type="text"
                  required
                  value={classTitle}
                  onChange={(e) => setClassTitle(e.target.value)}
                  placeholder="e.g. Evening Barbell Hypertrophy"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Category</span>
                <select
                  value={classCategory}
                  onChange={(e) => setClassCategory(e.target.value as ClassCategory)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Strength">Strength</option>
                  <option value="Conditioning">Conditioning</option>
                  <option value="Mobility">Mobility</option>
                  <option value="HIIT">HIIT</option>
                  <option value="Olympic Lifting">Olympic Lifting</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Coach</span>
                <select
                  value={classTrainerId}
                  onChange={(e) => setClassTrainerId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {state.trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Day</span>
                <input
                  type="text"
                  value={classDay}
                  onChange={(e) => setClassDay(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Start Time</span>
                <input
                  type="text"
                  value={classTime}
                  onChange={(e) => setClassTime(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Capacity & Studio</span>
                <div className="flex gap-2 mt-1">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={classCapacity}
                    onChange={(e) => setClassCapacity(e.target.value)}
                    className="w-24 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    aria-label="Class capacity"
                  />
                  <input
                    type="text"
                    value={classRoom}
                    onChange={(e) => setClassRoom(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    aria-label="Studio room"
                  />
                </div>
              </label>
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Publish Class
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Front Desk Check-In</h2>
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex-1 min-w-[200px] block">
                <span className="text-xs font-medium text-slate-700">Select Member</span>
                <select
                  value={checkInMemberUid}
                  onChange={(e) => setCheckInMemberUid(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {state.members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.fullName} ({m.planName})
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-48 block">
                <span className="text-xs font-medium text-slate-700">Check-In Method</span>
                <select
                  value={checkInMethod}
                  onChange={(e) => setCheckInMethod(e.target.value as CheckInMethod)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Front Desk">Front Desk</option>
                  <option value="QR Pass">QR Pass</option>
                  <option value="Class Check-In">Class Check-In</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => checkInMemberUid && onCheckInMember(checkInMemberUid, checkInMethod)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Record Check-In
              </button>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">Recent Attendance Log</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Member</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 pl-3">Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.attendance.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{log.memberName}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600">{log.checkInDate}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-slate-600">{log.checkInTime}</td>
                      <td className="py-3 pl-3 text-slate-700">{log.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'reviews' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Member Reviews & Feedback</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Average rating:{' '}
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {avgRating} / 5.0
                </span>{' '}
                across {state.reviews.length} reviews
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Gym', 'Trainer', 'Class'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReviewFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                    reviewFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {state.reviews
              .filter((r) => reviewFilter === 'All' || r.targetType === reviewFilter)
              .map((rev) => (
                <article key={rev.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {rev.targetName}{' '}
                      <span className="text-xs font-normal text-slate-500">· {rev.targetType}</span>
                    </p>
                    <span className="text-xs font-mono tabular-nums font-medium text-amber-700">
                      {rev.rating}.0 / 5.0
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {rev.authorName} · {rev.createdAtIso}
                  </p>
                </article>
              ))}
          </div>
        </section>
      )}

      {/* Add Member Dialog */}
      {showAddMemberModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-member-heading"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="add-member-heading" className="text-lg font-semibold text-slate-900">
                Add New Gym Member
              </h2>
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleAddMemberSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Full Name</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Nadia Patel"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nadia@example.com"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Membership Plan</span>
                  <select
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value as PlanName)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Essential">Essential ($79/mo)</option>
                    <option value="Performance">Performance ($129/mo)</option>
                    <option value="Elite Coaching">Elite Coaching ($249/mo)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Assign Trainer</span>
                  <select
                    value={assignedTrainerId}
                    onChange={(e) => setAssignedTrainerId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {state.trainers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Phone</span>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0190"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Renewal Date</span>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Training Goal</span>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g. Strength & athletic conditioning"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
