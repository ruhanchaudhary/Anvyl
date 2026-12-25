import { findPreset, PRESET_EXERCISES, presetTargets, type Preset } from '../splits/presets';
import { MAX_DAYS } from '../splits/plan';
import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import { oneOf } from './parse';
import { nextPosition, reorder, SPLIT_DAYS } from './positions';
import { addRoutineExerciseTx, createRoutineTx, deleteRoutineTx } from './routines';
import { cols, ROUTINE_EXERCISE_COLUMNS, toRoutineExercise, type RoutineExerciseRow } from './rows';
import {
  MOVEMENTS,
  type RoutineExercise,
  type Split,
  type Workout,
  type WorkoutExercise,
} from './types';
import { addWorkoutExerciseTx, insertWorkoutTx, mustReadWorkout } from './workouts';

export type SplitDay = {
  id: string;
  splitId: string;
  /** The routine that holds this day's name and exercises. */
  routineId: string;
  name: string;
  exercises: RoutineExercise[];
};

export type SplitDetail = {
  split: Split;
  /** In order, 1 to 7 of them. */
  days: SplitDay[];
  /** The routine of the last finished workout that is still a day of this split. */
  lastRoutineId: string | null;
};

type SplitRow = {
  id: string;
  name: string;
  preset_key: string | null;
  created_at: string;
  updated_at: string;
};

const toSplit = (r: SplitRow): Split => ({
  id: r.id,
  name: r.name,
  presetKey: r.preset_key,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT_SPLIT =
  'SELECT id, name, preset_key, created_at, updated_at FROM splits WHERE deleted_at IS NULL';

async function mustReadSplit(tx: SqlExecutor, id: string): Promise<Split> {
  const row = await tx.first<SplitRow>(`${SELECT_SPLIT} AND id = ?`, [id]);
  if (row === null) throw new NotFoundError('Split', id);
  return toSplit(row);
}

async function readDays(tx: SqlExecutor, splitId: string): Promise<SplitDay[]> {
  const days = await tx.all<{ id: string; routine_id: string; name: string }>(
    `SELECT d.id, d.routine_id, r.name FROM split_days d JOIN routines r ON r.id = d.routine_id
     WHERE d.split_id = ? AND d.deleted_at IS NULL ORDER BY d.position`,
    [splitId],
  );
  const rows = await tx.all<RoutineExerciseRow>(
    `SELECT ${cols('re', ROUTINE_EXERCISE_COLUMNS)} FROM routine_exercises re
     JOIN split_days d ON d.routine_id = re.routine_id
     WHERE d.split_id = ? AND d.deleted_at IS NULL AND re.deleted_at IS NULL
     ORDER BY re.position`,
    [splitId],
  );
  const exercises = rows.map(toRoutineExercise);
  return days.map((d) => ({
    id: d.id,
    splitId,
    routineId: d.routine_id,
    name: d.name,
    exercises: exercises.filter((e) => e.routineId === d.routine_id),
  }));
}

async function readDetail(tx: SqlExecutor, split: Split): Promise<SplitDetail> {
  const last = await tx.first<{ routine_id: string }>(
    `SELECT w.routine_id FROM workouts w JOIN split_days d ON d.routine_id = w.routine_id
     WHERE d.split_id = ? AND d.deleted_at IS NULL
       AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
     ORDER BY w.started_at DESC, w.id DESC LIMIT 1`,
    [split.id],
  );
  return { split, days: await readDays(tx, split.id), lastRoutineId: last?.routine_id ?? null };
}

/** Every split the user has, by name. */
export function listSplits(db: Db): Promise<SplitDetail[]> {
  return db.driver.transaction(async (tx) => {
    const rows = await tx.all<SplitRow>(`${SELECT_SPLIT} ORDER BY name COLLATE NOCASE, id`);
    const all: SplitDetail[] = [];
    for (const row of rows) all.push(await readDetail(tx, toSplit(row)));
    return all;
  });
}

export function getSplit(db: Db, id: string): Promise<SplitDetail | null> {
  return db.driver.transaction(async (tx) => {
    const row = await tx.first<SplitRow>(`${SELECT_SPLIT} AND id = ?`, [id]);
    return row === null ? null : readDetail(tx, toSplit(row));
  });
}

async function readActive(tx: SqlExecutor): Promise<Split | null> {
  const row = await tx.first<SplitRow>(
    `${SELECT_SPLIT} AND id = (SELECT active_split_id FROM settings WHERE id = 1)`,
  );
  return row === null ? null : toSplit(row);
}

/** The split in use, or null before one is chosen. */
export function getActiveSplit(db: Db): Promise<SplitDetail | null> {
  return db.driver.transaction(async (tx) => {
    const split = await readActive(tx);
    return split === null ? null : readDetail(tx, split);
  });
}

async function activate(db: Db, tx: SqlExecutor, id: string | null): Promise<void> {
  await tx.run('UPDATE settings SET active_split_id = ?, updated_at = ? WHERE id = 1', [
    id,
    nowIso(db),
  ]);
}

export function setActiveSplit(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadSplit(tx, id);
    await activate(db, tx, id);
  });
}

