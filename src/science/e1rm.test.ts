import type { Rir } from '../db/types';
import { bestE1rm, e1rmTrend, estimateE1rm, sessionE1rm, type LiftSet } from './e1rm';
import { addDays } from './week';

// Expected numbers are worked out by hand in docs/SCIENCE.md, not taken from the code.

type TestSet = LiftSet & { workoutId: string; exerciseId: string; localDate: string };
let ids = 0;
const set = (over: Partial<TestSet> = {}): TestSet => ({
  id: `set-${String((ids += 1)).padStart(4, '0')}`,
  weight: 100,
  weightUnit: 'lb',
  reps: 5,
  rir: 2,
  setType: 'working',
  completedAt: '2026-12-21T10:10:00.000Z',
  loadType: 'external',
  weightEntry: 'total',
  workoutId: 'w1',
  exerciseId: 'bench',
  localDate: '2026-12-21',
  ...over,
});
const e1rm = (over: Partial<TestSet>) => estimateE1rm(set(over), 'lb');

describe('one set', () => {
  it.each<[number, number, Rir, number]>([
    [225, 5, 2, 277.5],
    [185, 8, 2, 246.6667],
    [100, 1, 0, 100],
    [100, 10, 2, 140],
    [100, 1, 1, 106.6667],
    [100, 8, 4, 140],
  ])('%d x %d at RIR %d is %d', (weight, reps, rir, expected) => {
    const result = e1rm({ weight, reps, rir });
    expect(result.value).toBeCloseTo(expected, 4);
    expect(result).toMatchObject({ unit: 'lb', perHand: false, reason: null });
  });

  it.each<[string, Partial<TestSet>]>([
    ['too many reps', { reps: 10, rir: 3 }],
    ['too many reps', { reps: 13, rir: 0 }],
    ['not done', { completedAt: null }],
    ['warmup', { setType: 'warmup' }],
    ['drop set', { setType: 'drop' }],
    ['blank RIR', { rir: null }],
    ['RIR 5 or more', { rir: 5 }],
    ['no weight', { weight: null, weightUnit: null }],
    ['no weight', { weight: 0 }],
    ['no weight', { weight: NaN }],
    ['no weight', { weight: Infinity }],
    ['no reps', { reps: 0 }],
    ['no reps', { reps: null }],
    ['bodyweight lift', { loadType: 'bodyweight' }],
    ['bodyweight lift', { loadType: 'bodyweight', weight: null, weightUnit: null }],
    ['assisted lift', { loadType: 'assisted' }],
  ])('has none, because: %s', (reason, over) => {
    expect(e1rm(over)).toEqual({ value: null, reason });
  });

  it('gives a pair per hand, not doubled, and returns its set unchanged', () => {
    const pair = Object.freeze(set({ weight: 70, reps: 10, rir: 1, weightEntry: 'per_hand' }));
    const result = estimateE1rm(pair, 'lb');
    expect(result.value).toBeCloseTo(95.6667, 4); // 70 x 41 / 30
    expect(result).toMatchObject({ perHand: true });
    expect(result.value !== null && result.set).toBe(pair);
  });
});

describe('rules that always hold', () => {
  const RIRS: Rir[] = [0, 1, 2, 3, 4];

  it('never goes down with more weight, reps or RIR', () => {
    for (const rir of RIRS) {
      for (let reps = 1; reps + rir < 12; reps++) {
        const at = (weight: number, r: number, i: Rir) => e1rm({ weight, reps: r, rir: i }).value;
        const now = at(100, reps, rir) ?? NaN;
        expect(at(102.5, reps, rir)).toBeGreaterThan(now);
        expect(at(100, reps + 1, rir)).toBeGreaterThan(now);
        if (rir < 4) expect(at(100, reps, (rir + 1) as Rir)).toBeGreaterThan(now);
      }
    }
  });

  it('agrees in kg and lb, whichever the set was entered in', () => {
    // 100 kg is 220.462262 lb.
    const kg = set({ weight: 100, weightUnit: 'kg' });
    const lb = set({ weight: 220.462262185, weightUnit: 'lb' });
    for (const unit of ['kg', 'lb'] as const) {
      const [a, b] = [estimateE1rm(kg, unit).value, estimateE1rm(lb, unit).value];
      expect(a).toBeCloseTo(b ?? NaN, 6);
    }
    expect(estimateE1rm(kg, 'lb').value).toBeCloseTo(271.9035, 3); // 123.3333 kg
  });
});

