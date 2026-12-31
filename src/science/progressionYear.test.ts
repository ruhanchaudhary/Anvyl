import type { Rir, Targets } from '../db/types';
import { suggestNext, type ProgressionExercise, type ProgressionSession } from './progression';
import { addDays } from './week';

// A made-up lifter who follows every suggestion, twice a week for a year. The lifter's reps come from
// a simple model (Epley, turned around), so this tests how steady the rules are, not how people train.

const LIFT: ProgressionExercise = {
  loadType: 'external',
  weightEntry: 'total',
  movement: 'compound',
  loadIncrement: 5,
  loadIncrementUnit: 'lb',
};
const DUMBBELLS: ProgressionExercise = { ...LIFT, weightEntry: 'per_hand', movement: 'isolation' };
const START = '2026-01-05';
const SESSIONS = 104;

type Lifter = {
  exercise: ProgressionExercise;
  targets: Targets;
  /** The first weight, chosen by the lifter. */
  weight: number;
  /** The most they can lift once at the start, and what is gained by the end of the year. */
  max: number;
  gain: number;
};
type Day = { weight: number; reps: number[]; rirs: number[]; target: string; note: string | null };

/** The same numbers every time, from -1 to 1. */
function noise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

function year({ exercise, targets, weight, max, gain }: Lifter, seed: number): Day[] {
  const random = noise(seed);
  const sessions: ProgressionSession[] = [];
  const days: Day[] = [];
  for (let i = 0; i < SESSIONS; i += 1) {
    const today = addDays(START, Math.floor(i / 2) * 7 + (i % 2) * 3);
    const s = suggestNext({ today, exercise, targets, sessions });
    const load = s.weight ?? weight;
    // Good and bad days are up to 2% apart from normal, and each later set has one rep less in it.
    const able = (max + (gain * i) / SESSIONS) * (1 + random() * 0.02);
    const sets = s.sets.map(({ reps, rir }, n) => {
      const toFailure = Math.max(Math.floor(30 * (able / load - 1)) - n, 1);
      const done = s.orMore ? Math.max(toFailure - rir, 1) : Math.min(reps, toFailure);
      return { reps: done, rir: Math.min(toFailure - done, 5) as Rir };
    });
    days.push({
      weight: load,
      reps: sets.map((x) => x.reps),
      rirs: sets.map((x) => x.rir),
      target: s.display.target,
      note: s.display.note,
    });
    sessions.push({
      workoutId: `w${String(i).padStart(3, '0')}`,
      localDate: today,
      workoutStartedAt: `${today}T10:00:00.000Z`,
      sets: sets.map((x, n) => ({
        id: `${i}-${n}`,
        weight: load,
        weightUnit: 'lb',
        ...x,
        setType: 'working',
        completedAt: `${today}T10:10:00.000Z`,
        targets,
      })),
    });
  }
  return days;
}

/** Each change of weight as [session, change]. */
const changes = (days: Day[]): [number, number][] =>
  days.flatMap((d, i) => {
    const by = d.weight - (days[i - 1]?.weight ?? d.weight);
    return by === 0 ? [] : [[i, by] as [number, number]];
  });
/** The fewest sessions between a change and one in the other direction. */
const quickestTurn = (list: [number, number][]): number =>
  Math.min(
    ...list.flatMap(([i, by], n) => {
      const before = list[n - 1];
      return before !== undefined && Math.sign(before[1]) !== Math.sign(by) ? [i - before[0]] : [];
    }),
    Infinity,
  );

function show(name: string, days: Day[]) {
  if (!process.env.SHOW_YEAR) return;
  const list = changes(days);
  process.stdout.write(
    `\n${name}: ${days[0]?.weight} -> ${days[SESSIONS - 1]?.weight} lb; ` +
      `up ${list.filter(([, by]) => by > 0).length}, down ${list.filter(([, by]) => by < 0).length}, ` +
      `quickest turn ${quickestTurn(list)}, some set at 0 left in ` +
      `${days.filter((d) => d.rirs.includes(0)).length} of ${SESSIONS} sessions\n` +
      days
        .map((d, i) => `${i + 1}: ${d.weight}x${d.reps.join(',')}@${d.rirs.join(',')}`)
        .join('  ') +
      '\n',
  );
}

const COMPOUND: Targets = { sets: 2, repMin: 6, repMax: 12, rir: 2 };
const ISOLATION: Targets = { sets: 2, repMin: 10, repMax: 15, rir: 2 };
const improves: Lifter = { exercise: LIFT, targets: COMPOUND, weight: 100, max: 135, gain: 25 };
const stays: Lifter = { ...improves, gain: 0 };
const tooHeavy: Lifter = { ...stays, weight: 125 };
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);

it.each<[string, Lifter]>([
  ['improves slowly', improves],
  ['does not improve', stays],
  ['does not improve, and starts too heavy', tooHeavy],
])('is steady for a lifter who %s', (name, lifter) => {
  show(name, year(lifter, 1));
  for (const seed of SEEDS) {
    const list = changes(year(lifter, seed));
    expect(Math.max(...list.map(([, by]) => Math.abs(by)), 0)).toBeLessThanOrEqual(5);
    // Never up one session and down the next, or the other way round.
    expect(quickestTurn(list)).toBeGreaterThan(1);
  }
});

it('follows real progress, and invents none', () => {
  for (const seed of SEEDS) {
    const up = year(improves, seed);
    expect((up[SESSIONS - 1]?.weight ?? 0) - (up[0]?.weight ?? 0)).toBeGreaterThanOrEqual(10);
    const same = year(stays, seed);
    expect(Math.abs((same[SESSIONS - 1]?.weight ?? 0) - 100)).toBeLessThanOrEqual(5);
  }
});

// Not wanted, but what the rules do: 20 reps at 10 lb don't mean 10 reps at 15 lb. A rule that fixes
// this should change this test. See the weaknesses in docs/SCIENCE.md.
it('known weakness: goes up and down between light dumbbells', () => {
  const dumbbells: Lifter = {
    exercise: DUMBBELLS,
    targets: ISOLATION,
    weight: 10,
    max: 17.5,
    gain: 0,
  };
  const days = year(dumbbells, 1);
  show('dumbbells, no improvement', days);
  show('dumbbells, improves', year({ ...dumbbells, gain: 6 }, 1));
  expect(new Set(days.map((d) => d.weight))).toEqual(new Set([10, 15]));
  expect(changes(days).length).toBeGreaterThan(20);
});
