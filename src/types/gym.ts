export type UserRole = 'owner' | 'trainer' | 'member';

export type PlanName = 'Essential' | 'Performance' | 'Elite Coaching';
export type SubscriptionStatus = 'active' | 'expiring' | 'paused' | 'expired';
export type ClassCategory = 'Strength' | 'Conditioning' | 'Mobility' | 'HIIT' | 'Olympic Lifting';
export type BookingStatus = 'confirmed' | 'attended' | 'cancelled';
export type CheckInMethod = 'Front Desk' | 'QR Pass' | 'Class Check-In';
export type WorkoutStatus = 'assigned' | 'in_progress' | 'completed';
export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Meal Plan';
export type MealSource = 'photo_scan' | 'manual' | 'diet_plan';
export type ReviewTargetType = 'Gym' | 'Trainer' | 'Class';

export interface MemberRecord {
  id: string;
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  planName: PlanName;
  monthlyRate: number;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEndDate: string;
  assignedTrainerId: string;
  assignedTrainerName: string;
  goal?: string;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  attendanceCount: number;
}

export interface TrainerProfile {
  id: string;
  name: string;
  specialty: string;
  activeStudents: number;
  rating: number;
  bio: string;
}

export interface GymClass {
  id: string;
  title: string;
  category: ClassCategory;
  trainerId: string;
  trainerName: string;
  scheduleDay: string;
  startTime: string;
  durationMin: number;
  capacity: number;
  bookedCount: number;
  studioRoom: string;
}

export interface ClassBooking {
  id: string;
  classId: string;
  classTitle: string;
  memberUid: string;
  memberName: string;
  trainerId: string;
  status: BookingStatus;
  sessionDate: string;
}

export interface AttendanceLog {
  id: string;
  memberUid: string;
  memberName: string;
  trainerId?: string;
  checkInDate: string;
  checkInTime: string;
  method: CheckInMethod;
}

export interface ExerciseItem {
  id: string;
  name: string;
  sets: number;
  reps: string;
  weightKg: number;
  completed: boolean;
}

export interface WorkoutEntry {
  id: string;
  memberUid: string;
  trainerId?: string;
  title: string;
  splitDay: string;
  exercises: ExerciseItem[];
  status: WorkoutStatus;
  scheduledDate: string;
  notes?: string;
}

export interface MealLog {
  id: string;
  memberUid: string;
  trainerId?: string;
  mealType: MealType;
  title: string;
  logDate: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  items: string[];
  source: MealSource;
  notes?: string;
}

export interface GymReview {
  id: string;
  authorUid: string;
  authorName: string;
  targetType: ReviewTargetType;
  targetName: string;
  rating: number;
  comment: string;
  createdAtIso: string;
}

export interface MealScanResult {
  title: string;
  mealType: MealType;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  items: string[];
  notes: string;
}

export interface CrmStoreState {
  members: MemberRecord[];
  trainers: TrainerProfile[];
  classes: GymClass[];
  bookings: ClassBooking[];
  attendance: AttendanceLog[];
  workouts: WorkoutEntry[];
  mealLogs: MealLog[];
  reviews: GymReview[];
}
