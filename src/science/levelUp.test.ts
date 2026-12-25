import type { Rir } from '../db/types';
import { LEVEL_INDEX, levelIndex, logHeat, seeHeat, type Reached } from './levelUp';
import { HEAT_LEVELS, workoutHeat, type HeatSet } from './workoutHeat';

const start = new Date('2026-12-21T10:00:00.000Z');
let exercises = 0;
/** Each set is of a new exercise, so all of them add their full heat. */
const set = (rir: Rir | null): HeatSet => ({
  exerciseId: `exercise ${exercises++}`,
  setType: 'working',
  rir,
  completedAt: '2026-12-21T10:05:00.000Z',
});

/** A workout as the screen runs it: every change is seen, and only logging can burst. */
function workout(id = 'a', sets: HeatSet[] = [], reached: Reached | null = null) {
  let minute = 0;
  const heat = () =>
    workoutHeat({ startedAt: start, now: new Date(start.getTime() + minute * 60_000), sets });
  const see = () => {
    reached = seeHeat(reached, id, heat());
  };
  see();
  return {
    level: () => levelIndex(heat()),
    reached: () => reached,
    log(rir: Rir | null) {
      const before = heat();
      sets = [...sets, set(rir)];
      const result = logHeat(reached, id, before, heat());
      reached = result.reached;
      return result.burst;
    },
    change(next: (all: HeatSet[]) => HeatSet[]) {
      sets = next(sets);
      see();
    },
    wait(minutes: number, look = true) {
      minute += minutes;
      if (look) see();
    },
  };
}

describe('levelIndex', () => {
  it('matches the named levels', () => {
    HEAT_LEVELS.forEach((level, i) => expect(levelIndex(level.from)).toBe(i));
    expect(HEAT_LEVELS[LEVEL_INDEX.blazing].name).toBe('Blazing');
    expect(HEAT_LEVELS[LEVEL_INDEX.whiteHot].name).toBe('White-hot');
  });
});

describe('level-up bursts', () => {
  it('plays each level once through a hard workout', () => {
    const w = workout();
    const bursts = Array.from({ length: 20 }, () => w.log(0)).filter((b) => b !== null);
    expect(bursts).toEqual([1, 2, 3, 4]);
  });

  it('plays nothing for a set that stays within its level', () => {
    const w = workout();
    expect(w.log(null)).toBeNull();
    w.log(0);
    expect(w.log(0)).toBeNull();
  });

  it('plays nothing when time alone raises the level, then or later', () => {
    const w = workout();
    w.wait(40);
    expect(w.level()).toBe(LEVEL_INDEX.warm);
    expect(w.log(null)).toBeNull();
  });

  it("doesn't credit a set with a level that time reached since the last look", () => {
    const w = workout();
    w.wait(40, false);
    expect(w.log(null)).toBeNull();
  });

  it("doesn't play a level again after a set is deleted and logged again", () => {
    const w = workout();
    w.log(0);
    expect(w.log(0)).toBe(LEVEL_INDEX.warm);
    w.change(() => []);
    expect(w.level()).toBe(LEVEL_INDEX.cold);
    expect(w.log(0)).toBeNull();
    expect(w.log(0)).toBeNull();
    expect(w.level()).toBe(LEVEL_INDEX.warm);
  });

  it('plays nothing when undo brings a set back, and only new levels after it', () => {
    const w = workout();
    w.log(0);
    w.log(0);
    let kept: HeatSet[] = [];
    w.change((all) => {
      kept = all;
      return [];
    });
    w.change(() => kept);
    expect(w.level()).toBe(LEVEL_INDEX.warm);
    const bursts = Array.from({ length: 5 }, () => w.log(0)).filter((b) => b !== null);
    expect(bursts).toEqual([LEVEL_INDEX.hot]);
  });

  it('plays nothing for a level that an edit reached first', () => {
    const w = workout('a', [set(5), set(5), set(5), set(5), set(1)]);
    w.change((all) => all.map(() => set(0)));
    expect(w.level()).toBe(LEVEL_INDEX.hot);
    // Back down with another edit, then up again by logging.
    w.change((all) => all.map(() => set(3)));
    expect(w.level()).toBe(LEVEL_INDEX.warm);
    Array.from({ length: 3 }, () => expect(w.log(0)).toBeNull());
    expect(w.level()).toBe(LEVEL_INDEX.hot);
  });

  it('plays nothing on resuming, and still plays the levels above', () => {
    const w = workout(
      'a',
      Array.from({ length: 5 }, () => set(0)),
    );
    expect(w.reached()).toEqual({ workoutId: 'a', level: LEVEL_INDEX.hot });
    const bursts = Array.from({ length: 10 }, () => w.log(0)).filter((b) => b !== null);
    expect(bursts).toEqual([LEVEL_INDEX.blazing, LEVEL_INDEX.whiteHot]);
  });

  it('remembers levels when the screen closes and opens again', () => {
    const first = workout();
    first.log(0);
    expect(first.log(0)).toBe(LEVEL_INDEX.warm);
    first.change(() => []);
    const again = workout('a', [], first.reached());
    expect([again.log(0), again.log(0)]).toEqual([null, null]);
    expect(again.level()).toBe(LEVEL_INDEX.warm);
  });

  it('plays nothing from the 5th set of an exercise, which adds no heat', () => {
    const same = (n: number) => Array.from({ length: n }, () => ({ ...set(0), exerciseId: 'a' }));
    const [four, five] = [4, 5].map((n) =>
      workoutHeat({ startedAt: start, now: start, sets: same(n) }),
    );
    expect(five).toBe(four);
    expect(logHeat(null, 'a', four ?? 0, five ?? 1).burst).toBeNull();
  });

  it('starts over for the next workout', () => {
    const first = workout('a');
    Array.from({ length: 20 }, () => first.log(0));
    const next = workout('b', [], first.reached());
    expect([next.log(0), next.log(0)]).toEqual([null, LEVEL_INDEX.warm]);
  });

  it('gives one burst, for the higher level, when a set jumps two', () => {
    const { burst, reached } = logHeat(null, 'a', 0.05, 0.4);
    expect(burst).toBe(LEVEL_INDEX.hot);
    // The level that was jumped over doesn't play later.
    expect(logHeat(reached, 'a', 0.05, 0.1).burst).toBeNull();
  });
});
