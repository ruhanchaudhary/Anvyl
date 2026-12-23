/** @jest-environment node */
import { InvalidOperationError, NotFoundError } from './errors';
import { getWorkoutDetail } from './history';
import { addSet, deleteSet, getSets, reorderSets, updateSet } from './sets';
import { bench, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout, deleteWorkout } from './workouts';

let db: TestDb;
let workoutId: string;
let itemId: string;

beforeEach(async () => {
  db = await createTestDb();
  workoutId = (await createWorkout(db)).id;
  itemId = (await addWorkoutExercise(db, workoutId, (await bench(db)).id)).id;
});
afterEach(() => db.close());

describe('addSet', () => {
  it('numbers sets in the order they are added', async () => {
    const a = await addSet(db, itemId, workingSet({ reps: 10 }));
    const b = await addSet(db, itemId, workingSet({ reps: 9 }));
    const c = await addSet(db, itemId, workingSet({ reps: 8 }));
    expect([a.position, b.position, c.position]).toEqual([0, 1, 2]);
    expect((await getSets(db, itemId)).map((s) => s.reps)).toEqual([10, 9, 8]);
  });

  it('keeps blank RIR blank and stores RIR 0 and 5 as given', async () => {
    const blank = await addSet(db, itemId, workingSet({ rir: null }));
    const zero = await addSet(db, itemId, workingSet({ rir: 0 }));
    const five = await addSet(db, itemId, workingSet({ rir: 5 }));
    expect([blank.rir, zero.rir, five.rir]).toEqual([null, 0, 5]);
    expect((await getSets(db, itemId)).map((s) => s.rir)).toEqual([null, 0, 5]);
  });

  it('stores kg and lb exactly as entered, never converted', async () => {
    await addSet(db, itemId, workingSet({ weight: 225, weightUnit: 'lb' }));
    await addSet(db, itemId, workingSet({ weight: 102.5, weightUnit: 'kg' }));
    await addSet(db, itemId, workingSet({ weight: 22.7, weightUnit: 'kg' }));
    expect((await getSets(db, itemId)).map((s) => [s.weight, s.weightUnit])).toEqual([
      [225, 'lb'],
      [102.5, 'kg'],
      [22.7, 'kg'],
    ]);
  });

  it('stores warm-ups, drop sets and a bodyweight set with no added weight', async () => {
    await addSet(db, itemId, workingSet({ setType: 'warmup', rir: null }));
    await addSet(db, itemId, workingSet({ setType: 'drop', rir: 0 }));
    await addSet(db, itemId, workingSet({ weight: null, weightUnit: null }));
    expect((await getSets(db, itemId)).map((s) => [s.setType, s.weight])).toEqual([
      ['warmup', 100],
      ['drop', 100],
      ['working', null],
    ]);
  });

  it('stores a planned set with no completed time', async () => {
    const s = await addSet(db, itemId, {
      weight: null,
      weightUnit: null,
      reps: null,
      rir: null,
      completedAt: null,
    });
    expect(s).toMatchObject({ completedAt: null, reps: null, setType: 'working' });
  });

  it.each([
    ['a weight with no unit', { weightUnit: null }],
    ['a unit with no weight', { weight: null }],
    ['negative reps', { reps: -1 }],
    ['fractional reps', { reps: 7.5 }],
    ['a completed set with no reps', { reps: null }],
  ])('rejects %s and saves nothing', async (_label, over) => {
    await expect(addSet(db, itemId, workingSet(over))).rejects.toThrow(/constraint|cannot store/i);
    expect(await getSets(db, itemId)).toEqual([]);
  });

  it('cannot add to a deleted workout', async () => {
    await deleteWorkout(db, workoutId);
    await expect(addSet(db, itemId, workingSet())).rejects.toBeInstanceOf(NotFoundError);
    expect(await getWorkoutDetail(db, workoutId)).toBeNull();
  });
});