async function insertSplit(
  db: Db,
  tx: SqlExecutor,
  name: string,
  presetKey: string | null,
): Promise<string> {
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    'INSERT INTO splits (id, name, preset_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, name.trim(), presetKey, now, now],
  );
  return id;
}

/** Adds an empty day at the end, and gives its routine. */
async function insertDay(db: Db, tx: SqlExecutor, splitId: string, name: string) {
  const position = await nextPosition(tx, SPLIT_DAYS, splitId);
  const live = await tx.first<{ n: number }>(
    'SELECT COUNT(*) AS n FROM split_days WHERE split_id = ? AND deleted_at IS NULL',
    [splitId],
  );
  const count = live?.n ?? 0;
  if (count >= MAX_DAYS) {
    throw new InvalidOperationError(`A split has at most ${MAX_DAYS} days.`);
  }
  const routine = await createRoutineTx(db, tx, { name: name.trim() || `Day ${count + 1}` });
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO split_days (id, split_id, routine_id, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [db.newId(), splitId, routine.id, position, now, now],
  );
  return routine.id;
}

/** Makes an empty split with these days and starts using it. A blank day name becomes "Day 2". */
export function createSplit(
  db: Db,
  input: { name: string; days: readonly string[] },
): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    if (input.days.length < 1) throw new InvalidOperationError('A split needs at least one day.');
    const id = await insertSplit(db, tx, input.name, null);
    for (const name of input.days) await insertDay(db, tx, id, name);
    await activate(db, tx, id);
    return readDetail(tx, await mustReadSplit(tx, id));
  });
}

async function targetsFor(tx: SqlExecutor, exerciseId: string) {
  const row = await tx.first<{ movement: string }>('SELECT movement FROM exercises WHERE id = ?', [
    exerciseId,
  ]);
  if (row === null) throw new NotFoundError('Exercise', exerciseId);
  return presetTargets(oneOf(MOVEMENTS, row.movement, 'movement'));
}

async function fillFromPreset(db: Db, tx: SqlExecutor, splitId: string, preset: Preset) {
  for (const day of preset.days) {
    const routineId = await insertDay(db, tx, splitId, day.name);
    for (const name of day.exercises) {
      const exerciseId = PRESET_EXERCISES[name];
      const targets = await targetsFor(tx, exerciseId);
      await addRoutineExerciseTx(db, tx, routineId, exerciseId, { targets });
    }
  }
}

/**
 * Starts using the user's own copy of a preset. The first time makes that copy; after that, it goes
 * back to the same one with its changes.
 */
export function choosePreset(db: Db, key: string): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const preset = findPreset(key);
    if (preset === undefined) throw new NotFoundError('Preset', key);
    const mine = await tx.first<{ id: string }>(
      'SELECT id FROM splits WHERE preset_key = ? AND deleted_at IS NULL',
      [key],
    );
    let id = mine?.id;
    if (id === undefined) {
      id = await insertSplit(db, tx, preset.name, preset.key);
      await fillFromPreset(db, tx, id, preset);
    }
    await activate(db, tx, id);
    return readDetail(tx, await mustReadSplit(tx, id));
  });
}

async function removeDay(db: Db, tx: SqlExecutor, day: Pick<SplitDay, 'id' | 'routineId'>) {
  const now = nowIso(db);
  await tx.run('UPDATE split_days SET deleted_at = ?, updated_at = ? WHERE id = ?', [
    now,
    now,
    day.id,
  ]);
  await deleteRoutineTx(db, tx, day.routineId);
}

/**
 * Puts a copy of a preset back as it was: name, days and exercises. Its days are new ones, so it
 * starts again from day 1. Past workouts are unchanged. Ask the user first.
 */
