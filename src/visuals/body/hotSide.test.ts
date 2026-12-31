import { MUSCLE_KEYS, type MuscleKey } from '../../db/types';
import { getFigure, type BodySex, type BodySide } from './artwork';
import { hotSide, SEEN_FROM_BEHIND, sideShowing } from './hotSide';

const areaOn = (sex: BodySex, side: BodySide, muscle: MuscleKey) =>
  getFigure(sex, side)
    .shapes.filter((s) => s.muscle === muscle)
    .reduce((sum, { bounds: b }) => sum + (b.right - b.left) * (b.bottom - b.top), 0);

it.each(['male', 'female'] as const)('matches the %s artwork', (sex) => {
  for (const muscle of MUSCLE_KEYS) {
    const [front, back] = [areaOn(sex, 'front', muscle), areaOn(sex, 'back', muscle)];
    const seen = back / (front + back);
    expect(Math.abs(seen - SEEN_FROM_BEHIND[muscle])).toBeLessThan(0.03);
    // Exactly 0 and 1 mean it can't be seen from the other side at all.
    expect([seen === 0, seen === 1]).toEqual([
      SEEN_FROM_BEHIND[muscle] === 0,
      SEEN_FROM_BEHIND[muscle] === 1,
    ]);
  }
});

it('opens on the side with more work, or the front', () => {
  expect(hotSide({ chest: 6, triceps: 3, front_delts: 3 })).toBe('front');
  expect(hotSide({ lats: 6, upper_back: 5, biceps: 3 })).toBe('back');
  expect(hotSide({ hamstrings: 4, glutes: 4, quads: 3 })).toBe('back');
  expect(hotSide({ chest: 2, lats: 2 })).toBe('front');
  expect(hotSide({})).toBe('front');
});

it('turns only for a muscle that is out of sight', () => {
  expect(sideShowing('front', 'chest')).toBe('front');
  expect(sideShowing('back', 'chest')).toBe('front');
  expect(sideShowing('front', 'glutes')).toBe('back');
  expect(sideShowing('back', 'side_delts')).toBe('back');
  expect(sideShowing('front', 'side_delts')).toBe('front');
});
