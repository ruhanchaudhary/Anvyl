import { RIR_VALUES, type Rir, type SetType } from '../db/types';
import {
  FLARE_BLANK_RIR,
  FLARE_WARMUP,
  HEAT_LEVELS,
  heatLevel,
  LIGHT_SETS_HEAT_MAX,
  setFlare,
  TIME_HEAT_MAX,
  workoutHeat,
  type HeatSet,
} from './workoutHeat';

const start = new Date('2026-12-21T10:00:00.000Z');
const after = (minutes: number) => new Date(start.getTime() + minutes * 60_000);
const done = (rir: Rir | null, setType: SetType = 'working'): HeatSet => ({
  setType,
  rir,
  completedAt: '2026-12-21T10:05:00.000Z',
});
const heat = (sets: HeatSet[], minutes = 0) =>
  workoutHeat({ startedAt: start, now: after(minutes), sets });
const many = (n: number, set: HeatSet) => Array.from({ length: n }, () => set);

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
    expect(heat([{ setType: 'working', rir: 0, completedAt: null }])).toBe(0);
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
    const sets = (n: number) => Array.from({ length: n }, (_, i) => done(i % 2 === 0 ? 1 : 0));
    expect(heatLevel(heat(sets(11), 50)).name).toBe('White-hot');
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

describe('heatLevel', () => {
  it('starts each level exactly at its lowest heat', () => {
    for (const level of HEAT_LEVELS) expect(heatLevel(level.from).name).toBe(level.name);
    expect(heatLevel(0.9199).name).toBe('Blazing');
    expect(heatLevel(1).name).toBe('White-hot');
  });
});

describe('setFlare', () => {
  it('is stronger at low RIR and stays within 0 to 1', () => {
    const flares = RIR_VALUES.map((rir) => setFlare({ setType: 'working', rir }));
    expect(flares[0]).toBe(1);
    for (let i = 1; i < flares.length; i++) expect(flares[i]).toBeLessThan(flares[i - 1] ?? 0);
  });

  it('is gentle for warmups and blank RIR', () => {
    expect(setFlare({ setType: 'warmup', rir: 0 })).toBe(FLARE_WARMUP);
    expect(setFlare({ setType: 'working', rir: null })).toBe(FLARE_BLANK_RIR);
  });
});
