import type { MuscleKey } from '../../db/types';
import type { BodySide } from './artwork';

/**
 * How much of each muscle is seen from behind, 0 to 1; the rest is seen from the front. Written down
 * because reading it from the artwork takes too long while a page opens. A test checks it against
 * both figures.
 */
export const SEEN_FROM_BEHIND: Readonly<Record<MuscleKey, number>> = {
  chest: 0,
  front_delts: 0,
  side_delts: 0.48,
  rear_delts: 1,
  lats: 1,
  upper_back: 1,
  traps: 0.85,
  biceps: 0,
  triceps: 1,
  forearms: 0.49,
  abs: 0,
  obliques: 0.35,
  lower_back: 1,
  glutes: 1,
  quads: 0,
  hamstrings: 1,
  calves: 0.8,
  adductors: 0.77,
};

/** The side with more of the work, or the front if equal. */
export function hotSide(sets: Readonly<Partial<Record<MuscleKey, number>>>): BodySide {
  let lean = 0;
  for (const [key, n] of Object.entries(sets)) {
    lean += n * (SEEN_FROM_BEHIND[key as MuscleKey] * 2 - 1);
  }
  return lean > 0 ? 'back' : 'front';
}

/** The side to turn to so this muscle can be seen: `current` if it already can. */
export function sideShowing(current: BodySide, muscle: MuscleKey): BodySide {
  const behind = SEEN_FROM_BEHIND[muscle];
  if (current === 'front') return behind === 1 ? 'back' : 'front';
  return behind === 0 ? 'front' : 'back';
}
