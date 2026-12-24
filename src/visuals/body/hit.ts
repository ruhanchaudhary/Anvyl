import type { MuscleKey } from '../../db/types';
import type { BodyFigure, BodyShape } from './artwork';
import { signedDistance, type Point } from './geometry';

/** A shape narrower than this is hard to hit with a finger, so it gets a wider tap area. */
const EASY_SIZE = 44;
/** How far past its edge the smallest shape can still be tapped, over a bigger neighbor. */
const MAX_REACH = 10;
/** A tap that misses every muscle still picks the nearest one within this distance. */
const NEAR_MISS = 20;

/**
 * The muscle a tap means, or null. `point` is in the artwork's units and `unitsPerPx` says how
 * many of those one screen pixel covers; the distances above are screen pixels, so tapping feels
 * the same at any size.
 *
 * A tap inside a small muscle always picks it. Near the edge of a small muscle, the small one
 * wins over the big one next to it.
 */
export function muscleAt(figure: BodyFigure, point: Point, unitsPerPx: number): MuscleKey | null {
  let best: MuscleKey | null = null;
  let bestScore = Infinity;
  let onUntracked = false;
  for (const shape of figure.shapes) {
    const distance = signedDistance(shape.polygons, point) / unitsPerPx;
    if (shape.muscle === null) {
      if (distance < 0) onUntracked = true;
      continue;
    }
    const reach = extraReach(shape, unitsPerPx);
    if (distance < 0 && reach > 0) return shape.muscle;
    // Being well inside a big muscle isn't better than being just inside it.
    const score = Math.max(distance, 0) - reach;
    if (distance <= NEAR_MISS && score < bestScore) {
      best = shape.muscle;
      bestScore = score;
    }
  }
  // On a part we don't track, only a small muscle's wider area counts, not a near miss.
  return onUntracked && bestScore > 0 ? null : best;
}

function extraReach(shape: BodyShape, unitsPerPx: number): number {
  const { left, right, top, bottom } = shape.bounds;
  const size = Math.min(right - left, bottom - top) / unitsPerPx;
  return Math.min(MAX_REACH, Math.max(0, (EASY_SIZE - size) / 2));
}
