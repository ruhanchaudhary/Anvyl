import { rirText, setText, timeText, weightLabel, weightStep } from './format';

const total = { loadType: 'external', weightEntry: 'total' } as const;
const perHand = { loadType: 'external', weightEntry: 'per_hand' } as const;
const bodyweight = { loadType: 'bodyweight', weightEntry: 'total' } as const;
const assisted = { loadType: 'assisted', weightEntry: 'total' } as const;
const set = { weight: 50, weightUnit: 'lb', reps: 8, rir: 2, setType: 'working' } as const;

describe('set text', () => {
  it('says what the weight means, as entered and in its own unit', () => {
    expect(setText(set, total)).toBe('50 lb × 8 · RIR 2');
    expect(setText({ ...set, weight: 22.7, weightUnit: 'kg' }, total)).toBe('22.7 kg × 8 · RIR 2');
    expect(setText(set, perHand)).toBe('50 lb per hand × 8 · RIR 2');
    expect(setText(set, bodyweight)).toBe('+50 lb × 8 · RIR 2');
    expect(setText(set, assisted)).toBe('50 lb assistance × 8 · RIR 2');
    expect(setText({ ...set, weight: null, weightUnit: null }, bodyweight)).toBe(
      'Bodyweight × 8 · RIR 2',
    );
  });

  it('marks warmups', () => {
    expect(setText({ ...set, rir: null, setType: 'warmup' }, total)).toBe(
      '50 lb × 8 · RIR blank · Warmup',
    );
  });

  it('keeps blank, 0 and 5 or more apart', () => {
    expect([rirText(null), rirText(0), rirText(5)]).toEqual(['RIR blank', 'RIR 0', 'RIR 5+']);
  });
});

it('labels every way of entering weight differently', () => {
  const labels = [total, perHand, bodyweight, assisted].map(weightLabel);
  expect(new Set(labels).size).toBe(4);
  expect(labels[1]).toMatch(/per hand/);
});

describe('weightStep', () => {
  it("uses the exercise's increment only in its own unit", () => {
    const exercise = { loadIncrement: 10, loadIncrementUnit: 'lb' } as const;
    expect(weightStep(exercise, 'lb')).toBe(10);
    expect(weightStep(exercise, 'kg')).toBe(2.5);
    expect(weightStep({ loadIncrement: null, loadIncrementUnit: null }, 'lb')).toBe(5);
  });
});

it('adds the weekday only to a time on another day', () => {
  const now = new Date(2026, 11, 24, 9, 0);
  const today = timeText(new Date(2026, 11, 24, 7, 5), now);
  const yesterday = timeText(new Date(2026, 11, 23, 7, 5), now);
  expect(today).toMatch(/7:05|07:05/);
  expect(yesterday.length).toBeGreaterThan(today.length);
});
