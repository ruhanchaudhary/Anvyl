import { darkColors } from '../theme/colors';
import {
  approach,
  clamp01,
  fadeToBack,
  flaredHeat,
  heatColor,
  hexToRgb,
  isBack,
  MIST_FROM,
  pulseShare,
  settleTurn,
  turnView,
} from './heat';

const stops = darkColors.heat.map(hexToRgb);

describe('flaredHeat', () => {
  it('leaves the heat alone without a flare, and adds to it with one', () => {
    expect(flaredHeat(0.4, 0)).toBe(0.4);
    expect(flaredHeat(0.4, 1)).toBeGreaterThan(flaredHeat(0.4, 0.5));
    expect(flaredHeat(0.4, 0.5)).toBeGreaterThan(0.4);
  });

  it('never makes mist by itself, and never dims hotter metal', () => {
    expect(flaredHeat(0.8, 1)).toBe(MIST_FROM);
    expect(flaredHeat(0.95, 1)).toBe(0.95);
  });
});

describe('heat', () => {
  it('starts at the first stop and ends at the last', () => {
    expect(heatColor(stops, 0)).toEqual(stops[0]);
    expect(heatColor(stops, 1)).toEqual(stops[4]);
    expect(heatColor(stops, 0.5)).toEqual(stops[2]);
  });

  it('treats heat outside 0 to 1, or not a number, as the nearest end or cold', () => {
    expect(heatColor(stops, 7)).toEqual(stops[4]);
    expect(heatColor(stops, -1)).toEqual(stops[0]);
    expect(clamp01(NaN)).toBe(0);
  });

  it('never jumps in color', () => {
    let last = heatColor(stops, 0);
    for (let h = 0.01; h <= 1; h += 0.01) {
      const next = heatColor(stops, h);
      next.forEach((c, i) => expect(Math.abs(c - (last[i] ?? 0))).toBeLessThan(0.03));
      last = next;
    }
  });

  it('pulses only the hottest', () => {
    expect(pulseShare(0.7)).toBe(0);
    expect(pulseShare(0.85)).toBeGreaterThan(0);
    expect(pulseShare(1)).toBe(1);
  });

  it('flows the same way at 60 and 30 frames a second, and lands on the target', () => {
    let fast = 0;
    for (let i = 0; i < 12; i++) fast = approach(fast, 1, 1 / 60, 0.3);
    let slow = 0;
    for (let i = 0; i < 6; i++) slow = approach(slow, 1, 1 / 30, 0.3);
    expect(fast).toBeCloseTo(slow, 6);
    expect(approach(0.999, 1, 1 / 60, 0.3)).toBe(1);
  });
});

describe('turning', () => {
  it('narrows to a sliver and swaps sides at the halfway point', () => {
    expect(turnView(0)).toEqual({ back: false, width: 1, shade: 0, turned: 0 });
    expect(turnView(0.49).back).toBe(false);
    expect(turnView(0.51).back).toBe(true);
    expect(turnView(0.5).width).toBeCloseTo(0.16);
    expect(turnView(0.25).turned).toBeGreaterThan(0);
    expect(turnView(0.75).turned).toBeLessThan(0);
    expect(turnView(1).width).toBe(1);
    expect(turnView(-1).back).toBe(true);
    expect(turnView(2).back).toBe(false);
  });

  it('fades instead with reduce motion, in both directions', () => {
    expect([0, 0.25, 1, 1.75, 2, -1].map(fadeToBack)).toEqual([0, 0.25, 1, 0.25, 0, 1]);
  });

  it('settles on the nearest side, or the next one after a flick', () => {
    expect(settleTurn(0.3, 0, 0)).toBe(0);
    expect(settleTurn(0.6, 0, 0)).toBe(1);
    expect(settleTurn(0.2, 3, 0)).toBe(1);
    expect(settleTurn(-0.2, -3, 0)).toBe(-1);
    expect(settleTurn(0.9, 40, 0)).toBe(1);
    expect([isBack(1), isBack(-1), isBack(2), isBack(0)]).toEqual([true, true, false, false]);
  });
});
