import { badTimes, movedDate, moveDays } from '../science/workoutTimes';
import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError } from './errors';
import { restoreRow } from './logging';
import { SETS, WORKOUT_EXERCISES } from './positions';
import {
  cols,
  EXERCISE_COLUMNS,
  SET_COLUMNS,
  toExercise,
  toExerciseMuscle,
  toSet,
  type ExerciseMuscleRow,
  type ExerciseRow,
  type SetRow,
} from './rows';
import { addSetTx, setValues, updateSetTx, type NewSet } from './sets';
import type { Exercise, ExerciseMuscle, IsoTime, SetRecord, Workout } from './types';
import { deleteSuggestionTx, deleteWorkoutTx, readWorkout } from './workouts';

// One finished workout, and correcting it afterwards. Everything here refuses the workout in
// progress, which is only ever changed where it is logged.

export type PastExercise = {
  /** The workout exercise's ID. The same exercise can be in a workout twice. */
  id: string;
  exercise: Exercise;
  /** Its done sets, in order. Never empty. */
  sets: SetRecord[];
};

export type PastWorkout = {
  workout: Workout & { endedAt: IsoTime };
  exercises: PastExercise[];
};

type SetInput = Omit<NewSet, 'completedAt'>;

async function readFinished(tx: SqlExecutor, id: string): Promise<PastWorkout['workout'] | null> {
  const workout = await readWorkout(tx, id);
  if (workout === null || workout.endedAt === null) return null;
  return { ...workout, endedAt: workout.endedAt };
}

async function mustBeFinished(tx: SqlExecutor, id: string): Promise<PastWorkout['workout']> {
  const workout = await readFinished(tx, id);
  if (workout === null) throw new NotFoundError('Finished workout', id);
  return workout;
}

/**
 * A finished workout with its done sets, or null if it is missing, deleted or still in progress. An
 * exercise that was hidden or deleted since is still here, with the muscles it had.
 */
export function getPastWorkout(db: Db, id: string): Promise<PastWorkout | null> {
  return db.driver.transaction(async (tx) => {
    const workout = await readFinished(tx, id);
    if (workout === null) return null;
    const rows = await tx.all<ExerciseRow & { item_id: string }>(
      `SELECT ${cols('e', EXERCISE_COLUMNS)}, we.id AS item_id
       FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position`,
      [id],
    );
    const links = await tx.all<ExerciseMuscleRow>(
      `SELECT em.exercise_id, em.muscle_key, em.role, em.level
       FROM exercise_muscles em JOIN exercises e ON e.id = em.exercise_id
       WHERE (em.deleted_at IS NULL OR em.deleted_at = e.deleted_at) AND em.exercise_id IN
         (SELECT exercise_id FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL)
       ORDER BY em.role = 'secondary', em.level, em.muscle_key`,
      [id],
    );
    const setRows = await tx.all<SetRow>(
      `SELECT ${cols('s', SET_COLUMNS)} FROM workout_exercises we
       JOIN sets s ON s.workout_exercise_id = we.id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL AND s.deleted_at IS NULL
         AND s.completed_at IS NOT NULL
       ORDER BY s.position`,
      [id],
    );
    const muscles = (exerciseId: string): ExerciseMuscle[] =>
      links.filter((l) => l.exercise_id === exerciseId).map(toExerciseMuscle);
    const sets = setRows.map(toSet);
    return {
      workout,
      exercises: rows
        .map((r) => ({
          id: r.item_id,
          exercise: toExercise(r, muscles(r.id)),
          sets: sets.filter((s) => s.workoutExerciseId === r.item_id),
        }))
        .filter((item) => item.sets.length > 0),
    };
  });
}

