/** @jest-environment node */
import {
  addSet,
  addWorkoutExercise,
  finishLoggedWorkout,
  getWorkoutDetail,
  logSet,
  openWorkout,
  saveUndoneSet,
  type NewSet,
} from '../db';
import { bench } from '../db/testing/fixtures';
import { createTestDb } from '../db/testing/testDb';
import {
  checkFinish,
  durationText,
  minutesBetween,
  missing,
  moved,
  nextDraft,
  sameDraft,
  setTitle,
  summarize,
  type SetDraft,
} from './logging';

const draft: SetDraft = { weight: 60, weightUnit: 'kg', reps: 8, rir: 1, setType: 'working' };

describe('setTitle', () => {
  const [warmup, working, drop] = (['warmup', 'working', 'drop'] as const).map((setType) => ({
    setType,
  })) as [{ setType: 'warmup' }, { setType: 'working' }, { setType: 'drop' }];

  it('counts every set without a plan', () => {
    expect(setTitle([], 'working', null)).toBe('Set 1');
    expect(setTitle([warmup, working], 'working', null)).toBe('Set 3');
  });

  it('counts toward the plan, past it, and never counts a warmup', () => {
    expect(setTitle([], 'working', 2)).toBe('Set 1 of 2');
    expect(setTitle([], 'warmup', 2)).toBe('Warmup');
    expect(setTitle([warmup, warmup], 'working', 2)).toBe('Set 1 of 2');
    expect(setTitle([warmup, working], 'working', 2)).toBe('Set 2 of 2');
    expect(setTitle([working, drop], 'working', 2)).toBe('Set 3');
  });
});

describe('nextDraft', () => {
  it('copies the last set, with its own unit, blank RIR included', () => {
    expect(nextDraft([draft], 'lb')).toEqual(draft);
    expect(nextDraft([draft, { ...draft, rir: null }], 'lb').rir).toBeNull();
    expect(nextDraft([{ ...draft, setType: 'warmup' }], 'lb').setType).toBe('warmup');
    expect(nextDraft([{ ...draft, setType: 'drop' }], 'lb').setType).toBe('working');
  });

  it('starts empty, in the chosen unit', () => {
    expect(nextDraft([], 'kg')).toEqual({
      weight: null,
      weightUnit: 'kg',
      reps: null,
      rir: null,
      setType: 'working',
    });
    const noWeight = { ...draft, weight: null, weightUnit: null };
    expect(nextDraft([noWeight], 'lb').weightUnit).toBe('lb');
  });
});

it('compares drafts by every value', () => {
  expect(sameDraft(draft, { ...draft })).toBe(true);
  expect(sameDraft(draft, { ...draft, rir: null })).toBe(false);
  expect(sameDraft({ ...draft, rir: 0 }, { ...draft, rir: null })).toBe(false);
  expect(sameDraft(draft, { ...draft, weightUnit: 'lb' })).toBe(false);
});

it('needs a weight only for external lifts, and reps always', () => {
  const none = { ...draft, weight: null };
  expect(missing('external', draft)).toBeNull();
  expect(missing('external', none)).toBe('weight');
  expect(missing('external', { ...draft, weight: 0 })).toBe('weight');
  expect(missing('external', { ...none, reps: null })).toBe('weight and reps');
  expect(missing('bodyweight', none)).toBeNull();
  expect(missing('assisted', none)).toBeNull();
  expect(missing('bodyweight', { ...none, reps: 0 })).toBe('reps');
});

it('moves one item and stops at the ends', () => {
  expect(moved(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
  expect(moved(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
  expect(moved(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
  expect(moved(['a', 'b'], 'b', 1)).toEqual(['a', 'b']);
  expect(moved(['a'], 'x', 1)).toEqual(['a']);
});

it('writes durations, and counts a clock that went back as 0', () => {
  expect([0, 59, 60, 61, 605].map(durationText)).toEqual([
    '0 min',
    '59 min',
    '1 h',
    '1 h 1 min',
    '10 h 5 min',
  ]);
  expect(minutesBetween(new Date(60_000), new Date(0))).toBe(0);
});

describe('finishing', () => {
  const start = '2026-12-21T22:00:00.000Z';
  const entered: Omit<NewSet, 'completedAt'> = { weight: 60, weightUnit: 'kg', reps: 8, rir: null };

  it('checks and sums up a workout left open overnight', async () => {
    const db = await createTestDb(start);
    const { id } = await openWorkout(db);
    const item = await addWorkoutExercise(db, id, (await bench(db)).id);
    const empty = await addWorkoutExercise(db, id, item.exerciseId);
    db.setNow('2026-12-21T22:50:00.000Z');
    await logSet(db, item.id, entered);
    await saveUndoneSet(db, item.id, { ...entered, reps: 5 });
    const open = await getWorkoutDetail(db, id);
    const at = (iso: string) => checkFinish(open?.exercises ?? [], new Date(iso));

    // Exactly 3 hours is not over 3 hours.
    expect(at('2026-12-22T01:50:00.000Z').lastSetAt).toBeNull();
    const check = at('2026-12-22T08:00:00.000Z');
    expect(check).toMatchObject({ done: 1, undone: ['Bench press'] });
    expect(check.lastSetAt?.toISOString()).toBe('2026-12-21T22:50:00.000Z');

    db.setNow('2026-12-22T08:00:00.000Z');
    await finishLoggedWorkout(db, id, check.lastSetAt ?? new Date(0));
    const done = await getWorkoutDetail(db, id);
    if (done === null) throw new Error('missing');
    expect(summarize(done)).toEqual({ minutes: 50, exercises: 1, sets: 1 });
    expect(done.exercises.map((e) => e.id)).not.toContain(empty.id);
    db.close();
  });

  it('finds nothing done in an empty workout, and ignores an undone set with nothing in it', async () => {
    const db = await createTestDb(start);
    const { id } = await openWorkout(db);
    expect(checkFinish([], db.now())).toEqual({ done: 0, undone: [], unused: 0, lastSetAt: null });
    const item = await addWorkoutExercise(db, id, (await bench(db)).id);
    await addSet(db, item.id, { weight: null, weightUnit: null, reps: null, rir: null });
    const open = await getWorkoutDetail(db, id);
    expect(checkFinish(open?.exercises ?? [], db.now())).toEqual({
      done: 0,
      undone: [],
      unused: 1,
      lastSetAt: null,
    });
    db.close();
  });
});
