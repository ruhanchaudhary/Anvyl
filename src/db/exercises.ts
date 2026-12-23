import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import {
  cols,
  EXERCISE_COLUMNS,
  toExercise,
  toExerciseMuscle,
  type ExerciseMuscleRow,
  type ExerciseRow,
} from './rows';
import type { Equipment, Exercise, ExerciseMuscle, LoadType, WeightUnit } from './types';

export type NewExercise = {
  name: string;
  equipment: Equipment;
  loadType: LoadType;
  /** Optional: some bodyweight exercises have none. When set, it has a unit. */
  loadIncrement?: { amount: number; unit: WeightUnit } | null;
  /** Defaults to true: exercises the user makes. Step 5's starter list sets false. */
  isCustom?: boolean;
  muscles: readonly ExerciseMuscle[];
};

export async function createExerciseTx(
  db: Db,
  tx: SqlExecutor,
  input: NewExercise,
): Promise<Exercise> {
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO exercises (id, name, equipment, load_type, load_increment, load_increment_unit,
       is_custom, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.name.trim(),
      input.equipment,
      input.loadType,
      input.loadIncrement?.amount ?? null,
      input.loadIncrement?.unit ?? null,
      input.isCustom === false ? 0 : 1,
      now,
      now,
    ],
  );
  for (const m of input.muscles) {
    await tx.run(
      `INSERT INTO exercise_muscles (id, exercise_id, muscle_key, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [db.newId(), id, m.muscle, m.role, now, now],
    );
  }
  const created = await readExercise(tx, id);
  if (created === null) throw new NotFoundError('Exercise', id);
  return created;
}

/** Creates an exercise and its muscles in one transaction. */
export function createExercise(db: Db, input: NewExercise): Promise<Exercise> {
  return db.driver.transaction((tx) => createExerciseTx(db, tx, input));
}

/** An exercise that isn't deleted, archived or not. */
export function getExercise(db: Db, id: string): Promise<Exercise | null> {
  return db.driver.transaction((tx) => readExercise(tx, id));
}

/** Exercises that aren't deleted, by name. Archived ones only when asked. */
export function listExercises(
  db: Db,
  options: { includeArchived?: boolean } = {},
): Promise<Exercise[]> {
  return db.driver.transaction(async (tx) => {
    const rows = await tx.all<ExerciseRow>(
      `SELECT ${cols('e', EXERCISE_COLUMNS)} FROM exercises e
       WHERE e.deleted_at IS NULL ${options.includeArchived === true ? '' : 'AND e.is_archived = 0'}
       ORDER BY e.name COLLATE NOCASE, e.id`,
    );
    const muscles = await musclesFor(
      tx,
      rows.map((r) => r.id),
    );
    return rows.map((r) => toExercise(r, muscles.get(r.id) ?? []));
  });
}

/**
 * Archiving hides an exercise from lists but keeps it, so old workouts that used it are
 * unchanged.
 */
export async function setExerciseArchived(db: Db, id: string, archived: boolean): Promise<void> {
  const { changes } = await db.driver.run(
    'UPDATE exercises SET is_archived = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [archived ? 1 : 0, nowIso(db), id],
  );
  if (changes === 0) throw new NotFoundError('Exercise', id);
}

export async function deleteExerciseTx(db: Db, tx: SqlExecutor, id: string): Promise<void> {
  const used = await tx.first<{ n: number }>(
    `SELECT
       (SELECT COUNT(*) FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
        WHERE we.exercise_id = ?1 AND we.deleted_at IS NULL AND w.deleted_at IS NULL)
     + (SELECT COUNT(*) FROM routine_exercises re JOIN routines r ON r.id = re.routine_id
        WHERE re.exercise_id = ?1 AND re.deleted_at IS NULL AND r.deleted_at IS NULL) AS n`,
    [id],
  );
  if ((used?.n ?? 0) > 0) {
    throw new InvalidOperationError(
      'This exercise is used in a workout or routine. Archive it instead, so history stays intact.',
    );
  }
  const now = nowIso(db);
  const { changes } = await tx.run(
    'UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Exercise', id);
  await tx.run(
    `UPDATE exercise_muscles SET deleted_at = ?, updated_at = ?
     WHERE exercise_id = ? AND deleted_at IS NULL`,
    [now, now, id],
  );
}

/** Soft-deletes an exercise nothing uses. Use archiving for one that has history. */
export function deleteExercise(db: Db, id: string): Promise<void> {
  return db.driver.transaction((tx) => deleteExerciseTx(db, tx, id));
}

async function readExercise(tx: SqlExecutor, id: string): Promise<Exercise | null> {
  const row = await tx.first<ExerciseRow>(
    `SELECT ${cols('e', EXERCISE_COLUMNS)} FROM exercises e WHERE e.id = ? AND e.deleted_at IS NULL`,
    [id],
  );
  if (row === null) return null;
  const muscles = await musclesFor(tx, [id]);
  return toExercise(row, muscles.get(id) ?? []);
}

/** Live muscle links for these exercises: primary first, then by muscle. */
export async function musclesFor(
  tx: SqlExecutor,
  exerciseIds: readonly string[],
): Promise<Map<string, ExerciseMuscle[]>> {
  const result = new Map<string, ExerciseMuscle[]>();
  if (exerciseIds.length === 0) return result;
  const rows = await tx.all<ExerciseMuscleRow>(
    `SELECT exercise_id, muscle_key, role FROM exercise_muscles
     WHERE deleted_at IS NULL AND exercise_id IN (${exerciseIds.map(() => '?').join(', ')})
     ORDER BY role = 'secondary', muscle_key`,
    exerciseIds,
  );
  for (const r of rows) {
    const list = result.get(r.exercise_id) ?? [];
    list.push(toExerciseMuscle(r));
    result.set(r.exercise_id, list);
  }
  return result;
}
