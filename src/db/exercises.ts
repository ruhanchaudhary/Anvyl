import { nowIso, type Db } from './context';
import type { SqlExecutor, SqlValue } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import {
  cols,
  EXERCISE_COLUMNS,
  toExercise,
  toExerciseMuscle,
  type ExerciseMuscleRow,
  type ExerciseRow,
} from './rows';
import type {
  Equipment,
  Exercise,
  ExerciseMuscle,
  IsoTime,
  LoadType,
  Movement,
  WeightEntry,
  WeightUnit,
} from './types';

/** What a user can set on a custom exercise. */
export type ExerciseInput = {
  name: string;
  /** Other names to search by. Blank ones are dropped. */
  nicknames?: readonly string[];
  equipment: Equipment;
  loadType: LoadType;
  /** Defaults to compound. */
  movement?: Movement;
  /** Defaults to total. */
  weightEntry?: WeightEntry;
  /** Optional: some bodyweight exercises have none. When set, it has a unit. */
  loadIncrement?: { amount: number; unit: WeightUnit } | null;
  muscles: readonly ExerciseMuscle[];
};

/** The columns an `ExerciseInput` sets, in the order both statements below use. */
function inputValues(input: ExerciseInput): SqlValue[] {
  const nicknames = (input.nicknames ?? []).map((n) => n.trim()).filter((n) => n !== '');
  return [
    input.name.trim(),
    JSON.stringify(nicknames),
    input.equipment,
    input.loadType,
    input.movement ?? 'compound',
    input.weightEntry ?? 'total',
    input.loadIncrement?.amount ?? null,
    input.loadIncrement?.unit ?? null,
  ];
}

const levelOf = (m: ExerciseMuscle) => (m.role === 'secondary' ? m.level : null);

/** Always makes a custom exercise. Built-in ones only come from migrations. */
export async function createExerciseTx(
  db: Db,
  tx: SqlExecutor,
  input: ExerciseInput,
): Promise<Exercise> {
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO exercises (id, name, nicknames, equipment, load_type, movement, weight_entry,
       load_increment, load_increment_unit, is_custom, is_archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
    [id, ...inputValues(input), now, now],
  );
  await insertMuscles(db, tx, id, input.muscles, now);
  return mustRead(tx, id);
}

async function insertMuscles(
  db: Db,
  tx: SqlExecutor,
  exerciseId: string,
  muscles: readonly ExerciseMuscle[],
  now: IsoTime,
): Promise<void> {
  for (const m of muscles) {
    await tx.run(
      `INSERT INTO exercise_muscles (id, exercise_id, muscle_key, role, level, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [db.newId(), exerciseId, m.muscle, m.role, levelOf(m), now, now],
    );
  }
}

/**
 * Replaces a custom exercise's details and muscles in one transaction. Refuses built-in
 * exercises, which can only be hidden. Muscles aren't copied into workouts, so a muscle change
 * also changes how past sets are counted: the screen must say so first.
 */
export function updateExercise(db: Db, id: string, input: ExerciseInput): Promise<Exercise> {
  return db.driver.transaction(async (tx) => {
    const current = await mustRead(tx, id);
    refuseBuiltIn(current, 'edited');
    const now = nowIso(db);
    await tx.run(
      `UPDATE exercises SET name = ?, nicknames = ?, equipment = ?, load_type = ?, movement = ?,
         weight_entry = ?, load_increment = ?, load_increment_unit = ?, updated_at = ?
       WHERE id = ?`,
      [...inputValues(input), now, id],
    );
    // Only links that really changed are touched: the old one is soft-deleted, a new one added.
    const same = (a: ExerciseMuscle, b: ExerciseMuscle) =>
      a.muscle === b.muscle && a.role === b.role && levelOf(a) === levelOf(b);
    for (const old of current.muscles) {
      if (input.muscles.some((m) => same(m, old))) continue;
      await tx.run(
        `UPDATE exercise_muscles SET deleted_at = ?, updated_at = ?
         WHERE exercise_id = ? AND muscle_key = ? AND deleted_at IS NULL`,
        [now, now, id, old.muscle],
      );
    }
    const added = input.muscles.filter((m) => !current.muscles.some((old) => same(m, old)));
    await insertMuscles(db, tx, id, added, now);
    return mustRead(tx, id);
  });
}

function refuseBuiltIn(exercise: Exercise, action: 'edited' | 'deleted'): void {
  if (exercise.isCustom) return;
  throw new InvalidOperationError(`Built-in exercises can't be ${action}. Hide it instead.`);
}

/** Creates an exercise and its muscles in one transaction. */
export function createExercise(db: Db, input: ExerciseInput): Promise<Exercise> {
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
  refuseBuiltIn(await mustRead(tx, id), 'deleted');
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
  await tx.run('UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
  await tx.run(
    `UPDATE exercise_muscles SET deleted_at = ?, updated_at = ?
     WHERE exercise_id = ? AND deleted_at IS NULL`,
    [now, now, id],
  );
}

/** Soft-deletes a custom exercise nothing uses. Use archiving for one that has history. */
export function deleteExercise(db: Db, id: string): Promise<void> {
  return db.driver.transaction((tx) => deleteExerciseTx(db, tx, id));
}

async function mustRead(tx: SqlExecutor, id: string): Promise<Exercise> {
  const exercise = await readExercise(tx, id);
  if (exercise === null) throw new NotFoundError('Exercise', id);
  return exercise;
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

/** Live muscle links for these exercises: primary first, then by level and muscle. */
export async function musclesFor(
  tx: SqlExecutor,
  exerciseIds: readonly string[],
): Promise<Map<string, ExerciseMuscle[]>> {
  const result = new Map<string, ExerciseMuscle[]>();
  if (exerciseIds.length === 0) return result;
  const rows = await tx.all<ExerciseMuscleRow>(
    `SELECT exercise_id, muscle_key, role, level FROM exercise_muscles
     WHERE deleted_at IS NULL AND exercise_id IN (${exerciseIds.map(() => '?').join(', ')})
     ORDER BY role = 'secondary', level, muscle_key`,
    exerciseIds,
  );
  for (const r of rows) {
    const list = result.get(r.exercise_id) ?? [];
    list.push(toExerciseMuscle(r));
    result.set(r.exercise_id, list);
  }
  return result;
}
