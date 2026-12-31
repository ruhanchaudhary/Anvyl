import type { ColorScheme } from '../theme';
import { hexToRgb } from '../visuals/heat';

/**
 * A piece of metal at rest. Heat starts in the face, where the hammer lands, and the parts below are
 * cooler, as on the live anvil. `glow` is how much light it gives off, 0 to 1.
 */
export type Metal = { edge: string; face: string; side: string; base: string; glow: number };

function mix(from: string, to: string, share: number): string {
  const [a, b] = [hexToRgb(from), hexToRgb(to)];
  const channel = (i: 0 | 1 | 2) =>
    Math.round((a[i] + (b[i] - a[i]) * share) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/** The heat stop of each level from Warm up. Neighbors are far enough apart to tell at a glance. */
const STOPS = [0, 2, 3, 4] as const;

const GLOW = [0, 0, 0.16, 0.3, 0.42] as const;

/** The metal of a heat level, 0 (Cold, steel) to 4 (White-hot). Always name the level beside it. */
export function metalOf(colors: ColorScheme, level: number): Metal {
  const { steel, heat, text } = colors;
  const stop = STOPS[level - 1];
  if (stop === undefined) {
    return {
      edge: steel.anvilLight,
      face: mix(steel.anvilFace, steel.anvilLight, 0.35),
      side: steel.anvilFace,
      base: mix(steel.anvilFace, steel.anvilDark, 0.35),
      glow: 0,
    };
  }
  const face = heat[stop];
  const below = (by: number) => heat[stop - by] ?? mix(heat[0], steel.firstGlow, 0.25 * by);
  return {
    edge: mix(face, text, 0.45),
    face,
    side: below(1),
    base: below(2),
    glow: GLOW[level] ?? 0,
  };
}
