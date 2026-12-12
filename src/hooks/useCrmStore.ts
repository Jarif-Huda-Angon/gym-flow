import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_CRM_STATE } from '../data/seedData';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AttendanceLog,
  CheckInMethod,
  ClassBooking,
  CrmStoreState,
  GymClass,
  GymReview,
  MealLog,
  MemberRecord,
  PlanName,
  SubscriptionStatus,
  UserRole,
  WorkoutEntry,
} from '../types/gym';
import { canBookClass, getPlanMonthlyRate, getTodayIso, sanitizeId } from '../utils/gymLogic';

const STORAGE_KEY = 'ironledger_crm_demo_v1';

function loadDemoState(): CrmStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CRM_STATE;
    const parsed = JSON.parse(raw) as Partial<CrmStoreState>;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : INITIAL_CRM_STATE.members,
      trainers: Array.isArray(parsed.trainers) ? parsed.trainers : INITIAL_CRM_STATE.trainers,
      classes: Array.isArray(parsed.classes) ? parsed.classes : INITIAL_CRM_STATE.classes,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : INITIAL_CRM_STATE.bookings,
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : INITIAL_CRM_STATE.attendance,
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : INITIAL_CRM_STATE.workouts,
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : INITIAL_CRM_STATE.mealLogs,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : INITIAL_CRM_STATE.reviews,
    };
  } catch {
    return INITIAL_CRM_STATE;
  }
}

