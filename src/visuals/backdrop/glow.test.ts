import { LEVEL_INDEX } from '../../science/levelUp';
import { glowTheme } from '../../theme';
import { contrastRatio, relativeLuminance } from '../../theme/contrast';
import { FLARE_GAP, hexToRgb } from '../heat';
import { ANVIL_LOOK_DEFAULT, WHITE_HOT_PULSE_SPEED } from '../presets';
import { glowAmount, glowReach, glowState } from './glow';

const c = glowTheme.colors;
const { blazing, whiteHot } = LEVEL_INDEX;

/** The background's color at an amount of glow, where the glow is strongest. */
function shown(amount: number): string {
  const [from, to] = [hexToRgb(c.bg), hexToRgb(c.steel.firstGlow)];
  const hex = from.map((a, i) => {
    const value = Math.ceil((a + ((to[i] ?? 0) - a) * amount) * 255);
    return value.toString(16).padStart(2, '0');
  });
  return `#${hex.join('')}`;
}

describe('the glow behind a workout', () => {
  it('starts at Blazing, and is stronger and deeper at White-hot', () => {
    expect([0, 1, 2].map(glowState)).toEqual([0, 0, 0]);
    expect(glowAmount(glowState(LEVEL_INDEX.hot), 1)).toBe(0);
    const [low, high] = [glowState(blazing), glowState(whiteHot)];
    expect(glowAmount(low, -1)).toBeGreaterThan(0);
    expect(glowAmount(high, 0)).toBeGreaterThan(glowAmount(low, 1));
    expect(glowReach(high)).toBeGreaterThan(glowReach(low));
  });

  it('never jumps while fading between states', () => {
    for (const breath of [-1, 0, 1]) {
      for (let s = 0; s < 2; s += 0.01) {
        expect(Math.abs(glowAmount(s + 0.01, breath) - glowAmount(s, breath))).toBeLessThan(0.02);
        expect(Math.abs(glowReach(s + 0.01) - glowReach(s))).toBeLessThan(0.02);
      }
    }
  });

  // The strongest glow there can be, whatever the state, breath or place on the screen.
  const brightest = shown(1);

  it('is never more than the color that is tested', () => {
    for (let s = 0; s <= 2; s += 0.05) {
      expect(glowAmount(s, 1)).toBeLessThanOrEqual(1);
      expect(glowAmount(s, -1)).toBeGreaterThanOrEqual(0);
    }
    expect(glowAmount(2, 1)).toBeCloseTo(1);
  });

  it('keeps text, button outlines and filled buttons at 4.5:1 at the brightest point', () => {
    for (const color of [c.text, c.textMuted, c.warning, c.danger, c.primary, c.borderStrong]) {
      expect(contrastRatio(color, brightest)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps disabled text at 3:1', () => {
    expect(contrastRatio(c.textDisabled, brightest)).toBeGreaterThanOrEqual(3);
  });

  it('is too gentle and too slow to be a flash', () => {
    // WCAG 2.3.1 counts a flash when relative luminance changes by 0.1 or more, and allows 3 a
    // second: https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
    expect(relativeLuminance(brightest) - relativeLuminance(c.bg)).toBeLessThan(0.1 / 3);
    expect(60 / ANVIL_LOOK_DEFAULT.pulseSpeed).toBeCloseTo(4, 0);
    expect(60 / WHITE_HOT_PULSE_SPEED).toBeCloseTo(2, 1);
    // Even if every flare and every pulse of the anvil counted as one.
    expect(1 / FLARE_GAP + WHITE_HOT_PULSE_SPEED / 60).toBeLessThan(2);
  });
});
