import { dayTitle, nextDayIndex, planOrder } from './plan';

const train = (id: string) => ({ id, kind: 'custom' as const });
const rest = (id: string) => ({ id, kind: 'rest' as const });
const days = ['a', 'b', 'c'].map(train);

describe('nextDayIndex', () => {
  it('starts at the first day, follows the last one trained and goes round', () => {
    expect(nextDayIndex(days, null)).toBe(0);
    expect(nextDayIndex(days, 'a')).toBe(1);
    expect(nextDayIndex(days, 'c')).toBe(0);
  });

  it('starts over if the last day is gone, and works with one day', () => {
    expect(nextDayIndex(days, 'gone')).toBe(0);
    expect(nextDayIndex([train('a')], 'a')).toBe(0);
  });

  it('skips rest days, also at either end', () => {
    const week = [rest('r1'), train('a'), rest('r2'), rest('r3'), train('b'), rest('r4')];
    expect(nextDayIndex(week, null)).toBe(1);
    expect(nextDayIndex(week, 'a')).toBe(4);
    expect(nextDayIndex(week, 'b')).toBe(1);
    expect(nextDayIndex([rest('r')], null)).toBeNull();
    expect(nextDayIndex([], null)).toBeNull();
  });
});

it('titles a day by its place, without repeating "Day"', () => {
  expect(dayTitle(1, 'Pull')).toBe('Day 2 · Pull');
  expect(dayTitle(2, 'Day 1')).toBe('Day 3');
  expect(dayTitle(0, 'Day one')).toBe('Day 1 · Day one');
});

it("gives today's exercises their places", () => {
  expect([...planOrder(['x', 'y'])]).toEqual([
    ['x', 0],
    ['y', 1],
  ]);
});
