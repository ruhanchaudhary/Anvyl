/** @jest-environment node */
import { matchingSet, dateText } from '../workout/lastSets';
import { getLastSession } from './lastSession';
import {
  finishLoggedWorkout,
  logSet,
  restoreSet,
  restoreWorkoutExercise,
  saveUndoneSet,
} from './logging';
import { runMigrations } from './migrate';
import { MIGRATIONS } from './migrations';
import { adjustRest, clearRest, getRest, startRest } from './rest';
import { deleteSet, updateSet } from './sets';
import { getSettings, updateSettings } from './settings';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { openNodeDriver } from './testing/nodeDriver';
import { insertRow, readRows } from './testing/raw';
import { counterIds, createTestDb, type TestDb } from './testing/testDb';
import {
  addWorkoutExercise,
  createWorkout,
  deleteWorkout,
  openWorkout,
  removeWorkoutExercise,
} from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb('2026-12-25T10:00:00.000Z');
});
afterEach(() => db.close());

const set = { weight: 100, weightUnit: 'lb', reps: 8, rir: 2, setType: 'working' } as const;

/** Logs a set, which starts a rest of 90 seconds. */
async function resting() {
  const { id: workoutId } = await openWorkout(db);
  const item = await addWorkoutExercise(db, workoutId, (await bench(db)).id);
  const { id: setId } = await logSet(db, item.id, set);
  const rest = await startRest(db, { workoutId, setId, from: db.now(), seconds: 90 });
  return { workoutId, itemId: item.id, setId, rest };
}

describe('the rest timer', () => {
  it('is saved as its end time, and a new one takes its place', async () => {
    expect(await getRest(db)).toBeNull();
    const { workoutId, itemId, rest } = await resting();
    expect(rest).toEqual({ workoutId, endsAt: '2026-12-25T10:01:30.000Z' });
    db.advance(60_000);
    expect(await getRest(db)).toEqual(rest);
    const { id: setId } = await logSet(db, itemId, set);
    await startRest(db, { workoutId, setId, from: db.now(), seconds: 180 });
    expect((await getRest(db))?.endsAt).toBe('2026-12-25T10:04:00.000Z');
  });

  it('can be made longer or shorter, and skipped', async () => {
    await resting();
    expect((await adjustRest(db, 15))?.endsAt).toBe('2026-12-25T10:01:45.000Z');
    expect((await adjustRest(db, -15))?.endsAt).toBe('2026-12-25T10:01:30.000Z');
    db.advance(80_000);
    expect(await adjustRest(db, -15)).toBeNull();
    expect(await getRest(db)).toBeNull();
    expect(await adjustRest(db, 15)).toBeNull();
    await clearRest(db);
  });

  it('is still known after it ended, until it is cleared', async () => {
    const { rest } = await resting();
    db.advance(3600_000);
    expect(await getRest(db)).toEqual(rest);
    await clearRest(db);
    expect(await getRest(db)).toBeNull();
  });

  it('stops when its set is deleted, and undo does not start it again', async () => {
    const { itemId, setId, workoutId } = await resting();
    const second = await logSet(db, itemId, set);
    await updateSet(db, setId, { setType: 'warmup', reps: 3 });
    expect(await getRest(db)).not.toBeNull();
    // Deleting another set changes nothing.
    await deleteSet(db, second.id);
    expect(await getRest(db)).not.toBeNull();
    await deleteSet(db, setId);
    expect(await getRest(db)).toBeNull();
    await restoreSet(db, setId);
    expect(await getRest(db)).toBeNull();

    await startRest(db, { workoutId, setId, from: db.now(), seconds: 90 });
    await removeWorkoutExercise(db, itemId);
    expect(await getRest(db)).toBeNull();
    await restoreWorkoutExercise(db, itemId);
    expect(await getRest(db)).toBeNull();
  });

  it('stops when the workout is finished or discarded', async () => {
    const { workoutId } = await resting();
    await finishLoggedWorkout(db, workoutId, db.now());
    expect(await getRest(db)).toBeNull();
    const next = await createWorkout(db);
    expect(
      await startRest(db, { workoutId: next.id, setId: null, from: db.now(), seconds: 10 }),
    ).not.toBeNull();
    await deleteWorkout(db, next.id);
    expect(await getRest(db)).toBeNull();
  });

  it('has lengths and an alert in the settings, within limits', async () => {
    expect(await getSettings(db)).toMatchObject({
      restCompoundSeconds: 180,
      restIsolationSeconds: 90,
      restAlert: 'ask',
    });
    const changed = await updateSettings(db, { restIsolationSeconds: 60, restAlert: 'off' });
    expect(changed).toMatchObject({
      restCompoundSeconds: 180,
      restIsolationSeconds: 60,
      restAlert: 'off',
    });
    await expect(updateSettings(db, { restCompoundSeconds: 0 })).rejects.toThrow();
  });
});

