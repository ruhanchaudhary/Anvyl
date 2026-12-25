/**
 * The level-up burst: sparks and dust thrown off the anvil's face by a hammer strike. Pure
 * functions of the time since the strike, so one clock on the animation thread drives everything.
 * Distances are in the anvil mark's 48-unit grid, measured from the middle of its top face.
 */

/** After this long everything has faded and the anvil is still. */
export const BURST_SECONDS = 1;

const GRAVITY = 170;
/** How much of its speed a speck keeps after a second in the air. */
const DRAG = 1.1;

export type BurstPlan = {
  sparks: number;
  dust: number;
  /** How far the strike pushes the anvil down. */
  kick: number;
  /** How strongly it flares, 0 to 1. */
  flare: number;
  /** Speeds up the specks, so higher levels throw them further. */
  force: number;
};

/** By level, Warm to White-hot. */
const PLANS: readonly [BurstPlan, BurstPlan, BurstPlan, BurstPlan] = [
  { sparks: 16, dust: 5, kick: 0.8, flare: 0.7, force: 0.72 },
  { sparks: 28, dust: 8, kick: 1.05, flare: 0.8, force: 0.82 },
  { sparks: 44, dust: 11, kick: 1.3, flare: 0.9, force: 0.92 },
  { sparks: 72, dust: 16, kick: 1.7, flare: 1, force: 1.05 },
];
const LITE_SHARE = 0.4;

/** `level` is 1 (Warm) to 4 (White-hot). */
export function burstPlan(level: number, lite: boolean): BurstPlan {
  const plan = PLANS[Math.min(Math.max(Math.round(level), 1), PLANS.length) - 1] ?? PLANS[0];
  if (!lite) return plan;
  return {
    ...plan,
    sparks: Math.round(plan.sparks * LITE_SHARE),
    dust: Math.round(plan.dust * LITE_SHARE),
  };
}

export type Speck = {
  dust: boolean;
  /** Where on the face it starts. */
  x: number;
  vx: number;
  vy: number;
  /** Seconds until it has faded. */
  life: number;
  radius: number;
};

/** Repeatable random numbers from 0 to 1. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export function specks({ sparks, dust, force }: BurstPlan): Speck[] {
  const next = random(4801 + sparks);
  return Array.from({ length: sparks + dust }, (_, i) => {
    const isDust = i < dust;
    // Sideways more than up, like metal squeezed out from under a hammer.
    const angle = (next() * 2 - 1) * 1.25;
    // Mostly slow with a few fast ones, so they don't fly out as a ring.
    const speed = (isDust ? 14 + 22 * next() : 22 + 62 * next() ** 1.4) * force;
    return {
      dust: isDust,
      x: (next() * 2 - 1) * (isDust ? 14 : 5),
      vx: Math.sin(angle) * speed * 1.15,
      vy: -Math.cos(angle) * speed,
      life: isDust ? 0.6 + 0.35 * next() : 0.4 + 0.55 * next(),
      radius: isDust ? 0.24 + 0.3 * next() : 0.13 + 0.17 * next(),
    };
  });
}

export type SpeckNow = {
  x: number;
  y: number;
  /** Where it was a moment ago, for a short streak. */
  tailX: number;
  tailY: number;
  /** 1 when struck, 0 once faded. */
  heat: number;
};

/** Where a speck is `seconds` after the strike, or null once it has faded. */
export function speckAt(speck: Speck, seconds: number): SpeckNow | null {
  'worklet';
  if (seconds < 0 || seconds >= speck.life) return null;
  const before = Math.max(seconds - (speck.dust ? 0 : 0.018), 0);
  const now = (1 - Math.exp(-DRAG * seconds)) / DRAG;
  const then = (1 - Math.exp(-DRAG * before)) / DRAG;
  return {
    x: speck.x + speck.vx * now,
    y: speck.vy * now + (GRAVITY / 2) * seconds * seconds,
    tailX: speck.x + speck.vx * then,
    tailY: speck.vy * then + (GRAVITY / 2) * before * before,
    heat: 1 - seconds / speck.life,
  };
}

const KICK_DOWN = 0.045;

/** The anvil's jolt, as a share of `kick`: down fast, back up, one small rebound. */
export function kickAt(seconds: number): number {
  'worklet';
  if (seconds <= 0 || seconds >= BURST_SECONDS) return 0;
  if (seconds < KICK_DOWN) return Math.sin((seconds / KICK_DOWN) * (Math.PI / 2));
  const after = seconds - KICK_DOWN;
  return Math.exp(-after / 0.085) * Math.cos(after * 20);
}
