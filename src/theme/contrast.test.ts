import { darkColors } from './colors';
import { contrastRatio, relativeLuminance } from './contrast';

describe('contrastRatio', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    // WCAG's often-quoted example: #767676 on white is just over 4.5:1.
    expect(contrastRatio('#767676', '#FFFFFF')).toBeGreaterThan(4.5);
  });

  it('does not depend on argument order', () => {
    expect(contrastRatio('#123456', '#ABCDEF')).toBe(contrastRatio('#ABCDEF', '#123456'));
  });

  it('rejects colors that are not #RRGGBB', () => {
    expect(() => relativeLuminance('red')).toThrow();
    expect(() => relativeLuminance('#FFF')).toThrow();
  });
});

describe('dark color tokens', () => {
  const c = darkColors;
  const surfaces = { bg: c.bg, surface: c.surface, surfaceRaised: c.surfaceRaised };

  it.each(Object.entries(surfaces))('normal text is at least 4.5:1 on %s', (_name, surface) => {
    for (const text of [c.text, c.textMuted, c.warning, c.danger]) {
      expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text on the primary button is at least 4.5:1, pressed too', () => {
    expect(contrastRatio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.onPrimary, c.primaryPressed)).toBeGreaterThanOrEqual(4.5);
  });

  it('text stays at least 4.5:1 on a pressed control', () => {
    expect(contrastRatio(c.text, c.surfacePressed)).toBeGreaterThanOrEqual(4.5);
  });

  it('disabled text is still at least 3:1 on surfaces', () => {
    for (const surface of Object.values(surfaces)) {
      expect(contrastRatio(c.textDisabled, surface)).toBeGreaterThanOrEqual(3);
    }
  });

  it('every heat stop is at least 3:1 against surfaces, as a graphic', () => {
    for (const stop of c.heat) {
      for (const surface of Object.values(surfaces)) {
        expect(contrastRatio(stop, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('every muscle level color is at least 3:1 on surfaces and pressed controls', () => {
    for (const color of Object.values(c.muscleLevel)) {
      for (const surface of [...Object.values(surfaces), c.surfacePressed]) {
        expect(contrastRatio(color, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('the split highlight is at least 3:1 on surfaces and pressed controls, and its own color', () => {
    for (const surface of [...Object.values(surfaces), c.surfacePressed]) {
      expect(contrastRatio(c.highlight, surface)).toBeGreaterThanOrEqual(3);
    }
    expect([...c.heat, c.danger, c.warning, c.steel.firstGlow]).not.toContain(c.highlight);
  });

  it('heat runs from dull to bright', () => {
    const lum = c.heat.map(relativeLuminance);
    for (let i = 1; i < lum.length; i++) {
      expect(lum[i]).toBeGreaterThan(lum[i - 1] ?? 0);
    }
  });

  it('a cold muscle has an outline of at least 3:1 on the background', () => {
    expect(contrastRatio(c.steel.outline, c.bg)).toBeGreaterThanOrEqual(3);
  });

  it('secondary button and chip outlines are at least 3:1 on the background', () => {
    expect(contrastRatio(c.borderStrong, c.bg)).toBeGreaterThanOrEqual(3);
  });
});
