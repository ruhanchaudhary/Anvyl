import type { Db } from './context';
import { InvalidOperationError } from './errors';
import { cols, SET_COLUMNS, TARGETS, toSet, toTargets, type SetRow, type TargetRow } from './rows';
import type { IsoTime, LocalDate, SetRecord, Targets } from './types';

export type ExerciseSession = {
  workoutId: string;
  localDate: LocalDate;
  workoutStartedAt: IsoTime;
  /** Done sets of every type, in order, each with the targets saved for it that day. */
  sets: (SetRecord & { targets: Targets })[];
};

/** Enough to find two sessions for one rep range among sessions for others. */
const DEFAULT_LIMIT = 20;

/**
 * The latest finished workouts with a done working set of this exercise, newest first, for
 * `suggestNext`. An exercise listed twice in a workout is one session. Raw data: the math that
 * filters and judges it belongs in src/science/.
 */
export async function getExerciseSessions(
  db: Db,
  exerciseId: string,
  limit = DEFAULT_LIMIT,
): Promise<ExerciseSession[]> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new InvalidOperationError('The number of sessions must be a whole number above 0.');
  }
  const rows = await db.driver.all<
    SetRow & TargetRow & { w_id: string; w_local_date: string; w_started_at: string }
  >(
    `WITH recent AS (
       SELECT w.id, w.local_date, w.started_at FROM workouts w
       WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL
         AND EXISTS (
           SELECT 1 FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
           WHERE we.workout_id = w.id AND we.exercise_id = ? AND we.deleted_at IS NULL
             AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type = 'working')
       ORDER BY w.started_at DESC, w.id DESC LIMIT ?)
     SELECT ${cols('s', SET_COLUMNS)}, ${cols('we', TARGETS)},
       r.id AS w_id, r.local_date AS w_local_date, r.started_at AS w_started_at
     FROM recent r
     JOIN workout_exercises we ON we.workout_id = r.id
     JOIN sets s ON s.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND we.deleted_at IS NULL
       AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL
     ORDER BY r.started_at DESC, r.id DESC, we.position, s.position`,
    [exerciseId, limit, exerciseId],
  );
  const sessions: ExerciseSession[] = [];
  for (const r of rows) {
    let current = sessions[sessions.length - 1];
    if (current === undefined || current.workoutId !== r.w_id) {
      current = {
        workoutId: r.w_id,
        localDate: r.w_local_date,
        workoutStartedAt: r.w_started_at,
        sets: [],
      };
      sessions.push(current);
    }
    current.sets.push({ ...toSet(r), targets: toTargets(r) });
  }
  return sessions;
}
