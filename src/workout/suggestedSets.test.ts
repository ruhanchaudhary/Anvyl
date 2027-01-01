/** @jest-environment node */
import {
  addWorkoutExercise,
  createExercise,
  createWorkout,
  deleteSet,
  finishLoggedWorkout,
  getSuggestions,
  getWorkoutDetail,
  logSet,
  makeSuggestion,
  restoreSet,
  saveUndoneSet,
  type Exercise,
  type ExerciseInput,
  type NewSet,
  type Rir,
  type Targets,
  type WeightUnit,
} from '../db';
import { finishedWorkout, workingSet } from '../db/testing/fixtures';
import { createTestDb, type TestDb } from '../db/testing/testDb';
import { nextSuggested } from '../science/suggestion';
import {
  doneSets,
  draftOf,
  sameDraft,
  sameNumbers,
  startingDraft,
  suggestedDraft,
  toggleWarmup,
  undoneSet,
  valuesOf,
  type SetDraft,
} from './logging';

// The live workout's steps, as app/workout.tsx does them, on a real database.

const TARGETS: Targets = { sets: 2, repMin: 6, repMax: 12, rir: 2 };

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

const LIFT: ExerciseInput = {
  name: 'Lift',
  equipment: 'barbell',
  loadType: 'external',
  loadIncrement: { amount: 5, unit: 'lb' },
  muscles: [{ muscle: 'chest', role: 'primary' }],
};

/** One exercise in a workout in progress, as the screen sees it. */
async function screen(
  exercise: Exercise,
  { unit = 'lb', suggest = true }: { unit?: WeightUnit; suggest?: boolean } = {},
) {
  const workout = await createWorkout(db);
  const item = await addWorkoutExercise(db, workout.id, exercise.id, { targets: TARGETS });
  let entered: SetDraft | undefined;
  if (suggest) await makeSuggestion(db, item.id);

  const look = async () => {
    const sets = (await getWorkoutDetail(db, workout.id))?.exercises[0]?.sets ?? [];
    const done = doneSets(sets);
    const saved = undoneSet(sets);
    const suggestion = (await getSuggestions(db, workout.id)).get(item.id);
    const next = suggestion ? nextSuggested(suggestion, done, exercise) : null;
    const starting = startingDraft(done, unit, next);
    const draft = entered ?? (saved ? draftOf(saved, next?.unit ?? unit) : starting);
    const suggested = next && draft.setType === 'working' ? suggestedDraft(done, unit, next) : null;
    return { done, next, starting, draft, suggested, suggestion };
  };
  const change = async (to: SetDraft) => {
    entered = to;
    const { starting } = await look();
    await saveUndoneSet(db, item.id, sameDraft(to, starting) ? null : valuesOf(to));
  };
  return {
    workoutId: workout.id,
    itemId: item.id,
    /** The numbers in the fields: weight, unit, reps and RIR. */
    fields: async () => {
      const { weight, weightUnit, reps, rir } = (await look()).draft;
      return [weight, weightUnit, reps, rir];
    },
    look,
    edit: async (to: Partial<SetDraft>) => change({ ...(await look()).draft, ...to }),
    warmup: async () => {
      const { draft, done, next } = await look();
      await change(toggleWarmup(draft, done, unit, next));
    },
    putBack: async () => {
      const { draft, suggested } = await look();
      if (!suggested) throw new Error('There is nothing to put back.');
      const { weight, weightUnit, reps } = suggested;
      await change({ ...draft, weight, weightUnit, reps });
    },
    changed: async () => {
      const { draft, suggested } = await look();
      return suggested !== null && !sameNumbers(draft, suggested);
    },
    log: async (rir?: Rir | null) => {
      const { draft } = await look();
      const values = valuesOf(rir === undefined ? draft : { ...draft, rir });
      const set = await logSet(db, item.id, values);
      entered = undefined;
      return set;
    },
    /** The app is closed and opened again: only what is saved is left. */
    restart: () => {
      entered = undefined;
    },
  };
}

/** One earlier session, each set as [weight, reps] at RIR 2. */
const lastTime = (exercise: Exercise, sets: [number | null, number][], unit: WeightUnit = 'lb') =>
  finishedWorkout(
    db,
    exercise,
    '2026-12-18',
    sets.map(([weight, reps]): NewSet =>
      workingSet({ weight, weightUnit: weight === null ? null : unit, reps }),
    ),
  );

const exerciseOf = (over: Partial<ExerciseInput> = {}) => createExercise(db, { ...LIFT, ...over });

