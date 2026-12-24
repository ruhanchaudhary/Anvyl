import type { MuscleKey } from '../../db/types';
import type { MuscleLevel } from '../../library/labels';
import { getFigure, type BodySex, type BodySide } from './artwork';

/** The side that shows more of an exercise's primary muscles, so a row opens on the back. */
export function bestSide(
  sex: BodySex,
  levels: Readonly<Partial<Record<MuscleKey, MuscleLevel>>>,
): BodySide {
  const shown = (side: BodySide) =>
    getFigure(sex, side).shapes.reduce((sum, { muscle, bounds }) => {
      if (muscle === null || levels[muscle] !== 'primary') return sum;
      return sum + (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
    }, 0);
  return shown('back') > shown('front') ? 'back' : 'front';
}
