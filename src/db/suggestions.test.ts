/** @jest-environment node */
import { suggestionTotals } from '../science/suggestion';
import { addDays } from '../science/week';
import { createExercise } from './exercises';
import { getWorkoutDetail } from './history';
import { finishLoggedWorkout, logSet, restoreWorkoutExercise, saveUndoneSet } from './logging';
import { runMigrations } from './migrate';
import { MIGRATIONS } from './migrations';
import { deletePastSet, deletePastWorkout, restoreRemoved, updatePastSet } from './pastWorkout';
import { createSampleYear, removeSampleYear } from './sampleYear';
import { deleteSet } from './sets';
import { updateSettings } from './settings';
import { getSuggestionResults, getSuggestions, makeSuggestion } from './suggestions';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { openNodeDriver } from './testing/nodeDriver';
import { insertRow, insertWorkout, readRows } from './testing/raw';
import { counterIds, createTestDb, type TestDb } from './testing/testDb';
import type { Exercise } from './types';
import {
  addWorkoutExercise,
  createWorkout,
  deleteWorkout,
  finishWorkout,
  removeWorkoutExercise,
  reorderWorkoutExercises,
} from './workouts';

const TARGETS = { sets: 2, repMin: 6, repMax: 12, rir: 2 } as const;
const TOP = [workingSet({ reps: 12 }), workingSet({ reps: 12 })];

let db: TestDb;
let b: Exercise;
beforeEach(async () => {
  db = await createTestDb();
  b = await bench(db);
});
afterEach(() => db.close());

/** A workout in progress with the exercise in it, after one session of 100 lb × 12, 12. */
async function open(history = true) {
  if (history) await finishedWorkout(db, b, '2026-12-18', TOP);
  const workout = await createWorkout(db);
  const item = await addWorkoutExercise(db, workout.id, b.id, { targets: TARGETS });
  return { workout, item };
}
const suggestionOf = async (workoutId: string, itemId: string) =>
  (await getSuggestions(db, workoutId)).get(itemId);
const rows = () => db.driver.all('SELECT id, deleted_at FROM suggestions ORDER BY id');
const as = (weight: number, reps: number) =>
  ({ weight, weightUnit: 'lb', reps, rir: 2, setType: 'working' }) as const;

describe('makeSuggestion', () => {
  it('saves what the engine says, words included', async () => {
    const { workout, item } = await open();
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toEqual({
      action: 'add weight',
      reason: 'top of the range',
      weight: 105,
      unit: 'lb',
      sets: [
        { reps: 6, rir: 2 },
        { reps: 6, rir: 2 },
      ],
      orMore: true,
      topSets: 0,
      rirLogged: true,
      rulesVersion: 1,
      display: { target: '105 × 6+', note: 'Up 5 lb', why: '12 and 12 at 100 lb, 2 left.' },
    });
  });

  it('makes one only once: reopening or editing history changes nothing', async () => {
    const past = await finishedWorkout(db, b, '2026-12-18', TOP);
    const { workout, item } = await open(false);
    await Promise.all([makeSuggestion(db, item.id), makeSuggestion(db, item.id)]);
    const before = await suggestionOf(workout.id, item.id);
    for (const { id } of past.sets) await updatePastSet(db, id, as(60, 3));
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toEqual(before);
    expect(await rows()).toHaveLength(1);
  });

  it('passes every session: a failed jump long ago still counts', async () => {
    const at = (weight: number, reps: number) => [
      workingSet({ weight, reps }),
      workingSet({ weight, reps }),
    ];
    // 5 lb on 40 is a big jump. After dropping back, 20 reps must be beaten by 2 before the next one.
    await finishedWorkout(db, b, '2026-01-02', at(40, 20));
    await finishedWorkout(db, b, '2026-01-05', at(45, 7));
    for (let i = 0; i < 25; i += 1) {
      await finishedWorkout(db, b, addDays('2026-11-20', i), at(40, 18));
    }
    const { workout, item } = await open(false);
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toMatchObject({
      action: 'add reps',
      reason: 'dropped back before',
      weight: 40,
    });
  });

  it('uses the unit from Settings when the history has none', async () => {
    await updateSettings(db, { weightUnit: 'kg' });
    const pullUp = await createExercise(db, {
      name: 'My pull-up',
      equipment: 'bodyweight',
      loadType: 'bodyweight',
      loadIncrement: { amount: 5, unit: 'lb' },
      muscles: [{ muscle: 'lats', role: 'primary' }],
    });
    const none = workingSet({ weight: null, weightUnit: null, reps: 12 });
    await finishedWorkout(db, pullUp, '2026-12-18', [none, none]);
    const w = await createWorkout(db);
    const item = await addWorkoutExercise(db, w.id, pullUp.id, { targets: TARGETS });
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(w.id, item.id)).toMatchObject({ weight: 2.5, unit: 'kg' });
  });

  it('saves a first session too, so history added later can’t fill it in', async () => {
    const { workout, item } = await open(false);
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toMatchObject({
      action: 'start',
      weight: null,
      display: { note: null },
    });
  });

  it('makes none once a working set is done, but does after a warmup or a set being entered', async () => {
    const { workout, item } = await open();
    await logSet(db, item.id, { ...as(45, 10), setType: 'warmup' });
    await saveUndoneSet(db, item.id, as(95, 5));
    const typed = (await getWorkoutDetail(db, workout.id))?.exercises[0]?.sets;
    await makeSuggestion(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toMatchObject({ weight: 105 });
    expect((await getWorkoutDetail(db, workout.id))?.exercises[0]?.sets).toEqual(typed);

    const second = await addWorkoutExercise(db, workout.id, (await squat(db)).id);
    await logSet(db, second.id, as(100, 8));
    await makeSuggestion(db, second.id);
    expect(await suggestionOf(workout.id, second.id)).toBeUndefined();
  });

  it('makes none if a set is logged while the history is read', async () => {
    const { workout, item } = await open();
    const making = makeSuggestion(db, item.id);
    await logSet(db, item.id, as(100, 8));
    await making;
    expect(await suggestionOf(workout.id, item.id)).toBeUndefined();
  });

  it('gives only the first of an exercise listed twice one, in whatever order they are opened', async () => {
    const { workout, item } = await open();
    const second = await addWorkoutExercise(db, workout.id, b.id, { targets: TARGETS });
    await makeSuggestion(db, second.id);
    expect((await getSuggestions(db, workout.id)).size).toBe(0);
    await makeSuggestion(db, item.id);
    await reorderWorkoutExercises(db, workout.id, [second.id, item.id]);
    await makeSuggestion(db, second.id);
    expect([...(await getSuggestions(db, workout.id)).keys()]).toEqual([item.id]);
  });

  it('shows one after undo brings back the first of two', async () => {
    const { workout, item } = await open();
    const second = await addWorkoutExercise(db, workout.id, b.id, { targets: TARGETS });
    await makeSuggestion(db, item.id);
    await removeWorkoutExercise(db, item.id);
    db.advance(1000);
    await makeSuggestion(db, second.id);
    expect([...(await getSuggestions(db, workout.id)).keys()]).toEqual([second.id]);
    await restoreWorkoutExercise(db, item.id);
    expect([...(await getSuggestions(db, workout.id)).keys()]).toEqual([item.id]);
  });

  it('makes none for a finished workout', async () => {
    const past = await finishedWorkout(db, b, '2026-12-18', []);
    await makeSuggestion(db, past.item.id);
    expect(await rows()).toEqual([]);
  });
});

