import { RIR_VALUES, type Rir, type SetType } from '../db/types';
import {
  FLARE_BLANK_RIR,
  FLARE_WARMUP,
  HEAT_LEVELS,
  heatLevel,
  HEAT_PER_WORKING_SET,
  LIGHT_SETS_HEAT_MAX,
  nextPlace,
  PLACE_SHARE,
  placeShare,
  setFlare,
  TIME_HEAT_MAX,
  workoutHeat,
  type HeatSet,
} from './workoutHeat';

const start = new Date('2026-12-21T10:00:00.000Z');
const after = (minutes: number) => new Date(start.getTime() + minutes * 60_000);
/** One of its own exercise, unless `many` or a test says otherwise. */
const done = (rir: Rir | null, setType: SetType = 'working', exerciseId = 'a'): HeatSet => ({
  exerciseId,
  setType,
  rir,
  completedAt: '2026-12-21T10:05:00.000Z',
});
const heat = (sets: HeatSet[], minutes = 0) =>
  workoutHeat({ startedAt: start, now: after(minutes), sets });
/** Each of a new exercise, so none loses heat to its place. */
const many = (n: number, set: HeatSet) =>
  Array.from({ length: n }, (_, i) => ({ ...set, exerciseId: `${set.rir} ${i}` }));

describe('workoutHeat', () => {
  it('is 0 for a workout that has just started', () => {
    expect(heat([])).toBe(0);
  });

  it('adds more the closer a set is to failure', () => {
    const each = RIR_VALUES.map((rir) => heat([done(rir)]));
    for (let i = 1; i < each.length; i++) expect(each[i]).toBeLessThan(each[i - 1] ?? 0);
    expect(each[5]).toBeGreaterThan(0);
  });

  it('adds little for warmups and blank RIR, and never treats blank as 0', () => {
    expect(heat([done(null)])).toBeGreaterThan(0);
    expect(heat([done(null)])).toBeLessThan(heat([done(3)]) / 2);
    expect(heat([done(0, 'warmup')])).toBeGreaterThan(0);
    expect(heat([done(0, 'warmup')])).toBeLessThan(heat([done(3)]) / 2);
  });

  it('ignores sets that are not done', () => {
    expect(heat([{ ...done(0), completedAt: null }])).toBe(0);
  });

  it('adds a little for time, and time alone never passes the second level', () => {
    expect(heat([], 30)).toBeGreaterThan(0);
    expect(heat([], 60)).toBeCloseTo(TIME_HEAT_MAX);
    // An overnight workout.
    expect(heat([], 14 * 60)).toBeCloseTo(TIME_HEAT_MAX);
    expect(heatLevel(heat([], 14 * 60)).name).toBe(HEAT_LEVELS[1].name);
  });

  it('counts a clock that went back as no time', () => {
    expect(heat([], -30)).toBe(0);
  });

  it('keeps easy work below the top level, however much there is', () => {
    const light = [...many(200, done(5)), ...many(200, done(4)), ...many(200, done(null))];
    expect(heat(light, 600)).toBeCloseTo(LIGHT_SETS_HEAT_MAX + TIME_HEAT_MAX);
    expect(heatLevel(heat(light, 600)).name).toBe('Hot');
  });

  it('reaches White-hot with few sets if they are all close to failure', () => {
    // 8 or 9 exercises, 1 or 2 sets each, at RIR 0 to 1.
    const sets = (n: number) =>
      Array.from({ length: n }, (_, i) => done(i % 2 === 0 ? 1 : 0, 'working', `${i % 9}`));
    expect(heatLevel(heat(sets(11), 60)).name).toBe('White-hot');
    expect(heatLevel(heat(sets(13), 45)).name).toBe('White-hot');
    // One set each still gets most of the way.
    expect(heatLevel(heat(sets(8), 40)).name).toBe('Blazing');
  });

  it('stops at 1', () => {
    expect(heat(many(100, done(0)), 90)).toBe(1);
  });

  it('goes back down when a set is removed', () => {
    const sets = many(5, done(1));
    expect(heat(sets.slice(1), 10)).toBeLessThan(heat(sets, 10));
  });
});

