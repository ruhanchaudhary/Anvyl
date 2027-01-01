import type { Db } from './context';
import { cols, SET_COLUMNS, TARGETS, toSet, toTargets, type SetRow, type TargetRow } from './rows';
import type { IsoTime, LocalDate, SetRecord, Targets } from './types';

export type ExerciseSession = {
  workoutId: string;
  localDate: LocalDate;
  workoutStartedAt: IsoTime;
  /** Done sets of every type, in order, each with the targets saved for it that day. */
  sets: (SetRecord & { targets: Targets })[];
};

/**
 * Every finished workout with a done working set of this exercise, newest first, for
 * `suggestNext`, which may need one from long ago. An exercise listed twice in a workout is one session. Raw data: the math that
 * filters and judges it belongs in src/science/.
 */
export async function getExerciseSessions(db: Db, exerciseId: string): Promise<ExerciseSession[]> {
  const rows = await db.driver.all<
    SetRow & TargetRow & { w_id: string; w_local_date: string; w_started_at: string }
  >(
    `SELECT ${cols('s', SET_COLUMNS)}, ${cols('we', TARGETS)},
       w.id AS w_id, w.local_date AS w_local_date, w.started_at AS w_started_at
     FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     JOIN sets s ON s.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND we.deleted_at IS NULL
       AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
       AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL
     ORDER BY w.started_at DESC, w.id DESC, we.position, s.position`,
    [exerciseId],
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
  return sessions.filter(({ sets }) => sets.some((s) => s.setType === 'working'));
}