describe('deleting and restoring', () => {
  it('takes the suggestion along with an exercise', async () => {
    const { workout, item } = await open();
    await makeSuggestion(db, item.id);
    const before = await suggestionOf(workout.id, item.id);
    await removeWorkoutExercise(db, item.id);
    expect(await rows()).toEqual([expect.objectContaining({ deleted_at: expect.any(String) })]);
    await restoreWorkoutExercise(db, item.id);
    expect(await suggestionOf(workout.id, item.id)).toEqual(before);
  });

  it('takes it along with a past exercise, a past workout and a discarded one', async () => {
    const { workout, item } = await open();
    const other = await addWorkoutExercise(db, workout.id, b.id);
    await makeSuggestion(db, item.id);
    const set = await logSet(db, item.id, as(105, 8));
    await logSet(db, other.id, as(50, 8));
    await finishLoggedWorkout(db, workout.id, db.now());
    const live = await rows();

    const exercise = await deletePastSet(db, set.id);
    expect(await getSuggestionResults(db)).toEqual([]);
    await restoreRemoved(db, exercise);
    expect(await rows()).toEqual(live);

    const whole = await deletePastWorkout(db, workout.id);
    expect(await getSuggestionResults(db)).toEqual([]);
    expect(await rows()).not.toEqual(live);
    await restoreRemoved(db, whole);
    expect(await rows()).toEqual(live);
    expect(await getSuggestionResults(db)).toHaveLength(1);

    const next = await open(false);
    await makeSuggestion(db, next.item.id);
    await deleteWorkout(db, next.workout.id);
    expect(
      (await rows()).filter((r) => (r as { deleted_at: unknown }).deleted_at === null),
    ).toEqual(live);
  });

  it('doesn’t restore one deleted before its workout was', async () => {
    const { workout, item } = await open();
    const other = await addWorkoutExercise(db, workout.id, b.id);
    await makeSuggestion(db, item.id);
    await removeWorkoutExercise(db, item.id);
    db.advance(1000);
    await logSet(db, other.id, as(50, 8));
    await finishLoggedWorkout(db, workout.id, db.now());
    await restoreRemoved(db, await deletePastWorkout(db, workout.id));
    expect(await getSuggestionResults(db)).toEqual([]);
  });
});

