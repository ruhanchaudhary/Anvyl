import type { Db } from './context';
import { createExerciseTx, deleteExerciseTx } from './exercises';
import { getWorkoutDetail, type WorkoutDetail } from './history';
import { addSetTx } from './sets';
import { addWorkoutExerciseTx, deleteWorkoutTx, insertWorkoutTx } from './workouts';

// A sample workout for the development database screen. It is marked by its notes, and its
// exercise by name, so deleting the sample touches nothing else.

export const SAMPLE_NOTES = 'Development sample, made on the database screen.';
export const SAMPLE_EXERCISE_NAME = 'Sample bench press (development)';

/** The sample workout, or null if there isn't one. */
export async function getSampleWorkout(db: Db): Promise<WorkoutDetail | null> {
  const row = await db.driver.first<{ id: string }>(
    `SELECT id FROM workouts WHERE notes = ? AND deleted_at IS NULL
     ORDER BY started_at DESC LIMIT 1`,
    [SAMPLE_NOTES],
  );
  return row === null ? null : getWorkoutDetail(db, row.id);
}

/**
 * Makes a finished sample workout in one transaction: its own exercise, then warm-up, working
 * and drop sets in lb and kg, with RIR 0, 5 and blank. Returns the existing sample if there is
 * one. It is finished, so it never blocks starting a real workout.
 */
export async function createSampleWorkout(db: Db): Promise<WorkoutDetail> {
  const existing = await getSampleWorkout(db);
  if (existing !== null) return existing;

  const workoutId = await db.driver.transaction(async (tx) => {
    const exercise = await createExerciseTx(db, tx, {
      name: SAMPLE_EXERCISE_NAME,
      equipment: 'barbell',
      loadType: 'external',
      loadIncrement: { amount: 5, unit: 'lb' },
      isCustom: true,
      muscles: [
        { muscle: 'chest', role: 'primary' },
        { muscle: 'front_delts', role: 'secondary' },
        { muscle: 'triceps', role: 'secondary' },
      ],
    });
    const end = db.now();
    const start = new Date(end.getTime() - 45 * 60 * 1000);
    const workout = await insertWorkoutTx(db, tx, {
      title: 'Sample workout',
      notes: SAMPLE_NOTES,
      startedAt: start,
      endedAt: end,
    });
    const item = await addWorkoutExerciseTx(db, tx, workout.id, exercise.id, {
      targets: { sets: 3, repMin: 6, repMax: 10, rir: 2 },
    });
    const at = (minutes: number) => new Date(start.getTime() + minutes * 60 * 1000);
    await addSetTx(db, tx, item.id, {
      weight: 95,
      weightUnit: 'lb',
      reps: 10,
      rir: null,
      setType: 'warmup',
      completedAt: at(5),
    });
    await addSetTx(db, tx, item.id, {
      weight: 185,
      weightUnit: 'lb',
      reps: 8,
      rir: 2,
      setType: 'working',
      completedAt: at(12),
    });
    await addSetTx(db, tx, item.id, {
      weight: 85,
      weightUnit: 'kg',
      reps: 6,
      rir: 0,
      setType: 'working',
      completedAt: at(20),
    });
    await addSetTx(db, tx, item.id, {
      weight: 135,
      weightUnit: 'lb',
      reps: 12,
      rir: 5,
      setType: 'drop',
      completedAt: at(22),
    });
    return workout.id;
  });

  const detail = await getWorkoutDetail(db, workoutId);
  if (detail === null) throw new Error('The sample workout was not saved.');
  return detail;
}

/**
 * Soft-deletes every sample workout with its exercises and sets, and the sample exercises they
 * made, in one transaction. Nothing else is touched. Returns how many of each were deleted.
 */
export function deleteSampleWorkout(db: Db): Promise<{ workouts: number; exercises: number }> {
  return db.driver.transaction(async (tx) => {
    const workouts = await tx.all<{ id: string }>(
      'SELECT id FROM workouts WHERE notes = ? AND deleted_at IS NULL',
      [SAMPLE_NOTES],
    );
    const exercises = await tx.all<{ id: string }>(
      `SELECT DISTINCT e.id FROM exercises e
       JOIN workout_exercises we ON we.exercise_id = e.id
       JOIN workouts w ON w.id = we.workout_id
       WHERE w.notes = ? AND w.deleted_at IS NULL AND e.deleted_at IS NULL
         AND e.name = ? AND e.is_custom = 1`,
      [SAMPLE_NOTES, SAMPLE_EXERCISE_NAME],
    );
    for (const w of workouts) await deleteWorkoutTx(db, tx, w.id);
    let deletedExercises = 0;
    for (const e of exercises) {
      const stillUsed = await tx.first<{ n: number }>(
        `SELECT
           (SELECT COUNT(*) FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
            WHERE we.exercise_id = ?1 AND we.deleted_at IS NULL AND w.deleted_at IS NULL)
         + (SELECT COUNT(*) FROM routine_exercises re JOIN routines r ON r.id = re.routine_id
            WHERE re.exercise_id = ?1 AND re.deleted_at IS NULL AND r.deleted_at IS NULL) AS n`,
        [e.id],
      );
      // Someone used the sample exercise in a real workout or routine: keep it so that stays whole.
      if ((stillUsed?.n ?? 0) > 0) continue;
      await deleteExerciseTx(db, tx, e.id);
      deletedExercises += 1;
    }
    return { workouts: workouts.length, exercises: deletedExercises };
  });
}
