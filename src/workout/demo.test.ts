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

  it('a normal one gets hot but not to the top, and an easy one stays warm', () => {
    expect(heatLevel(heatAt('normal', 1)).name).toBe('Blazing');
    expect(heatLevel(heatAt('easy', 1)).name).toBe('Warm');
  });

  it('has every set done by the end, and none at the start', () => {
    for (const kind of DEMO_KINDS) {
      expect(demoMoment(kind, 0).sets).toHaveLength(0);
      expect(demoMoment(kind, DEMO_SECONDS).sets).toHaveLength(DEMO_PLANS[kind].sets.length);
      expect(demoMoment(kind, 999).sets).toHaveLength(DEMO_PLANS[kind].sets.length);
    }
  });
});
