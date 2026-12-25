/**
 * Heat, pulse and turning math shared by the visuals. Pure functions of their inputs, with no
 * clock. `'worklet'` lets the animation thread call them too.
 */

export type Rgb = readonly [number, number, number];

/** `#RRGGBB` to numbers from 0 to 1. */
export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`Expected #RRGGBB, got ${hex}`);
  const channel = (i: number) => parseInt(m[i] ?? '0', 16) / 255;
  return [channel(1), channel(2), channel(3)];
}

export function clamp01(x: number): number {
  'worklet';
  // Also turns NaN into 0, so bad input shows as cold instead of breaking the drawing.
  return x > 0 ? Math.min(x, 1) : 0;
}

export function smoothstep(from: number, to: number, x: number): number {
  'worklet';
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** The color at a heat from 0 to 1, blending evenly between the stops. */
export function heatColor(stops: readonly Rgb[], heat: number): Rgb {
  'worklet';
  const at = clamp01(heat) * (stops.length - 1);
  const i = Math.min(Math.floor(at), stops.length - 2);
  const a = stops[i] ?? [0, 0, 0];
  const b = stops[i + 1] ?? a;
  const t = at - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Moves a value toward its target, equally fast at any frame rate. Lands exactly on it. */
export function approach(value: number, target: number, seconds: number, tau: number): number {
  'worklet';
  const next = target + (value - target) * Math.exp(-seconds / tau);
  return Math.abs(next - target) < 0.002 ? target : next;
}

/** Where the mist starts. A flare never pushes the anvil past it, so only real heat makes mist. */
export const MIST_FROM = 0.86;
/** The most heat a flare can add for a moment. */
const FLARE_HEAT = 0.34;

/** The heat to draw while a flare (0 to 1) burns on top of the workout's own heat. */
export function flaredHeat(heat: number, flare: number): number {
  'worklet';
  return Math.max(heat, Math.min(heat + flare * FLARE_HEAT, MIST_FROM));
}

/**
 * The least time between two flares, in seconds. However fast sets are logged, the light can't
 * flash often enough to be a risk (the limit is 3 flashes a second).
 */
export const FLARE_GAP = 0.7;

/** How strongly a muscle pulses: only the hottest do, easing in above 0.7. */
export function pulseShare(heat: number): number {
  'worklet';
  return smoothstep(0.7, 1, heat);
}

/** How wide the figure still looks when seen exactly from the side. */
const SIDE_WIDTH = 0.16;

export type TurnView = {
  back: boolean;
  width: number;
  shade: number;
  /** Which way the shown side has turned, -1 to 1. 0 faces straight ahead. */
  turned: number;
};

/** How the figure looks partway through a turn. 0 is the front, 1 the back, 2 the front again. */
export function turnView(turn: number): TurnView {
  'worklet';
  const cos = Math.cos(turn * Math.PI);
  const face = Math.abs(cos);
  // A body has depth, so side-on it is narrow but never disappears.
  const width = Math.sqrt(face * face + (1 - face * face) * SIDE_WIDTH * SIDE_WIDTH);
  const turned = Math.sin(turn * Math.PI) * (cos < 0 ? -1 : 1);
  return { back: cos < 0, width, shade: 1 - face, turned };
}

/** With reduce motion on: how visible the back is while one side fades into the other. */
export function fadeToBack(turn: number): number {
  'worklet';
  const t = Math.abs(turn) % 2;
  return t <= 1 ? t : 2 - t;
}

export function isBack(turn: number): boolean {
  'worklet';
  return Math.abs(Math.round(turn)) % 2 === 1;
}

/**
 * Where a turn settles after the finger lifts: the nearest side, or the next one if it was
 * flicked. `velocity` is in half turns per second.
 */
export function settleTurn(turn: number, velocity: number, start: number): number {
  'worklet';
  const target = Math.round(turn + velocity * 0.28);
  // One swipe never turns the figure past the next side.
  return Math.min(Math.round(start) + 1, Math.max(Math.round(start) - 1, target));
}
