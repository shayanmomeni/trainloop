// Trainloop v2 domain types (ADR-10). Pure data: no React, no IndexedDB.
// Every persisted record carries `schemaVersion` so future migrations can
// branch per record instead of per database.

export const SCHEMA_VERSION = 2 as const;

export type LoadType = 'plate' | 'stack' | 'dumbbell' | 'bodyweight';
export const LOAD_TYPES: readonly LoadType[] = ['plate', 'stack', 'dumbbell', 'bodyweight'];

export type DayKey = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
export const DAY_KEYS: readonly DayKey[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
/** Display order used by the day picker (training week starts Saturday for Shayan). */
export const DAY_ORDER: readonly DayKey[] = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'core' | 'forearms' | 'other';
export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'core', 'forearms', 'other',
];

export interface WarmupStep { pct: number; reps: number }
export const DEFAULT_WARMUP_SCHEME: readonly WarmupStep[] = [
  { pct: 0.5, reps: 8 }, { pct: 0.7, reps: 5 }, { pct: 0.85, reps: 3 },
];

/** An exercise as defined by a program (after import normalisation). */
export interface Exercise {
  id: string;            // stable history key (v7 `id`)
  code: string;          // gym machine code or DB/CBL/BW/GHD
  name: string;          // display name WITHOUT the "SS-A "/"SS-B " prefix
  sets: number;
  repsMin: number;
  repsMax: number;
  rest: string;          // free text as imported, e.g. "2-3min"
  restSec: number;       // parsed upper bound in seconds
  loadType: LoadType;
  warmup: boolean;
  notes: string;         // coach notes — never dropped (ADR-04)
  muscles: MuscleGroup[];
  musclesGuessed: boolean;   // true when derived from the name heuristic (v7)
  superset: string | null;   // group id shared by the A and B exercise, else null
  supersetRole: 'A' | 'B' | null;
  // v8 optional overrides (ADR-19)
  targetRir?: number;
  increment?: number;
  confirmTwice?: boolean;
  warmupScheme?: WarmupStep[];
  /** Unknown fields preserved for a lossless export round-trip. */
  extra?: Record<string, unknown>;
}

export interface ProgramDay {
  key: DayKey;
  code: string;
  label: string;
  title: string;
  exercises: Exercise[];
}

export interface Program {
  id: string;
  schemaVersion: typeof SCHEMA_VERSION;
  name: string;
  description: string;
  formatVersion: 7 | 8;
  days: Partial<Record<DayKey, ProgramDay>>;   // absent key = rest day
  active: boolean;
  importedAt: number;
  source: 'import' | 'recovered-v1';
}

/** Snapshot of an exercise definition taken when a session is created. */
export type ExerciseSnapshot = Omit<Exercise, 'extra'>;

export interface SetLog {
  kind: 'warmup' | 'working';
  load: number;          // kg; per side for plate, per hand for dumbbell, 0 for bodyweight
  reps: number;
  rir: number | null;    // null for warm-ups
  failed: boolean;       // missed rep / form break
  loggedAt: number;
  legacyEffort?: 'easy' | 'good' | 'limit' | 'failed';
}

export type SessionExerciseStatus = 'planned' | 'done' | 'skipped' | 'swapped';

export interface SessionExercise {
  exerciseId: string;            // program exercise id, or a custom id for swaps/adds
  snapshot: ExerciseSnapshot;
  status: SessionExerciseStatus;
  swappedFrom?: ExerciseSnapshot;    // present when status === 'swapped'
  addedInSession?: boolean;
  sets: SetLog[];
}

export interface WatchData {
  durationMin?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  zone4Pct?: number;
  recoveryHr?: number;
}

export interface SessionNotes {
  text: string;
  pain: string;
  sleep: number | null;    // hours
  energy: number | null;   // 1–10
}

