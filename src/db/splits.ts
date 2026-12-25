import {
  isTraining,
  KIND_NAMES,
  MAX_DAYS,
  nameDays,
  newListName,
  splitName,
} from '../splits/pattern';
import { findPreset, presetTargets, suggestedIds, type Preset } from '../splits/presets';
import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import { bool, oneOf } from './parse';
import { nextPosition, reorder, SPLIT_DAYS } from './positions';
import { addRoutineExerciseTx, createRoutineTx, deleteRoutineTx } from './routines';
import { cols, ROUTINE_EXERCISE_COLUMNS, toRoutineExercise, type RoutineExerciseRow } from './rows';
import {
  DAY_KINDS,
  MOVEMENTS,
  type DayKind,
  type RoutineExercise,
  type Split,
  type Workout,
  type WorkoutExercise,
} from './types';
import { addWorkoutExerciseTx, insertWorkoutTx, mustReadWorkout } from './workouts';

export type SplitDay = {
  id: string;
  splitId: string;
  kind: DayKind;
  /** The routine that is this day's exercise list. Other days may use it too. Rest has none. */
  routineId: string | null;
  /** The list's name, or "Rest". */
  name: string;
  exercises: RoutineExercise[];
};

export type SplitDetail = {
  split: Split;
  /** In order, 1 to 7 of them, and at least one that isn't rest. */
  days: SplitDay[];
  /** The day of the last finished workout, among the days this split still has. */
  lastDayId: string | null;
};

type SplitRow = {
  id: string;
  name: string;
  preset_key: string | null;
  auto_name: number;
  created_at: string;
  updated_at: string;
};

