import type { Rir, SetType, WeightUnit } from '../db/types';
import {
  nextSuggested,
  outcomeOf,
  suggestionTotals,
  type SavedSuggestion,
  type SuggestionExercise,
} from './suggestion';

const LIFT: SuggestionExercise = {
  loadType: 'external',
  loadIncrement: 5,
  loadIncrementUnit: 'lb',
};
const ASSISTED: SuggestionExercise = { ...LIFT, loadType: 'assisted', loadIncrement: 10 };
const PULL_UP: SuggestionExercise = { ...LIFT, loadType: 'bodyweight' };

/** 100 lb × 12, 11 at RIR 2. */
const EXACT: SavedSuggestion = {
  action: 'add reps',
  reason: 'room for reps',
  weight: 100,
  unit: 'lb',
  sets: [
    { reps: 12, rir: 2 },
    { reps: 11, rir: 2 },
  ],
  topSets: 0,
  orMore: false,
  display: { target: '100 × 12, 11', note: 'One more rep', why: '11 and 10 at 100 lb.' },
  rirLogged: true,
  rulesVersion: 1,
};
/** 105 lb × 6+, for 2 sets. */
const OR_MORE: SavedSuggestion = {
  ...EXACT,
  action: 'add weight',
  weight: 105,
  sets: [
    { reps: 6, rir: 2 },
    { reps: 6, rir: 2 },
  ],
  orMore: true,
};

const set = (
  weight: number | null,
  reps: number,
  rir: Rir | null = 2,
  weightUnit: WeightUnit = 'lb',
  setType: SetType = 'working',
) => ({ weight, weightUnit: weight === null ? null : weightUnit, reps, rir, setType });
const warmup = (weight: number) => set(weight, 10, null, 'lb', 'warmup');

describe('nextSuggested', () => {
  it('gives each set its own reps, and ends after the last one', () => {
    expect(nextSuggested(EXACT, [], LIFT)).toEqual({ weight: 100, unit: 'lb', reps: 12 });
    // Fewer or more reps than asked change nothing.
    expect(nextSuggested(EXACT, [set(100, 9)], LIFT)?.reps).toBe(11);
    expect(nextSuggested(EXACT, [set(100, 12), set(100, 11)], LIFT)).toBeNull();
  });

  it('copies the last set after "6+"', () => {
    expect(nextSuggested(OR_MORE, [], LIFT)?.reps).toBe(6);
    expect(nextSuggested(OR_MORE, [set(105, 9)], LIFT)).toEqual({
      weight: 105,
      unit: 'lb',
      reps: null,
    });
  });

  it('ends with another weight, heavier or lighter, and stays ended', () => {
    expect(nextSuggested(EXACT, [set(105, 12)], LIFT)).toBeNull();
    expect(nextSuggested(EXACT, [set(95, 12)], LIFT)).toBeNull();
    expect(nextSuggested(EXACT, [set(95, 12), set(100, 12)], LIFT)).toBeNull();
  });

  it('is never used or ended by a warmup', () => {
    const done = [warmup(45), warmup(100), warmup(135)];
    expect(nextSuggested(EXACT, done, LIFT)?.reps).toBe(12);
    expect(nextSuggested(EXACT, [...done, set(100, 12), warmup(50)], LIFT)?.reps).toBe(11);
  });

  it('allows as many heavier first sets as last session had, and only first', () => {
    const backOff = { ...OR_MORE, topSets: 1 };
    expect(nextSuggested(backOff, [set(225, 5)], LIFT)?.reps).toBe(6);
    expect(nextSuggested(backOff, [set(225, 5), set(105, 8)], LIFT)?.reps).toBeNull();
    expect(nextSuggested(backOff, [set(225, 5), set(215, 5)], LIFT)).toBeNull();
    expect(nextSuggested(backOff, [set(105, 8), set(225, 5)], LIFT)).toBeNull();
    expect(nextSuggested(backOff, [set(95, 8)], LIFT)).toBeNull();
    expect(nextSuggested(OR_MORE, [set(225, 5)], LIFT)).toBeNull();
  });

  it('says nothing without a history', () => {
    const start = { ...OR_MORE, action: 'start' as const, weight: null, unit: null };
    expect(nextSuggested(start, [], LIFT)).toBeNull();
  });

  it('treats no weight as 0, for bodyweight and unassisted', () => {
    const none = { ...EXACT, weight: null, unit: null };
    expect(nextSuggested(none, [set(null, 12)], PULL_UP)).toEqual({
      weight: null,
      unit: null,
      reps: 11,
    });
    expect(nextSuggested(none, [set(0, 12, 2, 'kg')], PULL_UP)?.reps).toBe(11);
    expect(nextSuggested(none, [set(10, 12)], PULL_UP)).toBeNull();
    expect(nextSuggested(none, [set(null, 12)], ASSISTED)?.reps).toBe(11);
  });

  it('knows the same weight in the other unit', () => {
    const kg = { ...EXACT, weight: 60, unit: 'kg' as const };
    expect(nextSuggested(kg, [set(132.5, 12)], LIFT)?.reps).toBe(11);
    expect(nextSuggested(kg, [set(140, 12)], LIFT)).toBeNull();
    expect(nextSuggested(kg, [set(60, 12)], LIFT)).toBeNull();
  });
});

