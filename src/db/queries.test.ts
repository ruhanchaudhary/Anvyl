/** @jest-environment node */
import { InvalidOperationError } from './errors';
import { getSetsForExercise, getWorkoutDetail, listFinishedWorkouts } from './history';
import { getLiveWorkout } from './live';
import { getSetsBetween } from './progress';
import { addSet, deleteSet } from './sets';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

describe('listFinishedWorkouts', () => {
  it('is empty with no data', async () => {
    expect(await listFinishedWorkouts(db)).toEqual({ workouts: [], next: null });
  });

  it('pages newest first, including workouts that start at the same moment', async () => {
    const b = await bench(db);
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    for (const d of dates) await finishedWorkout(db, b, d);
    // Two more at exactly the same start time.
    const same = new Date('2026-12-06T08:00:00.000Z');
    await finishedWorkout(db, b, '2026-12-06', [workingSet()], { startedAt: same });
    await finishedWorkout(db, b, '2026-12-06', [workingSet()], { startedAt: same });
    await createWorkout(db, { title: 'Open' }); // unfinished: never listed

    const seen: string[] = [];
    let page = await listFinishedWorkouts(db, { limit: 3 });
    seen.push(...page.workouts.map((w) => w.id));
    while (page.next !== null) {
      page = await listFinishedWorkouts(db, { limit: 3, after: page.next });
      seen.push(...page.workouts.map((w) => w.id));
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
    const all = await listFinishedWorkouts(db, { limit: 10 });
    expect(all.workouts.map((w) => w.localDate)).toEqual([
      '2026-12-06',
      '2026-12-06',
      ...[...dates].reverse(),
    ]);
    expect(all.workouts.map((w) => w.id)).toEqual(seen);
    expect(all.next).toBeNull();
  });

  it('counts live exercises and completed sets only', async () => {
    const b = await bench(db);
    const { sets } = await finishedWorkout(db, b, '2026-12-21', [
      workingSet(),
      workingSet(),
      workingSet({ completedAt: null }),
    ]);
    await deleteSet(db, sets[0]?.id ?? '');
    const [summary] = (await listFinishedWorkouts(db)).workouts;
    expect(summary).toMatchObject({ exerciseCount: 1, completedSetCount: 1 });
  });

  it('rejects a bad page size', async () => {
    await expect(listFinishedWorkouts(db, { limit: 0 })).rejects.toBeInstanceOf(
      InvalidOperationError,
    );
  });
});

describe('getWorkoutDetail', () => {
  it('returns the workout, its exercises and sets in order, without deleted sets', async () => {
    const [b, s] = [await bench(db), await squat(db)];
    const w = await createWorkout(db, { localDate: '2026-12-21' });
    const first = await addWorkoutExercise(db, w.id, s.id);
    const second = await addWorkoutExercise(db, w.id, b.id);
    await addSet(db, first.id, workingSet({ reps: 5, weight: 140, weightUnit: 'kg' }));
    const gone = await addSet(db, first.id, workingSet({ reps: 4 }));
    await addSet(db, first.id, workingSet({ reps: 3, rir: null }));
    await addSet(db, second.id, workingSet({ setType: 'warmup' }));
    await deleteSet(db, gone.id);

    const detail = await getWorkoutDetail(db, w.id);
    expect(detail?.workout.id).toBe(w.id);
    expect(detail?.exercises.map((e) => e.exercise.name)).toEqual(['Squat', 'Bench press']);
    expect(detail?.exercises[0]?.sets.map((x) => [x.reps, x.weight, x.weightUnit, x.rir])).toEqual([
      [5, 140, 'kg', 2],
      [3, 100, 'lb', null],
    ]);
    expect(detail?.exercises[1]?.sets.map((x) => x.setType)).toEqual(['warmup']);
    expect(await getWorkoutDetail(db, 'missing')).toBeNull();
  });
});

describe('getSetsForExercise', () => {
  it('returns completed sets, newest workout first and in set order, finished only by default', async () => {
    const [b, s] = [await bench(db), await squat(db)];
    await finishedWorkout(db, b, '2026-12-14', [workingSet({ reps: 10 }), workingSet({ reps: 9 })]);
    await finishedWorkout(db, s, '2026-12-15'); // other exercise
    await finishedWorkout(db, b, '2026-12-16', [
      workingSet({ reps: 8 }),
      workingSet({ reps: 7, completedAt: null }), // not done: left out
    ]);
    const open = await createWorkout(db, { startedAt: new Date('2026-12-17T10:00:00.000Z') });
    const item = await addWorkoutExercise(db, open.id, b.id);
    await addSet(db, item.id, workingSet({ reps: 6 }));

    expect((await getSetsForExercise(db, b.id)).map((x) => [x.localDate, x.reps])).toEqual([
      ['2026-12-16', 8],
      ['2026-12-14', 10],
      ['2026-12-14', 9],
    ]);
    const withOpen = await getSetsForExercise(db, b.id, { includeUnfinished: true });
    expect(withOpen.map((x) => x.reps)).toEqual([6, 8, 10, 9]);
    expect(withOpen[0]?.workoutEndedAt).toBeNull();
    expect(await getSetsForExercise(db, b.id, { limit: 2 })).toHaveLength(2);
    expect(await getSetsForExercise(db, 'nothing')).toEqual([]);
  });
});

describe('getSetsBetween', () => {
  it('is empty with no data', async () => {
    expect(await getSetsBetween(db, '2026-12-21', '2026-12-27')).toEqual([]);
  });

  it('returns raw sets with exercise and muscle roles, including warm-ups and blank RIR', async () => {
    const b = await bench(db);
    await finishedWorkout(db, b, '2026-12-22', [
      workingSet({ setType: 'warmup', rir: null, weight: 45 }),
      workingSet({ rir: 4 }),
      workingSet({ rir: null, weight: 60, weightUnit: 'kg' }),
    ]);
    const rows = await getSetsBetween(db, '2026-12-21', '2026-12-27');
    expect(rows.map((r) => [r.setType, r.rir, r.weight, r.weightUnit])).toEqual([
      ['warmup', null, 45, 'lb'],
      ['working', 4, 100, 'lb'],
      ['working', null, 60, 'kg'],
    ]);
    expect(rows[0]).toMatchObject({
      exerciseName: 'Bench press',
      loadType: 'external',
      weightEntry: 'total',
      localDate: '2026-12-22',
      muscles: [
        { muscle: 'chest', role: 'primary' },
        { muscle: 'front_delts', role: 'secondary', level: 1 },
        { muscle: 'triceps', role: 'secondary', level: 1 },
      ],
    });
  });

  it('includes both end dates and splits Monday-to-Sunday weeks cleanly', async () => {
    const b = await bench(db);
    // Sun 20 Dec, Mon 21 Dec, Sun 27 Dec, Mon 28 Dec 2026.
    for (const d of ['2026-12-20', '2026-12-21', '2026-12-27', '2026-12-28']) {
      await finishedWorkout(db, b, d);
    }
    const week = await getSetsBetween(db, '2026-12-21', '2026-12-27');
    expect(week.map((r) => r.localDate)).toEqual(['2026-12-21', '2026-12-27']);
    const previous = await getSetsBetween(db, '2026-12-14', '2026-12-20');
    expect(previous.map((r) => r.localDate)).toEqual(['2026-12-20']);
  });

  it('handles a week that crosses into a new year', async () => {
    const b = await bench(db);
    for (const d of [
      '2026-12-27',
      '2026-12-28',
      '2026-12-31',
      '2027-01-01',
      '2027-01-03',
      '2027-01-04',
    ]) {
      await finishedWorkout(db, b, d);
    }
    const week = await getSetsBetween(db, '2026-12-28', '2027-01-03');
    expect(week.map((r) => r.localDate)).toEqual([
      '2026-12-28',
      '2026-12-31',
      '2027-01-01',
      '2027-01-03',
    ]);
  });

  it('uses the local date, not the UTC date of the start time', async () => {
    const b = await bench(db);
    // 11:30 pm Sunday in New York is already Monday in UTC.
    await finishedWorkout(db, b, '2026-12-27', [workingSet()], {
      startedAt: new Date('2026-12-28T04:30:00.000Z'),
    });
    expect(await getSetsBetween(db, '2026-12-28', '2027-01-03')).toEqual([]);
    expect(await getSetsBetween(db, '2026-12-21', '2026-12-27')).toHaveLength(1);
  });

  it('returns a set once even with no muscles, and leaves out deleted sets', async () => {
    const plain = await squat(db, []);
    const { sets } = await finishedWorkout(db, plain, '2026-12-22', [workingSet(), workingSet()]);
    await deleteSet(db, sets[1]?.id ?? '');
    const rows = await getSetsBetween(db, '2026-12-22', '2026-12-22');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.muscles).toEqual([]);
  });

  it('rejects bad or reversed dates', async () => {
    await expect(getSetsBetween(db, '2026-12-28', '2026-12-21')).rejects.toBeInstanceOf(
      InvalidOperationError,
    );
    await expect(getSetsBetween(db, '28/12/2026', '2026-12-31')).rejects.toThrow('YYYY-MM-DD');
  });
});