describe('accepting', () => {
  it('fills in "6+" as 6 with RIR blank, and later sets copy the last one', async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 12],
      [100, 12],
    ]);
    const s = await screen(lift);
    expect((await s.look()).suggestion?.display).toMatchObject({
      target: '105 × 6+',
      note: 'Up 5 lb',
    });
    expect(await s.fields()).toEqual([105, 'lb', 6, null]);
    await s.edit({ reps: 8 });
    await s.log(2);
    expect(await s.fields()).toEqual([105, 'lb', 8, 2]);
    await s.log();
    // Every suggested set is done: copying goes on as without a suggestion.
    expect((await s.look()).next).toBeNull();
    expect(await s.fields()).toEqual([105, 'lb', 8, 2]);
  });

  it('gives each set its own reps, and copies RIR', async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 11],
      [100, 9],
    ]);
    const s = await screen(lift);
    expect(await s.fields()).toEqual([100, 'lb', 12, null]);
    await s.log(1);
    expect(await s.fields()).toEqual([100, 'lb', 10, 1]);
    await s.log();
    expect(await s.fields()).toEqual([100, 'lb', 10, 1]);
  });
});

describe('changing', () => {
  it('puts back the numbers and keeps the RIR', async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 12],
      [100, 12],
    ]);
    const s = await screen(lift);
    expect(await s.changed()).toBe(false);
    await s.edit({ rir: 3 });
    expect(await s.changed()).toBe(false);
    await s.edit({ weight: 110, reps: 4 });
    expect(await s.changed()).toBe(true);
    await s.putBack();
    expect(await s.fields()).toEqual([105, 'lb', 6, 3]);
    expect(await s.changed()).toBe(false);
  });

  it('stops after another weight is logged, until that set is undone', async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 11],
      [100, 11],
    ]);
    const s = await screen(lift);
    await s.edit({ weight: 90, reps: 15 });
    const set = await s.log(2);
    expect((await s.look()).next).toBeNull();
    expect(await s.fields()).toEqual([90, 'lb', 15, 2]);
    await deleteSet(db, set.id);
    expect(await s.fields()).toEqual([100, 'lb', 12, null]);
    await restoreSet(db, set.id);
    expect(await s.fields()).toEqual([90, 'lb', 15, 2]);
  });
});

describe('warmups', () => {
  const ready = async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 12],
      [100, 12],
    ]);
    return screen(lift);
  };

  it('clears untouched numbers and brings them back, also after a restart', async () => {
    const s = await ready();
    await s.warmup();
    expect(await s.fields()).toEqual([null, 'lb', null, null]);
    s.restart();
    expect((await s.look()).draft.setType).toBe('warmup');
    await s.warmup();
    expect(await s.fields()).toEqual([105, 'lb', 6, null]);
  });

  it('keeps numbers that were typed', async () => {
    const s = await ready();
    await s.edit({ weight: 95 });
    await s.warmup();
    expect(await s.fields()).toEqual([95, 'lb', null, null]);
    await s.warmup();
    expect(await s.fields()).toEqual([95, 'lb', 6, null]);
  });

  it('a logged warmup first: the next copies it, and the first working set is as suggested', async () => {
    const s = await ready();
    await s.warmup();
    await s.edit({ weight: 45, reps: 10 });
    await s.log(5);
    expect((await s.look()).draft).toMatchObject({ weight: 45, reps: 10, setType: 'warmup' });
    await s.warmup();
    // The warmup's RIR doesn't carry over into the first working set.
    expect(await s.fields()).toEqual([105, 'lb', 6, null]);
    await s.warmup();
    expect(await s.fields()).toEqual([45, 'lb', 10, null]);
    await s.warmup();
    await s.log(2);
    expect(await s.fields()).toEqual([105, 'lb', 6, 2]);
  });

  it('work as before without a suggestion', async () => {
    const s = await screen(await exerciseOf());
    await s.edit({ weight: 45, reps: 10, rir: 4 });
    await s.warmup();
    expect(await s.fields()).toEqual([45, 'lb', 10, 4]);
    await s.warmup();
    expect(await s.fields()).toEqual([45, 'lb', 10, 4]);
  });
});

it('a top set with back-offs: a heavier first set doesn’t end it', async () => {
  const lift = await exerciseOf();
  await lastTime(lift, [
    [225, 6],
    [205, 12],
    [205, 12],
  ]);
  const s = await screen(lift);
  expect((await s.look()).suggestion).toMatchObject({ weight: 210, topSets: 1 });
  await s.edit({ weight: 230, reps: 6 });
  await s.log(1);
  expect(await s.fields()).toEqual([210, 'lb', 6, 1]);
  await s.edit({ weight: 220 });
  await s.log(1);
  expect((await s.look()).next).toBeNull();
});