const toSplit = (r: SplitRow): Split => ({
  id: r.id,
  name: r.name,
  presetKey: r.preset_key,
  autoName: bool(r.auto_name),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT_SPLIT = `SELECT id, name, preset_key, auto_name, created_at, updated_at FROM splits
  WHERE deleted_at IS NULL`;

async function mustReadSplit(tx: SqlExecutor, id: string): Promise<Split> {
  const row = await tx.first<SplitRow>(`${SELECT_SPLIT} AND id = ?`, [id]);
  if (row === null) throw new NotFoundError('Split', id);
  return toSplit(row);
}

async function readDays(tx: SqlExecutor, splitId: string): Promise<SplitDay[]> {
  const days = await tx.all<{
    id: string;
    kind: string;
    routine_id: string | null;
    name: string | null;
  }>(
    `SELECT d.id, d.kind, d.routine_id, r.name
     FROM split_days d LEFT JOIN routines r ON r.id = d.routine_id
     WHERE d.split_id = ? AND d.deleted_at IS NULL ORDER BY d.position`,
    [splitId],
  );
  const rows = await tx.all<RoutineExerciseRow>(
    `SELECT ${cols('re', ROUTINE_EXERCISE_COLUMNS)} FROM routine_exercises re
     WHERE re.deleted_at IS NULL AND re.routine_id IN
       (SELECT routine_id FROM split_days WHERE split_id = ? AND deleted_at IS NULL)
     ORDER BY re.position`,
    [splitId],
  );
  const exercises = rows.map(toRoutineExercise);
  return days.map((d) => ({
    id: d.id,
    splitId,
    kind: oneOf(DAY_KINDS, d.kind, 'kind'),
    routineId: d.routine_id,
    name: d.name ?? KIND_NAMES.rest,
    exercises: exercises.filter((e) => e.routineId === d.routine_id),
  }));
}

async function readDetail(tx: SqlExecutor, id: string): Promise<SplitDetail> {
  const split = await mustReadSplit(tx, id);
  const last = await tx.first<{ id: string }>(
    `SELECT d.id FROM workouts w JOIN split_days d ON d.id = w.split_day_id
     WHERE d.split_id = ? AND d.deleted_at IS NULL
       AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
     ORDER BY w.started_at DESC, w.id DESC LIMIT 1`,
    [id],
  );
  return { split, days: await readDays(tx, id), lastDayId: last?.id ?? null };
}

/** Every split the user has, by name. */
export function listSplits(db: Db): Promise<SplitDetail[]> {
  return db.driver.transaction(async (tx) => {
    const rows = await tx.all<SplitRow>(`${SELECT_SPLIT} ORDER BY name COLLATE NOCASE, id`);
    const all: SplitDetail[] = [];
    for (const row of rows) all.push(await readDetail(tx, row.id));
    return all;
  });
}

export function getSplit(db: Db, id: string): Promise<SplitDetail | null> {
  return db.driver.transaction(async (tx) => {
    const row = await tx.first<SplitRow>(`${SELECT_SPLIT} AND id = ?`, [id]);
    return row === null ? null : readDetail(tx, id);
  });
}

/** The split in use, or null before one is chosen. */
export function getActiveSplit(db: Db): Promise<SplitDetail | null> {
  return db.driver.transaction(async (tx) => {
    const row = await tx.first<SplitRow>(
      `${SELECT_SPLIT} AND id = (SELECT active_split_id FROM settings WHERE id = 1)`,
    );
    return row === null ? null : readDetail(tx, row.id);
  });
}

async function activate(db: Db, tx: SqlExecutor, id: string): Promise<void> {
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
  input: { name: string; autoName: boolean; presetKey: string | null },
): Promise<string> {
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO splits (id, name, preset_key, auto_name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.name.trim(), input.presetKey, Number(input.autoName), now, now],
  );
  return id;
}

async function insertDay(
  db: Db,
  tx: SqlExecutor,
  splitId: string,
  kind: DayKind,
  routineId: string | null,
): Promise<void> {
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO split_days (id, split_id, routine_id, kind, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [db.newId(), splitId, routineId, kind, await nextPosition(tx, SPLIT_DAYS, splitId), now, now],
  );
}

/**
 * Adds a day at the end. It uses the list that days of its type already have. Custom days, and the
 * first of a type, get a new list, which `fill` starts off.
 */
async function appendDay(
  db: Db,
  tx: SqlExecutor,
  splitId: string,
  kind: DayKind,
  fill?: (routineId: string) => Promise<void>,
): Promise<void> {
  const days = await readDays(tx, splitId);
  if (days.length >= MAX_DAYS) {
    throw new InvalidOperationError(`A split has at most ${MAX_DAYS} days.`);
  }
  if (kind === 'rest') return insertDay(db, tx, splitId, kind, null);
  const shared = kind === 'custom' ? undefined : days.find((d) => d.kind === kind);
  if (shared !== undefined) return insertDay(db, tx, splitId, kind, shared.routineId);
  const name = newListName(
    kind,
    KIND_NAMES[kind],
    days.map((d) => d.name),
  );
  const routine = await createRoutineTx(db, tx, { name });
  await insertDay(db, tx, splitId, kind, routine.id);
  await fill?.(routine.id);
}

/** Every change to the days ends here: a split that names itself gets its new name. */
async function daysChanged(db: Db, tx: SqlExecutor, splitId: string): Promise<SplitDetail> {
  const { split, days } = await readDetail(tx, splitId);
  if (!days.some(isTraining)) {
    throw new InvalidOperationError("A split needs at least one day that isn't rest.");
  }
  const name = splitName(days);
  if (split.autoName && name !== split.name) await saveName(db, tx, splitId, name, true);
  return readDetail(tx, splitId);
}

async function saveName(db: Db, tx: SqlExecutor, id: string, name: string, auto: boolean) {
  await tx.run('UPDATE splits SET name = ?, auto_name = ?, updated_at = ? WHERE id = ?', [
    name.trim(),
    Number(auto),
    nowIso(db),
    id,
  ]);
}

/** Makes a split from a pattern, with empty lists, and starts using it. A blank name names itself. */
export function createSplit(
  db: Db,
  input: { name?: string; kinds: readonly DayKind[] },
): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const own = input.name?.trim() ?? '';
    const id = await insertSplit(db, tx, {
      name: own || splitName(nameDays(input.kinds)),
      autoName: own === '',
      presetKey: null,
    });
    for (const kind of input.kinds) await appendDay(db, tx, id, kind);
    await activate(db, tx, id);
    return daysChanged(db, tx, id);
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
  for (const kind of preset.kinds) {
    await appendDay(db, tx, splitId, kind, async (routineId) => {
      for (const exerciseId of suggestedIds(kind)) {
        const targets = await targetsFor(tx, exerciseId);
        await addRoutineExerciseTx(db, tx, routineId, exerciseId, { targets });
      }
    });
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
      id = await insertSplit(db, tx, { name: preset.name, autoName: true, presetKey: preset.key });
      await fillFromPreset(db, tx, id, preset);
    }
    await activate(db, tx, id);
    return readDetail(tx, id);
  });
}

