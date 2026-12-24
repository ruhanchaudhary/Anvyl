import { bestSide } from './bestSide';

it.each(['male', 'female'] as const)('opens the %s body on the side worth seeing', (sex) => {
  expect(bestSide(sex, { chest: 'primary', triceps: 1 })).toBe('front');
  expect(bestSide(sex, { lats: 'primary', upper_back: 'primary', biceps: 1 })).toBe('back');
  expect(bestSide(sex, { hamstrings: 'primary', quads: 1 })).toBe('back');
});

it('opens on the front with no primary muscles', () => {
  expect(bestSide('male', {})).toBe('front');
  expect(bestSide('male', { lats: 1 })).toBe('front');
});
