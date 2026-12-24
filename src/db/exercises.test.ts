/** @jest-environment node */
import { InvalidOperationError, NotFoundError } from './errors';
import {
  createExercise,
  deleteExercise,
  getExercise,
  listExercises,
  setExerciseArchived,
  updateExercise,
  type ExerciseInput,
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

/** The list without the built-in exercises, which every database has. */
async function listCustom(options?: { includeArchived?: boolean }) {
  return (await listExercises(db, options)).filter((e) => e.isCustom);
}

const PULL_UP: ExerciseInput = {
  name: ' Towel pull-up ',
  nicknames: ['Towel chin', ' ', ' Grip pull-up '],
  equipment: 'bodyweight',
  loadType: 'bodyweight',
  movement: 'compound',
  weightEntry: 'total',
  loadIncrement: null,
  muscles: [
    { muscle: 'lats', role: 'primary' },
    { muscle: 'biceps', role: 'secondary', level: 1 },
    { muscle: 'forearms', role: 'secondary', level: 2 },
  ],
};

async function builtIn(name: string) {
  const found = (await listExercises(db, { includeArchived: true })).find(
    (e) => !e.isCustom && e.name === name,
  );
  if (found === undefined) throw new Error(`No built-in ${name}`);
  return found;
}

describe('editing', () => {
  it('replaces details and muscles, and trims names', async () => {
    const e = await createExercise(db, PULL_UP);
    expect(e).toMatchObject({ name: 'Towel pull-up', nicknames: ['Towel chin', 'Grip pull-up'] });
    db.advance(1000);
    const edited = await updateExercise(db, e.id, {
      name: 'One-arm cable row',
      equipment: 'cable',
      loadType: 'external',
      movement: 'isolation',
      weightEntry: 'per_hand',
      loadIncrement: { amount: 2.5, unit: 'kg' },
      muscles: [
        { muscle: 'biceps', role: 'primary' },
        { muscle: 'lats', role: 'secondary', level: 2 },
        { muscle: 'forearms', role: 'secondary', level: 1 },
      ],
    });
    expect(edited).toMatchObject({
      id: e.id,
      createdAt: e.createdAt,
      name: 'One-arm cable row',
      nicknames: [],
      equipment: 'cable',
      loadType: 'external',
      movement: 'isolation',
      weightEntry: 'per_hand',
      loadIncrement: 2.5,
      loadIncrementUnit: 'kg',
      isCustom: true,
    });
    expect(edited.updatedAt > e.updatedAt).toBe(true);
    expect(edited.muscles).toEqual([
      { muscle: 'biceps', role: 'primary' },
      { muscle: 'forearms', role: 'secondary', level: 1 },
      { muscle: 'lats', role: 'secondary', level: 2 },
    ]);
    expect(await getExercise(db, e.id)).toEqual(edited);
  });

  it('leaves unchanged muscle links alone', async () => {
    const e = await createExercise(db, PULL_UP);
    const links = () =>
      db.driver.all('SELECT * FROM exercise_muscles WHERE exercise_id = ? ORDER BY id', [e.id]);
    const before = await links();
    db.advance(1000);
    await updateExercise(db, e.id, { ...PULL_UP, name: 'Renamed' });
    expect(await links()).toEqual(before);
  });

  it('changes how past sets are mapped, but not the sets', async () => {
    const e = await createExercise(db, PULL_UP);
    const { sets } = await finishedWorkout(db, e, '2026-12-21');
    await updateExercise(db, e.id, { ...PULL_UP, muscles: [{ muscle: 'abs', role: 'primary' }] });
    const [past] = await getSetsBetween(db, '2026-12-21', '2026-12-21');
    expect(past).toMatchObject({ id: sets[0]?.id, weight: 100, reps: 8 });
    expect(past?.muscles).toEqual([{ muscle: 'abs', role: 'primary' }]);
  });

  it('changes nothing if the new muscles are invalid', async () => {
    const e = await createExercise(db, PULL_UP);
    const muscles = [
      { muscle: 'abs', role: 'primary' },
      { muscle: 'abs', role: 'secondary', level: 1 },
    ] as const;
    await expect(updateExercise(db, e.id, { ...PULL_UP, name: 'X', muscles })).rejects.toThrow(
      /UNIQUE/,
    );
    expect(await getExercise(db, e.id)).toEqual(e);
  });

  it('keeps a hidden exercise hidden, and reports a missing one', async () => {
    const e = await createExercise(db, PULL_UP);
    await setExerciseArchived(db, e.id, true);
    expect((await updateExercise(db, e.id, PULL_UP)).isArchived).toBe(true);
    await deleteExercise(db, e.id);
    await expect(updateExercise(db, e.id, PULL_UP)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('built-in exercises', () => {
  it('can be hidden and shown again, but not edited or deleted', async () => {
    const e = await builtIn('Pull-up');
    await expect(updateExercise(db, e.id, PULL_UP)).rejects.toThrow(/can't be edited/);
    await expect(deleteExercise(db, e.id)).rejects.toThrow(/can't be deleted/);
    expect(await getExercise(db, e.id)).toEqual(e);

    await setExerciseArchived(db, e.id, true);
    expect((await listExercises(db)).some((x) => x.id === e.id)).toBe(false);
    await setExerciseArchived(db, e.id, false);
    expect((await listExercises(db)).some((x) => x.id === e.id)).toBe(true);
  });
});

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
      { muscle: 'front_delts', role: 'secondary', level: 1 },
      { muscle: 'triceps', role: 'secondary', level: 1 },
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
    muscles: [],
  });
  expect([dip.loadIncrement, dip.loadIncrementUnit]).toEqual([null, null]);
  expect(assisted).toMatchObject({ loadType: 'assisted', isCustom: true, muscles: [] });
});

it('rolls back the exercise if a muscle link is invalid', async () => {
  await expect(
    createExercise(db, {
      name: 'Bad',
      equipment: 'cable',
      loadType: 'external',
      muscles: [
        { muscle: 'chest', role: 'primary' },
        { muscle: 'chest', role: 'secondary', level: 1 },
      ],
    }),
  ).rejects.toThrow(/UNIQUE/);
  expect(await listCustom({ includeArchived: true })).toEqual([]);
});

describe('archiving', () => {
  it('hides an exercise from the list but keeps every old workout intact', async () => {
    const b = await bench(db);
    const s = await squat(db);
    const { workout } = await finishedWorkout(db, b, '2026-12-21');

    await setExerciseArchived(db, b.id, true);
    expect((await listCustom()).map((e) => e.name)).toEqual(['Squat']);
    expect((await listCustom({ includeArchived: true })).map((e) => e.name)).toEqual([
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
    expect(await listCustom()).toHaveLength(2);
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
    expect(await listCustom({ includeArchived: true })).toEqual([]);
    const links = await db.driver.all<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM exercise_muscles WHERE exercise_id = ?',
      [s.id],
    );
    expect(links.every((l) => l.deleted_at !== null)).toBe(true);
    await expect(deleteExercise(db, s.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(setExerciseArchived(db, s.id, true)).rejects.toBeInstanceOf(NotFoundError);
  });
});
