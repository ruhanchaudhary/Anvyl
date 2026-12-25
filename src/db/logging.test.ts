/** @jest-environment node */
import { HEAT_PER_WORKING_SET, workoutHeat } from '../science/workoutHeat';
import { getWorkoutDetail } from './history';
import { getLiveWorkout } from './live';
import {
  finishLoggedWorkout,
  logSet,
  restoreSet,
  restoreWorkoutExercise,
  saveUndoneSet,
} from './logging';
import { deleteSet, getSets, reorderSets, updateSet, type NewSet } from './sets';
import { bench, squat } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, deleteWorkout, openWorkout, removeWorkoutExercise } from './workouts';

let db: TestDb;
let workoutId: string;
let itemId: string;
beforeEach(async () => {
  db = await createTestDb('2026-12-21T10:00:00.000Z');
  workoutId = (await openWorkout(db)).id;
  itemId = (await addWorkoutExercise(db, workoutId, (await bench(db)).id)).id;
});
afterEach(() => db.close());

const set = (reps: number, over: Partial<NewSet> = {}) => ({
  weight: 100,
  weightUnit: 'lb' as const,
  reps,
  rir: 0 as const,
  ...over,
});
const log = async (...reps: number[]) => {
  const made = [];
  for (const r of reps) {
    db.advance(60_000);
    made.push(await logSet(db, itemId, set(r)));
  }
  return made;
};
const reps = async (id = itemId) => (await getSets(db, id)).map((s) => s.reps);
const heat = async () => {
  const live = await getLiveWorkout(db);
  if (live === null) return null;
  const startedAt = new Date(live.startedAt);
  return workoutHeat({ startedAt, now: startedAt, sets: live.sets });
};

describe('a set being entered', () => {
  it('is kept as one undone row, adds no heat, and becomes the logged set', async () => {
    await saveUndoneSet(db, itemId, set(5, { rir: null }));
    await saveUndoneSet(db, itemId, set(6, { rir: null }));
    const [kept, ...others] = await getSets(db, itemId);
    expect(others).toEqual([]);
    expect(kept).toMatchObject({ reps: 6, rir: null, completedAt: null });
    expect(await heat()).toBe(0);
    const done = await logSet(db, itemId, set(7, { weight: 45, weightUnit: 'kg', rir: 5 }));
    expect(done).toMatchObject({ id: kept?.id, reps: 7, weight: 45, weightUnit: 'kg', rir: 5 });
    expect(done.completedAt).toBe(db.now().toISOString());
    expect(await getSets(db, itemId)).toHaveLength(1);
  });

  it('can be forgotten, and forgetting nothing is fine', async () => {
    await saveUndoneSet(db, itemId, null);
    await saveUndoneSet(db, itemId, set(5));
    await saveUndoneSet(db, itemId, null);
    expect(await getSets(db, itemId)).toEqual([]);
  });

  it('can be incomplete, and is still there when the workout is opened again', async () => {
    await saveUndoneSet(db, itemId, { weight: null, weightUnit: null, reps: null, rir: 0 });
    expect((await openWorkout(db)).id).toBe(workoutId);
    const detail = await getWorkoutDetail(db, workoutId);
    expect(detail?.exercises[0]?.sets[0]).toMatchObject({ reps: null, rir: 0, completedAt: null });
  });
});

