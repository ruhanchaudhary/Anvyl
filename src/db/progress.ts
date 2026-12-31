import type { Db } from './context';
import { InvalidOperationError } from './errors';
import { oneOf } from './parse';
import { cols, SET_COLUMNS, toExerciseMuscle, toSet, type SetRow } from './rows';
import {
  LOAD_TYPES,
  WEIGHT_ENTRIES,
  type ExerciseMuscle,
  type IsoTime,
  type LoadType,
  type LocalDate,
  type SetRecord,
  type WeightEntry,
} from './types';

export type ProgressSet = SetRecord & {
  workoutId: string;
  localDate: LocalDate;
  workoutStartedAt: IsoTime;
  workoutEndedAt: IsoTime | null;
  exerciseId: string;
  exerciseName: string;
  loadType: LoadType;
  /** Whether each set's weight is the whole load, or for one hand of a pair. */
  weightEntry: WeightEntry;
  /** The exercise's live muscle links, primary first. Empty if it has none. */
  muscles: ExerciseMuscle[];
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Every live set in workouts whose local date is from `from` to `to`, inclusive, with its
 * exercise and muscle roles, in one query. Includes warm-ups, sets not yet done and the workout
 * in progress: this returns raw data, and the math that filters and counts it belongs in
 * src/science/. Deleted workouts, workout exercises and sets are left out; archived exercises
 * stay in.
 */
export async function getSetsBetween(
  db: Db,
  from: LocalDate,
  to: LocalDate,
): Promise<ProgressSet[]> {
  if (!DATE.test(from) || !DATE.test(to)) {
    throw new InvalidOperationError('Dates must be YYYY-MM-DD.');
  }
  if (from > to) throw new InvalidOperationError('The start date is after the end date.');

  const rows = await db.driver.all<
    SetRow & {
      w_id: string;
      w_local_date: string;
      w_started_at: string;
      w_ended_at: string | null;
      e_id: string;
      e_name: string;
      e_load_type: string;
      e_weight_entry: string;
      muscle_key: string | null;
      role: string | null;
      level: number | null;
    }
  >(
    `SELECT ${cols('s', SET_COLUMNS)},
       w.id AS w_id, w.local_date AS w_local_date, w.started_at AS w_started_at,
       w.ended_at AS w_ended_at, e.id AS e_id, e.name AS e_name, e.load_type AS e_load_type,
       e.weight_entry AS e_weight_entry, em.muscle_key, em.role, em.level
     FROM workouts w
     JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
     JOIN sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL
     JOIN exercises e ON e.id = we.exercise_id
     LEFT JOIN exercise_muscles em ON em.exercise_id = e.id AND em.deleted_at IS NULL
     WHERE w.deleted_at IS NULL AND w.local_date BETWEEN ? AND ?
     ORDER BY w.local_date, w.started_at, w.id, we.position, s.position,
       em.role = 'secondary', em.level, em.muscle_key`,
    [from, to],
  );

  // One row per set and muscle; fold each set's muscles together.
  const result: ProgressSet[] = [];
  for (const r of rows) {
    let current = result[result.length - 1];
    if (current === undefined || current.id !== r.id) {
      current = {
        ...toSet(r),
        workoutId: r.w_id,
        localDate: r.w_local_date,
        workoutStartedAt: r.w_started_at,
        workoutEndedAt: r.w_ended_at,
        exerciseId: r.e_id,
        exerciseName: r.e_name,
        loadType: oneOf(LOAD_TYPES, r.e_load_type, 'load_type'),
        weightEntry: oneOf(WEIGHT_ENTRIES, r.e_weight_entry, 'weight_entry'),
        muscles: [],
      };
      result.push(current);
    }
    if (r.muscle_key !== null && r.role !== null) {
      current.muscles.push(
        toExerciseMuscle({
          exercise_id: r.e_id,
          muscle_key: r.muscle_key,
          role: r.role,
          level: r.level,
        }),
      );
    }
  }
  return result;
}
