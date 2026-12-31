import type { MuscleKey } from '../../db/types';
import { getFigure, type BodySex, type BodySide } from './artwork';

function areaOn(sex: BodySex, side: BodySide, muscle: MuscleKey): number {
  return getFigure(sex, side).shapes.reduce(
    (sum, { muscle: m, bounds }) =>
      m === muscle ? sum + (bounds.right - bounds.left) * (bounds.bottom - bounds.top) : sum,
    0,
  );
}

/**
 * The side with more of the work. A muscle seen from both sides, such as the triceps, counts for each
 * by how much of it shows there. The front if equal.
 */
export function hotSide(
  sex: BodySex,
  sets: Readonly<Partial<Record<MuscleKey, number>>>,
): BodySide {
  let lean = 0;
  for (const [key, n] of Object.entries(sets)) {
    const muscle = key as MuscleKey;
    const [front, back] = [areaOn(sex, 'front', muscle), areaOn(sex, 'back', muscle)];
    if (front + back > 0) lean += (n * (back - front)) / (front + back);
  }
  return lean > 0 ? 'back' : 'front';
}

/** The side to turn to so this muscle can be seen: `current` if it already can. */
export function sideShowing(sex: BodySex, current: BodySide, muscle: MuscleKey): BodySide {
  const other = current === 'front' ? 'back' : 'front';
  const hidden = areaOn(sex, current, muscle) === 0 && areaOn(sex, other, muscle) > 0;
  return hidden ? other : current;
}
