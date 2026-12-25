import { dayTitle, nextDayIndex, planOrder } from './plan';

const days = ['a', 'b', 'c'].map((routineId) => ({ routineId }));

describe('nextDayIndex', () => {
  it('starts at the first day, follows the last one trained and goes round', () => {
    expect(nextDayIndex(days, null)).toBe(0);
    expect(nextDayIndex(days, 'a')).toBe(1);
    expect(nextDayIndex(days, 'c')).toBe(0);
  });

  it('starts over if the last day is gone, and works with one day', () => {
    expect(nextDayIndex(days, 'gone')).toBe(0);
    expect(nextDayIndex([{ routineId: 'a' }], 'a')).toBe(0);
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
