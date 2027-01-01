import type { SavedSuggestion } from '../science/suggestion';
import { bool, numberList, oneOf, oneOfOrNull, rirOrNull, textList } from './parse';
import {
  AUDIENCES,
  EQUIPMENT,
  LOAD_TYPES,
  MOVEMENTS,
  MUSCLE_KEYS,
  MUSCLE_ROLES,
  PROGRESSION_ACTIONS,
  RIR_VALUES,
  SECONDARY_LEVELS,
  SET_TYPES,
  WEIGHT_ENTRIES,
  WEIGHT_UNITS,
  type Exercise,
  type ExerciseMuscle,
  type Routine,
  type RoutineExercise,
  type SetRecord,
  type Targets,
  type Workout,
  type WorkoutExercise,
} from './types';

// Raw rows as SQLite returns them, the column lists that select them, and mappers to the types
// in types.ts. `cols('w', WORKOUT_COLUMNS)` gives "w.id, w.title, …" for joins.

export function cols(alias: string, columns: readonly string[]): string {
  return columns.map((c) => `${alias}.${c}`).join(', ');
}

type SyncedRow = { id: string; created_at: string; updated_at: string };
const SYNCED = ['id', 'created_at', 'updated_at'] as const;

function synced(r: SyncedRow) {
  return { id: r.id, createdAt: r.created_at, updatedAt: r.updated_at };
}

export type TargetRow = {
  target_sets: number | null;
  target_rep_min: number | null;
  target_rep_max: number | null;
  target_rir: number | null;
};
export const TARGETS = ['target_sets', 'target_rep_min', 'target_rep_max', 'target_rir'] as const;

export function toTargets(r: TargetRow): Targets {
  return {
    sets: r.target_sets,
    repMin: r.target_rep_min,
    repMax: r.target_rep_max,
    rir: rirOrNull(r.target_rir, 'target_rir'),
  };
}

export type ExerciseRow = SyncedRow & {
  name: string;
  nicknames: string;
  equipment: string;
  load_type: string;
  movement: string;
  weight_entry: string;
  load_increment: number | null;
  load_increment_unit: string | null;
  is_custom: number;
  is_archived: number;
};
export const EXERCISE_COLUMNS = [
  ...SYNCED,
  'name',
  'nicknames',
  'equipment',
  'load_type',
  'movement',
  'weight_entry',
  'load_increment',
  'load_increment_unit',
  'is_custom',
  'is_archived',
] as const;

export function toExercise(r: ExerciseRow, muscles: ExerciseMuscle[]): Exercise {
  return {
    ...synced(r),
    name: r.name,
    nicknames: textList(r.nicknames, 'nicknames'),
    equipment: oneOf(EQUIPMENT, r.equipment, 'equipment'),
    loadType: oneOf(LOAD_TYPES, r.load_type, 'load_type'),
    movement: oneOf(MOVEMENTS, r.movement, 'movement'),
    weightEntry: oneOf(WEIGHT_ENTRIES, r.weight_entry, 'weight_entry'),
    loadIncrement: r.load_increment,
    loadIncrementUnit: oneOfOrNull(WEIGHT_UNITS, r.load_increment_unit, 'load_increment_unit'),
    isCustom: bool(r.is_custom),
    isArchived: bool(r.is_archived),
    muscles,
  };
}

export type ExerciseMuscleRow = {
  exercise_id: string;
  muscle_key: string;
  role: string;
  level: number | null;
};

export function toExerciseMuscle(r: ExerciseMuscleRow): ExerciseMuscle {
  const muscle = oneOf(MUSCLE_KEYS, r.muscle_key, 'muscle_key');
  const role = oneOf(MUSCLE_ROLES, r.role, 'role');
  if (role === 'primary') return { muscle, role };
  return { muscle, role, level: oneOf(SECONDARY_LEVELS, r.level, 'level') };
}

export type WorkoutRow = SyncedRow & {
  title: string;
  started_at: string;
  ended_at: string | null;
  local_date: string;
  notes: string | null;
  audience: string;
  routine_id: string | null;
  split_day_id: string | null;
};
export const WORKOUT_COLUMNS = [
  ...SYNCED,
  'title',
  'started_at',
  'ended_at',
  'local_date',
  'notes',
  'audience',
  'routine_id',
  'split_day_id',
] as const;