export interface Session {
  id: string;
  schemaVersion: typeof SCHEMA_VERSION;
  date: string;            // YYYY-MM-DD local
  programId: string;
  dayKey: DayKey;
  dayLabel: string;
  dayTitle: string;
  startedAt: number;
  finishedAt: number | null;
  deload: boolean;
  notes: SessionNotes;
  exercises: SessionExercise[];
  /** Denormalised for the IndexedDB multiEntry index — every exerciseId in `exercises`. */
  exerciseIds: string[];
  watch?: WatchData;
  /** Rest timer state: epoch ms when the current rest ends, or null. */
  restEndsAt: number | null;
  restForExerciseId: string | null;
  legacy?: { v1Key: string; blockId?: string; programRef?: string };
}

export interface BodyweightLog {
  date: string;                // key
  schemaVersion: typeof SCHEMA_VERSION;
  weightKg: number;
  bodyFatPct?: number;
  waistCm?: number;
  skeletalMuscleKg?: number;
  notes?: string;
  hasPhotos?: boolean;         // photos live in legacy.measurements, not re-implemented (ADR-17)
}

export type HrvStatus = 'unknown' | 'low' | 'balanced' | 'high';
export const HRV_STATUSES: readonly HrvStatus[] = ['unknown', 'low', 'balanced', 'high'];

/** One per ISO week (key = Monday). Filled by Shayan, read by the Coach Report. */
export interface WeeklyCheckIn {
  weekStart: string;           // key
  schemaVersion: typeof SCHEMA_VERSION;
  sleepAvgHours: number | null;
  hrvStatus: HrvStatus;
  fatigue: number | null;      // 1–10
  backPain: number | null;     // 0–10
  adherencePct: number | null; // 0–100
  notes: string;
  updatedAt: number;
}

export const CARDIO_TYPES = ['walk', 'run', 'bike', 'row', 'swim', 'other'] as const;
export type CardioType = typeof CARDIO_TYPES[number];

/** Rest-day cardio, one per date. */
export interface CardioLog {
  date: string;                // key
  schemaVersion: typeof SCHEMA_VERSION;
  type: CardioType;
  minutes: number;
  notes?: string;
}

export type ThemeChoice = 'slate' | 'chalk' | 'system';

export interface Settings {
  id: 'settings';
  schemaVersion: typeof SCHEMA_VERSION;
  units: 'kg';
  theme: ThemeChoice;
  /** Default load increments per load type (kg). Bodyweight progresses reps. */
  increments: { stack: number; plate: number; dumbbell: number };
  targetRir: number;
  timer: { sound: boolean; vibrate: boolean; autoStart: boolean };
  deload: { active: boolean; since: string | null };
  pin: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  schemaVersion: SCHEMA_VERSION,
  units: 'kg',
  theme: 'slate',
  increments: { stack: 5, plate: 2.5, dumbbell: 2 },
  targetRir: 2,
  timer: { sound: true, vibrate: true, autoStart: true },
  deload: { active: false, since: null },
  pin: null,
};

export interface Meta {
  key: 'meta';
  dataVersion: 2;
  createdAt: number;
  migratedFromV1At: number | null;
  lastBackupAt: number | null;
}

/** Full backup file (Settings → Backup). */
export interface BackupFile {
  formatVersion: 2;
  app: 'trainloop';
  exportedAt: string;
  programs: Program[];
  sessions: Session[];
  bodyweight: BodyweightLog[];
  checkins?: WeeklyCheckIn[];   // added with DB v3; absent in the earliest v2 backups
  cardio?: CardioLog[];
  settings: Settings;
  legacy: Record<string, unknown>;
}

/** Output of the progression engine for one exercise. */
export interface Suggestion {
  action: 'start' | 'hold' | 'progress' | 'deload' | 'addReps';
  load: number | null;
  targetReps: number;
  message: string;
  reasoning: string;
}

/** One past performance of an exercise, as the progression engine sees it. */
export interface ExerciseHistoryEntry {
  sessionId: string;
  date: string;
  deload: boolean;
  snapshot: ExerciseSnapshot;
  sets: SetLog[];       // working sets only
}

export interface CoachReport {
  weekStart: string;
  weekEnd: string;
  markdown: string;
}
