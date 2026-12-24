import { rirText, setText, weightStep } from './format';

describe('set text', () => {
  it('shows weight as entered, in its own unit', () => {
    expect(setText({ weight: 185, weightUnit: 'lb', reps: 8, rir: 2 })).toBe('185 lb × 8 · RIR 2');
    expect(setText({ weight: 22.7, weightUnit: 'kg', reps: 12, rir: 0 })).toBe(
      '22.7 kg × 12 · RIR 0',
    );
    expect(setText({ weight: null, weightUnit: null, reps: 10, rir: null })).toBe(
      'No weight × 10 · RIR blank',
    );
  });

  it('keeps blank, 0 and 5 or more apart', () => {
    expect([null, 0, 5].map((r) => rirText(r as null | 0 | 5))).toEqual([
      'RIR blank',
      'RIR 0',
      'RIR 5+',
    ]);
  });
});

describe('weightStep', () => {
  it("uses the exercise's increment only in its own unit", () => {
    const exercise = { loadIncrement: 10, loadIncrementUnit: 'lb' } as const;
    expect(weightStep(exercise, 'lb')).toBe(10);
    expect(weightStep(exercise, 'kg')).toBe(2.5);
    expect(weightStep({ loadIncrement: null, loadIncrementUnit: null }, 'lb')).toBe(5);
  });
});
