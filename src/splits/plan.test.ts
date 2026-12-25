import { dayTitle, nextDayIndex, splitOrder, whereLeftOff } from './plan';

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

it("puts today's exercises before the rest of the split, each once", () => {
  const order = splitOrder({ today: ['x', 'y'], all: ['z', 'y', 'x', 'z', 'w'] });
  expect([...order]).toEqual([
    ['x', { group: 0, index: 0 }],
    ['y', { group: 0, index: 1 }],
    ['z', { group: 1, index: 2 }],
    ['w', { group: 1, index: 3 }],
  ]);
});

describe('whereLeftOff', () => {
  const item = (id: string, ...times: (string | null)[]) => ({
    id,
    done: times.map((completedAt) => ({ completedAt })),
  });

  it('is the first exercise until a set is done, then the one with the latest set', () => {
    expect(whereLeftOff([])).toBeUndefined();
    expect(whereLeftOff([item('a'), item('b')])?.id).toBe('a');
    const items = [item('a', '2026-12-25T10:09Z'), item('b', '2026-12-25T10:05Z'), item('c')];
    expect(whereLeftOff(items)?.id).toBe('a');
  });
});