describe('the last session', () => {
  it('is the latest finished workout with a working set, without its warmups', async () => {
    const [b, s] = [await bench(db), await squat(db)];
    expect(await getLastSession(db, b.id)).toBeNull();
    await finishedWorkout(db, b, '2026-12-10', [workingSet({ weight: 90 })]);
    await finishedWorkout(db, b, '2026-12-18', [
      workingSet({ setType: 'warmup', weight: 45 }),
      workingSet({ weight: 60, weightUnit: 'kg', rir: null }),
      workingSet({ setType: 'drop', weight: 40 }),
    ]);
    // Neither has a working set of the bench press.
    await finishedWorkout(db, b, '2026-12-20', [workingSet({ setType: 'warmup' })]);
    await finishedWorkout(db, s, '2026-12-22');
    const last = await getLastSession(db, b.id);
    expect(last?.localDate).toBe('2026-12-18');
    expect(last?.sets.map((x) => [x.weight, x.weightUnit, x.rir, x.setType])).toEqual([
      [60, 'kg', null, 'working'],
      [40, 'lb', 2, 'drop'],
    ]);
  });

  it('leaves out deleted workouts and sets, sets not done, and the workout in progress', async () => {
    const b = await bench(db);
    const old = await finishedWorkout(db, b, '2026-12-10', [workingSet(), workingSet({ reps: 5 })]);
    const gone = await finishedWorkout(db, b, '2026-12-18');
    await deleteWorkout(db, gone.workout.id);
    await deleteSet(db, old.sets[0]?.id ?? '');
    const live = await openWorkout(db);
    const item = await addWorkoutExercise(db, live.id, b.id);
    await logSet(db, item.id, set);
    await saveUndoneSet(db, item.id, set);
    const last = await getLastSession(db, b.id);
    expect([last?.localDate, last?.sets.map((x) => x.reps)]).toEqual(['2026-12-10', [5]]);
  });

  it('includes both parts of an exercise that was in the workout twice', async () => {
    const b = await bench(db);
    const w = await createWorkout(db);
    for (const reps of [9, 7]) {
      const item = await addWorkoutExercise(db, w.id, b.id);
      await logSet(db, item.id, { ...set, reps });
    }
    await finishLoggedWorkout(db, w.id, db.now());
    expect((await getLastSession(db, b.id))?.sets.map((x) => x.reps)).toEqual([9, 7]);
  });

  it('matches sets by place, not counting warmups', async () => {
    const { sets } = await finishedWorkout(db, await bench(db), '2026-12-10', [
      workingSet(),
      workingSet(),
    ]);
    const done = (...types: ('warmup' | 'working' | 'drop')[]) =>
      types.map((setType) => ({ setType }));
    expect(matchingSet(sets, [], 'working')).toBe(0);
    expect(matchingSet(sets, done('warmup', 'warmup'), 'working')).toBe(0);
    expect(matchingSet(sets, done('warmup', 'drop'), 'working')).toBe(1);
    expect(matchingSet(sets, done('working', 'working'), 'working')).toBeNull();
    expect(matchingSet(sets, [], 'warmup')).toBeNull();
    expect(matchingSet([], [], 'working')).toBeNull();
  });

  it('shows the year only if it is another one', () => {
    const now = new Date(2026, 11, 25);
    expect(dateText('2026-12-18', now)).toMatch(/18/);
    expect(dateText('2026-12-18', now)).not.toMatch(/2026/);
    expect(dateText('2025-12-31', now)).toMatch(/2025/);
  });
});

it('adds the rest timer to a version 7 database, keeping everything', async () => {
  const { driver, close } = openNodeDriver();
  const at = '2026-12-24T12:00:00.000Z';
  const now = () => new Date(at);
  await runMigrations(driver, now, MIGRATIONS.slice(0, 7));
  await driver.run("UPDATE settings SET weight_unit = 'kg', lite_mode = 1");
  const old = { driver, newId: counterIds(), now };
  const id = old.newId();
  await insertRow(
    driver,
    'workouts',
    { id, title: 'Open', started_at: at, local_date: '2026-12-24' },
    at,
  );
  const before = await readRows(driver);
  expect(await runMigrations(driver, now)).toEqual([8, 9]);
  expect(await readRows(driver)).toEqual(before);
  expect(await getSettings(old)).toMatchObject({
    weightUnit: 'kg',
    liteMode: true,
    restAlert: 'ask',
  });
  expect(await getRest(old)).toBeNull();
  expect(await driver.all('PRAGMA foreign_key_check')).toEqual([]);
  close();
});
