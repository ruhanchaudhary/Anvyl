import type { Db } from '../context';
import { createExercise } from '../exercises';
import { addSet, type NewSet } from '../sets';
import type { Exercise, ExerciseMuscle } from '../types';
import { addWorkoutExercise, createWorkout, finishWorkout, type NewWorkout } from '../workouts';

export function bench(db: Db): Promise<Exercise> {
  return createExercise(db, {
    name: 'Bench press',
    equipment: 'barbell',
    loadType: 'external',
    loadIncrement: { amount: 5, unit: 'lb' },
    muscles: [
      { muscle: 'chest', role: 'primary' },
      { muscle: 'triceps', role: 'secondary', level: 1 },
      { muscle: 'front_delts', role: 'secondary', level: 1 },
    ],
  });
}

export function squat(db: Db, muscles: ExerciseMuscle[] = [{ muscle: 'quads', role: 'primary' }]) {
  return createExercise(db, {
    name: 'Squat',
    equipment: 'barbell',
    loadType: 'external',
    loadIncrement: { amount: 2.5, unit: 'kg' },
    muscles,
  });
}

export const workingSet = (over: Partial<NewSet> = {}): NewSet => ({
  weight: 100,
  weightUnit: 'lb',
  reps: 8,
  rir: 2,
  setType: 'working',
  completedAt: new Date('2026-12-21T10:10:00.000Z'),
  ...over,
});

/** A finished workout on `localDate` with one exercise and the given sets. */
export async function finishedWorkout(
  db: Db,
  exercise: Exercise,
  localDate: string,
  sets: NewSet[] = [workingSet()],
  input: NewWorkout = {},
) {
  const startedAt = input.startedAt ?? new Date(`${localDate}T10:00:00.000Z`);
  const workout = await createWorkout(db, { ...input, startedAt, localDate });
  const item = await addWorkoutExercise(db, workout.id, exercise.id);
  const added = [];
  for (const s of sets) added.push(await addSet(db, item.id, s));
  const finished = await finishWorkout(db, workout.id, new Date(startedAt.getTime() + 3600_000));
  return { workout: finished, item, sets: added };
}
