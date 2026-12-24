import { nowIso, type Db } from './context';
import type { SqlExecutor, SqlValue } from './driver';
import { NotFoundError } from './errors';
import { nextPosition, reorder, SETS } from './positions';
import { cols, SET_COLUMNS, toSet, type SetRow } from './rows';
import type { Rir, SetRecord, SetType, WeightUnit } from './types';

export type NewSet = {
  /** As entered; never converted. Give a unit with a weight, and none without. */
  weight: number | null;
  weightUnit: WeightUnit | null;
  reps: number | null;
  /** 0 to 5, where 5 means "5 or more". Leave blank as `null`; it is never treated as 0. */
  rir: Rir | null;
  setType?: SetType;
  /** When the set was done. Leave out or `null` for a set not done yet. */
  completedAt?: Date | null;
};

export type SetChanges = Partial<NewSet>;

/** Only the entered values, dropping anything else on the object. */
export function setValues(input: NewSet): NewSet {
  const { weight, weightUnit, reps, rir, setType } = input;
  return { weight, weightUnit, reps, rir, setType };
}

export async function addSetTx(
  db: Db,
  tx: SqlExecutor,
  workoutExerciseId: string,
  input: NewSet,
): Promise<SetRecord> {
  await mustBeLiveWorkoutExercise(tx, workoutExerciseId);
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO sets (id, workout_exercise_id, position, weight, weight_unit, reps, rir,
       set_type, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      workoutExerciseId,
      await nextPosition(tx, SETS, workoutExerciseId),
      input.weight,
      input.weightUnit,
      input.reps,
      input.rir,
      input.setType ?? 'working',
      input.completedAt?.toISOString() ?? null,
      now,
      now,
    ],
  );
  return mustReadSet(tx, id);
}

/** Adds a set after the exercise's last one. */
export function addSet(db: Db, workoutExerciseId: string, input: NewSet): Promise<SetRecord> {
  return db.driver.transaction((tx) => addSetTx(db, tx, workoutExerciseId, input));
}

/** Changes only the fields given. `rir: null` clears RIR; leaving `rir` out keeps it. */
export function updateSet(db: Db, id: string, changes: SetChanges): Promise<SetRecord> {
  return db.driver.transaction((tx) => updateSetTx(db, tx, id, changes));
}

export async function updateSetTx(
  db: Db,
  tx: SqlExecutor,
  id: string,
  changes: SetChanges,
): Promise<SetRecord> {
  await mustReadSet(tx, id);
  const assignments: string[] = [];
  const values: SqlValue[] = [];
  const assign = (column: string, value: SqlValue) => {
    assignments.push(`${column} = ?`);
    values.push(value);
  };
  if (changes.weight !== undefined) assign('weight', changes.weight);
  if (changes.weightUnit !== undefined) assign('weight_unit', changes.weightUnit);
  if (changes.reps !== undefined) assign('reps', changes.reps);
  if (changes.rir !== undefined) assign('rir', changes.rir);
  if (changes.setType !== undefined) assign('set_type', changes.setType);
  if (changes.completedAt !== undefined) {
    assign('completed_at', changes.completedAt?.toISOString() ?? null);
  }
  assign('updated_at', nowIso(db));
  await tx.run(`UPDATE sets SET ${assignments.join(', ')} WHERE id = ?`, [...values, id]);
  return mustReadSet(tx, id);
}

/** Soft-deletes a set. The others keep their order. */
export async function deleteSet(db: Db, id: string): Promise<void> {
  const now = nowIso(db);
  const { changes } = await db.driver.run(
    'UPDATE sets SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Set', id);
}

/** Puts an exercise's sets in this order, in one transaction. */
export function reorderSets(
  db: Db,
  workoutExerciseId: string,
  orderedIds: readonly string[],
): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustBeLiveWorkoutExercise(tx, workoutExerciseId);
    await reorder(tx, SETS, workoutExerciseId, orderedIds, nowIso(db));
  });
}

/** A workout exercise's live sets, in order. */
export function getSets(db: Db, workoutExerciseId: string): Promise<SetRecord[]> {
  return db.driver
    .all<SetRow>(
      `SELECT ${cols('s', SET_COLUMNS)} FROM sets s
       WHERE s.workout_exercise_id = ? AND s.deleted_at IS NULL ORDER BY s.position`,
      [workoutExerciseId],
    )
    .then((rows) => rows.map(toSet));
}

async function mustBeLiveWorkoutExercise(tx: SqlExecutor, id: string): Promise<void> {
  const row = await tx.first<{ id: string }>(
    `SELECT we.id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
     WHERE we.id = ? AND we.deleted_at IS NULL AND w.deleted_at IS NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError('Workout exercise', id);
}

async function mustReadSet(tx: SqlExecutor, id: string): Promise<SetRecord> {
  const row = await tx.first<SetRow>(
    `SELECT ${cols('s', SET_COLUMNS)} FROM sets s WHERE s.id = ? AND s.deleted_at IS NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError('Set', id);
  return toSet(row);
}
