/** @jest-environment node */
import { heatOf, trainedDays } from '../history/record';
import { addDays, weekIndex } from '../science/week';
import { localDateOf } from './context';
import { getLastSession } from './lastSession';
import { finishLoggedWorkout } from './logging';
import {
  addPastSet,
  deletePastSet,
  deletePastWorkout,
  getPastWorkout,
  restoreRemoved,
  updatePastSet,
  updatePastWorkout,
} from './pastWorkout';
import { getTrainedWorkouts, listRecordedWorkouts } from './record';
import { addSet } from './sets';
import { setExerciseArchived } from './exercises';
import { choosePreset, getSplit } from './splits';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import {
  addWorkoutExercise,
  createWorkout,
  finishWorkout,
  removeWorkoutExercise,
} from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

/** Every live row of the workout, to compare before a delete and after its undo. */
const everything = async () => ({
  workouts: await db.driver.all('SELECT * FROM workouts WHERE deleted_at IS NULL ORDER BY id'),
  items: await db.driver.all(
    'SELECT id, position FROM workout_exercises WHERE deleted_at IS NULL ORDER BY id',
  ),
  sets: await db.driver.all(
    `SELECT id, position, weight, weight_unit, reps, rir, set_type, completed_at
     FROM sets WHERE deleted_at IS NULL ORDER BY id`,
  ),
});
const withoutStamp = (rows: unknown[]) =>
  JSON.stringify(rows, (k, v) => (k === 'updated_at' ? 0 : v));

/** Bench with two sets and squat with one, finished. */
async function twoExercises() {
  const [b, s] = [await bench(db), await squat(db)];
  const workout = await createWorkout(db, {
    startedAt: new Date('2026-12-21T10:00:00.000Z'),
    localDate: '2026-12-21',
  });
  const benchItem = await addWorkoutExercise(db, workout.id, b.id);
  const squatItem = await addWorkoutExercise(db, workout.id, s.id);
  const first = await addSet(db, benchItem.id, workingSet());
  const second = await addSet(db, benchItem.id, workingSet({ reps: 7 }));
  const third = await addSet(db, squatItem.id, workingSet({ weight: 80, weightUnit: 'kg' }));
  await finishWorkout(db, workout.id, new Date('2026-12-21T11:00:00.000Z'));
  return { id: workout.id, b, s, benchItem, squatItem, first, second, third };
}

describe('getPastWorkout', () => {
  it('has no page for a missing workout or the one in progress, and refuses to edit it', async () => {
    const b = await bench(db);
    const open = await createWorkout(db);
    const item = await addWorkoutExercise(db, open.id, b.id);
    const set = await addSet(db, item.id, workingSet());
    expect(await getPastWorkout(db, 'none')).toBeNull();
    expect(await getPastWorkout(db, open.id)).toBeNull();
    await expect(updatePastSet(db, set.id, workingSet())).rejects.toThrow('not found');
    await expect(addPastSet(db, item.id, workingSet())).rejects.toThrow('not found');
    await expect(deletePastSet(db, set.id)).rejects.toThrow('not found');
    await expect(deletePastWorkout(db, open.id)).rejects.toThrow('not found');
    await expect(updatePastWorkout(db, open.id, { title: 'New' })).rejects.toThrow('not found');
    await finishLoggedWorkout(db, open.id, db.now());
    expect((await getPastWorkout(db, open.id))?.exercises[0]?.sets).toHaveLength(1);
  });

  it('shows only done sets, with units and types as entered', async () => {
    const b = await bench(db);
    const { workout } = await finishedWorkout(db, b, '2026-12-21', [
      workingSet({ setType: 'warmup', rir: null, weight: 20, weightUnit: 'kg' }),
      workingSet(),
      workingSet({ completedAt: null }),
    ]);
    const empty = await addWorkoutExercise(db, workout.id, b.id);
    const found = await getPastWorkout(db, workout.id);
    expect(found?.exercises.map((e) => e.id)).not.toContain(empty.id);
    expect(found?.exercises[0]?.sets.map((s) => [s.weight, s.weightUnit, s.setType])).toEqual([
      [20, 'kg', 'warmup'],
      [100, 'lb', 'working'],
    ]);
  });

  it('keeps the name and muscles of an exercise that was hidden or deleted since', async () => {
    const b = await bench(db);
    const { workout } = await finishedWorkout(db, b, '2026-12-21');
    await setExerciseArchived(db, b.id, true);
    expect((await getPastWorkout(db, workout.id))?.exercises[0]?.exercise.muscles).toEqual(
      b.muscles,
    );
    const at = '2026-12-30T00:00:00.000Z';
    await db.driver.run('UPDATE exercises SET deleted_at = ? WHERE id = ?', [at, b.id]);
    await db.driver.run('UPDATE exercise_muscles SET deleted_at = ? WHERE exercise_id = ?', [
      at,
      b.id,
    ]);
    const old = (await getPastWorkout(db, workout.id))?.exercises[0];
    expect(old?.exercise.name).toBe('Bench press');
    expect(old?.exercise.muscles).toEqual(b.muscles);
    // Its sets can still be corrected.
    const set = old?.sets[0];
    await updatePastSet(db, set?.id ?? '', workingSet({ reps: 3 }));
    await addPastSet(db, old?.id ?? '', workingSet());
    expect((await getPastWorkout(db, workout.id))?.exercises[0]?.sets.map((s) => s.reps)).toEqual([
      3, 8,
    ]);
  });
});

