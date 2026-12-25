import { adjustedEnd } from '../workout/restRules';
import type { Db } from './context';
import type { SqlExecutor } from './driver';
import type { IsoTime } from './types';

/** The rest that is running or just ended. The time left is always worked out from `endsAt`. */
export type Rest = { workoutId: string; endsAt: IsoTime };

async function read(tx: SqlExecutor): Promise<Rest | null> {
  // A rest ends with its workout, and with the set that started it. Forgetting it here, not only
  // hiding it, keeps undoing a deleted set from starting it again.
  await tx.run(
    `DELETE FROM rest_timer WHERE
       NOT EXISTS (SELECT 1 FROM workouts w
         WHERE w.id = workout_id AND w.ended_at IS NULL AND w.deleted_at IS NULL)
       OR (set_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sets s
         WHERE s.id = set_id AND s.deleted_at IS NULL))`,
  );
  const row = await tx.first<{ workout_id: string; ends_at: string }>(
    'SELECT workout_id, ends_at FROM rest_timer',
  );
  return row && { workoutId: row.workout_id, endsAt: row.ends_at };
}

/** Read this after deleting sets or exercises and after ending a workout, to stop its rest too. */
export function getRest(db: Db): Promise<Rest | null> {
  return db.driver.transaction(read);
}

/** Starts a rest, in place of any that is running. */
export function startRest(
  db: Db,
  input: { workoutId: string; setId: string | null; from: Date; seconds: number },
): Promise<Rest | null> {
  const endsAt = new Date(input.from.getTime() + input.seconds * 1000).toISOString();
  return db.driver.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO rest_timer (id, workout_id, set_id, ends_at) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET workout_id = excluded.workout_id,
         set_id = excluded.set_id, ends_at = excluded.ends_at`,
      [input.workoutId, input.setId, endsAt],
    );
    return read(tx);
  });
}

/** Adds or takes off time. Taking off more than is left ends the rest. */
export function adjustRest(db: Db, seconds: number): Promise<Rest | null> {
  return db.driver.transaction(async (tx) => {
    const rest = await read(tx);
    if (rest === null) return null;
    const end = adjustedEnd(new Date(rest.endsAt), db.now(), seconds);
    if (end === null) await tx.run('DELETE FROM rest_timer');
    else await tx.run('UPDATE rest_timer SET ends_at = ?', [end.toISOString()]);
    return read(tx);
  });
}

export async function clearRest(db: Db): Promise<null> {
  await db.driver.run('DELETE FROM rest_timer');
  return null;
}
