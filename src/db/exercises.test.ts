/** @jest-environment node */
import { InvalidOperationError, NotFoundError } from './errors';
import {
  createExercise,
  deleteExercise,
  getExercise,
  listExercises,
  setExerciseArchived,
} from './exercises';
import { getSetsBetween } from './progress';
import { getSetsForExercise, getWorkoutDetail } from './history';
import { addRoutineExercise, createRoutine } from './routines';
import { bench, finishedWorkout, squat } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

it('creates an exercise with its muscles, primary first', async () => {
  const b = await bench(db);
  expect(b).toMatchObject({
    name: 'Bench press',
    equipment: 'barbell',
    loadType: 'external',
    loadIncrement: 5,
    loadIncrementUnit: 'lb',
    isCustom: true,
    isArchived: false,
    muscles: [
      { muscle: 'chest', role: 'primary' },
      { muscle: 'front_delts', role: 'secondary' },
      { muscle: 'triceps', role: 'secondary' },
    ],
  });
  expect(await getExercise(db, b.id)).toEqual(b);
});

it('allows a bodyweight or assisted exercise with no load increment', async () => {
  const dip = await createExercise(db, {
    name: 'Dip',
    equipment: 'bodyweight',
    loadType: 'bodyweight',
    muscles: [{ muscle: 'triceps', role: 'primary' }],
  });
  const assisted = await createExercise(db, {
    name: 'Assisted pull-up',
    equipment: 'machine',
    loadType: 'assisted',
    loadIncrement: null,
    isCustom: false,
    muscles: [],
  });
  expect([dip.loadIncrement, dip.loadIncrementUnit]).toEqual([null, null]);
  expect(assisted).toMatchObject({ loadType: 'assisted', isCustom: false, muscles: [] });
});

it('rolls back the exercise if a muscle link is invalid', async () => {
  await expect(
    createExercise(db, {
      name: 'Bad',
      equipment: 'cable',
      loadType: 'external',
      muscles: [
        { muscle: 'chest', role: 'primary' },
        { muscle: 'chest', role: 'secondary' },
      ],
    }),
  ).rejects.toThrow(/UNIQUE/);
  expect(await listExercises(db, { includeArchived: true })).toEqual([]);
});

describe('archiving', () => {
  it('hides an exercise from the list but keeps every old workout intact', async () => {
    const b = await bench(db);
    const s = await squat(db);
    const { workout } = await finishedWorkout(db, b, '2026-12-21');

    await setExerciseArchived(db, b.id, true);
    expect((await listExercises(db)).map((e) => e.name)).toEqual(['Squat']);
    expect((await listExercises(db, { includeArchived: true })).map((e) => e.name)).toEqual([
      'Bench press',
      'Squat',
    ]);
    expect((await getExercise(db, b.id))?.isArchived).toBe(true);

    const detail = await getWorkoutDetail(db, workout.id);
    expect(detail?.exercises[0]?.exercise).toMatchObject({ name: 'Bench press', isArchived: true });
    expect(detail?.exercises[0]?.sets).toHaveLength(1);
    expect(await getSetsForExercise(db, b.id)).toHaveLength(1);
    const progress = await getSetsBetween(db, '2026-12-21', '2026-12-21');
    expect(progress[0]).toMatchObject({ exerciseName: 'Bench press' });
    expect(progress[0]?.muscles).toHaveLength(3);

    await setExerciseArchived(db, b.id, false);
    expect(await listExercises(db)).toHaveLength(2);
    expect(s.isArchived).toBe(false);
  });
});

describe('deleting', () => {
  it('refuses to delete an exercise used in a workout or routine', async () => {
    const b = await bench(db);
    await finishedWorkout(db, b, '2026-12-21');
    await expect(deleteExercise(db, b.id)).rejects.toBeInstanceOf(InvalidOperationError);

    const s = await squat(db);
    await addRoutineExercise(db, (await createRoutine(db, { name: 'Legs' })).id, s.id);
    await expect(deleteExercise(db, s.id)).rejects.toThrow(/Archive it instead/);
  });

  it('soft-deletes an unused exercise and its muscle links', async () => {
    const s = await squat(db);
    await deleteExercise(db, s.id);
    expect(await getExercise(db, s.id)).toBeNull();
    expect(await listExercises(db, { includeArchived: true })).toEqual([]);
    const links = await db.driver.all<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM exercise_muscles WHERE exercise_id = ?',
      [s.id],
    );
    expect(links.every((l) => l.deleted_at !== null)).toBe(true);
    await expect(deleteExercise(db, s.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(setExerciseArchived(db, s.id, true)).rejects.toBeInstanceOf(NotFoundError);
  });
});
