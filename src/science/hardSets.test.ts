import { MUSCLE_KEYS, type ExerciseMuscle, type Rir } from '../db/types';
import {
  countHardSets,
  hardSetsInWeek,
  isHardSet,
  rankMuscles,
  WHITE_HOT_SETS_PER_WORKOUT,
  workoutMuscleHeat,
  type MuscleSet,
} from './hardSets';
import { weekIndex } from './week';

const BENCH: ExerciseMuscle[] = [
  { muscle: 'chest', role: 'primary' },
  { muscle: 'triceps', role: 'secondary', level: 1 },
  { muscle: 'front_delts', role: 'secondary', level: 2 },
];
const PUSHDOWN: ExerciseMuscle[] = [{ muscle: 'triceps', role: 'primary' }];
const set = (over: Partial<MuscleSet> = {}): MuscleSet => ({
  setType: 'working',
  reps: 8,
  rir: 2,
  completedAt: '2026-12-21T10:10:00.000Z',
  muscles: BENCH,
  ...over,
});

const ZERO = { direct: 0, indirect: 0, total: 0 };
/** All 18 muscles at zero. */
const NO_CREDIT = Object.fromEntries(MUSCLE_KEYS.map((m) => [m, ZERO]));
const NOTHING = {
  byMuscle: {},
  muscles: NO_CREDIT,
  noReps: 0,
  blankRir: 0,
  rirFivePlus: 0,
  drop: 0,
};

it('counts nothing with no sets, and still lists all 18 muscles', () => {
  expect(countHardSets([])).toEqual(NOTHING);
  expect(Object.keys(countHardSets([]).muscles)).toHaveLength(18);
  expect(rankMuscles({})).toEqual([]);
  expect(workoutMuscleHeat({})).toEqual({});
});

it('is a hard set at RIR 0 to 4, and not at 5 or more', () => {
  const rirs: Rir[] = [0, 1, 2, 3, 4, 5];
  expect(rirs.map((rir) => isHardSet(set({ rir })))).toEqual([true, true, true, true, true, false]);
  expect(countHardSets([set({ rir: 4 })]).byMuscle.chest).toBe(1);
  expect(countHardSets([set({ rir: 5 })])).toEqual({ ...NOTHING, rirFivePlus: 1 });
});

it('gives 1 to a primary muscle and 0.5 to a secondary one, whatever its level', () => {
  expect(countHardSets([set(), set({ rir: 0 }), set({ muscles: PUSHDOWN })]).byMuscle).toEqual({
    chest: 2,
    triceps: 2,
    front_delts: 1,
  });
});

it('leaves out blank RIR and drop sets, and says how many', () => {
  const sets = [set(), set({ rir: null }), set({ rir: null }), set({ setType: 'drop', rir: 0 })];
  expect(countHardSets(sets)).toEqual({
    byMuscle: { chest: 1, triceps: 0.5, front_delts: 0.5 },
    muscles: {
      ...NO_CREDIT,
      chest: { direct: 1, indirect: 0, total: 1 },
      triceps: { direct: 0, indirect: 0.5, total: 0.5 },
      front_delts: { direct: 0, indirect: 0.5, total: 0.5 },
    },
    noReps: 0,
    blankRir: 2,
    rirFivePlus: 0,
    drop: 1,
  });
});

it('never counts a set without reps, and gives that as the reason whatever its RIR', () => {
  for (const reps of [0, null]) {
    for (const rir of [0, 4, null] as const) {
      expect(isHardSet(set({ reps, rir }))).toBe(false);
      expect(countHardSets([set({ reps, rir })])).toEqual({ ...NOTHING, noReps: 1 });
    }
  }
  expect(countHardSets([set({ reps: 1, rir: 0 })]).muscles.chest.total).toBe(1);
  // Drop sets and warmups stay what they are.
  expect(countHardSets([set({ setType: 'drop', reps: 0 })])).toEqual({ ...NOTHING, drop: 1 });
  expect(countHardSets([set({ setType: 'warmup', reps: 0 })])).toEqual(NOTHING);
});

it('counts a drop set with a blank RIR once, as a drop set', () => {
  const counts = countHardSets([
    set({ setType: 'drop', rir: null }),
    set({ setType: 'drop', rir: 5 }),
  ]);
  expect(counts).toEqual({ ...NOTHING, drop: 2 });
});

it('ignores warmups and sets that were never done', () => {
  const sets = [
    set({ setType: 'warmup', rir: 1 }),
    set({ setType: 'warmup', rir: null }),
    set({ completedAt: null }),
    set({ completedAt: null, rir: null }),
    set({ completedAt: null, setType: 'drop' }),
  ];
  expect(countHardSets([...sets, set({ setType: 'warmup', rir: 5 })])).toEqual(NOTHING);
});

