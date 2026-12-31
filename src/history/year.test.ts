import { weekIndex } from '../science/week';
import { MONTH_GAP, yearMonths, yearOf, yearSizes, yearWeeks } from './year';

const hot = { heat: { level: 3, name: 'Blazing' }, workouts: 1 };

it('has every day once, in its week and weekday', () => {
  const months = yearMonths(2026, { '2026-12-25': hot, '2025-12-31': hot, '2027-01-01': hot });
  expect(months).toHaveLength(12);
  expect(months.flatMap((m) => m.days)).toHaveLength(365);
  // Friday of the fourth full week; December 2026 starts on a Tuesday.
  expect(months[11]?.days[0]).toEqual({ date: '2026-12-01', row: 0, column: 1, level: null });
  expect(months[11]?.days[24]).toEqual({ date: '2026-12-25', row: 3, column: 4, level: 3 });
  // Workouts of the years around it don't count.
  expect(months.map((m) => m.trained)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
});

it('knows leap years, and never needs a seventh row', () => {
  for (let year = 2024; year < 2052; year += 1) {
    const days = yearMonths(year, {}).flatMap((m) => m.days);
    expect(days).toHaveLength(year % 4 === 0 ? 366 : 365);
    expect(Math.max(...days.map((d) => d.row))).toBeLessThan(6);
  }
});

it('covers the weeks at both ends of the year', () => {
  expect(yearWeeks(2026)).toEqual({ from: weekIndex('2026-01-01'), to: weekIndex('2026-12-31') });
  expect([yearOf('2026-01-01'), yearOf('2026-12-31')]).toEqual([2026, 2026]);
});

it.each([
  [328, 440, 20],
  [358, 640, 20],
  [328, 400, 28],
  [700, 360, 20],
])('fits twelve months in %i by %i', (width, height, label) => {
  const s = yearSizes(width, height, label);
  expect(s.columns * s.rows).toBe(12);
  expect(s.cell * 7).toBeLessThanOrEqual(s.width);
  expect(s.width * s.columns + MONTH_GAP * (s.columns - 1)).toBeLessThanOrEqual(width + 0.01);
  expect((s.cell * 6 + label) * s.rows).toBeLessThanOrEqual(height + 0.01);
  // Each month is a button.
  expect(Math.min(s.width, s.height)).toBeGreaterThanOrEqual(44);
});
