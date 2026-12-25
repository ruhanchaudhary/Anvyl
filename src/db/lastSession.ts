import type { Db } from './context';
import { cols, SET_COLUMNS, toSet, type SetRow } from './rows';
import type { LocalDate, SetRecord } from './types';

export type LastSession = {
  localDate: LocalDate;
  /** Its done working and drop sets, in order. Warmups are left out. */
  sets: SetRecord[];
};

/** The latest finished workout with a done working set of this exercise, or null. */
export async function getLastSession(db: Db, exerciseId: string): Promise<LastSession | null> {
  const rows = await db.driver.all<SetRow & { w_local_date: string }>(
    `SELECT ${cols('s', SET_COLUMNS)}, w.local_date AS w_local_date
     FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     JOIN sets s ON s.workout_exercise_id = we.id
     WHERE we.exercise_id = ? AND we.deleted_at IS NULL
       AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup'
       AND w.id = (
         SELECT lw.id FROM workouts lw
         JOIN workout_exercises lwe ON lwe.workout_id = lw.id
         JOIN sets ls ON ls.workout_exercise_id = lwe.id
         WHERE lwe.exercise_id = ? AND lwe.deleted_at IS NULL
           AND lw.ended_at IS NOT NULL AND lw.deleted_at IS NULL
           AND ls.deleted_at IS NULL AND ls.completed_at IS NOT NULL AND ls.set_type = 'working'
         ORDER BY lw.started_at DESC, lw.id DESC LIMIT 1)
     ORDER BY we.position, s.position`,
    [exerciseId, exerciseId],
  );
  const first = rows[0];
  return first === undefined ? null : { localDate: first.w_local_date, sets: rows.map(toSet) };
}