describe('getSuggestionResults', () => {
  const totals = async () => suggestionTotals(await getSuggestionResults(db));

  it('follows later corrections, because nothing about following is saved', async () => {
    const { workout, item } = await open();
    await makeSuggestion(db, item.id);
    const first = await logSet(db, item.id, as(105, 8));
    await logSet(db, item.id, as(105, 7));
    expect(await totals()).toEqual([]); // still in progress
    await finishLoggedWorkout(db, workout.id, db.now());
    expect(await totals()).toMatchObject([
      { action: 'add weight', rulesVersion: 1, followed: 1, reachedReps: 1, rirNear: 1 },
    ]);
    await updatePastSet(db, first.id, as(100, 8));
    expect(await totals()).toMatchObject([{ followed: 0, lighter: 1 }]);
  });

  it('counts an exercise that was opened and skipped as not done, but not one that was removed', async () => {
    const { workout, item } = await open();
    const other = await addWorkoutExercise(db, workout.id, (await squat(db)).id);
    await makeSuggestion(db, item.id);
    await logSet(db, other.id, as(50, 8));
    await finishLoggedWorkout(db, workout.id, db.now());
    expect(await totals()).toMatchObject([{ notDone: 1, followed: 0 }]);

    const next = await open(false);
    await addWorkoutExercise(db, next.workout.id, other.exerciseId);
    await makeSuggestion(db, next.item.id);
    await removeWorkoutExercise(db, next.item.id);
    await finishWorkout(db, next.workout.id, db.now());
    expect(await totals()).toMatchObject([{ notDone: 1, followed: 0 }]);
  });

  it('leaves out sample workouts, whose suggestions go when they do', async () => {
    await createSampleYear(db);
    const real = await finishedWorkout(db, b, '2026-12-18', TOP);
    const marked = await finishedWorkout(db, b, '2026-12-19', TOP, {
      notes: 'Development sample, made on the database screen.',
    });
    const sample = await db.driver.first<{ id: string }>(
      "SELECT id FROM workout_exercises WHERE id GLOB '5a3b1e00-0000-0000-0000-*' LIMIT 1",
    );
    for (const item of [real.item.id, marked.item.id, sample?.id ?? '']) {
      await insertRow(
        db.driver,
        'suggestions',
        {
          id: db.newId(),
          workout_exercise_id: item,
          action: 'hold',
          reason: 'x',
          weight: 100,
          weight_unit: 'lb',
          reps: '[12,12]',
          target_rir: 2,
          or_more: 0,
          top_sets: 0,
          rir_logged: 1,
          rules_version: 1,
          target_text: '',
          note: null,
          why: '',
        },
        '2026-12-18T10:00:00.000Z',
      );
    }
    expect(await totals()).toMatchObject([{ action: 'hold', followed: 1 }]);
    await removeSampleYear(db);
    expect(await rows()).toHaveLength(2);
  });
});

describe('the update to version 9', () => {
  const at = '2026-12-20T10:00:00.000Z';
  const uuid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const BENCH = '9733e470-ffe4-4507-a04a-caeae0faf00e';

  it('keeps an open workout, which gets suggestions only where nothing is logged yet', async () => {
    const { driver, close } = openNodeDriver();
    const now = () => new Date('2026-12-21T10:00:00.000Z');
    await runMigrations(driver, now, MIGRATIONS.slice(0, 8));
    await insertWorkout(driver, [uuid(1), uuid(2), uuid(3)], BENCH, at);
    await driver.run('UPDATE sets SET weight = 100, weight_unit = ?', ['lb']);
    // In progress: the bench press has a set done, and the pulldown one being entered.
    await insertWorkout(driver, [uuid(4), uuid(5), uuid(6)], BENCH, at, { ended_at: null });
    const PULLDOWN = '0498ee5f-cb50-4006-a198-a2efc742836e';
    await insertWorkout(driver, [uuid(7), uuid(8), uuid(9)], PULLDOWN, at);
    await driver.run('UPDATE sets SET weight = 80, weight_unit = ? WHERE id = ?', ['lb', uuid(9)]);
    const link = { workout_id: uuid(4), exercise_id: PULLDOWN, position: 1 };
    await insertRow(driver, 'workout_exercises', { id: uuid(10), ...link }, at);
    const typed = { workout_exercise_id: uuid(10), position: 0, weight: 70, weight_unit: 'lb' };
    await insertRow(driver, 'sets', { id: uuid(11), ...typed }, at);
    const before = await readRows(driver);

    expect(await runMigrations(driver, now)).toEqual([9]);
    expect(await readRows(driver)).toEqual(before);
    const upgraded = { driver, now, newId: counterIds() };
    await makeSuggestion(upgraded, uuid(5));
    await makeSuggestion(upgraded, uuid(10));
    const made = await getSuggestions(upgraded, uuid(4));
    expect([...made.keys()]).toEqual([uuid(10)]);
    expect(made.get(uuid(10))).toMatchObject({ weight: 80, action: 'add reps' });
    expect(await readRows(driver)).toEqual(before);
    await deleteSet(upgraded, uuid(11));
    close();
  });
});