describe('getLiveWorkout', () => {
  it("returns the start time and each set's exercise, type, RIR and completed time in order", async () => {
    const [b, s] = [await bench(db), await squat(db)];
    const w = await createWorkout(db);
    const first = await addWorkoutExercise(db, w.id, b.id);
    const second = await addWorkoutExercise(db, w.id, s.id);
    expect(await getLiveWorkout(db)).toEqual({
      workoutId: w.id,
      title: 'Workout',
      startedAt: '2026-12-21T10:00:00.000Z',
      sets: [],
    });
    await addSet(db, second.id, workingSet({ rir: 0 }));
    await addSet(db, first.id, workingSet({ setType: 'warmup', rir: null }));
    const gone = await addSet(db, first.id, workingSet());
    await addSet(db, first.id, workingSet({ rir: 5, completedAt: null }));
    await deleteSet(db, gone.id);

    const live = await getLiveWorkout(db);
    expect(live?.sets.map((x) => [x.exerciseId, x.setType, x.rir, x.completedAt])).toEqual([
      [b.id, 'warmup', null, '2026-12-21T10:10:00.000Z'],
      [b.id, 'working', 5, null],
      [s.id, 'working', 0, '2026-12-21T10:10:00.000Z'],
    ]);
  });

  it('ignores finished workouts', async () => {
    await finishedWorkout(db, await bench(db), '2026-12-21');
    expect(await getLiveWorkout(db)).toBeNull();
  });
});
