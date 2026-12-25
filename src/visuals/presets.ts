/** What the lab's sliders control. Every value is 0 to 1 except `pulseSpeed`. */
export type Look = {
  /** Pulses per minute. */
  pulseSpeed: number;
  /** How far light spills past the edges. */
  glowSize: number;
  /** Rainbow mist at the top level. Only the anvil has it. */
  mist: number;
};

export const LOOK_RANGES: Record<keyof Look, { min: number; max: number; step: number }> = {
  pulseSpeed: { min: 6, max: 60, step: 1 },
  glowSize: { min: 0, max: 1, step: 0.05 },
  mist: { min: 0, max: 1, step: 0.05 },
};

/**
 * Named looks. The two defaults were approved by Ruhan on 2026-12-24, so ask before changing them.
 * To keep another one from the lab: type a name, press "Save values", copy the line it prints in
 * the terminal running `npx expo start`, and paste it here.
 */
export const BODY_LOOK_DEFAULT: Look = { pulseSpeed: 20, glowSize: 0.45, mist: 0 };
export const ANVIL_LOOK_DEFAULT: Look = { pulseSpeed: 16, glowSize: 0.5, mist: 0.5 };

/** Pulses per minute at White-hot, in time with the workout's glow. Asked for by Ruhan in 6.1. */
export const WHITE_HOT_PULSE_SPEED = 30;

/** The anvil mark's 48-unit grid takes this share of its canvas, leaving room for the light. */
export const ANVIL_MARK_SHARE = 0.7;

/** Turns a name typed in the lab into a constant name, such as `BODY_LOOK_SLOW_BURN`. */
export function constantName(visual: 'body' | 'anvil', name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '_')
    .toUpperCase();
  return `${visual.toUpperCase()}_LOOK_${words || 'FAVORITE'}`;
}

/** The line of code to paste into this file. */
export function formatPreset(visual: 'body' | 'anvil', name: string, look: Look): string {
  const n = (x: number) => String(Math.round(x * 100) / 100);
  return `export const ${constantName(visual, name)}: Look = { pulseSpeed: ${n(look.pulseSpeed)}, glowSize: ${n(look.glowSize)}, mist: ${n(look.mist)} };`;
}