export function useCrmStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<CrmStoreState>(() => loadDemoState());
  const [cloudSynced, setCloudSynced] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (!cloudSynced) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [state, cloudSynced]);

  const loadCloudData = useCallback(async (currentUser: User) => {
    setLoadingCloud(true);
    try {
      // Ensure user profile & private info exist
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDocs(
        query(collection(db, 'users'), where('uid', '==', currentUser.uid), limit(1))
      );
      if (userSnap.empty) {
        const isBootstrappedOwner = currentUser.email === 'jarifhudaangon@gmail.com';
        await setDoc(userRef, {
          uid: currentUser.uid,
          displayName: (currentUser.displayName || 'Gym Member').slice(0, 80),
          role: isBootstrappedOwner ? 'owner' : 'member',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'users', currentUser.uid, 'private', 'info'), {
          uid: currentUser.uid,
          email: (currentUser.email || 'member@example.com').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }

      const isAdminEmail = currentUser.email === 'jarifhudaangon@gmail.com';

      const [membersSnap, classesSnap, bookingsSnap, attendanceSnap, workoutsSnap, mealsSnap, reviewsSnap] =
        await Promise.all([
          getDocs(
            isAdminEmail
              ? query(collection(db, 'members'), limit(50))
              : query(collection(db, 'members'), where('uid', '==', currentUser.uid), limit(10))
          ),
          getDocs(query(collection(db, 'classes'), where('capacity', '>', 0), limit(30))),
          getDocs(
            isAdminEmail
              ? query(collection(db, 'bookings'), limit(50))
              : query(collection(db, 'bookings'), where('memberUid', '==', currentUser.uid), limit(30))
          ),
          getDocs(
            isAdminEmail
              ? query(collection(db, 'attendance'), limit(50))
              : query(collection(db, 'attendance'), where('memberUid', '==', currentUser.uid), limit(50))
          ),
          getDocs(
            isAdminEmail
              ? query(collection(db, 'workouts'), limit(50))
              : query(collection(db, 'workouts'), where('memberUid', '==', currentUser.uid), limit(30))
          ),
          getDocs(
            isAdminEmail
              ? query(collection(db, 'mealLogs'), limit(50))
              : query(collection(db, 'mealLogs'), where('memberUid', '==', currentUser.uid), limit(50))
          ),
          getDocs(query(collection(db, 'reviews'), where('rating', '>=', 1), limit(40))),
        ]);

      if (!membersSnap.empty || !classesSnap.empty) {
        setState((prev) => ({
          ...prev,
          members: membersSnap.docs.map((d) => d.data() as MemberRecord),
          classes: classesSnap.docs.map((d) => d.data() as GymClass),
          bookings: bookingsSnap.docs.map((d) => d.data() as ClassBooking),
          attendance: attendanceSnap.docs.map((d) => d.data() as AttendanceLog),
          workouts: workoutsSnap.docs.map((d) => d.data() as WorkoutEntry),
          mealLogs: mealsSnap.docs.map((d) => d.data() as MealLog),
          reviews: reviewsSnap.docs.map((d) => {
            const raw = d.data() as GymReview & { createdAtIso?: string };
            return {
              ...raw,
              createdAtIso: raw.createdAtIso || getTodayIso(),
            };
          }),
        }));
      }
      setCloudSynced(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'crm_collections');
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        loadCloudData(currentUser).catch((err) => {
          console.error('Cloud load error:', err);
        });
      } else {
        setCloudSynced(false);
      }
    });
    return unsubscribe;
  }, [loadCloudData]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in with Google');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled';
      notify(msg);
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setCloudSynced(false);
    setState(loadDemoState());
    notify('Signed out to local preview mode');
  }, [notify]);

  const seedCloudFromDemo = useCallback(async () => {
    if (!user) return;
    try {
      const batch = writeBatch(db);
      for (const m of INITIAL_CRM_STATE.members.slice(0, 4)) {
        batch.set(doc(db, 'members', m.id), {
          ...m,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const c of INITIAL_CRM_STATE.classes.slice(0, 4)) {
        batch.set(doc(db, 'classes', c.id), {
          ...c,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadCloudData(user);
      notify('Sample gym records synced to Firestore');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
    }
  }, [user, loadCloudData, notify]);

  // Actions
  const addMember = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      planName: PlanName;
      assignedTrainerId: string;
      goal: string;
      subscriptionEndDate: string;
    }) => {
      const trainer = state.trainers.find((t) => t.id === input.assignedTrainerId) || state.trainers[0];
      const id = sanitizeId(`mem_${Date.now()}`);
      const newMember: MemberRecord = {
        id,
        uid: id,
        fullName: input.fullName.trim().slice(0, 80),
        email: input.email.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        planName: input.planName,
        monthlyRate: getPlanMonthlyRate(input.planName),
        subscriptionStatus: 'active',
        subscriptionEndDate: input.subscriptionEndDate,
        assignedTrainerId: trainer.id,
        assignedTrainerName: trainer.name,
        goal: input.goal.trim().slice(0, 160),
        targetCalories: 2200,
        targetProtein: 165,
        targetCarbs: 230,
        targetFat: 65,
        attendanceCount: 0,
      };

      setState((prev) => ({ ...prev, members: [newMember, ...prev.members] }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'members', id), {
            ...newMember,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `members/${id}`);
        }
      }
      notify(`Added member ${newMember.fullName}`);
      return newMember;
    },
    [state.trainers, cloudSynced, user, notify]
  );

  const updateMemberSubscription = useCallback(
    async (memberId: string, subscriptionStatus: SubscriptionStatus, planName?: PlanName) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;
      const nextPlan = planName || target.planName;
      const nextRate = getPlanMonthlyRate(nextPlan);

      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId
            ? { ...m, subscriptionStatus, planName: nextPlan, monthlyRate: nextRate }
            : m
        ),
      }));

      if (cloudSynced && user) {
        try {
          await updateDoc(doc(db, 'members', memberId), {
            subscriptionStatus,
            planName: nextPlan,
            monthlyRate: nextRate,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `members/${memberId}`);
        }
      }
      notify(`Updated ${target.fullName} subscription to ${subscriptionStatus}`);
    },
    [state.members, cloudSynced, user, notify]
  );

  const updateMemberMacroTargets = useCallback(
    async (
      memberId: string,
      targets: { targetCalories: number; targetProtein: number; targetCarbs: number; targetFat: number; goal?: string }
    ) => {
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId ? { ...m, ...targets, goal: targets.goal ?? m.goal } : m
        ),
      }));

      if (cloudSynced && user) {
        try {
          await updateDoc(doc(db, 'members', memberId), {
            ...targets,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `members/${memberId}`);
        }
      }
      notify('Updated daily macro & diet targets');
    },
    [cloudSynced, user, notify]
  );

  const checkInMember = useCallback(
    async (memberUid: string, method: CheckInMethod = 'Front Desk') => {
      const member = state.members.find((m) => m.uid === memberUid || m.id === memberUid);
      if (!member) return;
      const now = new Date();
      const id = sanitizeId(`att_${Date.now()}`);
      const entry: AttendanceLog = {
        id,
        memberUid: member.uid,
        memberName: member.fullName,
        trainerId: member.assignedTrainerId,
        checkInDate: getTodayIso(now),
        checkInTime: now.toTimeString().slice(0, 5),
        method,
      };

      setState((prev) => ({
        ...prev,
        attendance: [entry, ...prev.attendance],
        members: prev.members.map((m) =>
          m.uid === member.uid ? { ...m, attendanceCount: m.attendanceCount + 1 } : m
        ),
      }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'attendance', id), {
            ...entry,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `attendance/${id}`);
        }
      }
      notify(`Checked in ${member.fullName}`);
    },
    [state.members, cloudSynced, user, notify]
  );

  const createClass = useCallback(
    async (input: Omit<GymClass, 'id' | 'bookedCount'>) => {
      const id = sanitizeId(`cls_${Date.now()}`);
      const newClass: GymClass = {
        ...input,
        id,
        bookedCount: 0,
      };
      setState((prev) => ({ ...prev, classes: [newClass, ...prev.classes] }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'classes', id), {
            ...newClass,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `classes/${id}`);
        }
      }
      notify(`Created class "${newClass.title}"`);
    },
    [cloudSynced, user, notify]
  );

  const bookClass = useCallback(
    async (classId: string, memberUid: string, memberName: string) => {
      const cls = state.classes.find((c) => c.id === classId);
      if (!cls) return;
      const check = canBookClass(cls, state.bookings, memberUid);
      if (!check.allowed) {
        notify(check.reason || 'Cannot book class');
        return;
      }

      const id = sanitizeId(`bkg_${Date.now()}`);
      const booking: ClassBooking = {
        id,
        classId: cls.id,
        classTitle: cls.title,
        memberUid,
        memberName,
        trainerId: cls.trainerId,
        status: 'confirmed',
        sessionDate: getTodayIso(),
      };

      setState((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
        classes: prev.classes.map((c) =>
          c.id === classId ? { ...c, bookedCount: c.bookedCount + 1 } : c
        ),
      }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'bookings', id), {
            ...booking,
            memberUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'classes', classId), {
            bookedCount: cls.bookedCount + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `bookings/${id}`);
        }
      }
      notify(`Booked spot in ${cls.title}`);
    },
    [state.classes, state.bookings, cloudSynced, user, notify]
  );

  const cancelBooking = useCallback(
    async (bookingId: string) => {
      const booking = state.bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== 'confirmed') return;
      const cls = state.classes.find((c) => c.id === booking.classId);

      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, status: 'cancelled' } : b
        ),
        classes: prev.classes.map((c) =>
          c.id === booking.classId ? { ...c, bookedCount: Math.max(0, c.bookedCount - 1) } : c
        ),
      }));

      if (cloudSynced && user) {
        try {
          await updateDoc(doc(db, 'bookings', bookingId), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          if (cls) {
            await updateDoc(doc(db, 'classes', cls.id), {
              bookedCount: Math.max(0, cls.bookedCount - 1),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
        }
      }
      notify(`Cancelled reservation for ${booking.classTitle}`);
    },
    [state.bookings, state.classes, cloudSynced, user, notify]
  );

  const saveWorkout = useCallback(
    async (workout: Omit<WorkoutEntry, 'id'> & { id?: string }) => {
      const id = workout.id || sanitizeId(`wrk_${Date.now()}`);
      const full: WorkoutEntry = { ...workout, id };
      const exists = state.workouts.some((w) => w.id === id);

      setState((prev) => ({
        ...prev,
        workouts: exists
          ? prev.workouts.map((w) => (w.id === id ? full : w))
          : [full, ...prev.workouts],
      }));

      if (cloudSynced && user) {
        try {
          if (exists) {
            await updateDoc(doc(db, 'workouts', id), {
              exercises: full.exercises,
              status: full.status,
              notes: full.notes || '',
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'workouts', id), {
              ...full,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, `workouts/${id}`);
        }
      }
      notify(exists ? `Updated "${full.title}"` : `Assigned "${full.title}"`);
    },
    [state.workouts, cloudSynced, user, notify]
  );

  const toggleExerciseComplete = useCallback(
    async (workoutId: string, exerciseId: string) => {
      const target = state.workouts.find((w) => w.id === workoutId);
      if (!target) return;
      const nextExercises = target.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, completed: !ex.completed } : ex
      );
      const completedCount = nextExercises.filter((ex) => ex.completed).length;
      const nextStatus: WorkoutEntry['status'] =
        completedCount === nextExercises.length
          ? 'completed'
          : completedCount > 0
            ? 'in_progress'
            : 'assigned';

      setState((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) =>
          w.id === workoutId ? { ...w, exercises: nextExercises, status: nextStatus } : w
        ),
      }));

      if (cloudSynced && user) {
        try {
          await updateDoc(doc(db, 'workouts', workoutId), {
            exercises: nextExercises,
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `workouts/${workoutId}`);
        }
      }
    },
    [state.workouts, cloudSynced, user]
  );

  const logMeal = useCallback(
    async (meal: Omit<MealLog, 'id'>) => {
      const id = sanitizeId(`meal_${Date.now()}`);
      const full: MealLog = { ...meal, id };

      setState((prev) => ({
        ...prev,
        mealLogs: [full, ...prev.mealLogs],
      }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'mealLogs', id), {
            ...full,
            memberUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `mealLogs/${id}`);
        }
      }
      notify(`Logged ${full.title} (${full.calories} kcal)`);
    },
    [cloudSynced, user, notify]
  );

  const deleteMeal = useCallback(
    async (mealId: string) => {
      setState((prev) => ({
        ...prev,
        mealLogs: prev.mealLogs.filter((m) => m.id !== mealId),
      }));
      if (cloudSynced && user) {
        try {
          await deleteDoc(doc(db, 'mealLogs', mealId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `mealLogs/${mealId}`);
        }
      }
      notify('Removed meal entry');
    },
    [cloudSynced, user, notify]
  );

  const submitReview = useCallback(
    async (review: Omit<GymReview, 'id' | 'createdAtIso'>) => {
      const id = sanitizeId(`rev_${Date.now()}`);
      const full: GymReview = {
        ...review,
        id,
        createdAtIso: getTodayIso(),
      };
      setState((prev) => ({
        ...prev,
        reviews: [full, ...prev.reviews],
      }));

      if (cloudSynced && user) {
        try {
          await setDoc(doc(db, 'reviews', id), {
            id: full.id,
            authorUid: user.uid,
            authorName: full.authorName,
            targetType: full.targetType,
            targetName: full.targetName,
            rating: full.rating,
            comment: full.comment,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
        }
      }
      notify('Review published');
    },
    [cloudSynced, user, notify]
  );

  const setActiveRoleView = useCallback((role: UserRole) => {
    return role;
  }, []);

  return {
    authReady,
    user,
    cloudSynced,
    loadingCloud,
    state,
    toastMessage,
    signInWithGoogle,
    signOutUser,
    seedCloudFromDemo,
    addMember,
    updateMemberSubscription,
    updateMemberMacroTargets,
    checkInMember,
    createClass,
    bookClass,
    cancelBooking,
    saveWorkout,
    toggleExerciseComplete,
    logMeal,
    deleteMeal,
    submitReview,
    setActiveRoleView,
  };
}
