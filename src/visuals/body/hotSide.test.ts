import { hotSide, sideShowing } from './hotSide';

describe.each(['male', 'female'] as const)('the %s body', (sex) => {
  it('opens on the side with more work', () => {
    expect(hotSide(sex, { chest: 6, triceps: 3, front_delts: 3 })).toBe('front');
    expect(hotSide(sex, { lats: 6, upper_back: 5, biceps: 3 })).toBe('back');
    expect(hotSide(sex, { hamstrings: 4, glutes: 4, quads: 3 })).toBe('back');
  });

  it('opens on the front with no work', () => {
    expect(hotSide(sex, {})).toBe('front');
  });

  it('turns only for a muscle that is out of sight', () => {
    expect(sideShowing(sex, 'front', 'chest')).toBe('front');
    expect(sideShowing(sex, 'back', 'chest')).toBe('front');
    expect(sideShowing(sex, 'front', 'glutes')).toBe('back');
  });
});
