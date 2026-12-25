import { BURST_SECONDS, burstPlan, kickAt, specks, speckAt } from './burst';

const LEVELS = [1, 2, 3, 4];

describe('burstPlan', () => {
  it('is bigger at each level, and biggest at White-hot', () => {
    for (const lite of [false, true]) {
      const plans = LEVELS.map((level) => burstPlan(level, lite));
      for (let i = 1; i < plans.length; i++) {
        const [a, b] = [plans[i - 1], plans[i]];
        for (const key of ['sparks', 'dust', 'kick', 'flare', 'force'] as const) {
          expect(b?.[key]).toBeGreaterThan(a?.[key] ?? NaN);
        }
      }
    }
  });

  it('has fewer sparks in lite mode', () => {
    for (const level of LEVELS) {
      expect(burstPlan(level, true).sparks).toBeLessThan(burstPlan(level, false).sparks / 2);
    }
  });

  it('is mostly sparks, with a little dust', () => {
    for (const level of LEVELS) {
      const { sparks, dust } = burstPlan(level, false);
      expect(dust).toBeGreaterThan(0);
      expect(dust).toBeLessThan(sparks / 2);
    }
  });
});

describe('specks', () => {
  const all = LEVELS.flatMap((level) => specks(burstPlan(level, false)));

  it('start on the face, fly up, and fall', () => {
    for (const speck of all) {
      const start = speckAt(speck, 0);
      expect(Math.abs(start?.x ?? NaN)).toBeLessThanOrEqual(22);
      expect(start?.y).toBeCloseTo(0);
      expect(speck.vy).toBeLessThan(0);
      const rise = (speckAt(speck, 0.02)?.y ?? NaN) - (start?.y ?? NaN);
      expect(rise).toBeLessThan(0);
      const end = speck.life - 0.001;
      const last = speckAt(speck, end)?.y ?? NaN;
      expect(last).toBeGreaterThan(speckAt(speck, end - 0.02)?.y ?? NaN);
    }
  });

  it('fade steadily and are gone within a second', () => {
    for (const speck of all) {
      let last = 1.01;
      for (let s = 0; s < speck.life; s += 0.05) {
        const heat = speckAt(speck, s)?.heat ?? NaN;
        expect(heat).toBeLessThan(last);
        last = heat;
      }
      expect(speckAt(speck, BURST_SECONDS)).toBeNull();
    }
  });

  it('are small', () => {
    // At the largest anvil a unit is 4.4 points, so a spark is about 1 to 3 points wide.
    for (const speck of all) expect(speck.radius).toBeLessThan(speck.dust ? 0.6 : 0.35);
  });
});

describe('kickAt', () => {
  it('jolts at the strike and is still again by the end', () => {
    expect(kickAt(0)).toBe(0);
    expect(kickAt(0.045)).toBeCloseTo(1);
    expect(Math.abs(kickAt(0.5))).toBeLessThan(0.02);
    expect(kickAt(BURST_SECONDS)).toBe(0);
  });
});
