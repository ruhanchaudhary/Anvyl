import {
  formatStepperValue,
  HOLD_FASTEST_MS,
  HOLD_START_MS,
  holdRepeatDelay,
  parseStepperInput,
  stepperErrorMessage,
  stepValue,
  type StepperConfig,
} from './stepperValue';

const weightKg: StepperConfig = { step: 2.5, min: 0, max: 500 };
const reps: StepperConfig = { step: 1, min: 0, max: 100, integer: true };

describe('stepValue', () => {
  it('steps weight by 2.5 up and down', () => {
    expect(stepValue(80, 1, weightKg)).toBe(82.5);
    expect(stepValue(82.5, -1, weightKg)).toBe(80);
  });

  it('has no floating-point drift over many 2.5 steps', () => {
    let v: number | null = 0;
    for (let i = 0; i < 400; i++) v = stepValue(v, 1, { step: 2.5, min: 0, max: 2000 });
    expect(v).toBe(1000);
    for (let i = 0; i < 399; i++) v = stepValue(v, -1, { step: 2.5, min: 0, max: 2000 });
    expect(v).toBe(2.5);
  });

  it('has no drift with 0.1 steps either', () => {
    expect(stepValue(0.2, 1, { step: 0.1, min: 0, max: 10 })).toBe(0.3);
  });

  it('handles 1.25 kg steps (small plates)', () => {
    expect(stepValue(20, 1, { step: 1.25, min: 0, max: 500 })).toBe(21.25);
    expect(stepValue(21.25, 1, { step: 1.25, min: 0, max: 500 })).toBe(22.5);
  });

  it('snaps an off-grid value to the next grid point in that direction', () => {
    expect(stepValue(61.3, 1, weightKg)).toBe(62.5);
    expect(stepValue(61.3, -1, weightKg)).toBe(60);
  });

  it('stops at min and max', () => {
    expect(stepValue(0, -1, weightKg)).toBe(0);
    expect(stepValue(500, 1, weightKg)).toBe(500);
    expect(stepValue(499, 1, weightKg)).toBe(500);
    expect(stepValue(1, -1, weightKg)).toBe(0);
  });

  it('pulls an out-of-range value back inside the limits', () => {
    expect(stepValue(900, -1, weightKg)).toBe(500);
    expect(stepValue(-10, 1, weightKg)).toBe(0);
  });

  it('starts an empty value from min', () => {
    expect(stepValue(null, 1, weightKg)).toBe(2.5);
    expect(stepValue(null, -1, weightKg)).toBe(0);
    expect(stepValue(null, 1, { step: 1, min: 5, max: 10 })).toBe(6);
  });

  it('treats NaN like an empty value', () => {
    expect(stepValue(Number.NaN, 1, reps)).toBe(1);
  });

  it('steps reps in whole numbers', () => {
    expect(stepValue(8, 1, reps)).toBe(9);
    expect(stepValue(8, -1, reps)).toBe(7);
  });

  it('steps pounds by 5', () => {
    expect(stepValue(135, 1, { step: 5, min: 0, max: 1000 })).toBe(140);
  });

  it('does not loop forever or divide by zero with a zero step', () => {
    expect(stepValue(10, 1, { step: 0, min: 0, max: 100 })).toBe(10);
    expect(stepValue(null, 1, { step: 0, min: 0, max: 100 })).toBe(0);
  });
});

describe('parseStepperInput', () => {
  it('accepts whole and decimal numbers', () => {
    expect(parseStepperInput('80', weightKg)).toEqual({ ok: true, value: 80 });
    expect(parseStepperInput('82.5', weightKg)).toEqual({ ok: true, value: 82.5 });
    expect(parseStepperInput('.5', weightKg)).toEqual({ ok: true, value: 0.5 });
    expect(parseStepperInput('82.', weightKg)).toEqual({ ok: true, value: 82 });
  });

  it('accepts a comma as the decimal mark', () => {
    expect(parseStepperInput('62,5', weightKg)).toEqual({ ok: true, value: 62.5 });
  });

  it('ignores surrounding spaces', () => {
    expect(parseStepperInput('  60 ', weightKg)).toEqual({ ok: true, value: 60 });
  });

  it('treats blank input as no value', () => {
    expect(parseStepperInput('', weightKg)).toEqual({ ok: true, value: null });
    expect(parseStepperInput('   ', weightKg)).toEqual({ ok: true, value: null });
  });

  it('rejects text that is not a plain number', () => {
    for (const bad of ['abc', '1.2.3', '-5', '1e3', '5kg', '.', 'Infinity', '6 0']) {
      expect(parseStepperInput(bad, weightKg)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('rejects decimals for reps', () => {
    expect(parseStepperInput('8.5', reps)).toEqual({ ok: false, reason: 'not-whole' });
    expect(parseStepperInput('8', reps)).toEqual({ ok: true, value: 8 });
    expect(parseStepperInput('8.0', reps)).toEqual({ ok: true, value: 8 });
  });

  it('rejects values outside the limits', () => {
    expect(parseStepperInput('501', weightKg)).toEqual({ ok: false, reason: 'above-max' });
    expect(parseStepperInput('3', { step: 1, min: 5, max: 10 })).toEqual({
      ok: false,
      reason: 'below-min',
    });
  });

  it('accepts the limits themselves', () => {
    expect(parseStepperInput('0', weightKg)).toEqual({ ok: true, value: 0 });
    expect(parseStepperInput('500', weightKg)).toEqual({ ok: true, value: 500 });
  });

  it('keeps an off-step typed value as typed', () => {
    expect(parseStepperInput('61.3', weightKg)).toEqual({ ok: true, value: 61.3 });
  });
});

describe('formatStepperValue', () => {
  it('drops trailing zeros and keeps real decimals', () => {
    expect(formatStepperValue(60)).toBe('60');
    expect(formatStepperValue(62.5)).toBe('62.5');
    expect(formatStepperValue(0.1 + 0.2)).toBe('0.3');
  });

  it('shows nothing for no value', () => {
    expect(formatStepperValue(null)).toBe('');
    expect(formatStepperValue(Number.NaN)).toBe('');
  });
});

describe('stepperErrorMessage', () => {
  it('names the limit and unit', () => {
    expect(stepperErrorMessage('above-max', weightKg, 'kg')).toBe('Highest is 500 kg.');
    expect(stepperErrorMessage('below-min', { step: 1, min: 1, max: 9 }, 'reps')).toBe(
      'Lowest is 1 reps.',
    );
    expect(stepperErrorMessage('invalid', weightKg, 'kg')).toBe('Enter a number.');
    expect(stepperErrorMessage('not-whole', reps, 'reps')).toBe('Use a whole number.');
  });
});

describe('holdRepeatDelay', () => {
  it('waits before the first repeat, then speeds up to a floor', () => {
    expect(holdRepeatDelay(0)).toBe(HOLD_START_MS);
    const delays = Array.from({ length: 30 }, (_, i) => holdRepeatDelay(i + 1));
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]).toBeLessThanOrEqual(delays[i - 1] ?? Infinity);
    }
    expect(delays[0]).toBeLessThan(HOLD_START_MS);
    expect(delays[delays.length - 1]).toBe(HOLD_FASTEST_MS);
  });
});