describe('sets', () => {
  it('changes values and keeps when it was done', async () => {
    const { id, first } = await twoExercises();
    const blank = { weight: 45, weightUnit: 'kg' as const, reps: 5, rir: null };
    await updatePastSet(db, first.id, { ...blank, setType: 'warmup' });
    const set = (await getPastWorkout(db, id))?.exercises[0]?.sets[0];
    expect(set).toMatchObject({ ...blank, setType: 'warmup', completedAt: first.completedAt });
  });

  it('adds a missed set last in its exercise, done with the one before it', async () => {
    const { id, benchItem, second } = await twoExercises();
    const added = await addPastSet(db, benchItem.id, workingSet({ reps: 6 }));
    expect(added.completedAt).toBe(second.completedAt);
    const found = await getPastWorkout(db, id);
    expect(found?.exercises[0]?.sets.map((s) => s.reps)).toEqual([8, 7, 6]);
  });

  it('deletes one set and undoes it, back in its place', async () => {
    const { id, first } = await twoExercises();
    const before = await everything();
    const removed = await deletePastSet(db, first.id);
    expect(removed).toMatchObject({ what: 'set', setIds: [first.id], exerciseIds: [] });
    expect((await getPastWorkout(db, id))?.exercises[0]?.sets.map((s) => s.reps)).toEqual([7]);
    await restoreRemoved(db, removed);
    expect((await everything()).sets).toEqual(before.sets);
  });

  it('puts a deleted set back first even if one was added meanwhile', async () => {
    const { id, first, benchItem } = await twoExercises();
    const removed = await deletePastSet(db, first.id);
    await addPastSet(db, benchItem.id, workingSet({ reps: 6 }));
    await restoreRemoved(db, removed);
    expect((await getPastWorkout(db, id))?.exercises[0]?.sets.map((s) => s.reps)).toEqual([
      8, 7, 6,
    ]);
  });

  it("removes the exercise with its last set, and undo doesn't bring back earlier deletes", async () => {
    const { id, first, second } = await twoExercises();
    // The clock stands still in this test, so both deletes have the same time.
    await deletePastSet(db, first.id);
    const removed = await deletePastSet(db, second.id);
    expect(removed.what).toBe('exercise');
    expect((await getPastWorkout(db, id))?.exercises.map((e) => e.exercise.name)).toEqual([
      'Squat',
    ]);
    await restoreRemoved(db, removed);
    const found = await getPastWorkout(db, id);
    expect(found?.exercises.map((e) => e.exercise.name)).toEqual(['Bench press', 'Squat']);
    expect(found?.exercises[0]?.sets.map((s) => s.id)).toEqual([second.id]);
  });

  it("refuses to delete the workout's last set", async () => {
    const { workout, sets } = await finishedWorkout(db, await bench(db), '2026-12-21');
    await expect(deletePastSet(db, sets[0]?.id ?? '')).rejects.toThrow('only set');
    expect((await getPastWorkout(db, workout.id))?.exercises).toHaveLength(1);
  });
});

