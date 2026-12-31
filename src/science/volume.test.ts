import type { LiftSet } from './e1rm';
import { setVolume, volumeLoad } from './volume';
import { convertWeight } from './weight';

const set = (over: Partial<LiftSet> = {}): LiftSet => ({
  id: 'a',
  weight: 100,
  weightUnit: 'lb',
  reps: 8,
  rir: 2,
  setType: 'working',
  completedAt: '2026-12-21T10:10:00.000Z',
  loadType: 'external',
  weightEntry: 'total',
  ...over,
});
const NO_WEIGHT = { weight: null, weightUnit: null };

it('converts exactly', () => {
  expect(convertWeight(1, 'lb', 'kg')).toBe(0.45359237);
  expect(convertWeight(0.45359237, 'kg', 'lb')).toBe(1);
  expect(convertWeight(102.5, 'kg', 'kg')).toBe(102.5);
});

it('is weight x reps, with drop sets and any RIR', () => {
  expect(setVolume(set(), 'lb')).toEqual({ value: 800, reason: null });
  expect(setVolume(set({ setType: 'drop' }), 'lb').value).toBe(800);
  expect(setVolume(set({ rir: null }), 'lb').value).toBe(800);
  expect(setVolume(set({ rir: 5, reps: 20 }), 'lb').value).toBe(2000);
});

it('counts both hands of a pair', () => {
  expect(setVolume(set({ weight: 70, reps: 10, weightEntry: 'per_hand' }), 'lb').value).toBe(1400);
});

it('counts only the added weight of a bodyweight lift', () => {
  expect(setVolume(set({ loadType: 'bodyweight', weight: 25, reps: 6 }), 'lb').value).toBe(150);
});

it.each<[string, Partial<LiftSet>]>([
  ['not done', { completedAt: null }],
  ['warmup', { setType: 'warmup' }],
  ['assisted lift', { loadType: 'assisted' }],
  ['no added weight', { loadType: 'bodyweight', ...NO_WEIGHT }],
  ['no added weight', { loadType: 'bodyweight', weight: 0 }],
  ['no weight', NO_WEIGHT],
  ['no weight', { weight: NaN }],
  ['no reps', { reps: 0 }],
  ['no reps', { reps: null }],
])('has none, because: %s', (reason, over) => {
  expect(setVolume(set(over), 'lb')).toEqual({ value: null, reason });
});

it('leaves out sets without reps, whatever their RIR, and says how many', () => {
  const none = [0, null].flatMap((reps) =>
    ([0, 4, null] as const).map((rir) => set({ reps, rir })),
  );
  for (const s of none) expect(setVolume(s, 'lb')).toEqual({ value: null, reason: 'no reps' });
  expect(volumeLoad([set(), ...none], 'lb')).toMatchObject({
    total: 800,
    counted: 1,
    leftOut: { 'no reps': 6 },
  });
});

it('adds up, and says how many sets were left out and why', () => {
  const sets = [
    set(),
    set({ setType: 'warmup' }),
    set({ setType: 'warmup' }),
    set({ loadType: 'assisted' }),
    set({ setType: 'drop', weight: 60 }),
    set({ completedAt: null }),
  ];
  const expected = {
    total: 1280,
    unit: 'lb',
    reason: null,
    counted: 2,
    leftOut: { warmup: 2, 'assisted lift': 1 },
  };
  expect(volumeLoad(sets, 'lb')).toEqual(expected);
  expect(volumeLoad([...sets].reverse(), 'lb')).toEqual(expected);
});

it('agrees in kg and lb for mixed sets', () => {
  const sets = [set(), set({ weight: 60, weightUnit: 'kg', reps: 10 })];
  // 800 lb = 362.873896 kg, and 60 kg x 10 = 600 kg.
  expect(volumeLoad(sets, 'kg').total).toBeCloseTo(962.873896, 6);
  const lb = volumeLoad(sets, 'lb').total ?? NaN;
  expect(lb * 0.45359237).toBeCloseTo(962.873896, 6);
});

it('is null, not 0, when nothing counted', () => {
  expect(volumeLoad([], 'lb')).toEqual({
    total: null,
    unit: 'lb',
    reason: 'no sets',
    counted: 0,
    leftOut: {},
  });
  expect(volumeLoad([set({ completedAt: null })], 'lb').reason).toBe('no sets');
  expect(volumeLoad([set({ loadType: 'bodyweight', ...NO_WEIGHT })], 'lb')).toMatchObject({
    total: null,
    reason: 'no counted sets',
    leftOut: { 'no added weight': 1 },
  });
});