describe('the place of a set within its exercise', () => {
  const FULL = HEAT_PER_WORKING_SET[1];
  /** Sets at RIR 1 by exercise, one minute apart, in the order given. */
  const inOrder = (...exercises: string[]): HeatSet[] =>
    exercises.map((id, i) => ({
      ...done(1, 'working', id),
      completedAt: after(i).toISOString(),
    }));

  it('keeps 100%, 90%, 65%, 20% and then nothing', () => {
    expect([1, 2, 3, 4, 5, 6, 50].map(placeShare)).toEqual([1, 0.9, 0.65, 0.2, 0, 0, 0]);
    const totals = [1, 2, 3, 4, 5, 20].map((n) => heat(inOrder(...Array<string>(n).fill('a'))));
    [1, 1.9, 2.55, 2.75, 2.75, 2.75].forEach((share, i) =>
      expect(totals[i]).toBeCloseTo(FULL * share),
    );
  });

  it('starts again at 100% for a new exercise, and continues when coming back', () => {
    expect(heat(inOrder('a', 'b', 'c'))).toBeCloseTo(FULL * 3);
    expect(heat(inOrder('a', 'b', 'a', 'b', 'a'))).toBeCloseTo(FULL * (2.55 + 1.9));
    // Switching back and forth gains nothing.
    expect(heat(inOrder('a', 'b', 'a', 'b'))).toBeCloseTo(heat(inOrder('a', 'a', 'b', 'b')));
  });

  it('goes by when sets were done, not by where they are listed', () => {
    const [first, second] = inOrder('a', 'a');
    if (!first || !second) throw new Error('missing');
    const easy = { ...second, rir: 3 as const };
    const expected = FULL + HEAT_PER_WORKING_SET[3] * 0.9;
    expect(heat([first, easy])).toBeCloseTo(expected);
    expect(heat([easy, first])).toBeCloseTo(expected);
  });

  it('is not used up by warmups or sets that are not done, but is by drop sets', () => {
    const [set] = inOrder('a');
    if (!set) throw new Error('missing');
    const warmups = Array.from({ length: 6 }, () => done(null, 'warmup'));
    expect(nextPlace(warmups, 'a')).toBe(1);
    expect(heat([...warmups, set]) - heat(warmups)).toBeCloseTo(FULL);
    expect(nextPlace([{ ...set, completedAt: null }], 'a')).toBe(1);
    expect(nextPlace([{ ...set, setType: 'drop' }], 'a')).toBe(2);
    expect(nextPlace([set], 'b')).toBe(1);
    expect(nextPlace([], 'a')).toBe(1);
  });

  it('moves up when an earlier set is deleted or becomes a warmup', () => {
    const sets = inOrder('a', 'a', 'a');
    expect(heat(sets.slice(1))).toBeCloseTo(FULL * 1.9);
    const edited = sets.map((s, i) => (i === 0 ? { ...s, setType: 'warmup' as const } : s));
    expect(nextPlace(edited, 'a')).toBe(3);
    expect(heat(edited)).toBeLessThan(FULL * 1.9 + 0.01);
    expect(heat(edited)).toBeGreaterThan(FULL * 1.9);
  });

  it('scales the flare the same way, down to none, but never for warmups', () => {
    const flare = (place: number) => setFlare({ setType: 'working', rir: 0 }, place);
    expect([1, 2, 3, 4].map(flare)).toEqual([...PLACE_SHARE]);
    expect([5, 6].map(flare)).toEqual([0, 0]);
    expect(setFlare({ setType: 'drop', rir: null }, 5)).toBe(0);
    expect(setFlare({ setType: 'warmup', rir: null }, 9)).toBe(FLARE_WARMUP);
  });

  it('gives a workout spread over more exercises more heat', () => {
    const level = (exercises: number, sets: number) => {
      const plan = Array.from({ length: exercises * sets }, (_, i) => `${Math.floor(i / sets)}`);
      return heatLevel(heat(inOrder(...plan), 60)).name;
    };
    expect(level(8, 2)).toBe('White-hot');
    expect(level(5, 3)).toBe('White-hot');
    expect(level(3, 5)).toBe('Blazing');
  });
});

describe('heatLevel', () => {
  it('starts each level exactly at its lowest heat', () => {
    for (const level of HEAT_LEVELS) expect(heatLevel(level.from).name).toBe(level.name);
    expect(heatLevel(0.9199).name).toBe('Blazing');
    expect(heatLevel(1).name).toBe('White-hot');
  });
});

describe('setFlare', () => {
  it('is stronger at low RIR and stays within 0 to 1', () => {
    const flares = RIR_VALUES.map((rir) => setFlare({ setType: 'working', rir }, 1));
    expect(flares[0]).toBe(1);
    for (let i = 1; i < flares.length; i++) expect(flares[i]).toBeLessThan(flares[i - 1] ?? 0);
  });

  it('is gentle for warmups and blank RIR', () => {
    expect(setFlare({ setType: 'warmup', rir: 0 }, 6)).toBe(FLARE_WARMUP);
    expect(setFlare({ setType: 'working', rir: null }, 1)).toBe(FLARE_BLANK_RIR);
  });
});
