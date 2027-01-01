import { localDateOf, nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { InvalidOperationError, NotFoundError, UnfinishedWorkoutError } from './errors';
import { nextPosition, reorder, WORKOUT_EXERCISES } from './positions';
import {
  cols,
  ROUTINE_EXERCISE_COLUMNS,
  targetValues,
  toRoutineExercise,
  toWorkout,
  toWorkoutExercise,
  WORKOUT_COLUMNS,
  WORKOUT_EXERCISE_COLUMNS,
  type RoutineExerciseRow,
  type WorkoutExerciseRow,
  type WorkoutRow,
} from './rows';
import type { Audience, IsoTime, LocalDate, Targets, Workout, WorkoutExercise } from './types';

export type NewWorkout = {
  title?: string;
  notes?: string | null;
  audience?: Audience;
  /** Defaults to now. */
  startedAt?: Date;
  /** Defaults to the start's date in the device's time zone. */
  localDate?: LocalDate;
  routineId?: string | null;
  splitDayId?: string | null;
};

export const DEFAULT_WORKOUT_TITLE = 'Workout';

/** Inserts a workout. `endedAt` is only for samples and imports of finished workouts. */
export async function insertWorkoutTx(
  db: Db,
  tx: SqlExecutor,
  input: NewWorkout & { endedAt?: Date | null },
): Promise<Workout> {
  if (input.endedAt == null) {
    const open = await readUnfinished(tx);
    if (open !== null) throw new UnfinishedWorkoutError(open.id);
  }
  const id = db.newId();
  const now = nowIso(db);
  const startedAt = input.startedAt ?? db.now();
  await tx.run(
    `INSERT INTO workouts (id, title, started_at, ended_at, local_date, notes, audience,
       routine_id, split_day_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.title?.trim() || DEFAULT_WORKOUT_TITLE,
      startedAt.toISOString(),
      input.endedAt?.toISOString() ?? null,
      input.localDate ?? localDateOf(startedAt),
      input.notes ?? null,
      input.audience ?? 'only_me',
      input.routineId ?? null,
      input.splitDayId ?? null,
      now,
      now,
    ],
  );
  return mustReadWorkout(tx, id);
}

/** Starts an empty workout. Throws `UnfinishedWorkoutError` if one is already open. */
export function createWorkout(db: Db, input: NewWorkout = {}): Promise<Workout> {
  return db.driver.transaction((tx) => insertWorkoutTx(db, tx, input));
}

/** The workout in progress, or a new empty one if there is none. */
export function openWorkout(db: Db): Promise<Workout> {
  return db.driver.transaction(
    async (tx) => (await readUnfinished(tx)) ?? insertWorkoutTx(db, tx, {}),
  );
}

/**
 * Starts a workout from a routine, copying each routine exercise and its targets, so editing the
 * routine later never changes this workout.
 */
export function startWorkoutFromRoutine(
  db: Db,
  routineId: string,
  input: Omit<NewWorkout, 'routineId'> = {},
): Promise<{ workout: Workout; exercises: WorkoutExercise[] }> {
  return db.driver.transaction(async (tx) => {
    const routine = await tx.first<{ name: string }>(
      'SELECT name FROM routines WHERE id = ? AND deleted_at IS NULL',
      [routineId],
    );
    if (routine === null) throw new NotFoundError('Routine', routineId);
    const workout = await insertWorkoutTx(db, tx, {
      ...input,
      title: input.title ?? routine.name,
      routineId,
    });
    const items = await tx.all<RoutineExerciseRow>(
      `SELECT ${cols('re', ROUTINE_EXERCISE_COLUMNS)} FROM routine_exercises re
       WHERE re.routine_id = ? AND re.deleted_at IS NULL ORDER BY re.position`,
      [routineId],
    );
    const exercises: WorkoutExercise[] = [];
    for (const item of items.map(toRoutineExercise)) {
      exercises.push(
        await addWorkoutExerciseTx(db, tx, workout.id, item.exerciseId, {
          notes: item.notes,
          targets: item.targets,
        }),
      );
    }
    return { workout, exercises };
  });
}

/** The workout in progress, if any. */
export function getUnfinishedWorkout(db: Db): Promise<Workout | null> {
  return db.driver.transaction((tx) => readUnfinished(tx));
}

/** Ends the workout in progress. `endedAt` defaults to now. */
export function finishWorkout(db: Db, id: string, endedAt?: Date): Promise<Workout> {
  return db.driver.transaction(async (tx) => {
    const workout = await mustReadWorkout(tx, id);
    if (workout.endedAt !== null) {
      throw new InvalidOperationError('This workout is already finished.');
    }
    const end = (endedAt ?? db.now()).toISOString();
    if (end < workout.startedAt) {
      throw new InvalidOperationError('A workout cannot end before it started.');
    }
    await tx.run('UPDATE workouts SET ended_at = ?, updated_at = ? WHERE id = ?', [
      end,
      nowIso(db),
      id,
    ]);
    return mustReadWorkout(tx, id);
  });
}

export type WorkoutChanges = { title?: string; notes?: string | null; audience?: Audience };

export function updateWorkout(db: Db, id: string, changes: WorkoutChanges): Promise<Workout> {
  return db.driver.transaction(async (tx) => {
    const current = await mustReadWorkout(tx, id);
    await tx.run(
      'UPDATE workouts SET title = ?, notes = ?, audience = ?, updated_at = ? WHERE id = ?',
      [
        changes.title?.trim() || current.title,
        changes.notes === undefined ? current.notes : changes.notes,
        changes.audience ?? current.audience,
        nowIso(db),
        id,
      ],
    );
    return mustReadWorkout(tx, id);
  });
}

/**
 * Soft-deletes a workout with its exercises, sets and suggestions, all with the same time. History, progress
 * and per-exercise queries also skip anything whose workout is deleted.
 */
export async function deleteWorkoutTx(db: Db, tx: SqlExecutor, id: string): Promise<void> {
  const now = nowIso(db);
  const { changes } = await tx.run(
    'UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, now, id],
  );
  if (changes === 0) throw new NotFoundError('Workout', id);
  await tx.run(
    `UPDATE sets SET deleted_at = ?, updated_at = ?
     WHERE deleted_at IS NULL AND workout_exercise_id IN
       (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
    [now, now, id],
  );
  await tx.run(
    `UPDATE suggestions SET deleted_at = ?, updated_at = ?
     WHERE deleted_at IS NULL AND workout_exercise_id IN
       (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
    [now, now, id],
  );
  await tx.run(
    `UPDATE workout_exercises SET deleted_at = ?, updated_at = ?
     WHERE workout_id = ? AND deleted_at IS NULL`,
    [now, now, id],
  );
}

export function deleteWorkout(db: Db, id: string): Promise<void> {
  return db.driver.transaction((tx) => deleteWorkoutTx(db, tx, id));
}

export type NewWorkoutExercise = { notes?: string | null; targets?: Partial<Targets> };

export async function addWorkoutExerciseTx(
  db: Db,
  tx: SqlExecutor,
  workoutId: string,
  exerciseId: string,
  input: NewWorkoutExercise = {},
): Promise<WorkoutExercise> {
  await mustReadWorkout(tx, workoutId);
  const exercise = await tx.first<{ id: string }>(
    'SELECT id FROM exercises WHERE id = ? AND deleted_at IS NULL',
    [exerciseId],
  );
  if (exercise === null) throw new NotFoundError('Exercise', exerciseId);
  const id = db.newId();
  const now = nowIso(db);
  await tx.run(
    `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, notes,
       target_sets, target_rep_min, target_rep_max, target_rir, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      workoutId,
      exerciseId,
      await nextPosition(tx, WORKOUT_EXERCISES, workoutId),
      input.notes ?? null,
      ...targetValues(input.targets),
      now,
      now,
    ],
  );
  return mustReadWorkoutExercise(tx, id);
}

/** Adds an exercise at the end of a workout. */
export function addWorkoutExercise(
  db: Db,
  workoutId: string,
  exerciseId: string,
  input: NewWorkoutExercise = {},
): Promise<WorkoutExercise> {
  return db.driver.transaction((tx) => addWorkoutExerciseTx(db, tx, workoutId, exerciseId, input));
}

/** Soft-deletes a workout exercise's suggestion, if it has one, with the time the exercise got. */
export async function deleteSuggestionTx(
  tx: SqlExecutor,
  workoutExerciseId: string,
  now: IsoTime,
): Promise<void> {
  await tx.run(
    `UPDATE suggestions SET deleted_at = ?, updated_at = ?
     WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
    [now, now, workoutExerciseId],
  );
}

/** Soft-deletes an exercise from a workout, with its sets and its suggestion. */
export function removeWorkoutExercise(db: Db, id: string): Promise<void> {
  return db.driver.transaction(async (tx) => {
    const now = nowIso(db);
    const { changes } = await tx.run(
      'UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
      [now, now, id],
    );
    if (changes === 0) throw new NotFoundError('Workout exercise', id);
    await tx.run(
      `UPDATE sets SET deleted_at = ?, updated_at = ?
       WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
      [now, now, id],
    );
    await deleteSuggestionTx(tx, id, now);
  });
}