describe('deleting and undoing', () => {
  it('puts a set back in its place, and heat follows', async () => {
    const [, second] = await log(1, 2, 3);
    if (!second) throw new Error('missing');
    const before = await heat();
    await deleteSet(db, second.id);
    expect(await heat()).toBeLessThan(before ?? 0);
    await restoreSet(db, second.id);
    expect(await reps()).toEqual([1, 2, 3]);
    expect(await heat()).toBe(before);
  });

  it('puts back a set whose position was taken since', async () => {
    const [, last] = await log(1, 2);
    if (!last) throw new Error('missing');
    await deleteSet(db, last.id);
    await log(3);
    await saveUndoneSet(db, itemId, set(4));
    await restoreSet(db, last.id);
    expect(await reps()).toEqual([1, 2, 3, 4]);
    // The set being entered is still last, so logging it keeps the order.
    await logSet(db, itemId, set(5));
    expect(await reps()).toEqual([1, 2, 3, 5]);
  });

  it('refuses to undo what is not deleted', async () => {
    const [only] = await log(1);
    await expect(restoreSet(db, only?.id ?? '')).rejects.toThrow(/not found/);
    await expect(restoreWorkoutExercise(db, itemId)).rejects.toThrow(/not found/);
  });

  it('puts an exercise back with its sets, but not ones deleted before it', async () => {
    const [first] = await log(1, 2, 3);
    const other = await addWorkoutExercise(db, workoutId, (await squat(db)).id);
    await deleteSet(db, first?.id ?? '');
    db.advance(1000);
    await removeWorkoutExercise(db, itemId);
    expect(await heat()).toBe(0);
    db.advance(1000);
    await restoreWorkoutExercise(db, itemId);
    const detail = await getWorkoutDetail(db, workoutId);
    expect(detail?.exercises.map((e) => e.id)).toEqual([itemId, other.id]);
    expect(await reps()).toEqual([2, 3]);
  });
});

it('counts places by exercise, also when it is in the workout twice', async () => {
  await log(1, 2);
  const two = (await heat()) ?? 0;
  const bench = (await getWorkoutDetail(db, workoutId))?.exercises[0]?.exerciseId ?? '';
  const again = await addWorkoutExercise(db, workoutId, bench);
  await logSet(db, again.id, set(3));
  const other = await addWorkoutExercise(db, workoutId, (await squat(db)).id);
  const three = (await heat()) ?? 0;
  await logSet(db, other.id, set(4));
  const first = HEAT_PER_WORKING_SET[0];
  expect(three - two).toBeCloseTo(first * 0.65);
  expect(((await heat()) ?? 0) - three).toBeCloseTo(first);
});

it('changes heat when a set is edited, but not when sets are reordered', async () => {
  const [a, b] = await log(1, 2);
  if (!a || !b) throw new Error('missing');
  await saveUndoneSet(db, itemId, set(9));
  const undone = (await getSets(db, itemId))[2];
  const before = await heat();
  await reorderSets(db, itemId, [b.id, a.id, undone?.id ?? '']);
  expect(await reps()).toEqual([2, 1, 9]);
  expect(await heat()).toBe(before);
  const edited = await updateSet(db, a.id, { rir: null });
  expect(edited.completedAt).toBe(a.completedAt);
  expect(await heat()).toBeLessThan(before ?? 0);
  await updateSet(db, b.id, { setType: 'warmup' });
  expect(await heat()).toBeLessThan(0.02);
});

describe('finishing', () => {
  it('leaves out undone sets and exercises with none done', async () => {
    await log(1, 2);
    await saveUndoneSet(db, itemId, set(3));
    const other = await addWorkoutExercise(db, workoutId, (await squat(db)).id);
    await saveUndoneSet(db, other.id, set(4));
    const done = await finishLoggedWorkout(db, workoutId, db.now());
    expect(done.endedAt).toBe(db.now().toISOString());
    const detail = await getWorkoutDetail(db, workoutId);
    expect(detail?.exercises.map((e) => e.sets.map((s) => s.reps))).toEqual([[1, 2]]);
    expect(await getLiveWorkout(db)).toBeNull();
    await expect(finishLoggedWorkout(db, workoutId, db.now())).rejects.toThrow(/already/);
  });

  it('refuses an empty workout and changes nothing, so it can be discarded', async () => {
    await saveUndoneSet(db, itemId, set(3));
    await expect(finishLoggedWorkout(db, workoutId, db.now())).rejects.toThrow(/Discard/);
    expect(await reps()).toEqual([3]);
    await deleteWorkout(db, workoutId);
    expect((await openWorkout(db)).id).not.toBe(workoutId);
  });

  it('never ends before it started, even if the clock went back', async () => {
    await log(1);
    const done = await finishLoggedWorkout(db, workoutId, new Date('2026-12-20T00:00:00.000Z'));
    expect(done.endedAt).toBe(done.startedAt);
  });
});