/** Removes days, and any list that no day uses anymore. */
async function removeDays(db: Db, tx: SqlExecutor, splitId: string, ids: readonly string[]) {
  const now = nowIso(db);
  const days = await readDays(tx, splitId);
  for (const id of ids) {
    await tx.run('UPDATE split_days SET deleted_at = ?, updated_at = ? WHERE id = ?', [
      now,
      now,
      id,
    ]);
  }
  const used = new Set((await readDays(tx, splitId)).map((d) => d.routineId));
  for (const routineId of new Set(days.map((d) => d.routineId))) {
    if (routineId !== null && !used.has(routineId)) await deleteRoutineTx(db, tx, routineId);
  }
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
    const old = await readDays(tx, id);
    await removeDays(
      db,
      tx,
      id,
      old.map((d) => d.id),
    );
    await saveName(db, tx, id, preset.name, true);
    await fillFromPreset(db, tx, id, preset);
    return readDetail(tx, id);
  });
}

/** A blank name goes back to one made from the days. */
export function renameSplit(db: Db, id: string, name: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const { days } = await readDetail(tx, id);
    const own = name.trim();
    await saveName(db, tx, id, own || splitName(days), own === '');
  });
}

/** Soft-deletes a split with its days. Past workouts are unchanged. */
export function deleteSplit(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadSplit(tx, id);
    const days = await readDays(tx, id);
    await removeDays(
      db,
      tx,
      id,
      days.map((d) => d.id),
    );
    const now = nowIso(db);
    await tx.run('UPDATE splits SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    await tx.run(
      'UPDATE settings SET active_split_id = NULL, updated_at = ? WHERE active_split_id = ?',
      [now, id],
    );
  });
}

export function addSplitDay(db: Db, splitId: string, kind: DayKind): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    await appendDay(db, tx, splitId, kind);
    return daysChanged(db, tx, splitId);
  });
}

/** Refuses the last training day: a split always has at least one. */
export function removeSplitDay(db: Db, dayId: string): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const { splitId } = await mustReadDay(tx, dayId);
    await removeDays(db, tx, splitId, [dayId]);
    return daysChanged(db, tx, splitId);
  });
}

export function reorderSplitDays(
  db: Db,
  splitId: string,
  orderedIds: readonly string[],
): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    await reorder(tx, SPLIT_DAYS, splitId, orderedIds, nowIso(db));
    return daysChanged(db, tx, splitId);
  });
}

/**
 * Replaces the days. A type that is still there keeps its first list; other lists are deleted, so
 * ask first if `lostLists` finds any. It starts again from day 1.
 */
export function setSplitPattern(
  db: Db,
  splitId: string,
  kinds: readonly DayKind[],
): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    if (kinds.length > MAX_DAYS) {
      throw new InvalidOperationError(`A split has at most ${MAX_DAYS} days.`);
    }
    const old = await readDays(tx, splitId);
    // The new days take the lists they share before the old ones let go of them.
    for (const kind of kinds) {
      const shared = kind === 'custom' ? undefined : old.find((d) => d.kind === kind);
      if (shared !== undefined) await insertDay(db, tx, splitId, kind, shared.routineId);
      else if (kind === 'rest') await insertDay(db, tx, splitId, kind, null);
      else {
        const fresh = (await readDays(tx, splitId)).slice(old.length);
        const same = kind === 'custom' ? undefined : fresh.find((d) => d.kind === kind);
        const name = newListName(
          kind,
          KIND_NAMES[kind],
          fresh.map((d) => d.name),
        );
        const routineId = same?.routineId ?? (await createRoutineTx(db, tx, { name })).id;
        await insertDay(db, tx, splitId, kind, routineId);
      }
    }
    await removeDays(
      db,
      tx,
      splitId,
      old.map((d) => d.id),
    );
    return daysChanged(db, tx, splitId);
  });
}

async function mustReadDay(tx: SqlExecutor, dayId: string): Promise<SplitDay> {
  const day = await readDay(tx, dayId);
  if (day === null) throw new NotFoundError('Day', dayId);
  return day;
}

