import {
  ANVIL_LOOK_DEFAULT,
  BODY_LOOK_DEFAULT,
  constantName,
  formatPreset,
  LOOK_RANGES,
  type Look,
} from './presets';

describe('presets', () => {
  it('names a constant from what was typed', () => {
    expect(constantName('body', 'Slow burn')).toBe('BODY_LOOK_SLOW_BURN');
    expect(constantName('anvil', '  best — v2! ')).toBe('ANVIL_LOOK_BEST_V2');
    expect(constantName('anvil', '')).toBe('ANVIL_LOOK_FAVORITE');
  });

  it('writes a line of code that can be pasted in', () => {
    expect(
      formatPreset('body', 'a', { pulseSpeed: 20, glowSize: 0.30000000000000004, mist: 0 }),
    ).toBe('export const BODY_LOOK_A: Look = { pulseSpeed: 20, glowSize: 0.3, mist: 0 };');
  });

  it('keeps the defaults inside the sliders', () => {
    for (const look of [BODY_LOOK_DEFAULT, ANVIL_LOOK_DEFAULT]) {
      for (const key of Object.keys(LOOK_RANGES) as (keyof Look)[]) {
        expect(look[key]).toBeGreaterThanOrEqual(LOOK_RANGES[key].min);
        expect(look[key]).toBeLessThanOrEqual(LOOK_RANGES[key].max);
      }
    }
  });
});
