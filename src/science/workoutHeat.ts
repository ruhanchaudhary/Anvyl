import type { LiveSet } from '../db/live';
import type { Rir } from '../db/types';

/**
 * How hot the anvil burns during a workout, from 0 to 1.
 *
 * Every number here is a product choice, picked so the anvil feels rewarding. None of it is
 * science: heat says nothing about how good a workout was, and must never be shown as if it did.
 */

/**
 * Heat from the first working set of an exercise (see `PLACE_SHARE`). Closer to failure is hotter. 5 means "5 or more".
 * Set so that about 11 sets at RIR 0 to 1 (say 8 or 9 exercises with 1 or 2 sets each) reach
 * White-hot within an hour, as Ruhan asked on 2026-12-24.
 */
export const HEAT_PER_WORKING_SET: Readonly<Record<Rir, number>> = {
  0: 0.076,
  1: 0.07,
  2: 0.05,
  3: 0.034,
  4: 0.014,
  5: 0.008,
};
/** A blank RIR is unknown, not 0, so it adds little. */
export const HEAT_PER_BLANK_RIR_SET = 0.008;
export const HEAT_PER_WARMUP = 0.004;
/**
 * The most that light sets (warmups, blank RIR, and RIR 4 or more) can add together. However many
 * there are, an easy workout can't reach the top level.
 */
export const LIGHT_SETS_HEAT_MAX = 0.3;

/**
 * How much of its heat and flare a set keeps, by its place within its exercise: 1st, 2nd, 3rd, 4th.
 * Later ones add none, so moving on to another exercise heats the anvil more. A product choice like
 * the rest: never tell the user that later sets are wasted.
 */
export const PLACE_SHARE = [1, 0.9, 0.65, 0.2] as const;
/** `place` counts from 1. */
export const placeShare = (place: number): number => PLACE_SHARE[place - 1] ?? 0;

/** Time adds heat evenly up to this many minutes, and none after. */
export const TIME_HEAT_MINUTES = 60;
/** The most time can add. Below where the third level starts, so time alone stops at the second. */
export const TIME_HEAT_MAX = 0.15;

/** The levels, coolest first. `from` is the lowest heat of each. */
export const HEAT_LEVELS = [
  { name: 'Cold', from: 0 },
  { name: 'Warm', from: 0.08 },
  { name: 'Hot', from: 0.35 },
  { name: 'Blazing', from: 0.6 },
  { name: 'White-hot', from: 0.92 },
] as const;
export type HeatLevel = (typeof HEAT_LEVELS)[number];

/** How strongly the anvil flares when a set is logged, 0 to 1. Stronger at low RIR. */
export const FLARE_PER_WORKING_SET: Readonly<Record<Rir, number>> = {
  0: 1,
  1: 0.88,
  2: 0.74,
  3: 0.6,
  4: 0.45,
  5: 0.35,
};
export const FLARE_BLANK_RIR = 0.35;
export const FLARE_WARMUP = 0.25;

export type HeatSet = Pick<LiveSet, 'exerciseId' | 'setType' | 'rir' | 'completedAt'>;
export type HeatInput = {
  startedAt: Date;
  now: Date;
  /** Every set of the workout, done or not. */
  sets: readonly HeatSet[];
};

/**
 * Each done set with its place within its exercise, in the order they were done. Coming back to an
 * exercise continues its count, also if it is in the workout twice. Warmups take no place (null).
 */
function withPlaces(sets: readonly HeatSet[]): { set: HeatSet; place: number | null }[] {
  const counts = new Map<string, number>();
  return sets
    .flatMap((set) => (set.completedAt === null ? [] : [{ set, at: set.completedAt }]))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .map(({ set }) => {
      if (set.setType === 'warmup') return { set, place: null };
      const place = (counts.get(set.exerciseId) ?? 0) + 1;
      counts.set(set.exerciseId, place);
      return { set, place };
    });
}

/** The place the next working or drop set of an exercise would take, counting from 1. */
export function nextPlace(sets: readonly HeatSet[], exerciseId: string): number {
  const taken = withPlaces(sets).filter((s) => s.place !== null && s.set.exerciseId === exerciseId);
  return taken.length + 1;
}

/**
 * Drop sets are treated like working sets here. That is only about the glow: whether they count in
 * the training math is still open (A7 in PROJECT.md).
 */
export function workoutHeat({ startedAt, now, sets }: HeatInput): number {
  let hard = 0;
  let light = 0;
  for (const { set, place } of withPlaces(sets)) {
    if (place === null) {
      light += HEAT_PER_WARMUP;
      continue;
    }
    const share = placeShare(place);
    if (set.rir === null) light += HEAT_PER_BLANK_RIR_SET * share;
    else if (set.rir >= 4) light += HEAT_PER_WORKING_SET[set.rir] * share;
    else hard += HEAT_PER_WORKING_SET[set.rir] * share;
  }
  const minutes = (now.getTime() - startedAt.getTime()) / 60_000;
  // A clock set back gives a negative time, which counts as none.
  const time = Math.min(Math.max(minutes / TIME_HEAT_MINUTES, 0), 1) * TIME_HEAT_MAX;
  return Math.min(hard + Math.min(light, LIGHT_SETS_HEAT_MAX) + time, 1);
}

/** The heat a finished workout ended on. Worked out each time, and never stored. */
export function finalHeat(
  workout: { startedAt: string; endedAt: string },
  sets: readonly HeatSet[],
): number {
  const [startedAt, now] = [new Date(workout.startedAt), new Date(workout.endedAt)];
  return workoutHeat({ startedAt, now, sets });
}

export function heatLevel(heat: number): HeatLevel {
  let level: HeatLevel = HEAT_LEVELS[0];
  for (const candidate of HEAT_LEVELS) if (heat >= candidate.from) level = candidate;
  return level;
}

/** `place` is from `nextPlace`. 0 means no flare at all. */
export function setFlare(set: Pick<HeatSet, 'setType' | 'rir'>, place: number): number {
  if (set.setType === 'warmup') return FLARE_WARMUP;
  const flare = set.rir === null ? FLARE_BLANK_RIR : FLARE_PER_WORKING_SET[set.rir];
  return flare * placeShare(place);
}
