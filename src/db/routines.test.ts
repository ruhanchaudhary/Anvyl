/** @jest-environment node */
import { InvalidOperationError, NotFoundError } from './errors';
import { getWorkoutDetail, listFinishedWorkouts } from './history';
import {
  addRoutineExercise,
  createRoutine,
  deleteRoutine,
  getRoutine,
  listRoutines,
  removeRoutineExercise,
  reorderRoutineExercises,
  updateRoutine,
  updateRoutineExercise,
} from './routines';
import { bench, squat } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { finishWorkout, startWorkoutFromRoutine } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

it('creates, lists, renames and deletes routines', async () => {
  const push = await createRoutine(db, { name: ' Push ' });
  await createRoutine(db, { name: 'legs' });
  expect(push.name).toBe('Push');
  expect((await listRoutines(db)).map((r) => r.name)).toEqual(['legs', 'Push']);
  expect((await updateRoutine(db, push.id, { name: 'Push A', notes: 'Heavy' })).notes).toBe(
    'Heavy',
  );
  await deleteRoutine(db, push.id);
  expect((await listRoutines(db)).map((r) => r.name)).toEqual(['legs']);
  expect(await getRoutine(db, push.id)).toBeNull();
  await expect(deleteRoutine(db, push.id)).rejects.toBeInstanceOf(NotFoundError);
});

it('keeps exercise order, targets and reorders in one transaction', async () => {
  const r = await createRoutine(db, { name: 'Full body' });
  const [b, s] = [await bench(db), await squat(db)];
  const one = await addRoutineExercise(db, r.id, b.id, {
    targets: { sets: 3, repMin: 6, repMax: 10, rir: 2 },
  });
  const two = await addRoutineExercise(db, r.id, s.id, { targets: { sets: 4, rir: 0 } });
  expect(two.targets).toEqual({ sets: 4, repMin: null, repMax: null, rir: 0 });

  await reorderRoutineExercises(db, r.id, [two.id, one.id]);
  expect((await getRoutine(db, r.id))?.exercises.map((e) => e.id)).toEqual([two.id, one.id]);
  await expect(reorderRoutineExercises(db, r.id, [one.id])).rejects.toBeInstanceOf(
    InvalidOperationError,
  );

  const changed = await updateRoutineExercise(db, one.id, { targets: { rir: null, repMax: 12 } });
  expect(changed.targets).toEqual({ sets: 3, repMin: 6, repMax: 12, rir: null });

  await removeRoutineExercise(db, two.id);
  const three = await addRoutineExercise(db, r.id, s.id);
  expect((await getRoutine(db, r.id))?.exercises.map((e) => e.id)).toEqual([one.id, three.id]);
});

it('rejects invalid targets', async () => {
  const r = await createRoutine(db, { name: 'Bad' });
  const b = await bench(db);
  await expect(
    addRoutineExercise(db, r.id, b.id, { targets: { repMin: 12, repMax: 8 } }),
  ).rejects.toThrow(/constraint/i);
  await expect(addRoutineExercise(db, r.id, b.id, { targets: { sets: 0 } })).rejects.toThrow(
    /constraint/i,
  );
});

describe('workouts from a routine', () => {
  async function setup() {
    const r = await createRoutine(db, { name: 'Push day' });
    const b = await bench(db);
    const item = await addRoutineExercise(db, r.id, b.id, {
      notes: 'Pause the first rep',
      targets: { sets: 3, repMin: 6, repMax: 10, rir: 2 },
    });
    const { workout, exercises } = await startWorkoutFromRoutine(db, r.id);
    return { r, b, item, workout, exercises };
  }

  it('copies the routine exercises and targets, and is named after it', async () => {
    const { r, b, workout, exercises } = await setup();
    expect(workout).toMatchObject({ title: 'Push day', routineId: r.id, endedAt: null });
    expect(exercises).toHaveLength(1);
    expect(exercises[0]).toMatchObject({
      exerciseId: b.id,
      position: 0,
      notes: 'Pause the first rep',
      targets: { sets: 3, repMin: 6, repMax: 10, rir: 2 },
    });
  });

  it('is unchanged when the routine is edited later', async () => {
    const { item, workout } = await setup();
    await updateRoutineExercise(db, item.id, { targets: { sets: 5, rir: 0 }, notes: 'New' });
    await removeRoutineExercise(db, item.id);
    const detail = await getWorkoutDetail(db, workout.id);
    expect(detail?.exercises[0]).toMatchObject({
      notes: 'Pause the first rep',
      targets: { sets: 3, repMin: 6, repMax: 10, rir: 2 },
    });
  });

  it('is unchanged when the routine is deleted', async () => {
    const { r, workout } = await setup();
    await finishWorkout(db, workout.id, new Date('2026-12-21T11:00:00.000Z'));
    await deleteRoutine(db, r.id);
    const detail = await getWorkoutDetail(db, workout.id);
    expect(detail?.workout.routineId).toBe(r.id);
    expect(detail?.exercises).toHaveLength(1);
    expect((await listFinishedWorkouts(db)).workouts).toHaveLength(1);
  });

  it('cannot start from a deleted routine', async () => {
    const r = await createRoutine(db, { name: 'Gone' });
    await deleteRoutine(db, r.id);
    await expect(startWorkoutFromRoutine(db, r.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});
