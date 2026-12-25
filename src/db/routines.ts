import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { NotFoundError } from './errors';
import { nextPosition, reorder, ROUTINE_EXERCISES } from './positions';
import {
  cols,
  ROUTINE_COLUMNS,
  ROUTINE_EXERCISE_COLUMNS,
  targetValues,
  toRoutine,
  toRoutineExercise,
  type RoutineExerciseRow,
  type RoutineRow,
} from './rows';
import type { Routine, RoutineExercise, Targets } from './types';

export type RoutineWithExercises = { routine: Routine; exercises: RoutineExercise[] };

type RoutineInput = { name: string; notes?: string | null };

export async function createRoutineTx(
  db: Db,
  tx: SqlExecutor,
  input: RoutineInput,
): Promise<Routine> {
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    'INSERT INTO routines (id, name, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, input.name.trim(), input.notes ?? null, now, now],
  );
  return mustReadRoutine(tx, id);
}

export function createRoutine(db: Db, input: RoutineInput): Promise<Routine> {
  return db.driver.transaction((tx) => createRoutineTx(db, tx, input));
}

/** A routine with its exercises in order, or null if it doesn't exist or is deleted. */
export function getRoutine(db: Db, id: string): Promise<RoutineWithExercises | null> {
  return db.driver.transaction(async (tx) => {
    const routine = await readRoutine(tx, id);
    if (routine === null) return null;
    const rows = await tx.all<RoutineExerciseRow>(
      `SELECT ${cols('re', ROUTINE_EXERCISE_COLUMNS)} FROM routine_exercises re
       WHERE re.routine_id = ? AND re.deleted_at IS NULL ORDER BY re.position`,
      [id],
    );
    return { routine, exercises: rows.map(toRoutineExercise) };
  });
}

export async function listRoutines(db: Db): Promise<Routine[]> {
  const rows = await db.driver.all<RoutineRow>(
    `SELECT ${cols('r', ROUTINE_COLUMNS)} FROM routines r
     WHERE r.deleted_at IS NULL ORDER BY r.name COLLATE NOCASE, r.id`,
  );
  return rows.map(toRoutine);
}

export function updateRoutine(
  db: Db,
  id: string,
  changes: { name?: string; notes?: string | null },
): Promise<Routine> {
  return db.driver.transaction(async (tx) => {
    const current = await mustReadRoutine(tx, id);
    await tx.run('UPDATE routines SET name = ?, notes = ?, updated_at = ? WHERE id = ?', [
      changes.name?.trim() || current.name,
      changes.notes === undefined ? current.notes : changes.notes,
      nowIso(db),
      id,
    ]);
    return mustReadRoutine(tx, id);
  });
}

/**
 * Soft-deletes a routine and its exercises. Workouts started from it keep their `routine_id` and
 * their own copies of its targets, so they are unchanged.
 */
export async function deleteRoutineTx(db: Db, tx: SqlExecutor, id: string): Promise<void> {
  const now = nowIso(db);
  const { changes } = await tx.run(
    'UPDATE routines SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Routine', id);
  await tx.run(
    `UPDATE routine_exercises SET deleted_at = ?, updated_at = ?
     WHERE routine_id = ? AND deleted_at IS NULL`,
    [now, now, id],
  );
}

export function deleteRoutine(db: Db, id: string): Promise<void> {
  return db.driver.transaction((tx) => deleteRoutineTx(db, tx, id));
}

export type RoutineExerciseInput = { notes?: string | null; targets?: Partial<Targets> };

/** Adds an exercise at the end of a routine. */
export function addRoutineExercise(
  db: Db,
  routineId: string,
  exerciseId: string,
  input: RoutineExerciseInput = {},
): Promise<RoutineExercise> {
  return db.driver.transaction((tx) => addRoutineExerciseTx(db, tx, routineId, exerciseId, input));
}

export async function addRoutineExerciseTx(
  db: Db,
  tx: SqlExecutor,
  routineId: string,
  exerciseId: string,
  input: RoutineExerciseInput,
): Promise<RoutineExercise> {
  await mustReadRoutine(tx, routineId);
  const exercise = await tx.first<{ id: string }>(
    'SELECT id FROM exercises WHERE id = ? AND deleted_at IS NULL',
    [exerciseId],
  );
  if (exercise === null) throw new NotFoundError('Exercise', exerciseId);
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO routine_exercises (id, routine_id, exercise_id, position, notes,
         target_sets, target_rep_min, target_rep_max, target_rir, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      routineId,
      exerciseId,
      await nextPosition(tx, ROUTINE_EXERCISES, routineId),
      input.notes ?? null,
      ...targetValues(input.targets),
      now,
      now,
    ],
  );
  return mustReadRoutineExercise(tx, id);
}

/** Replaces the targets given; a target left out keeps its value, `null` clears it. */
export function updateRoutineExercise(
  db: Db,
  id: string,
  changes: RoutineExerciseInput,
): Promise<RoutineExercise> {
  return db.driver.transaction(async (tx) => {
    const current = await mustReadRoutineExercise(tx, id);
    const next: Targets = { ...current.targets, ...changes.targets };
    await tx.run(
      `UPDATE routine_exercises SET notes = ?, target_sets = ?, target_rep_min = ?,
         target_rep_max = ?, target_rir = ?, updated_at = ? WHERE id = ?`,
      [
        changes.notes === undefined ? current.notes : changes.notes,
        ...targetValues(next),
        nowIso(db),
        id,
      ],
    );
    return mustReadRoutineExercise(tx, id);
  });
}

export async function removeRoutineExercise(db: Db, id: string): Promise<void> {
  const now = nowIso(db);
  const { changes } = await db.driver.run(
    'UPDATE routine_exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Routine exercise', id);
}

/** Puts a routine's exercises in this order, in one transaction. */
export function reorderRoutineExercises(
  db: Db,
  routineId: string,
  orderedIds: readonly string[],
): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadRoutine(tx, routineId);
    await reorder(tx, ROUTINE_EXERCISES, routineId, orderedIds, nowIso(db));
  });
}

async function readRoutine(tx: SqlExecutor, id: string): Promise<Routine | null> {
  const row = await tx.first<RoutineRow>(
    `SELECT ${cols('r', ROUTINE_COLUMNS)} FROM routines r WHERE r.id = ? AND r.deleted_at IS NULL`,
    [id],
  );
  return row === null ? null : toRoutine(row);
}

async function mustReadRoutine(tx: SqlExecutor, id: string): Promise<Routine> {
  const routine = await readRoutine(tx, id);
  if (routine === null) throw new NotFoundError('Routine', id);
  return routine;
}

async function mustReadRoutineExercise(tx: SqlExecutor, id: string): Promise<RoutineExercise> {
  const row = await tx.first<RoutineExerciseRow>(
    `SELECT ${cols('re', ROUTINE_EXERCISE_COLUMNS)} FROM routine_exercises re
     WHERE re.id = ? AND re.deleted_at IS NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError('Routine exercise', id);
  return toRoutineExercise(row);
}
