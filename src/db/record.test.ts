/** @jest-environment node */
import { getExercise, setExerciseArchived, updateExercise } from './exercises';
import { listFinishedWorkouts } from './history';
import {
  getChangeCount,
  getFirstTrainedDate,
  getTrainedWorkouts,
  listRecordedWorkouts,
} from './record';
import { deleteSet } from './sets';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout, deleteWorkout } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

describe('listRecordedWorkouts', () => {
  it('is empty with no data, and leaves out the workout in progress', async () => {
    const b = await bench(db);
    const open = await createWorkout(db);
    await addWorkoutExercise(db, open.id, b.id);
    expect(await listRecordedWorkouts(db)).toEqual({ workouts: [], next: null });
  });

  it('gives each workout its own done sets and names, in order', async () => {
    const [b, s] = [await bench(db), await squat(db)];
    const { workout, sets } = await finishedWorkout(db, b, '2026-12-21', [
      workingSet({ setType: 'warmup', rir: null }),
      workingSet({ rir: 1 }),
      workingSet({ rir: null, setType: 'drop' }),
      workingSet({ completedAt: null }),
      workingSet(),
    ]);
    await deleteSet(db, sets[4]?.id ?? '');
    await finishedWorkout(db, s, '2026-12-22');
    const { workouts } = await listRecordedWorkouts(db);
    expect(workouts.map((w) => [w.localDate, w.exercises])).toEqual([
      ['2026-12-22', ['Squat']],
      ['2026-12-21', ['Bench press']],
    ]);
    expect(workouts[1]).toMatchObject({ id: workout.id, endedAt: workout.endedAt });
    expect(workouts[1]?.sets.map((x) => [x.setType, x.rir])).toEqual([
      ['warmup', null],
      ['working', 1],
      ['drop', null],
    ]);
  });

  it('names an exercise once, also after it was renamed or hidden', async () => {
    const b = await bench(db);
    await finishedWorkout(db, b, '2026-12-21');
    await setExerciseArchived(db, b.id, true);
    const hidden = await getExercise(db, b.id);
    expect(hidden?.isArchived).toBe(true);
    expect((await listRecordedWorkouts(db)).workouts[0]?.exercises).toEqual(['Bench press']);
    await updateExercise(db, b.id, {
      name: 'Flat bench',
      equipment: b.equipment,
      loadType: b.loadType,
      loadIncrement: null,
      muscles: b.muscles,
    });
    expect((await listRecordedWorkouts(db)).workouts[0]?.exercises).toEqual(['Flat bench']);
    // Deleting one in use isn't possible in the app, but an old workout must survive it.
    await db.driver.run('UPDATE exercises SET deleted_at = updated_at WHERE id = ?', [b.id]);
    expect((await listRecordedWorkouts(db)).workouts[0]?.exercises).toEqual(['Flat bench']);
  });

  it('reads a page of sets with one query', async () => {
    const b = await bench(db);
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) await finishedWorkout(db, b, d);
    let queries = 0;
    const counting = {
      ...db,
      driver: {
        ...db.driver,
        all: <Row>(sql: string, params?: readonly (string | number | null)[]) => {
          queries += 1;
          return db.driver.all<Row>(sql, params);
        },
      },
    };
    const page = await listRecordedWorkouts(counting, { limit: 2 });
    expect(page.workouts).toHaveLength(2);
    expect(queries).toBe(2);
    const rest = await listRecordedWorkouts(db, { limit: 2, after: page.next });
    expect(rest.workouts.map((w) => w.localDate)).toEqual(['2026-12-01']);
    expect(rest.next).toBeNull();
  });
});

it('keeps local dates in order after flying west, page by page', async () => {
  const b = await bench(db);
  // Monday morning in Tokyo, then Sunday evening in Los Angeles: later, but the day before.
  const tokyo = { startedAt: new Date('2027-01-04T00:00:00.000Z') };
  const angeles = { startedAt: new Date('2027-01-04T02:00:00.000Z') };
  await finishedWorkout(db, b, '2027-01-04', [workingSet()], tokyo);
  await finishedWorkout(db, b, '2027-01-03', [workingSet()], angeles);
  await finishedWorkout(db, b, '2027-01-02');
  const first = await listFinishedWorkouts(db, { limit: 1 });
  const rest = await listFinishedWorkouts(db, { after: first.next });
  expect([...first.workouts, ...rest.workouts].map((w) => w.localDate)).toEqual([
    '2027-01-04',
    '2027-01-03',
    '2027-01-02',
  ]);
});

describe('getTrainedWorkouts', () => {
  it('gives finished workouts in the dates asked for, also ones without sets', async () => {
    const b = await bench(db);
    await finishedWorkout(db, b, '2026-12-20');
    await finishedWorkout(db, b, '2026-12-21', [workingSet(), workingSet()]);
    await finishedWorkout(db, b, '2026-12-27', []);
    await finishedWorkout(db, b, '2026-12-28');
    const gone = await finishedWorkout(db, b, '2026-12-22');
    await deleteWorkout(db, gone.workout.id);
    await createWorkout(db, { localDate: '2026-12-23' });
    const week = await getTrainedWorkouts(db, '2026-12-21', '2026-12-27');
    expect(week.map((w) => [w.localDate, w.sets.length])).toEqual([
      ['2026-12-21', 2],
      ['2026-12-27', 0],
    ]);
  });

  it('never scans a whole table, so a long history stays as quick as a short one', async () => {
    const plans: string[] = [];
    const all = async <Row>(sql: string, params?: readonly (string | number | null)[]) => {
      const plan = await db.driver.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${sql}`, params);
      plans.push(...plan.map((p) => p.detail));
      return db.driver.all<Row>(sql, params);
    };
    const watched = { ...db, driver: { ...db.driver, all } };
    await getTrainedWorkouts(watched, '2026-12-21', '2026-12-27');
    expect(plans.join()).toContain('workouts_by_local_date');
    expect(plans.filter((p) => /^(SCAN|MATERIALIZE)/.test(p))).toEqual([]);
  });

  it('matches the list, set for set', async () => {
    const [b, s] = [await bench(db), await squat(db)];
    await finishedWorkout(db, b, '2026-12-21', [workingSet(), workingSet({ rir: null })]);
    await finishedWorkout(db, s, '2026-12-21', [workingSet({ setType: 'drop' })], {
      startedAt: new Date('2026-12-21T18:00:00.000Z'),
    });
    const listed = (await listRecordedWorkouts(db)).workouts.reverse();
    const trained = await getTrainedWorkouts(db, '2026-12-21', '2026-12-21');
    expect(trained).toEqual(listed.map(({ title: _t, exercises: _e, ...w }) => w));
  });
});

it('finds the first trained date', async () => {
  expect(await getFirstTrainedDate(db)).toBeNull();
  const b = await bench(db);
  await finishedWorkout(db, b, '2026-12-21');
  await finishedWorkout(db, b, '2025-11-03');
  expect(await getFirstTrainedDate(db)).toBe('2025-11-03');
});

it('counts changes, and reading is none', async () => {
  const before = await getChangeCount(db);
  await listRecordedWorkouts(db);
  expect(await getChangeCount(db)).toBe(before);
  await bench(db);
  expect(await getChangeCount(db)).toBeGreaterThan(before);
});
