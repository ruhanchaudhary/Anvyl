import { HEAT_LEVELS } from './workoutHeat';

/**
 * When a logged set earns the hammer strike. Product rules, not science: once per level per
 * workout, and only for logging a set.
 */

/** 0 for Cold up to 4 for White-hot. */
export const LEVEL_INDEX = { cold: 0, warm: 1, hot: 2, blazing: 3, whiteHot: 4 } as const;

export function levelIndex(heat: number): number {
  let index = 0;
  HEAT_LEVELS.forEach((level, i) => {
    if (heat >= level.from) index = i;
  });
  return index;
}

/** The highest level a workout has been at, however it got there. */
export type Reached = { workoutId: string; level: number };

/**
 * Remembers the level a workout is at now: after opening it, an edit, an undo, or time passing.
 * None of those bursts, and a level seen this way never bursts later.
 */
export function seeHeat(reached: Reached | null, workoutId: string, heat: number): Reached {
  const before = reached?.workoutId === workoutId ? reached.level : 0;
  return { workoutId, level: Math.max(before, levelIndex(heat)) };
}

/**
 * A set was logged. `before` and `after` are the heat without and with it at the same moment, so
 * heat from time alone is never credited to the set. `burst` is the level to celebrate, or null.
 * A set that jumps two levels gives one burst, for the higher.
 */
export function logHeat(
  reached: Reached | null,
  workoutId: string,
  before: number,
  after: number,
): { reached: Reached; burst: number | null } {
  const seen = seeHeat(reached, workoutId, before);
  const next = seeHeat(seen, workoutId, after);
  return { reached: next, burst: next.level > seen.level ? next.level : null };
}