it('splits every total into direct and indirect sets', () => {
  // Triceps: 3 pushdowns are 3 direct; 5 benches are 2.5 indirect.
  const sets = [
    ...Array.from({ length: 5 }, () => set()),
    ...Array.from({ length: 3 }, () => set({ muscles: PUSHDOWN })),
  ];
  const { muscles, byMuscle } = countHardSets(sets);
  expect(muscles.triceps).toEqual({ direct: 3, indirect: 2.5, total: 5.5 });
  expect(muscles.chest).toEqual({ direct: 5, indirect: 0, total: 5 });
  expect(muscles.quads).toEqual(ZERO);
  for (const muscle of MUSCLE_KEYS) {
    const { direct, indirect, total } = muscles[muscle];
    expect(direct + indirect).toBe(total);
    expect(byMuscle[muscle] ?? 0).toBe(total);
  }
});

describe('a week', () => {
  const on = (localDate: string, over: Partial<MuscleSet> = {}) => ({ ...set(over), localDate });
  const chest = (sets: ReturnType<typeof on>[], date: string) =>
    hardSetsInWeek(sets, weekIndex(date)).muscles.chest.total;

  it('runs Monday to Sunday, also from December 28 to January 3', () => {
    const sets = [
      on('2027-01-04'), // Monday of the next week, first here: the order doesn't matter
      on('2027-01-03'),
      on('2026-12-28'),
      on('2027-01-01'),
      on('2026-12-27'), // Sunday of the week before
      on('2026-12-31'),
    ];
    expect(chest(sets, '2026-12-30')).toBe(4);
    expect(chest(sets, '2026-12-27')).toBe(1);
    expect(chest(sets, '2027-01-04')).toBe(1);
  });

  it('keeps its days when the clocks change', () => {
    // US clocks change on Sundays: March 8 and November 1, 2026. Those weeks start on a Monday before.
    const spring = [on('2026-03-02'), on('2026-03-08'), on('2026-03-09')];
    expect([chest(spring, '2026-03-08'), chest(spring, '2026-03-09')]).toEqual([2, 1]);
    const autumn = [on('2026-10-26'), on('2026-11-01'), on('2026-11-02')];
    expect([chest(autumn, '2026-11-01'), chest(autumn, '2026-11-02')]).toEqual([2, 1]);
  });

  it('is empty without sets, and leaves out only its own', () => {
    expect(hardSetsInWeek([], weekIndex('2026-12-21'))).toEqual(NOTHING);
    const sets = [on('2026-12-21', { rir: null }), on('2026-12-28', { rir: 5 })];
    expect(hardSetsInWeek(sets, weekIndex('2026-12-21'))).toEqual({ ...NOTHING, blankRir: 1 });
  });
});

it('survives an exercise with no muscles', () => {
  expect(countHardSets([set({ muscles: [] })]).byMuscle).toEqual({});
});

it('ranks the most trained muscle first, and ties in a fixed order', () => {
  expect(rankMuscles({ triceps: 2, front_delts: 0.5, chest: 2, lats: 0 })).toEqual([
    { muscle: 'chest', sets: 2 },
    { muscle: 'triceps', sets: 2 },
    { muscle: 'front_delts', sets: 0.5 },
  ]);
});

it('is white-hot from the chosen number of sets on, and never more', () => {
  const n = WHITE_HOT_SETS_PER_WORKOUT;
  expect(workoutMuscleHeat({ chest: n, lats: n / 2, quads: n * 3 })).toEqual({
    chest: 1,
    lats: 0.5,
    quads: 1,
  });
});

it('makes a muscle white-hot with 4 hard sets over two exercises', () => {
  const pulldown: ExerciseMuscle[] = [{ muscle: 'lats', role: 'primary' }];
  const row: ExerciseMuscle[] = [...pulldown, { muscle: 'upper_back', role: 'primary' }];
  const day = [pulldown, pulldown, row, row].map((muscles) => set({ muscles }));
  expect(workoutMuscleHeat(countHardSets(day).byMuscle)).toEqual({ lats: 1, upper_back: 0.5 });
  expect(workoutMuscleHeat(countHardSets(day.slice(1)).byMuscle).lats).toBe(0.75);
});

it('gives biceps 3 from 2 preacher curls and 2 reverse curls, which train them second', () => {
  const preacher: ExerciseMuscle[] = [{ muscle: 'biceps', role: 'primary' }];
  const reverse: ExerciseMuscle[] = [
    { muscle: 'forearms', role: 'primary' },
    { muscle: 'biceps', role: 'secondary', level: 1 },
  ];
  const day = [preacher, preacher, reverse, reverse].map((muscles) => set({ muscles }));
  expect(countHardSets(day).byMuscle.biceps).toBe(3);
});