/** The workout a live set or workout exercise is in. Refuses one that isn't finished. */
async function finishedWorkoutOf(
  tx: SqlExecutor,
  what: 'set' | 'exercise',
  id: string,
): Promise<{ workoutId: string; itemId: string }> {
  const row = await tx.first<{ workout_id: string; item_id: string }>(
    what === 'set'
      ? `SELECT we.workout_id, we.id AS item_id FROM sets s
         JOIN workout_exercises we ON we.id = s.workout_exercise_id
         WHERE s.id = ? AND s.deleted_at IS NULL AND we.deleted_at IS NULL`
      : `SELECT workout_id, id AS item_id FROM workout_exercises
         WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError(what === 'set' ? 'Set' : 'Workout exercise', id);
  await mustBeFinished(tx, row.workout_id);
  return { workoutId: row.workout_id, itemId: row.item_id };
}

/** Corrects a set. When it was done stays as it was. */
export function updatePastSet(db: Db, setId: string, input: SetInput): Promise<SetRecord> {
  return db.driver.transaction(async (tx) => {
    await finishedWorkoutOf(tx, 'set', setId);
    return updateSetTx(db, tx, setId, setValues(input));
  });
}

/**
 * Adds a set that wasn't logged, after the exercise's last one. It counts as done at the same moment
 * as that one, so it takes the next place and no other exercise's sets move.
 */
export function addPastSet(db: Db, workoutExerciseId: string, input: SetInput): Promise<SetRecord> {
  return db.driver.transaction(async (tx) => {
    const { workoutId } = await finishedWorkoutOf(tx, 'exercise', workoutExerciseId);
    const { endedAt } = await mustBeFinished(tx, workoutId);
    const last = await tx.first<{ at: string | null }>(
      `SELECT MAX(completed_at) AS at FROM sets
       WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
      [workoutExerciseId],
    );
    const completedAt = new Date(last?.at ?? endedAt);
    return addSetTx(db, tx, workoutExerciseId, { ...setValues(input), completedAt });
  });
}

/**
 * The rows one delete removed. Undo needs exactly these: anything deleted earlier stays deleted, even
 * if it was in the same exercise or workout.
 */
export type Removed = {
  what: 'set' | 'exercise' | 'workout';
  workoutId: string;
  exerciseIds: readonly string[];
  setIds: readonly string[];
  suggestionIds: readonly string[];
};

const idsOf = (rows: readonly { id: string }[]) => rows.map((r) => r.id);
/** The suggestions a delete is about to remove. */
const suggestionIdsOf = async (tx: SqlExecutor, where: string, id: string) =>
  idsOf(
    await tx.all<{ id: string }>(
      `SELECT id FROM suggestions WHERE deleted_at IS NULL AND ${where}`,
      [id],
    ),
  );
const marks = (ids: readonly string[]) => ids.map(() => '?').join(', ');

/**
 * Deletes a set, and its exercise too if it was the last one there. Refuses the last set of the whole
 * workout, which would leave an empty one: delete the workout instead.
 */
export function deletePastSet(db: Db, setId: string): Promise<Removed> {
  return db.driver.transaction(async (tx) => {
    const { workoutId, itemId } = await finishedWorkoutOf(tx, 'set', setId);
    const others = await tx.all<{ item_id: string }>(
      `SELECT we.id AS item_id FROM workout_exercises we
       JOIN sets s ON s.workout_exercise_id = we.id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL AND s.deleted_at IS NULL
         AND s.completed_at IS NOT NULL AND s.id <> ?`,
      [workoutId, setId],
    );
    if (others.length === 0) {
      throw new InvalidOperationError(
        'This is the only set of the workout. Delete the workout instead.',
      );
    }
    const now = nowIso(db);
    const last = !others.some((o) => o.item_id === itemId);
    const setIds = last
      ? idsOf(
          await tx.all<{ id: string }>(
            'SELECT id FROM sets WHERE workout_exercise_id = ? AND deleted_at IS NULL',
            [itemId],
          ),
        )
      : [setId];
    await tx.run(`UPDATE sets SET deleted_at = ?, updated_at = ? WHERE id IN (${marks(setIds)})`, [
      now,
      now,
      ...setIds,
    ]);
    if (!last) return { what: 'set', workoutId, exerciseIds: [], setIds, suggestionIds: [] };
    await tx.run('UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE id = ?', [
      now,
      now,
      itemId,
    ]);
    const suggestionIds = await suggestionIdsOf(tx, 'workout_exercise_id = ?', itemId);
    await deleteSuggestionTx(tx, itemId, now);
    return { what: 'exercise', workoutId, exerciseIds: [itemId], setIds, suggestionIds };
  });
}

