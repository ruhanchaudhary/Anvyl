/** Types for what the database stores. Column rules are enforced by the database itself. */

export const WEIGHT_UNITS = ['kg', 'lb'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

/** Which figure the body map draws. It never changes any training math. */
export const BODIES_SHOWN = ['male', 'female'] as const;
export type BodyShown = (typeof BODIES_SHOWN)[number];

/**
 * What a set's `weight` means depends on the exercise's load type:
 * - external: the load lifted.
 * - bodyweight: extra weight added; empty means none.
 * - assisted: the amount of assistance.
 */
export const LOAD_TYPES = ['external', 'bodyweight', 'assisted'] as const;
export type LoadType = (typeof LOAD_TYPES)[number];

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'band',
  'kettlebell',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const MUSCLE_ROLES = ['primary', 'secondary'] as const;
export type MuscleRole = (typeof MUSCLE_ROLES)[number];

/** How hard a secondary muscle works: 1 works hard but isn't the target, 2 works less. */
export const SECONDARY_LEVELS = [1, 2] as const;
export type SecondaryLevel = (typeof SECONDARY_LEVELS)[number];

export const MOVEMENTS = ['compound', 'isolation'] as const;
export type Movement = (typeof MOVEMENTS)[number];

/** Whether a set's weight is the whole load, or one side of a pair (two dumbbells, two cables). */
export const WEIGHT_ENTRIES = ['total', 'per_hand'] as const;
export type WeightEntry = (typeof WEIGHT_ENTRIES)[number];

export const SET_TYPES = ['warmup', 'working', 'drop'] as const;
export type SetType = (typeof SET_TYPES)[number];

export const AUDIENCES = ['only_me', 'friends', 'everyone'] as const;
export type Audience = (typeof AUDIENCES)[number];

/** Reps in reserve. 5 means "5 or more". Blank is `null`, never 0. */
export const RIR_VALUES = [0, 1, 2, 3, 4, 5] as const;
export type Rir = (typeof RIR_VALUES)[number];

/** The 18 muscles, in the order migration 1 adds them. The test suite checks they match. */
export const MUSCLE_KEYS = [
  'chest',
  'front_delts',
  'side_delts',
  'rear_delts',
  'lats',
  'upper_back',
  'traps',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
  'adductors',
] as const;
export type MuscleKey = (typeof MUSCLE_KEYS)[number];

/** What a suggestion does with the last session. src/science/progression.ts says when. */
export const PROGRESSION_ACTIONS = [
  'start',
  'add weight',
  'add reps',
  'hold',
  'reduce',
  'ease back',
] as const;
export type ProgressionAction = (typeof PROGRESSION_ACTIONS)[number];

/** UTC time as ISO text, e.g. 2026-12-23T18:04:05.123Z. */
export type IsoTime = string;
/** The user's local calendar date, YYYY-MM-DD. */
export type LocalDate = string;

type Synced = {
  id: string;
  createdAt: IsoTime;
  updatedAt: IsoTime;
};

/** Only secondary muscles have a level. */
export type ExerciseMuscle =
  | { muscle: MuscleKey; role: 'primary' }
  | { muscle: MuscleKey; role: 'secondary'; level: SecondaryLevel };

export type Exercise = Synced & {
  name: string;
  nicknames: string[];
  equipment: Equipment;
  loadType: LoadType;
  movement: Movement;
  weightEntry: WeightEntry;
  loadIncrement: number | null;
  loadIncrementUnit: WeightUnit | null;
  isCustom: boolean;
  isArchived: boolean;
  muscles: ExerciseMuscle[];
};

/** Targets copied from a routine, so editing the routine never changes history. */
export type Targets = {
  sets: number | null;
  repMin: number | null;
  repMax: number | null;
  rir: Rir | null;
};

export type Workout = Synced & {
  title: string;
  startedAt: IsoTime;
  /** Empty while the workout is unfinished. */
  endedAt: IsoTime | null;
  localDate: LocalDate;
  notes: string | null;
  audience: Audience;
  routineId: string | null;
  /** The day of a split it was started from. */
  splitDayId: string | null;
};

export type WorkoutExercise = Synced & {
  workoutId: string;
  exerciseId: string;
  position: number;
  notes: string | null;
  targets: Targets;
};

export type SetRecord = Synced & {
  workoutExerciseId: string;
  position: number;
  /** As entered, in `weightUnit`; never converted. See `LoadType` for its meaning. */
  weight: number | null;
  weightUnit: WeightUnit | null;
  reps: number | null;
  rir: Rir | null;
  setType: SetType;
  /** Empty until the set is done. */
  completedAt: IsoTime | null;
};

export type Routine = Synced & {
  name: string;
  notes: string | null;
};

export const DAY_KINDS = [
  'upper',
  'lower',
  'push',
  'pull',
  'legs',
  'full_body',
  'rest',
  'custom',
] as const;
export type DayKind = (typeof DAY_KINDS)[number];

/** An ordered set of days. Days can share a routine, which is their exercise list. */
export type Split = Synced & {
  name: string;
  /** The preset this is a copy of, or null if the user made it. */
  presetKey: string | null;
  /** The name follows the days, until the user types one. */
  autoName: boolean;
};

export type RoutineExercise = Synced & {
  routineId: string;
  exerciseId: string;
  position: number;
  notes: string | null;
  targets: Targets;
};

/** Whether to send a notification when rest ends. `ask` until the user has answered once. */
export const REST_ALERTS = ['ask', 'on', 'off'] as const;
export type RestAlert = (typeof REST_ALERTS)[number];

export type Settings = {
  weightUnit: WeightUnit;
  weeklySessionGoal: number;
  bodyShown: BodyShown;
  /** Draws the glowing visuals more cheaply, for slower phones. */
  liteMode: boolean;
  /** The workout has explained what RIR means. */
  rirExplained: boolean;
  /** How long to rest after a set, by the exercise's movement. */
  restCompoundSeconds: number;
  restIsolationSeconds: number;
  restAlert: RestAlert;
  updatedAt: IsoTime;
};
