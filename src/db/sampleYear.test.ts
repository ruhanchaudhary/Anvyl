/** @jest-environment node */
import { getWorkoutDetail, listFinishedWorkouts } from './history';
import { listRecordedWorkouts } from './record';
import { createSampleYear, removeSampleYear } from './sampleYear';
import { bench, finishedWorkout } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout, updateWorkout } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb('2026-12-31T20:00:00.000Z');
});
afterEach(() => db.close());

const count = async (table: string) =>
  (await db.driver.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n;

it('makes a year of finished, varied workouts, and making it again replaces it', async () => {
  const made = await createSampleYear(db);
  expect(made).toBeGreaterThan(180);
  const { workouts } = await listRecordedWorkouts(db, { limit: 200 });
  expect(new Set(workouts.map((w) => w.title)).size).toBe(4);
  const types = new Set(workouts.flatMap((w) => w.sets.map((s) => s.setType)));
  expect(types).toEqual(new Set(['warmup', 'working', 'drop']));
  expect(new Set(workouts.map((w) => w.localDate)).size).toBeLessThan(workouts.length);
  expect(await createSampleYear(db)).toBe(made);
  expect(await count('workouts')).toBe(made);
});

it('removes every trace of itself and nothing else', async () => {
  const b = await bench(db);
  const real = await finishedWorkout(db, b, '2026-12-21');
  const open = await createWorkout(db);
  await addWorkoutExercise(db, open.id, b.id);
  const before = await getWorkoutDetail(db, real.workout.id);
  const rows = [await count('workouts'), await count('workout_exercises'), await count('sets')];

  const made = await createSampleYear(db);
  const [sample] = (await listFinishedWorkouts(db, { limit: 1 })).workouts;
  // Whatever happens to a sample, or a real workout that looks like one, only samples go.
  await updateWorkout(db, sample?.id ?? '', { title: 'Mine', notes: 'Edited' });
  await addWorkoutExercise(db, sample?.id ?? '', b.id);
  await updateWorkout(db, open.id, { title: 'Upper' });

  expect(await removeSampleYear(db)).toBe(made);
  expect([await count('workouts'), await count('workout_exercises'), await count('sets')]).toEqual(
    rows,
  );
  expect(await getWorkoutDetail(db, real.workout.id)).toEqual(before);
  expect(await removeSampleYear(db)).toBe(0);
});