describe('outcomeOf', () => {
  it('is not done without a working set', () => {
    expect(outcomeOf(EXACT, [], LIFT)).toEqual({ result: 'not done' });
    expect(outcomeOf(EXACT, [warmup(100)], LIFT)).toEqual({ result: 'not done' });
    expect(outcomeOf(EXACT, [set(70, 9, 0, 'lb', 'drop')], LIFT)).toEqual({ result: 'not done' });
  });

  it('is heavier or lighter by the first set that differs', () => {
    expect(outcomeOf(EXACT, [set(105, 12)], LIFT)).toEqual({ result: 'heavier' });
    expect(outcomeOf(EXACT, [set(95, 12)], LIFT)).toEqual({ result: 'lighter' });
    expect(outcomeOf(EXACT, [set(100, 12), set(95, 12), set(110, 5)], LIFT)).toEqual({
      result: 'lighter',
    });
  });

  it('is reversed for assisted lifts, and unassisted is heavier', () => {
    expect(outcomeOf(EXACT, [set(90, 12)], ASSISTED)).toEqual({ result: 'heavier' });
    expect(outcomeOf(EXACT, [set(110, 12)], ASSISTED)).toEqual({ result: 'lighter' });
    expect(outcomeOf(EXACT, [set(null, 5)], ASSISTED)).toEqual({ result: 'heavier' });
  });

  it('allows last session’s top sets, but not without the suggested weight', () => {
    const backOff = { ...EXACT, topSets: 1 };
    expect(outcomeOf(backOff, [set(120, 5, 0), set(100, 12), set(100, 11)], LIFT)).toEqual({
      result: 'followed',
      reachedReps: true,
      rir: 'near',
    });
    expect(outcomeOf(backOff, [set(120, 5)], LIFT)).toEqual({ result: 'heavier' });
  });

  it('checks reps set by set, and that every set was done', () => {
    const reached = (...reps: number[]) =>
      outcomeOf(
        EXACT,
        reps.map((r) => set(100, r)),
        LIFT,
      );
    expect(reached(12, 11)).toMatchObject({ reachedReps: true });
    expect(reached(12, 11, 4)).toMatchObject({ reachedReps: true });
    expect(reached(11, 12)).toMatchObject({ reachedReps: false });
    expect(reached(12)).toMatchObject({ result: 'followed', reachedReps: false });
  });

  it('says whether RIR was near the target, and never reads blank as 0', () => {
    const rir = (target: Rir, ...rirs: (Rir | null)[]) => {
      const sets = EXACT.sets.map((s) => ({ ...s, rir: target }));
      const done = rirs.map((r) => set(100, 12, r));
      return outcomeOf({ ...EXACT, sets }, done, LIFT);
    };
    expect(rir(2, 1, 3)).toMatchObject({ rir: 'near' });
    expect(rir(2, 2, 0)).toMatchObject({ rir: 'off' });
    expect(rir(2, 4)).toMatchObject({ rir: 'off' });
    expect(rir(2, 0, null)).toMatchObject({ rir: 'blank' });
    expect(rir(0, null)).toMatchObject({ rir: 'blank' });
    // 5 means "5 or more".
    expect(rir(4, 5)).toMatchObject({ rir: 'off' });
    expect(rir(5, 5)).toMatchObject({ rir: 'near' });
    // A set beyond the suggested ones says nothing about it.
    expect(rir(2, 2, 2, 0)).toMatchObject({ rir: 'near' });
  });
});

describe('suggestionTotals', () => {
  it('counts by rules version and action, and leaves out first sessions', () => {
    const of = (suggestion: SavedSuggestion, ...sets: ReturnType<typeof set>[]) => ({
      suggestion,
      exercise: LIFT,
      sets,
    });
    const totals = suggestionTotals([
      of(EXACT, set(100, 12), set(100, 11)),
      of(EXACT, set(100, 12, null)),
      of(EXACT, set(110, 12)),
      of(EXACT),
      of(OR_MORE, set(100, 12)),
      of({ ...EXACT, rulesVersion: 2 }, set(100, 12, 0)),
      of({ ...OR_MORE, action: 'start', weight: null, unit: null }, set(50, 8)),
    ]);
    const none = { reachedReps: 0, rirNear: 0, rirOff: 0, rirBlank: 0 };
    const zero = { followed: 0, heavier: 0, lighter: 0, notDone: 0, ...none };
    expect(totals).toEqual([
      { ...zero, rulesVersion: 2, action: 'add reps', followed: 1, rirOff: 1 },
      {
        rulesVersion: 1,
        action: 'add reps',
        followed: 2,
        heavier: 1,
        lighter: 0,
        notDone: 1,
        reachedReps: 1,
        rirNear: 1,
        rirOff: 0,
        rirBlank: 1,
      },
      { ...zero, rulesVersion: 1, action: 'add weight', lighter: 1 },
    ]);
  });
});
