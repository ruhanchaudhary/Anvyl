import { badTimes, movedDate, moveDays, stepTime } from './workoutTimes';

// Local times, so these hold in any time zone the tests run in.
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('movedDate', () => {
  it('keeps the date when only the hour changes', () => {
    expect(movedDate('2026-12-21', at(21, 18), at(21, 6))).toBe('2026-12-21');
  });

  it('follows the start past midnight, and into another month and year', () => {
    expect(movedDate('2026-12-21', at(21, 0, 5), at(20, 23, 50))).toBe('2026-12-20');
    expect(movedDate('2026-12-31', at(31, 23, 50), at(32, 0, 5))).toBe('2027-01-01');
  });

  it('keeps a date from another time zone, and moves it by the same days', () => {
    // Tuesday in Tokyo, but this phone calls that moment Monday.
    expect(movedDate('2026-12-22', at(21, 18), at(21, 17))).toBe('2026-12-22');
    expect(movedDate('2026-12-22', at(21, 18), at(19, 18))).toBe('2026-12-20');
  });
});

it('moves by calendar days, keeping the clock time', () => {
  // Over a whole year this crosses every change to and from summer time.
  for (let days = -365; days <= 365; days += 1) {
    const moved = moveDays(at(21, 18, 30), days);
    expect([moved.getHours(), moved.getMinutes()]).toEqual([18, 30]);
  }
  expect(moveDays(at(31, 9), 1)).toEqual(new Date(2027, 0, 1, 9));
});

it('steps to round five minutes', () => {
  expect(stepTime(at(21, 18, 2), 1)).toEqual(at(21, 18, 5));
  expect(stepTime(at(21, 18, 2), -1)).toEqual(at(21, 18, 0));
  expect(stepTime(at(21, 18, 5), 1)).toEqual(at(21, 18, 10));
  expect(stepTime(at(21, 18, 0), -1)).toEqual(at(21, 17, 55));
});

it('refuses an end before the start, and allows the same moment', () => {
  expect(badTimes({ startedAt: at(21, 18), endedAt: at(21, 17, 59) })).toBe('end before start');
  expect(badTimes({ startedAt: at(21, 18), endedAt: at(21, 18) })).toBeNull();
  expect(badTimes({ startedAt: at(21, 23, 30), endedAt: at(22, 0, 30) })).toBeNull();
});
