import {
  addDays,
  dayDistance,
  monthIndex,
  monthOfWeek,
  monthStart,
  monthWeeks,
  weekDates,
  weekEnd,
  weekIndex,
  weekStart,
} from './week';

const mondayOf = (date: string) => weekStart(weekIndex(date));

describe('weeks', () => {
  it('run from Monday to Sunday', () => {
    expect(mondayOf('2026-12-21')).toBe('2026-12-21'); // a Monday
    expect(mondayOf('2026-12-27')).toBe('2026-12-21'); // its Sunday
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
    expect(weekEnd(weekIndex('2026-12-28'))).toBe('2027-01-03');
  });

  it('cross a year in one piece', () => {
    expect(weekDates(weekIndex('2027-01-01'))).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(weekIndex('2027-01-04')).toBe(weekIndex('2026-12-31') + 1);
  });

  it('are a whole number of days apart, across years and backwards', () => {
    expect(dayDistance('2026-12-31', '2027-01-01')).toBe(1);
    expect(dayDistance('2027-01-01', '2026-01-01')).toBe(-365);
    expect(dayDistance('2026-12-21', '2026-12-21')).toBe(0);
  });

  it('are never cut short by daylight saving or a leap day', () => {
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-11-02', -1)).toBe('2026-11-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('months', () => {
  it('count on across years', () => {
    expect(monthStart(monthIndex('2026-12-31') + 1)).toBe('2027-01-01');
    expect(monthStart(monthIndex('2027-01-09') - 1)).toBe('2026-12-01');
  });

  it('own the weeks whose Thursday they hold', () => {
    expect(monthStart(monthOfWeek(weekIndex('2027-01-01')))).toBe('2026-12-01');
    expect(monthStart(monthOfWeek(weekIndex('2026-12-01')))).toBe('2026-12-01');
  });

  it('are six weeks that hold every day of the month, and every week that belongs to it', () => {
    for (let month = monthIndex('2024-01-01'); month < monthIndex('2030-01-01'); month++) {
      const weeks = monthWeeks(month);
      const days = weeks.flatMap(weekDates);
      expect(weeks).toHaveLength(6);
      expect(days).toContain(monthStart(month));
      expect(days).toContain(addDays(monthStart(month + 1), -1));
    }
    for (let week = weekIndex('2024-01-01'); week < weekIndex('2030-01-01'); week++) {
      expect(monthWeeks(monthOfWeek(week))).toContain(week);
    }
  });
});
