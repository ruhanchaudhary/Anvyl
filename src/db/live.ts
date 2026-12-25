import type { Db } from './context';
import { oneOf, rirOrNull } from './parse';
import { SET_TYPES, type IsoTime, type Rir, type SetType } from './types';

export type LiveSet = {
  id: string;
  exerciseId: string;
  setType: SetType;
  rir: Rir | null;
  completedAt: IsoTime | null;
};

export type LiveWorkout = {
  workoutId: string;
  title: string;
  startedAt: IsoTime;
  /** Every live set, in exercise then set order, done or not. */
  sets: LiveSet[];
};

/**
 * The workout in progress with each set's exercise, type, RIR and completed time, in one query. A later
 * step uses it to animate workout intensity; the math for that belongs in src/science/.
 */
export async function getLiveWorkout(db: Db): Promise<LiveWorkout | null> {
  const rows = await db.driver.all<{
    workout_id: string;
    title: string;
    started_at: string;
    set_id: string | null;
    exercise_id: string | null;
    set_type: string | null;
    rir: number | null;
    completed_at: string | null;
  }>(
    `SELECT w.id AS workout_id, w.title, w.started_at,
       s.id AS set_id, we.exercise_id, s.set_type, s.rir, s.completed_at
     FROM workouts w
     LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
     LEFT JOIN sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL
     WHERE w.ended_at IS NULL AND w.deleted_at IS NULL
     ORDER BY we.position, s.position`,
  );
  const first = rows[0];
  if (first === undefined) return null;
  return {
    workoutId: first.workout_id,
    title: first.title,
    startedAt: first.started_at,
    sets: rows.flatMap((r) =>
      r.set_id === null || r.exercise_id === null
        ? []
        : [
            {
              id: r.set_id,
              exerciseId: r.exercise_id,
              setType: oneOf(SET_TYPES, r.set_type, 'set_type'),
              rir: rirOrNull(r.rir),
              completedAt: r.completed_at,
            },
          ],
    ),
  };
}
