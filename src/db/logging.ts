import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import { nextPosition, reorder, SETS, WORKOUT_EXERCISES, type Ordered } from './positions';
import { addSetTx, setValues, updateSetTx, type NewSet } from './sets';
import type { SetRecord, Workout } from './types';
import { mustReadWorkout } from './workouts';

// What the live workout does beyond adding and editing. A set that isn't done yet is a row with no
// completed time; an exercise has at most one of those, after its done sets.

type SetInput = Omit<NewSet, 'completedAt'>;

async function undoneId(tx: SqlExecutor, workoutExerciseId: string): Promise<string | null> {
  const row = await tx.first<{ id: string }>(
    `SELECT id FROM sets
     WHERE workout_exercise_id = ? AND completed_at IS NULL AND deleted_at IS NULL
     ORDER BY position LIMIT 1`,
    [workoutExerciseId],
  );
  return row?.id ?? null;
}

/**
 * Keeps what has been entered for a set that isn't done yet, so it survives closing the app.
 * `null` forgets it.
 */
export function saveUndoneSet(
  db: Db,
  workoutExerciseId: string,
  input: SetInput | null,
): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const id = await undoneId(tx, workoutExerciseId);
    if (input === null) {
      const now = nowIso(db);
      if (id !== null) {
        await tx.run('UPDATE sets SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
      }
    } else if (id === null) {
      await addSetTx(db, tx, workoutExerciseId, setValues(input));
    } else {
      await updateSetTx(db, tx, id, setValues(input));
    }
  });
}

/** Saves a set as done now, using the exercise's undone set if there is one. */
export function logSet(db: Db, workoutExerciseId: string, input: SetInput): Promise<SetRecord> {
  return db.driver.transaction(async (tx) => {
    const id = await undoneId(tx, workoutExerciseId);
    const done = { ...setValues(input), completedAt: db.now() };
    return id === null ? addSetTx(db, tx, workoutExerciseId, done) : updateSetTx(db, tx, id, done);
  });
}

/** Brings a deleted row back where it was among the live ones. */
export async function restoreRow(
  db: Db,
  tx: SqlExecutor,
  o: Ordered,
  id: string,
  what: string,
): Promise<string> {
  const row = await tx.first<{ parent: string; position: number; deleted_at: string }>(
    `SELECT ${o.parent} AS parent, position, deleted_at FROM ${o.table}
     WHERE id = ? AND deleted_at IS NOT NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError(`Deleted ${what}`, id);
  const live = await tx.all<{ id: string; position: number }>(
    `SELECT id, position FROM ${o.table}
     WHERE ${o.parent} = ? AND deleted_at IS NULL ORDER BY position`,
    [row.parent],
  );
  // Another row may have its old position by now, so it comes back last and then moves.
  await tx.run(`UPDATE ${o.table} SET deleted_at = NULL, position = ? WHERE id = ?`, [
    await nextPosition(tx, o, row.parent),
    id,
  ]);
  const before = live.filter((r) => r.position < row.position).map((r) => r.id);
  const after = live.filter((r) => r.position >= row.position).map((r) => r.id);
  await reorder(tx, o, row.parent, [...before, id, ...after], nowIso(db));
  return row.deleted_at;
}

/** Undoes `deleteSet`. */
export function restoreSet(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await restoreRow(db, tx, SETS, id, 'set');
  });
}

/** Undoes `removeWorkoutExercise`: the exercise, and the sets and suggestion deleted with it. */
export function restoreWorkoutExercise(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const deletedAt = await restoreRow(db, tx, WORKOUT_EXERCISES, id, 'workout exercise');
    await tx.run(
      `UPDATE sets SET deleted_at = NULL, updated_at = ?
       WHERE workout_exercise_id = ? AND deleted_at = ?`,
      [nowIso(db), id, deletedAt],
    );
    await tx.run(
      `UPDATE suggestions SET deleted_at = NULL, updated_at = ?
       WHERE workout_exercise_id = ? AND deleted_at = ?`,
      [nowIso(db), id, deletedAt],
    );
  });
}

/**
 * Ends the workout in progress, leaving out sets that aren't done and exercises with none done.
 * Those exercises keep their suggestions, which count as not done.
 * `endedAt` is moved to the start if a changed clock puts it earlier. Refuses an empty workout.
 */
export function finishLoggedWorkout(db: Db, id: string, endedAt: Date): Promise<Workout> {
  return db.driver.transaction(async (tx) => {
    const workout = await mustReadWorkout(tx, id);
    if (workout.endedAt !== null) {
      throw new InvalidOperationError('This workout is already finished.');
    }
    const now = nowIso(db);
    await tx.run(
      `UPDATE sets SET deleted_at = ?, updated_at = ?
       WHERE deleted_at IS NULL AND completed_at IS NULL AND workout_exercise_id IN
         (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
      [now, now, id],
    );
    await tx.run(
      `UPDATE workout_exercises SET deleted_at = ?, updated_at = ?
       WHERE workout_id = ? AND deleted_at IS NULL AND NOT EXISTS
         (SELECT 1 FROM sets s
          WHERE s.workout_exercise_id = workout_exercises.id AND s.deleted_at IS NULL)`,
      [now, now, id],
    );
    const left = await tx.first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL',
      [id],
    );
    if ((left?.n ?? 0) === 0) {
      throw new InvalidOperationError('No sets are done. Discard this workout instead.');
    }
    const end = endedAt.toISOString();
    await tx.run('UPDATE workouts SET ended_at = ?, updated_at = ? WHERE id = ?', [
      end < workout.startedAt ? workout.startedAt : end,
      now,
      id,
    ]);
    return mustReadWorkout(tx, id);
  });
}