describe('updateSet', () => {
  it('changes only the fields given', async () => {
    const s = await addSet(db, itemId, workingSet({ rir: 3 }));
    db.advance(1000);
    const changed = await updateSet(db, s.id, { reps: 6 });
    expect(changed).toMatchObject({ reps: 6, rir: 3, weight: 100, weightUnit: 'lb' });
    expect(changed.updatedAt).toBe('2026-12-21T10:00:01.000Z');
    expect(changed.createdAt).toBe(s.createdAt);
  });

  it('clears RIR with null, and can set it to 0 or 5', async () => {
    const s = await addSet(db, itemId, workingSet({ rir: 3 }));
    expect((await updateSet(db, s.id, { rir: null })).rir).toBeNull();
    expect((await updateSet(db, s.id, { rir: 0 })).rir).toBe(0);
    expect((await updateSet(db, s.id, { rir: 5 })).rir).toBe(5);
  });

  it('changes weight and unit together, and refuses one without the other', async () => {
    const s = await addSet(db, itemId, workingSet());
    expect(await updateSet(db, s.id, { weight: 50, weightUnit: 'kg' })).toMatchObject({
      weight: 50,
      weightUnit: 'kg',
    });
    await expect(updateSet(db, s.id, { weightUnit: null })).rejects.toThrow(/constraint/i);
    expect((await getSets(db, itemId))[0]).toMatchObject({ weight: 50, weightUnit: 'kg' });
  });

  it('marks a set done and undone', async () => {
    const s = await addSet(db, itemId, workingSet({ completedAt: null }));
    const done = await updateSet(db, s.id, { completedAt: new Date('2026-12-21T10:05:00.000Z') });
    expect(done.completedAt).toBe('2026-12-21T10:05:00.000Z');
    expect((await updateSet(db, s.id, { completedAt: null })).completedAt).toBeNull();
  });
});

describe('deleteSet and reorderSets', () => {
  it('soft-deletes a set; the rest keep their order and new sets go last', async () => {
    const a = await addSet(db, itemId, workingSet({ reps: 1 }));
    const b = await addSet(db, itemId, workingSet({ reps: 2 }));
    const c = await addSet(db, itemId, workingSet({ reps: 3 }));
    await deleteSet(db, b.id);
    const d = await addSet(db, itemId, workingSet({ reps: 4 }));
    expect(d.position).toBe(3);
    expect((await getSets(db, itemId)).map((s) => s.id)).toEqual([a.id, c.id, d.id]);
    await expect(deleteSet(db, b.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateSet(db, b.id, { reps: 9 })).rejects.toBeInstanceOf(NotFoundError);
    const row = await db.driver.first<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM sets WHERE id = ?',
      [b.id],
    );
    expect(row?.deleted_at).not.toBeNull();
  });

  it('reorders sets in one transaction without clashing positions', async () => {
    const a = await addSet(db, itemId, workingSet({ reps: 1 }));
    const b = await addSet(db, itemId, workingSet({ reps: 2 }));
    const c = await addSet(db, itemId, workingSet({ reps: 3 }));
    await reorderSets(db, itemId, [c.id, a.id, b.id]);
    expect((await getSets(db, itemId)).map((s) => [s.reps, s.position])).toEqual([
      [3, 0],
      [1, 1],
      [2, 2],
    ]);
    await reorderSets(db, itemId, [b.id, c.id, a.id]);
    expect((await getSets(db, itemId)).map((s) => s.reps)).toEqual([2, 3, 1]);
  });

  it('reorders around a deleted set that shares a position', async () => {
    const a = await addSet(db, itemId, workingSet({ reps: 1 }));
    const b = await addSet(db, itemId, workingSet({ reps: 2 }));
    await deleteSet(db, b.id);
    const c = await addSet(db, itemId, workingSet({ reps: 3 })); // takes position 1 again
    await reorderSets(db, itemId, [c.id, a.id]);
    expect((await getSets(db, itemId)).map((s) => s.reps)).toEqual([3, 1]);
  });

  it('leaves the order unchanged when a reorder is wrong', async () => {
    const a = await addSet(db, itemId, workingSet({ reps: 1 }));
    const b = await addSet(db, itemId, workingSet({ reps: 2 }));
    await expect(reorderSets(db, itemId, [b.id])).rejects.toBeInstanceOf(InvalidOperationError);
    expect((await getSets(db, itemId)).map((s) => s.id)).toEqual([a.id, b.id]);
  });
});