export function toWorkout(r: WorkoutRow): Workout {
  return {
    ...synced(r),
    title: r.title,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    localDate: r.local_date,
    notes: r.notes,
    audience: oneOf(AUDIENCES, r.audience, 'audience'),
    routineId: r.routine_id,
    splitDayId: r.split_day_id,
  };
}

export type WorkoutExerciseRow = SyncedRow &
  TargetRow & { workout_id: string; exercise_id: string; position: number; notes: string | null };
export const WORKOUT_EXERCISE_COLUMNS = [
  ...SYNCED,
  'workout_id',
  'exercise_id',
  'position',
  'notes',
  ...TARGETS,
] as const;

export function toWorkoutExercise(r: WorkoutExerciseRow): WorkoutExercise {
  return {
    ...synced(r),
    workoutId: r.workout_id,
    exerciseId: r.exercise_id,
    position: r.position,
    notes: r.notes,
    targets: toTargets(r),
  };
}

export type SetRow = SyncedRow & {
  workout_exercise_id: string;
  position: number;
  weight: number | null;
  weight_unit: string | null;
  reps: number | null;
  rir: number | null;
  set_type: string;
  completed_at: string | null;
};
export const SET_COLUMNS = [
  ...SYNCED,
  'workout_exercise_id',
  'position',
  'weight',
  'weight_unit',
  'reps',
  'rir',
  'set_type',
  'completed_at',
] as const;

export function toSet(r: SetRow): SetRecord {
  return {
    ...synced(r),
    workoutExerciseId: r.workout_exercise_id,
    position: r.position,
    weight: r.weight,
    weightUnit: oneOfOrNull(WEIGHT_UNITS, r.weight_unit, 'weight_unit'),
    reps: r.reps,
    rir: rirOrNull(r.rir),
    setType: oneOf(SET_TYPES, r.set_type, 'set_type'),
    completedAt: r.completed_at,
  };
}

export type RoutineRow = SyncedRow & { name: string; notes: string | null };
export const ROUTINE_COLUMNS = [...SYNCED, 'name', 'notes'] as const;

export function toRoutine(r: RoutineRow): Routine {
  return { ...synced(r), name: r.name, notes: r.notes };
}

export type RoutineExerciseRow = SyncedRow &
  TargetRow & { routine_id: string; exercise_id: string; position: number; notes: string | null };
export const ROUTINE_EXERCISE_COLUMNS = [
  ...SYNCED,
  'routine_id',
  'exercise_id',
  'position',
  'notes',
  ...TARGETS,
] as const;

export function toRoutineExercise(r: RoutineExerciseRow): RoutineExercise {
  return {
    ...synced(r),
    routineId: r.routine_id,
    exerciseId: r.exercise_id,
    position: r.position,
    notes: r.notes,
    targets: toTargets(r),
  };
}

/** Targets as the four column values, in TARGETS order. */
export function targetValues(t: Partial<Targets> | undefined): (number | null)[] {
  return [t?.sets ?? null, t?.repMin ?? null, t?.repMax ?? null, t?.rir ?? null];
}

export type SuggestionRow = SyncedRow & {
  workout_exercise_id: string;
  action: string;
  reason: string;
  weight: number | null;
  weight_unit: string | null;
  reps: string;
  target_rir: number;
  or_more: number;
  top_sets: number;
  rir_logged: number;
  rules_version: number;
  target_text: string;
  note: string | null;
  why: string;
};
export const SUGGESTION_COLUMNS = [
  ...SYNCED,
  'workout_exercise_id',
  'action',
  'reason',
  'weight',
  'weight_unit',
  'reps',
  'target_rir',
  'or_more',
  'top_sets',
  'rir_logged',
  'rules_version',
  'target_text',
  'note',
  'why',
] as const;

export function toSuggestion(r: SuggestionRow): SavedSuggestion {
  const rir = oneOf(RIR_VALUES, r.target_rir, 'target_rir');
  return {
    action: oneOf(PROGRESSION_ACTIONS, r.action, 'action'),
    reason: r.reason,
    weight: r.weight,
    unit: oneOfOrNull(WEIGHT_UNITS, r.weight_unit, 'weight_unit'),
    sets: numberList(r.reps, 'reps').map((reps) => ({ reps, rir })),
    orMore: bool(r.or_more),
    topSets: r.top_sets,
    rirLogged: bool(r.rir_logged),
    rulesVersion: r.rules_version,
    display: { target: r.target_text, note: r.note, why: r.why },
  };
}
