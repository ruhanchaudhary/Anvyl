import { estimateE1rm } from '../science/e1rm';
import { countHardSets, hardSetsInWeek } from '../science/hardSets';
import { setVolume, volumeLoad } from '../science/volume';
import { weekEnd, weekIndex, weekStart } from '../science/week';
import { getSetsBetween } from './progress';
import { addSet, type NewSet } from './sets';
import { createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, createWorkout, finishWorkout } from './workouts';

// Ten realistic sets of built-in exercises, from the database through the math. Worked out by hand;
// docs/SCIENCE.md shows the same table.

const BENCH = '9733e470-ffe4-4507-a04a-caeae0faf00e';
const DUMBBELL_BENCH = 'd8d0261e-2439-4b24-ae55-a147a97a242b';
const SQUAT = '06e46587-1035-4e0f-85d1-3ca08984176f';
const RDL = 'a449940b-2aeb-4a35-92c0-8ef5395cb9e5';
const PULL_UP = 'c59cfbe7-1bfd-4773-b4bf-b3e070f0540c';
const ASSISTED_PULL_UP = '82734b28-868d-4a8d-8c39-970a8869bd16';
const PULLDOWN = '0498ee5f-cb50-4006-a198-a2efc742836e';
const LATERAL_RAISE = 'c4e934ff-565d-4917-9a0b-73ec629d4588';
const PUSHDOWN = 'c3c88f73-4da6-468a-b316-32f3fb766d26';

type Row = {
  exercise: string;
  set: Omit<NewSet, 'weightUnit' | 'completedAt'> & { weightUnit?: 'kg' };
  e1rm: number | string;
  volume: number | string;
  credit: Record<string, number>;
};
const PRESS = { chest: 1, front_delts: 0.5, triceps: 0.5 };
const PULL = { lats: 1, biceps: 0.5, upper_back: 0.5 };
const ROWS: Row[] = [
  {
    exercise: BENCH,
    set: { weight: 135, reps: 8, rir: 5, setType: 'warmup' },
    e1rm: 'warmup',
    volume: 'warmup',
    credit: {},
  },
  {
    exercise: BENCH,
    set: { weight: 225, reps: 5, rir: 2 },
    e1rm: 277.5,
    volume: 1125,
    credit: PRESS,
  },
  {
    exercise: DUMBBELL_BENCH,
    set: { weight: 70, reps: 10, rir: 1 },
    e1rm: 95.6667,
    volume: 1400,
    credit: PRESS,
  },
  {
    exercise: SQUAT,
    set: { weight: 100, weightUnit: 'kg', reps: 5, rir: 3 },
    e1rm: 279.2522,
    volume: 1102.3113,
    credit: { quads: 1, glutes: 1, adductors: 0.5, lower_back: 0.5 },
  },
  {
    exercise: RDL,
    set: { weight: 185, reps: 10, rir: null },
    e1rm: 'blank RIR',
    volume: 1850,
    credit: {},
  },
  {
    exercise: PULL_UP,
    set: { weight: 25, reps: 6, rir: 1 },
    e1rm: 'bodyweight lift',
    volume: 150,
    credit: PULL,
  },
  {
    exercise: ASSISTED_PULL_UP,
    set: { weight: 40, reps: 8, rir: 1 },
    e1rm: 'assisted lift',
    volume: 'assisted lift',
    credit: PULL,
  },
  {
    exercise: PULLDOWN,
    set: { weight: 120, reps: 10, rir: 5 },
    e1rm: 'RIR 5 or more',
    volume: 1200,
    credit: {},
  },
  {
    exercise: LATERAL_RAISE,
    set: { weight: 20, reps: 15, rir: 1 },
    e1rm: 'too many reps',
    volume: 600,
    credit: { side_delts: 1 },
  },
  {
    exercise: PUSHDOWN,
    set: { weight: 50, reps: 12, rir: 0, setType: 'drop' },
    e1rm: 'drop set',
    volume: 600,
    credit: {},
  },
];

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

it('gets the ten example sets right, from the database on', async () => {
  const startedAt = new Date('2026-12-31T10:00:00.000Z');
  const workout = await createWorkout(db, { startedAt, localDate: '2026-12-31' });
  for (const { exercise, set } of ROWS) {
    const item = await addWorkoutExercise(db, workout.id, exercise);
    await addSet(db, item.id, { weightUnit: 'lb', ...set, completedAt: startedAt });
  }
  await finishWorkout(db, workout.id, new Date('2026-12-31T11:00:00.000Z'));
  const week = weekIndex('2026-12-31');
  const sets = await getSetsBetween(db, weekStart(week), weekEnd(week));
  expect(sets).toHaveLength(10);

  const check = (actual: { value: number | null; reason: string | null }, expected: Row['e1rm']) =>
    typeof expected === 'string'
      ? expect(actual).toEqual({ value: null, reason: expected })
      : expect(actual.value).toBeCloseTo(expected, 3);
  ROWS.forEach((row, i) => {
    const set = sets[i];
    if (set === undefined) throw new Error('A set is missing.');
    check(estimateE1rm(set, 'lb'), row.e1rm);
    check(setVolume(set, 'lb'), row.volume);
    expect(countHardSets([set]).byMuscle).toEqual(row.credit);
  });

  const volume = volumeLoad(sets, 'lb');
  expect(volume.total).toBeCloseTo(8027.3113, 3);
  expect(volume).toMatchObject({ counted: 8, leftOut: { warmup: 1, 'assisted lift': 1 } });
  const hard = hardSetsInWeek(sets, week);
  expect(hard).toMatchObject({ blankRir: 1, rirFivePlus: 1, drop: 1 });
  expect(hard.muscles.chest).toEqual({ direct: 2, indirect: 0, total: 2 });
  expect(hard.muscles.triceps).toEqual({ direct: 0, indirect: 1, total: 1 });
});

it('says whether weight is per hand', async () => {
  const workout = await createWorkout(db, {
    startedAt: new Date('2026-12-31T10:00:00.000Z'),
    localDate: '2026-12-31',
  });
  for (const id of [BENCH, DUMBBELL_BENCH]) {
    const item = await addWorkoutExercise(db, workout.id, id);
    await addSet(db, item.id, { weight: 50, weightUnit: 'lb', reps: 8, rir: 2 });
  }
  const sets = await getSetsBetween(db, '2026-12-31', '2026-12-31');
  expect(sets.map((s) => s.weightEntry)).toEqual(['total', 'per_hand']);
});
