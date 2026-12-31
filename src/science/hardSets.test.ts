import type { ExerciseMuscle, Rir } from '../db/types';
import {
  countHardSets,
  isHardSet,
  rankMuscles,
  WHITE_HOT_SETS_PER_WORKOUT,
  workoutMuscleHeat,
  type MuscleSet,
} from './hardSets';

const BENCH: ExerciseMuscle[] = [
  { muscle: 'chest', role: 'primary' },
  { muscle: 'triceps', role: 'secondary', level: 1 },
  { muscle: 'front_delts', role: 'secondary', level: 2 },
];
const PUSHDOWN: ExerciseMuscle[] = [{ muscle: 'triceps', role: 'primary' }];
const set = (over: Partial<MuscleSet> = {}): MuscleSet => ({
  setType: 'working',
  rir: 2,
  completedAt: '2026-12-21T10:10:00.000Z',
  muscles: BENCH,
  ...over,
});

it('counts nothing with no sets', () => {
  expect(countHardSets([])).toEqual({ byMuscle: {}, blankRir: 0, drop: 0 });
  expect(rankMuscles({})).toEqual([]);
  expect(workoutMuscleHeat({})).toEqual({});
});

it('is a hard set at RIR 0 to 4, and not at 5 or more', () => {
  const rirs: Rir[] = [0, 1, 2, 3, 4, 5];
  expect(rirs.map((rir) => isHardSet(set({ rir })))).toEqual([true, true, true, true, true, false]);
  expect(countHardSets([set({ rir: 4 })]).byMuscle.chest).toBe(1);
  // Not counted, but there is nothing missing to point out either.
  expect(countHardSets([set({ rir: 5 })])).toEqual({ byMuscle: {}, blankRir: 0, drop: 0 });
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
    blankRir: 2,
    drop: 1,
  });
});

it('counts a drop set with a blank RIR once, as a drop set', () => {
  const counts = countHardSets([set({ setType: 'drop', rir: null })]);
  expect(counts).toMatchObject({ blankRir: 0, drop: 1 });
});

it('ignores warmups and sets that were never done', () => {
  const sets = [
    set({ setType: 'warmup', rir: 1 }),
    set({ setType: 'warmup', rir: null }),
    set({ completedAt: null }),
    set({ completedAt: null, rir: null }),
    set({ completedAt: null, setType: 'drop' }),
  ];
  expect(countHardSets(sets)).toEqual({ byMuscle: {}, blankRir: 0, drop: 0 });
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