async function readDay(tx: SqlExecutor, dayId: string | null): Promise<SplitDay | null> {
  const row = await tx.first<{ split_id: string }>(
    'SELECT split_id FROM split_days WHERE id = ? AND deleted_at IS NULL',
    [dayId],
  );
  if (row === null) return null;
  return (await readDays(tx, row.split_id)).find((d) => d.id === dayId) ?? null;
}

/** A day that has a list. */
async function mustReadTraining(tx: SqlExecutor, dayId: string) {
  const day = await mustReadDay(tx, dayId);
  const { routineId } = day;
  if (routineId === null) throw new InvalidOperationError('A rest day has no exercises.');
  return { ...day, routineId };
}

/**
 * Gives a day its own copy of the list it shares, such as "Upper B". The others keep theirs.
 * Does nothing if it already has its own.
 */
export function separateDay(db: Db, dayId: string): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadTraining(tx, dayId);
    const days = await readDays(tx, day.splitId);
    if (days.filter((d) => d.routineId === day.routineId).length > 1) {
      const name = newListName(
        day.kind,
        // From "Upper B", the next is "Upper C".
        day.name.replace(/ [B-Z]$/, ''),
        days.map((d) => d.name),
      );
      const copy = await createRoutineTx(db, tx, { name });
      for (const e of day.exercises) {
        await addRoutineExerciseTx(db, tx, copy.id, e.exerciseId, {
          notes: e.notes,
          targets: e.targets,
        });
      }
      await tx.run('UPDATE split_days SET routine_id = ?, updated_at = ? WHERE id = ?', [
        copy.id,
        nowIso(db),
        dayId,
      ]);
    }
    return readDetail(tx, day.splitId);
  });
}

/** Renames a day's list, for every day that shares it. */
export function renameSplitDay(db: Db, dayId: string, name: string): Promise<SplitDetail> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadTraining(tx, dayId);
    await tx.run('UPDATE routines SET name = ?, updated_at = ? WHERE id = ?', [
      name.trim(),
      nowIso(db),
      day.routineId,
    ]);
    return daysChanged(db, tx, day.splitId);
  });
}

/**
 * Adds exercises at the end of a day's list, skipping ones already there. In a copy of a preset they
 * get the usual targets.
 */
export function addDayExercises(
  db: Db,
  dayId: string,
  exerciseIds: readonly string[],
): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadTraining(tx, dayId);
    const { presetKey } = await mustReadSplit(tx, day.splitId);
    const there = new Set(day.exercises.map((e) => e.exerciseId));
    for (const exerciseId of new Set(exerciseIds)) {
      if (there.has(exerciseId)) continue;
      const targets = presetKey === null ? undefined : await targetsFor(tx, exerciseId);
      await addRoutineExerciseTx(db, tx, day.routineId, exerciseId, { targets });
    }
  });
}

/** Takes an exercise out of a day's list. Fine if it isn't there. */
export function removeDayExercise(db: Db, dayId: string, exerciseId: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const day = await mustReadTraining(tx, dayId);
    const now = nowIso(db);
    await tx.run(
      `UPDATE routine_exercises SET deleted_at = ?, updated_at = ?
       WHERE routine_id = ? AND exercise_id = ? AND deleted_at IS NULL`,
      [now, now, day.routineId, exerciseId],
    );
  });
}

/** Starts today's workout, empty. The day's exercises come first when adding one. */
export function startSplitDay(db: Db, dayId: string): Promise<Workout> {
  return db.driver.transaction(async (tx) => {
    const { name, routineId } = await mustReadTraining(tx, dayId);
    return insertWorkoutTx(db, tx, { title: name, routineId, splitDayId: dayId });
  });
}

/** The day of a split a workout was started from, or null if there is none or it is gone. */
export function getWorkoutDay(db: Db, splitDayId: string | null): Promise<SplitDay | null> {
  return db.driver.transaction((tx) => readDay(tx, splitDayId));
}

/** Adds an exercise to a workout, with the targets its day has for it, if any. */
export function addExerciseToWorkout(
  db: Db,
  workoutId: string,
  exerciseId: string,
): Promise<WorkoutExercise> {
  return db.driver.transaction(async (tx) => {
    const { splitDayId } = await mustReadWorkout(tx, workoutId);
    const day = await readDay(tx, splitDayId);
    const plan = day?.exercises.find((e) => e.exerciseId === exerciseId);
    return addWorkoutExerciseTx(db, tx, workoutId, exerciseId, { targets: plan?.targets });
  });
}
