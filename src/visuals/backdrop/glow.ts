import { LEVEL_INDEX } from '../../science/levelUp';

/** The ember glow behind a hot workout. Pure, so its brightness and pace can be tested. */

/** How long the glow takes to move between states, in milliseconds. */
export const GLOW_FADE_MS = 3000;

/** The share of the ember color at rest, and how far each breath moves it, by state. */
const REST = { blazing: 0.4, whiteHot: 0.74 };
const BREATH = { blazing: 0.17, whiteHot: 0.26 };
/** How much of the glow reaches the bottom of the screen. White-hot fills it more deeply. */
const REACH = { blazing: 0.5, whiteHot: 0.82 };

/** 0 for no glow, 1 at Blazing, 2 at White-hot. The state fades between them. */
export function glowState(level: number): number {
  if (level >= LEVEL_INDEX.whiteHot) return 2;
  return level >= LEVEL_INDEX.blazing ? 1 : 0;
}

function between(state: number, blazing: number, whiteHot: number): number {
  'worklet';
  if (state <= 0) return 0;
  if (state <= 1) return blazing * state;
  return blazing + (whiteHot - blazing) * Math.min(state - 1, 1);
}

/**
 * How much of the ember color shows right now, 0 to 1. `breath` is the anvil's pulse, -1 to 1:
 * already 0 when calm or with reduce motion, which leaves a steady tint.
 */
export function glowAmount(state: number, breath: number): number {
  'worklet';
  const { blazing, whiteHot } = REST;
  return (
    between(state, blazing, whiteHot) + between(state, BREATH.blazing, BREATH.whiteHot) * breath
  );
}

export function glowReach(state: number): number {
  'worklet';
  return state <= 1
    ? REACH.blazing
    : REACH.blazing + (REACH.whiteHot - REACH.blazing) * Math.min(state - 1, 1);
}
