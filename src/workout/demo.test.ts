import { logHeat, type Reached } from '../science/levelUp';
import { heatLevel, workoutHeat } from '../science/workoutHeat';
import { DEMO_KINDS, DEMO_PLANS, DEMO_SECONDS, demoMoment, type DemoKind } from './demo';

const heatAt = (kind: DemoKind, share: number) =>
  workoutHeat(demoMoment(kind, share * DEMO_SECONDS));

describe('demo workouts, through the real heat function', () => {
  it('starts cold and never cools', () => {
    for (const kind of DEMO_KINDS) {
      expect(heatAt(kind, 0)).toBe(0);
      let last = 0;
      for (let s = 0; s <= DEMO_SECONDS; s += 0.5) {
        const heat = workoutHeat(demoMoment(kind, s));
        expect(heat).toBeGreaterThanOrEqual(last);
        last = heat;
      }
    }
  });

  it('a hard 60-minute workout reaches the top level only near its end', () => {
    expect(DEMO_PLANS.hard.minutes).toBe(60);
    expect(heatLevel(heatAt('hard', 1)).name).toBe('White-hot');
    expect(heatLevel(heatAt('hard', 0.8)).name).not.toBe('White-hot');
    expect(heatLevel(heatAt('hard', 0.96)).name).toBe('White-hot');
  });

  it('a hard one plays every burst, whenever the ticks fall', () => {
    for (let offset = 0; offset < 0.2; offset += 0.02) {
      const bursts: number[] = [];
      let reached: Reached | null = null;
      let done = 0;
      for (let s = offset; s < DEMO_SECONDS + 0.2; s += 0.2) {
        const moment = demoMoment('hard', s);
        if (moment.sets.length > done) {
          const before = workoutHeat({ ...moment, sets: moment.sets.slice(0, done) });
          const result = logHeat(reached, 'demo', before, workoutHeat(moment));
          reached = result.reached;
          if (result.burst !== null) bursts.push(result.burst);
        }
        done = moment.sets.length;
      }
      expect(bursts).toEqual([1, 2, 3, 4]);
    }
  });

  it('a normal one gets hot but not to the top, and an easy one stays warm', () => {
    expect(heatLevel(heatAt('normal', 1)).name).toBe('Blazing');
    expect(heatLevel(heatAt('easy', 1)).name).toBe('Warm');
  });

  it('names an exercise for every set, with as many as each plan has', () => {
    const count = (kind: DemoKind) =>
      new Set(demoMoment(kind, DEMO_SECONDS).sets.map((s) => s.exerciseId)).size;
    expect(DEMO_KINDS.map(count)).toEqual([4, 5, 8]);
  });

  it('has every set done by the end, and none at the start', () => {
    for (const kind of DEMO_KINDS) {
      expect(demoMoment(kind, 0).sets).toHaveLength(0);
      expect(demoMoment(kind, DEMO_SECONDS).sets).toHaveLength(DEMO_PLANS[kind].sets.length);
      expect(demoMoment(kind, 999).sets).toHaveLength(DEMO_PLANS[kind].sets.length);
    }
  });
});