describe('deleting a workout', () => {
  it('undoes to exactly what was there, and nothing deleted earlier', async () => {
    const { id, first, squatItem } = await twoExercises();
    await deletePastSet(db, first.id);
    await removeWorkoutExercise(db, squatItem.id);
    const before = await everything();
    const removed = await deletePastWorkout(db, id);
    expect(await getPastWorkout(db, id)).toBeNull();
    expect(await listRecordedWorkouts(db)).toEqual({ workouts: [], next: null });
    await restoreRemoved(db, removed);
    const after = await everything();
    expect(withoutStamp(after.workouts)).toBe(withoutStamp(before.workouts));
    expect(after.items).toEqual(before.items);
    expect(after.sets).toEqual(before.sets);
    await expect(restoreRemoved(db, removed)).rejects.toThrow('not found');
  });

  it('works while another workout is in progress', async () => {
    const { id } = await twoExercises();
    const open = await createWorkout(db);
    await restoreRemoved(db, await deletePastWorkout(db, id));
    expect(await getPastWorkout(db, id)).not.toBeNull();
    expect(await getPastWorkout(db, open.id)).toBeNull();
  });
});

describe('updatePastWorkout', () => {
  it('changes the title and notes, and removes blank notes', async () => {
    const { id } = await twoExercises();
    await updatePastWorkout(db, id, { title: ' Heavy day ', notes: ' Slept badly. ' });
    expect((await getPastWorkout(db, id))?.workout).toMatchObject({
      title: 'Heavy day',
      notes: 'Slept badly.',
    });
    await updatePastWorkout(db, id, { title: '  ', notes: '  ' });
    expect((await getPastWorkout(db, id))?.workout).toMatchObject({
      title: 'Heavy day',
      notes: null,
    });
  });

  it('refuses an end before the start, and changes nothing then', async () => {
    const { id } = await twoExercises();
    const before = await everything();
    const times = {
      startedAt: new Date('2026-12-21T10:00:00.000Z'),
      endedAt: new Date('2026-12-21T09:59:00.000Z'),
      movedDays: 0,
    };
    await expect(updatePastWorkout(db, id, { title: 'X', times })).rejects.toThrow('cannot end');
    expect(await everything()).toEqual(before);
  });

  it('moves to another day and week, with its sets, and leaves the old day empty', async () => {
    const b = await bench(db);
    // At noon here, so the date is the same in any time zone the tests run in.
    const start = new Date(2026, 11, 21, 12);
    const { workout } = await finishedWorkout(
      db,
      b,
      localDateOf(start),
      [workingSet({ completedAt: new Date(2026, 11, 21, 12, 10) })],
      { startedAt: start },
    );
    const times = {
      startedAt: new Date(2026, 11, 20, 12),
      endedAt: new Date(2026, 11, 20, 13),
      movedDays: -1,
    };
    await updatePastWorkout(db, workout.id, { times });
    const found = await getPastWorkout(db, workout.id);
    expect(found?.workout.localDate).toBe('2026-12-20');
    expect(found?.exercises[0]?.sets[0]?.completedAt).toBe(
      new Date(2026, 11, 20, 12, 10).toISOString(),
    );
    const days = trainedDays(await getTrainedWorkouts(db, '2026-12-14', '2026-12-27'));
    expect(Object.keys(days)).toEqual(['2026-12-20']);
    // Sunday belongs to the week before.
    expect(weekIndex('2026-12-20')).toBe(weekIndex('2026-12-21') - 1);
  });

  it('correcting only the start leaves the sets alone, and can cross midnight', async () => {
    const b = await bench(db);
    const start = new Date(2026, 11, 31, 23, 50);
    const done = new Date(2027, 0, 1, 0, 20);
    const { workout } = await finishedWorkout(
      db,
      b,
      localDateOf(start),
      [workingSet({ completedAt: done })],
      { startedAt: start },
    );
    expect((await getPastWorkout(db, workout.id))?.workout.localDate).toBe('2026-12-31');
    const times = {
      startedAt: new Date(2027, 0, 1, 0, 5),
      endedAt: new Date(2027, 0, 1, 1),
      movedDays: 0,
    };
    await updatePastWorkout(db, workout.id, { times });
    const found = await getPastWorkout(db, workout.id);
    expect(found?.workout.localDate).toBe('2027-01-01');
    expect(found?.exercises[0]?.sets[0]?.completedAt).toBe(done.toISOString());
  });

  it("keeps another time zone's date while the hour is corrected", async () => {
    const b = await bench(db);
    const start = new Date(2026, 11, 21, 18);
    const tomorrow = addDays(localDateOf(start), 1);
    const { workout } = await finishedWorkout(db, b, tomorrow, [workingSet()], {
      startedAt: start,
    });
    const times = {
      startedAt: new Date(2026, 11, 21, 17),
      endedAt: new Date(2026, 11, 21, 19),
      movedDays: 0,
    };
    await updatePastWorkout(db, workout.id, { times });
    expect((await getPastWorkout(db, workout.id))?.workout.localDate).toBe(tomorrow);
  });
});