export function resetSplit(db: Db, id: string): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const split = await mustReadSplit(tx, id);
    const preset = findPreset(split.presetKey);
    if (preset === undefined) throw new InvalidOperationError("This split isn't from a preset.");
    for (const day of await readDays(tx, id)) await removeDay(db, tx, day);
    await tx.run('UPDATE splits SET name = ?, updated_at = ? WHERE id = ?', [
      preset.name,
      nowIso(db),
      id,
    ]);
    await fillFromPreset(db, tx, id, preset);
    return readDetail(tx, await mustReadSplit(tx, id));
  });
}

export function renameSplit(db: Db, id: string, name: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadSplit(tx, id);
    await tx.run('UPDATE splits SET name = ?, updated_at = ? WHERE id = ?', [
      name.trim(),
      nowIso(db),
      id,
    ]);
  });
}

/** Soft-deletes a split with its days. Past workouts are unchanged. */
export function deleteSplit(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadSplit(tx, id);
    for (const day of await readDays(tx, id)) await removeDay(db, tx, day);
    const now = nowIso(db);
    await tx.run('UPDATE splits SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    await tx.run(
      'UPDATE settings SET active_split_id = NULL, updated_at = ? WHERE active_split_id = ?',
      [now, id],
    );
  });
}

export function addSplitDay(db: Db, splitId: string, name = ''): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadSplit(tx, splitId);
    await insertDay(db, tx, splitId, name);
  });
}

/** Refuses the last day: a split always has at least one. */
export function removeSplitDay(db: Db, dayId: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadDay(tx, dayId);
    if ((await readDays(tx, day.splitId)).length <= 1) {
      throw new InvalidOperationError('A split needs at least one day.');
    }
    await removeDay(db, tx, day);
  });
}

export function reorderSplitDays(
  db: Db,
  splitId: string,
  orderedIds: readonly string[],
): Promise<void> {
  return db.driver.transaction((tx) => reorder(tx, SPLIT_DAYS, splitId, orderedIds, nowIso(db)));
}

async function mustReadDay(tx: SqlExecutor, dayId: string): Promise<SplitDay> {
  const row = await tx.first<{ split_id: string }>(
    'SELECT split_id FROM split_days WHERE id = ? AND deleted_at IS NULL',
    [dayId],
  );
  const days = row === null ? [] : await readDays(tx, row.split_id);
  const day = days.find((d) => d.id === dayId);
  if (day === undefined) throw new NotFoundError('Day', dayId);
  return day;
}

/** Adds an exercise at the end of a day, once. In a copy of a preset it gets the usual targets. */
export function addDayExercise(db: Db, dayId: string, exerciseId: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadDay(tx, dayId);
    if (day.exercises.some((e) => e.exerciseId === exerciseId)) return;
    const { presetKey } = await mustReadSplit(tx, day.splitId);
    const targets = presetKey === null ? undefined : await targetsFor(tx, exerciseId);
    await addRoutineExerciseTx(db, tx, day.routineId, exerciseId, { targets });
  });
}

/** Starts today's workout, empty. The day's exercises come first when adding one. */
export function startSplitDay(db: Db, dayId: string): Promise<Workout> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadDay(tx, dayId);
    return insertWorkoutTx(db, tx, { title: day.name, routineId: day.routineId });
  });
}

/** The day of a split a workout was started from, or null if there is none or it is gone. */
export function getWorkoutDay(db: Db, routineId: string | null): Promise<SplitDay | null> {
  return db.driver.transaction((tx) => readWorkoutDay(tx, routineId));
}

async function readWorkoutDay(tx: SqlExecutor, routineId: string | null) {
  const row = await tx.first<{ id: string }>(
    'SELECT id FROM split_days WHERE routine_id = ? AND deleted_at IS NULL',
    [routineId],
  );
  return row === null ? null : mustReadDay(tx, row.id);
}

/** Adds an exercise to a workout, with the targets its day has for it, if any. */
export function addExerciseToWorkout(
  db: Db,
  workoutId: string,
  exerciseId: string,
): Promise<WorkoutExercise> {
  return db.driver.transaction(async (tx) => {
    const { routineId } = await mustReadWorkout(tx, workoutId);
    const day = await readWorkoutDay(tx, routineId);
    const plan = day?.exercises.find((e) => e.exerciseId === exerciseId);
    return addWorkoutExerciseTx(db, tx, workoutId, exerciseId, { targets: plan?.targets });
  });
}
