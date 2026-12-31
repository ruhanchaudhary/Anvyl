import type { Db } from './context';
import { InvalidOperationError } from './errors';
import { oneOf } from './parse';
import {
  cols,
  SET_COLUMNS,
  toSet,
  toWorkout,
  toWorkoutExercise,
  WORKOUT_COLUMNS,
  WORKOUT_EXERCISE_COLUMNS,
  type SetRow,
  type WorkoutExerciseRow,
  type WorkoutRow,
} from './rows';
import { readWorkout } from './workouts';
import {
  EQUIPMENT,
  LOAD_TYPES,
  type Equipment,
  type IsoTime,
  type LoadType,
  type LocalDate,
  type SetRecord,
  type Workout,
  type WorkoutExercise,
} from './types';

// Queries for Profile. Deleted workouts, exercises and sets never appear. Exercises that were
// archived or deleted after being used still appear in the workouts that used them.

export type WorkoutSummary = Workout & { exerciseCount: number; completedSetCount: number };

/** Where the next page starts: the last workout of the page before. */
export type WorkoutCursor = { localDate: LocalDate; startedAt: IsoTime; id: string };

export type WorkoutPage = { workouts: WorkoutSummary[]; next: WorkoutCursor | null };

/**
 * Finished workouts, newest first, `limit` at a time. Pass the last page's `next` for more. The local
 * date comes before the start time, so after a flight west a week still stays in one piece.
 */
export async function listFinishedWorkouts(
  db: Db,
  options: { limit?: number; after?: WorkoutCursor | null } = {},
): Promise<WorkoutPage> {
  const limit = options.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new InvalidOperationError('Page size must be a whole number from 1 to 200.');
  }
  const after = options.after ?? null;
  const rows = await db.driver.all<
    WorkoutRow & { exercise_count: number; completed_set_count: number }
  >(
    `SELECT ${cols('w', WORKOUT_COLUMNS)},
       (SELECT COUNT(*) FROM workout_exercises we
        WHERE we.workout_id = w.id AND we.deleted_at IS NULL) AS exercise_count,
       (SELECT COUNT(*) FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
        WHERE we.workout_id = w.id AND we.deleted_at IS NULL AND s.deleted_at IS NULL
          AND s.completed_at IS NOT NULL) AS completed_set_count
     FROM workouts w
     WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL
       ${after === null ? '' : 'AND (w.local_date, w.started_at, w.id) < (?, ?, ?)'}
     ORDER BY w.local_date DESC, w.started_at DESC, w.id DESC
     LIMIT ?`,
    after === null ? [limit + 1] : [after.localDate, after.startedAt, after.id, limit + 1],
  );
  const page = rows.slice(0, limit).map((r) => ({
    ...toWorkout(r),
    exerciseCount: r.exercise_count,
    completedSetCount: r.completed_set_count,
  }));
  const last = page[page.length - 1];
  return {
    workouts: page,
    next:
      rows.length > limit && last !== undefined
        ? { localDate: last.localDate, startedAt: last.startedAt, id: last.id }
        : null,
  };
}

export type ExerciseInfo = {
  id: string;
  name: string;
  equipment: Equipment;
  loadType: LoadType;
  isArchived: boolean;
};

export type WorkoutDetail = {
  workout: Workout;
  exercises: (WorkoutExercise & { exercise: ExerciseInfo; sets: SetRecord[] })[];
};

/** One workout with its exercises and sets in order, or null if missing or deleted. */
export function getWorkoutDetail(db: Db, id: string): Promise<WorkoutDetail | null> {
  return db.driver.transaction(async (tx) => {
    const workout = await readWorkout(tx, id);
    if (workout === null) return null;
    const exerciseRows = await tx.all<
      WorkoutExerciseRow & {
        e_name: string;
        e_equipment: string;
        e_load_type: string;
        e_archived: number;
      }
    >(
      `SELECT ${cols('we', WORKOUT_EXERCISE_COLUMNS)}, e.name AS e_name,
         e.equipment AS e_equipment, e.load_type AS e_load_type, e.is_archived AS e_archived
       FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL
       ORDER BY we.position`,
      [id],
    );
    const setRows = await tx.all<SetRow>(
      `SELECT ${cols('s', SET_COLUMNS)} FROM sets s
       JOIN workout_exercises we ON we.id = s.workout_exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL AND s.deleted_at IS NULL
       ORDER BY s.position`,
      [id],
    );
    const sets = setRows.map(toSet);
    return {
      workout,
      exercises: exerciseRows.map((r) => ({
        ...toWorkoutExercise(r),
        exercise: {
          id: r.exercise_id,
          name: r.e_name,
          equipment: oneOf(EQUIPMENT, r.e_equipment, 'equipment'),
          loadType: oneOf(LOAD_TYPES, r.e_load_type, 'load_type'),
          isArchived: r.e_archived === 1,
        },
        sets: sets.filter((s) => s.workoutExerciseId === r.id),
      })),
    };
  });
}

export type ExerciseSet = SetRecord & {
  workoutId: string;
  workoutStartedAt: IsoTime;
  workoutEndedAt: IsoTime | null;
  localDate: LocalDate;
};

/**
 * Completed sets of one exercise, newest workout first and in set order within a workout.
 * Finished workouts only, unless `includeUnfinished`. `limit` counts sets.
 */
export async function getSetsForExercise(
  db: Db,
  exerciseId: string,
  options: { limit?: number; includeUnfinished?: boolean } = {},
): Promise<ExerciseSet[]> {
  const limit = options.limit ?? 500;
  const rows = await db.driver.all<
    SetRow & { w_id: string; w_started_at: string; w_ended_at: string | null; w_local_date: string }
  >(
    `SELECT ${cols('s', SET_COLUMNS)}, w.id AS w_id, w.started_at AS w_started_at,
       w.ended_at AS w_ended_at, w.local_date AS w_local_date
     FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     JOIN sets s ON s.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND we.deleted_at IS NULL AND w.deleted_at IS NULL
       AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL
       ${options.includeUnfinished === true ? '' : 'AND w.ended_at IS NOT NULL'}
     ORDER BY w.started_at DESC, w.id DESC, we.position, s.position
     LIMIT ?`,
    [exerciseId, limit],
  );
  return rows.map((r) => ({
    ...toSet(r),
    workoutId: r.w_id,
    workoutStartedAt: r.w_started_at,
    workoutEndedAt: r.w_ended_at,
    localDate: r.w_local_date,
  }));
}