describe('what is built from it', () => {
  it('changes with every edit: heat, totals, the calendar and the last session', async () => {
    const { id, b, first, second, benchItem } = await twoExercises();
    const row = async () => (await listRecordedWorkouts(db)).workouts[0];
    const heat = async () => {
      const found = await row();
      return found ? heatOf(found).level : null;
    };
    const cool = await heat();
    for (let i = 0; i < 2; i += 1) await addPastSet(db, benchItem.id, workingSet({ rir: 0 }));
    for (const s of [first, second]) await updatePastSet(db, s.id, workingSet({ rir: 0, reps: 9 }));
    expect((await row())?.sets).toHaveLength(5);
    expect(await heat()).toBeGreaterThan(cool ?? 0);
    expect((await getLastSession(db, b.id))?.sets.map((s) => s.reps)).toEqual([9, 9, 8, 8]);
    const days = trainedDays(await getTrainedWorkouts(db, '2026-12-21', '2026-12-21'));
    expect(days['2026-12-21']?.heat.level).toBe(await heat());

    const removed = await deletePastWorkout(db, id);
    expect(await getLastSession(db, b.id)).toBeNull();
    expect(await getTrainedWorkouts(db, '2026-12-21', '2026-12-21')).toEqual([]);
    await restoreRemoved(db, removed);
    expect((await getLastSession(db, b.id))?.sets).toHaveLength(4);
  });

  it('changes the suggested split day, and undo brings it back', async () => {
    const b = await bench(db);
    const { split, days } = await choosePreset(db, 'upper_lower');
    const [upper, lower] = days;
    await finishedWorkout(db, b, '2026-12-18', undefined, { splitDayId: upper?.id });
    const { workout } = await finishedWorkout(db, b, '2026-12-19', undefined, {
      splitDayId: lower?.id,
    });
    const last = async () => (await getSplit(db, split.id))?.lastDayId;
    expect(await last()).toBe(lower?.id);
    const removed = await deletePastWorkout(db, workout.id);
    expect(await last()).toBe(upper?.id);
    await restoreRemoved(db, removed);
    expect(await last()).toBe(lower?.id);
    // Moved before the other one, it is no longer the latest.
    const times = {
      startedAt: new Date('2026-12-16T10:00:00.000Z'),
      endedAt: new Date('2026-12-16T11:00:00.000Z'),
      movedDays: -3,
    };
    await updatePastWorkout(db, workout.id, { times });
    expect(await last()).toBe(upper?.id);
  });

  it('still counts two workouts on one day after one is deleted', async () => {
    const b = await bench(db);
    await finishedWorkout(db, b, '2026-12-21');
    const { workout } = await finishedWorkout(db, b, '2026-12-21', undefined, {
      startedAt: new Date('2026-12-21T18:00:00.000Z'),
    });
    const count = async () =>
      trainedDays(await getTrainedWorkouts(db, '2026-12-21', '2026-12-21'))['2026-12-21']?.workouts;
    expect(await count()).toBe(2);
    await deletePastWorkout(db, workout.id);
    expect(await count()).toBe(1);
  });
});