describe('load types and units', () => {
  it('assisted: less help, then unassisted', async () => {
    const assisted = await exerciseOf({
      loadType: 'assisted',
      loadIncrement: { amount: 10, unit: 'lb' },
    });
    await lastTime(assisted, [
      [10, 12],
      [10, 12],
    ]);
    const s = await screen(assisted);
    expect((await s.look()).suggestion?.display.target).toBe('Unassisted × 6+');
    expect(await s.fields()).toEqual([null, 'lb', 6, null]);
    await s.log(2);
    expect(await s.fields()).toEqual([null, 'lb', 6, 2]);
  });

  it('bodyweight: reps alone, and added weight ends it', async () => {
    const pushUp = await exerciseOf({
      equipment: 'bodyweight',
      loadType: 'bodyweight',
      loadIncrement: null,
    });
    await lastTime(pushUp, [
      [null, 20],
      [null, 15],
    ]);
    const s = await screen(pushUp);
    expect(await s.fields()).toEqual([null, 'lb', 21, null]);
    await s.log(2);
    expect(await s.fields()).toEqual([null, 'lb', 16, 2]);
    await s.edit({ weight: 10 });
    await s.log(2);
    expect((await s.look()).next).toBeNull();
  });

  it('per hand', async () => {
    const dumbbells = await exerciseOf({ equipment: 'dumbbell', weightEntry: 'per_hand' });
    await lastTime(dumbbells, [
      [60, 12],
      [60, 12],
    ]);
    const s = await screen(dumbbells);
    expect(await s.fields()).toEqual([65, 'lb', 6, null]);
    expect((await s.look()).suggestion?.display.why).toBe('12 and 12 at 60 lb per hand, 2 left.');
  });

  it('kg history with lb in Settings stays in kg, through a warmup and a restart', async () => {
    const lift = await exerciseOf({ loadIncrement: { amount: 2.5, unit: 'kg' } });
    await lastTime(
      lift,
      [
        [60, 12],
        [60, 12],
      ],
      'kg',
    );
    const s = await screen(lift, { unit: 'lb' });
    expect(await s.fields()).toEqual([62.5, 'kg', 6, null]);
    await s.warmup();
    s.restart();
    expect(await s.fields()).toEqual([null, 'kg', null, null]);
  });
});

it('no history: nothing is filled in', async () => {
  const s = await screen(await exerciseOf());
  expect((await s.look()).next).toBeNull();
  expect(await s.fields()).toEqual([null, 'lb', null, null]);
});

describe('a late suggestion', () => {
  const late = async () => {
    const lift = await exerciseOf();
    await lastTime(lift, [
      [100, 12],
      [100, 12],
    ]);
    return screen(lift, { suggest: false });
  };

  it('never touches numbers already entered, but can still be used', async () => {
    const s = await late();
    await s.edit({ weight: 85 });
    await makeSuggestion(db, s.itemId);
    expect(await s.fields()).toEqual([85, 'lb', null, null]);
    expect(await s.changed()).toBe(true);
    await s.putBack();
    expect(await s.fields()).toEqual([105, 'lb', 6, null]);
  });

  it('fills in untouched fields, and never comes after the first set', async () => {
    const s = await late();
    expect(await s.fields()).toEqual([null, 'lb', null, null]);
    await makeSuggestion(db, s.itemId);
    expect(await s.fields()).toEqual([105, 'lb', 6, null]);
  });

  it('leaves logging as it was when there is none', async () => {
    const s = await late();
    await s.edit({ weight: 105, reps: 7 });
    await s.log(2);
    await makeSuggestion(db, s.itemId);
    expect((await s.look()).suggestion).toBeUndefined();
    expect(await s.fields()).toEqual([105, 'lb', 7, 2]);
  });
});

it('force-closing mid-set keeps both changed and unchanged numbers', async () => {
  const lift = await exerciseOf();
  await lastTime(lift, [
    [100, 12],
    [100, 12],
  ]);
  const s = await screen(lift);
  s.restart();
  expect(await s.fields()).toEqual([105, 'lb', 6, null]);
  // An untouched suggestion isn't a set being entered, so finishing won't name it as left out.
  expect(undoneSet((await getWorkoutDetail(db, s.workoutId))?.exercises[0]?.sets ?? [])).toBe(
    undefined,
  );
  await s.edit({ reps: 9, rir: 1 });
  s.restart();
  expect(await s.fields()).toEqual([105, 'lb', 9, 1]);
  expect(await s.changed()).toBe(true);
  await s.log();
  await finishLoggedWorkout(db, s.workoutId, db.now());
});