/** Deletes a finished workout with everything still in it. */
export function deletePastWorkout(db: Db, id: string): Promise<Removed> {
  return db.driver.transaction(async (tx) => {
    await mustBeFinished(tx, id);
    const exerciseIds = idsOf(
      await tx.all<{ id: string }>(
        'SELECT id FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL',
        [id],
      ),
    );
    // The same rows `deleteWorkoutTx` removes, which includes sets of an exercise removed earlier.
    const setIds = idsOf(
      await tx.all<{ id: string }>(
        `SELECT id FROM sets WHERE deleted_at IS NULL AND workout_exercise_id IN
           (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
        [id],
      ),
    );
    const suggestionIds = await suggestionIdsOf(
      tx,
      'workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)',
      id,
    );
    await deleteWorkoutTx(db, tx, id);
    return { what: 'workout', workoutId: id, exerciseIds, setIds, suggestionIds };
  });
}

/** Rows per statement, under SQLite's limit on values. */
const CHUNK = 500;

async function bringBack(
  tx: SqlExecutor,
  table: 'sets' | 'workout_exercises' | 'suggestions',
  ids: readonly string[],
  now: IsoTime,
): Promise<void> {
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    await tx.run(
      `UPDATE ${table} SET deleted_at = NULL, updated_at = ? WHERE id IN (${marks(part)})`,
      [now, ...part],
    );
  }
}

/** Undoes `deletePastSet` or `deletePastWorkout`: those rows return to their places, and no others. */
export function restoreRemoved(db: Db, removed: Removed): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const now = nowIso(db);
    const { what, workoutId, exerciseIds, setIds, suggestionIds } = removed;
    if (what === 'workout') {
      const { changes } = await tx.run(
        `UPDATE workouts SET deleted_at = NULL, updated_at = ?
         WHERE id = ? AND deleted_at IS NOT NULL`,
        [now, workoutId],
      );
      if (changes === 0) throw new NotFoundError('Deleted workout', workoutId);
      // Nothing can be added to a deleted workout, so every old position is still free.
      await bringBack(tx, 'workout_exercises', exerciseIds, now);
      await bringBack(tx, 'sets', setIds, now);
      await bringBack(tx, 'suggestions', suggestionIds, now);
      return;
    }
    await mustBeFinished(tx, workoutId);
    if (what === 'set') {
      for (const id of setIds) await restoreRow(db, tx, SETS, id, 'set');
      return;
    }
    for (const id of exerciseIds) {
      await restoreRow(db, tx, WORKOUT_EXERCISES, id, 'workout exercise');
    }
    await bringBack(tx, 'sets', setIds, now);
    await bringBack(tx, 'suggestions', suggestionIds, now);
  });
}

export type PastWorkoutChanges = {
  /** A blank title keeps the old one. */
  title?: string;
  /** Blank notes are removed. */
  notes?: string;
  times?: {
    startedAt: Date;
    endedAt: Date;
    /**
     * How many days the whole workout moved. Its sets move with it. They stay where they are when
     * only an hour is corrected, because when each set was done was never in doubt.
     */
    movedDays: number;
  };
};

/** Changes a finished workout's title, notes or times. Its date follows its start. */
export function updatePastWorkout(db: Db, id: string, changes: PastWorkoutChanges): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const workout = await mustBeFinished(tx, id);
    const now = nowIso(db);
    const { times } = changes;
    if (times && badTimes(times) !== null) {
      throw new InvalidOperationError('A workout cannot end before it started.');
    }
    const notes = changes.notes === undefined ? workout.notes : changes.notes.trim() || null;
    await tx.run(
      `UPDATE workouts SET title = ?, notes = ?, started_at = ?, ended_at = ?, local_date = ?,
         updated_at = ? WHERE id = ?`,
      [
        changes.title?.trim() || workout.title,
        notes,
        times?.startedAt.toISOString() ?? workout.startedAt,
        times?.endedAt.toISOString() ?? workout.endedAt,
        times
          ? movedDate(workout.localDate, new Date(workout.startedAt), times.startedAt)
          : workout.localDate,
        now,
        id,
      ],
    );
    if (times === undefined || times.movedDays === 0) return;
    const sets = await tx.all<{ id: string; completed_at: string }>(
      `SELECT s.id, s.completed_at FROM sets s
       JOIN workout_exercises we ON we.id = s.workout_exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL AND s.deleted_at IS NULL
         AND s.completed_at IS NOT NULL`,
      [id],
    );
    for (const set of sets) {
      const at = moveDays(new Date(set.completed_at), times.movedDays);
      await tx.run('UPDATE sets SET completed_at = ?, updated_at = ? WHERE id = ?', [
        at.toISOString(),
        now,
        set.id,
      ]);
    }
  });
}