/** Puts a workout's exercises in this order, in one transaction. */
export function reorderWorkoutExercises(
  db: Db,
  workoutId: string,
  orderedIds: readonly string[],
): Promise<void> {
  return db.driver.transaction(async (tx) => {
    await mustReadWorkout(tx, workoutId);
    await reorder(tx, WORKOUT_EXERCISES, workoutId, orderedIds, nowIso(db));
  });
}

async function readUnfinished(tx: SqlExecutor): Promise<Workout | null> {
  const row = await tx.first<WorkoutRow>(
    `SELECT ${cols('w', WORKOUT_COLUMNS)} FROM workouts w
     WHERE w.ended_at IS NULL AND w.deleted_at IS NULL`,
  );
  return row === null ? null : toWorkout(row);
}

export async function readWorkout(tx: SqlExecutor, id: string): Promise<Workout | null> {
  const row = await tx.first<WorkoutRow>(
    `SELECT ${cols('w', WORKOUT_COLUMNS)} FROM workouts w WHERE w.id = ? AND w.deleted_at IS NULL`,
    [id],
  );
  return row === null ? null : toWorkout(row);
}

export async function mustReadWorkout(tx: SqlExecutor, id: string): Promise<Workout> {
  const workout = await readWorkout(tx, id);
  if (workout === null) throw new NotFoundError('Workout', id);
  return workout;
}

async function mustReadWorkoutExercise(tx: SqlExecutor, id: string): Promise<WorkoutExercise> {
  const row = await tx.first<WorkoutExerciseRow>(
    `SELECT ${cols('we', WORKOUT_EXERCISE_COLUMNS)} FROM workout_exercises we
     WHERE we.id = ? AND we.deleted_at IS NULL`,
    [id],
  );
  if (row === null) throw new NotFoundError('Workout exercise', id);
  return toWorkoutExercise(row);
}
