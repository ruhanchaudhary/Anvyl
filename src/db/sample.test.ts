/** @jest-environment node */
import { getExercise, listExercises } from './exercises';
import { listFinishedWorkouts } from './history';
import { createSampleWorkout, deleteSampleWorkout, getSampleWorkout } from './sample';
import { bench, finishedWorkout } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout, getUnfinishedWorkout } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb('2026-12-23T18:00:00.000Z');
});
afterEach(() => db.close());

it('creates a finished sample with its own exercise and varied sets', async () => {
  expect(await getSampleWorkout(db)).toBeNull();
  const sample = await createSampleWorkout(db);
  expect(sample.workout).toMatchObject({
    title: 'Sample workout',
    startedAt: '2026-12-23T17:15:00.000Z',
    endedAt: '2026-12-23T18:00:00.000Z',
  });
  const [item] = sample.exercises;
  expect(item?.exercise.name).toBe('Sample bench press (development)');
  expect(item?.sets.map((s) => [s.setType, s.weight, s.weightUnit, s.reps, s.rir])).toEqual([
    ['warmup', 95, 'lb', 10, null],
    ['working', 185, 'lb', 8, 2],
    ['working', 85, 'kg', 6, 0],
    ['drop', 135, 'lb', 12, 5],
  ]);
  expect(await getUnfinishedWorkout(db)).toBeNull();
  expect(await createSampleWorkout(db)).toEqual(sample); // a second call reuses it
});

it('works while a real workout is in progress', async () => {
  const open = await createWorkout(db);
  await createSampleWorkout(db);
  expect((await getUnfinishedWorkout(db))?.id).toBe(open.id);
});

it('deletes only the sample workout and its exercise', async () => {
  const realExercise = await bench(db);
  const real = await finishedWorkout(db, realExercise, '2026-12-22');
  const sample = await createSampleWorkout(db);
  const sampleExerciseId = sample.exercises[0]?.exerciseId ?? '';

  expect(await deleteSampleWorkout(db)).toEqual({ workouts: 1, exercises: 1 });
  expect(await getSampleWorkout(db)).toBeNull();
  expect(await getExercise(db, sampleExerciseId)).toBeNull();
  const custom = (await listExercises(db)).filter((e) => e.isCustom);
  expect(custom.map((e) => e.id)).toEqual([realExercise.id]);
  expect((await listFinishedWorkouts(db)).workouts.map((w) => w.id)).toEqual([real.workout.id]);
  expect(await deleteSampleWorkout(db)).toEqual({ workouts: 0, exercises: 0 });
});

it('keeps the sample exercise if a real workout uses it', async () => {
  const sample = await createSampleWorkout(db);
  const exerciseId = sample.exercises[0]?.exerciseId ?? '';
  const real = await createWorkout(db);
  await addWorkoutExercise(db, real.id, exerciseId);
  expect(await deleteSampleWorkout(db)).toEqual({ workouts: 1, exercises: 0 });
  expect(await getExercise(db, exerciseId)).not.toBeNull();
});