describe('a session', () => {
  it('is its best valid set, also with the exercise added twice and mixed units', () => {
    const sets = [
      set({ weight: 200, reps: 5, rir: 2 }), // 246.67 lb
      set({ weight: 100, weightUnit: 'kg', reps: 6, rir: 2 }), // 126.67 kg = 279.25 lb
      set({ weight: 300, reps: 5, rir: null }), // more, but not valid
      set({ weight: 400, workoutId: 'w2' }),
      set({ weight: 400, exerciseId: 'squat' }),
    ];
    const best = sessionE1rm(sets, { workoutId: 'w1', exerciseId: 'bench' }, 'lb');
    expect(best.value).toBeCloseTo(279.2522, 3);
    expect(best.value !== null && best.set).toBe(sets[1]);
  });

  it('says why there is none', () => {
    expect(bestE1rm([], 'lb')).toEqual({ value: null, reason: 'no sets' });
    expect(bestE1rm([set({ completedAt: null })], 'lb').reason).toBe('no sets');
    expect(bestE1rm([set({ rir: null }), set({ rir: 5 })], 'lb').reason).toBe('no valid set');
  });

  it('gives a tie to the set done first, whatever the order', () => {
    const first = set({ completedAt: '2026-12-21T10:00:00.000Z' });
    const second = set({ completedAt: '2026-12-21T10:05:00.000Z' });
    for (const sets of [
      [first, second],
      [second, first],
    ]) {
      const best = bestE1rm(sets, 'lb');
      expect(best.value !== null && best.set).toBe(first);
    }
  });
});

describe('the trend', () => {
  /** A single at RIR 0, so the raw value is the weight itself. */
  const max = (localDate: string, weight: number, over: Partial<TestSet> = {}) =>
    set({ localDate, weight, reps: 1, rir: 0, ...over });
  const START = '2026-12-01';
  const FOUR = [
    max(START, 250),
    max(addDays(START, 7), 255),
    max(addDays(START, 14), 245),
    max(addDays(START, 42), 262),
  ];
  const smoothed = (sets: TestSet[]) =>
    e1rmTrend(sets, 'bench', 'lb').points.map((p) => p.smoothed);

  it('matches the example worked out by hand', () => {
    const trend = e1rmTrend(FOUR, 'bench', 'lb');
    expect(trend.status).toBe('ok');
    expect(trend.points.map((p) => p.raw)).toEqual([250, 255, 245, 262]);
    [250, 251.46, 249.57, 258.89].forEach((expected, i) =>
      expect(trend.points[i]?.smoothed).toBeCloseTo(expected, 2),
    );
    expect(trend.points.map((p) => p.set)).toEqual(FOUR);
  });

  it('moves halfway after one half-life', () => {
    expect(smoothed([max(START, 200), max(addDays(START, 14), 300)])[1]).toBeCloseTo(250, 10);
  });

  it('gives the same for input in the wrong order, and leaves the input alone', () => {
    const [a, b, c, d] = FOUR as [TestSet, TestSet, TestSet, TestSet];
    const mixed = Object.freeze([d, b, a, c]) as TestSet[];
    expect(e1rmTrend(mixed, 'bench', 'lb')).toEqual(e1rmTrend(FOUR, 'bench', 'lb'));
  });

  it('never changes earlier points when a session is added', () => {
    const all = smoothed(FOUR);
    for (let n = 1; n < FOUR.length; n++) {
      expect(smoothed(FOUR.slice(0, n))).toEqual(all.slice(0, n));
    }
  });

  it('has one point for two workouts in a day, from the better one', () => {
    const { points } = e1rmTrend(
      [max(START, 240), max(START, 250, { workoutId: 'w2' }), max(START, 900, { rir: null })],
      'bench',
      'lb',
    );
    expect(points).toHaveLength(1);
    expect(points[0]).toMatchObject({ raw: 250, smoothed: 250, set: { workoutId: 'w2' } });
  });

  it('is marked "not enough data" under 3 days', () => {
    const status = (n: number) => e1rmTrend(FOUR.slice(0, n), 'bench', 'lb').status;
    expect([0, 1, 2, 3].map(status)).toEqual([
      'not enough data',
      'not enough data',
      'not enough data',
      'ok',
    ]);
    expect(e1rmTrend([], 'bench', 'lb').points).toEqual([]);
  });

  it('leaves out days without a valid set, and other exercises', () => {
    const extra = [max(addDays(START, 3), 500, { rir: 5 }), max(START, 900, { exerciseId: 'row' })];
    expect(smoothed([...extra, ...FOUR])).toEqual(smoothed(FOUR));
  });

  it('counts whole days across New Year and clock changes', () => {
    for (const start of ['2026-12-28', '2026-03-05', '2026-10-29']) {
      const sets = [max(start, 250), max(addDays(start, 7), 255)];
      expect(smoothed(sets)[1]).toBeCloseTo(251.4645, 4);
    }
  });

  it('puts mixed units in the one asked for', () => {
    const sets = [max(START, 100, { weightUnit: 'kg' }), max(addDays(START, 7), 220.462262185)];
    const { points, unit } = e1rmTrend(sets, 'bench', 'kg');
    expect(unit).toBe('kg');
    expect(points[1]?.raw).toBeCloseTo(100, 6);
    expect(points[1]?.smoothed).toBeCloseTo(100, 6);
  });
});
