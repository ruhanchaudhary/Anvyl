import type { DoneSet, RecordedWorkout } from '../db/record';
import type { Rir, SetType } from '../db/types';
import { weekIndex } from '../science/week';
import {
  heatOf,
  recordRow,
  recordWeeks,
  shortDay,
  spokenCalendarDay,
  spokenRow,
  spokenWeek,
  trainedDays,
  weekMonths,
  weekTitle,
  weekTotals,
} from './record';

let made = 0;
type Kind = { type?: SetType; rir?: Rir | null; exercise?: string };

function workout(localDate: string, kinds: Kind[], over: Partial<RecordedWorkout> = {}) {
  const startedAt = over.startedAt ?? `${localDate}T10:00:00.000Z`;
  const start = new Date(startedAt).getTime();
  const sets = kinds.map(({ type = 'working', rir = 1, exercise = 'Bench press' }, i): DoneSet => {
    const completedAt = new Date(start + (i + 1) * 60_000).toISOString();
    return { exerciseId: exercise, setType: type, rir, completedAt };
  });
  const result: RecordedWorkout = {
    id: `w${(made += 1)}`,
    title: 'Upper',
    startedAt,
    endedAt: new Date(start + 72 * 60_000).toISOString(),
    localDate,
    sets,
    exercises: [...new Set(sets.map((s) => s.exerciseId))],
    ...over,
  };
  return result;
}

const hard = (n: number): Kind[] =>
  Array.from({ length: n }, (_, i) => ({ rir: 0, exercise: `Lift ${i}` }));

describe('heat', () => {
  it('is what the workout ended on, not what it is now', () => {
    const w = workout('2026-12-25', hard(6));
    expect(heatOf(w)).toEqual({ level: 3, name: 'Blazing' });
    // Two years later it is the same: only the end time counts.
    expect(heatOf(w)).toEqual(heatOf({ ...w }));
    expect(heatOf({ ...w, endedAt: w.startedAt }).level).toBe(2);
  });

  it('stays Cold for a short workout with only warmups', () => {
    const w = workout('2026-12-25', [{ type: 'warmup', rir: null }], {});
    expect(heatOf({ ...w, endedAt: '2026-12-25T10:10:00.000Z' }).name).toBe('Cold');
  });
});

describe('recordRow', () => {
  it('counts working sets without warmups, and drop sets apart', () => {
    const w = workout('2026-12-25', [
      { type: 'warmup', rir: null },
      { rir: null },
      { rir: 4 },
      { type: 'drop' },
    ]);
    expect(recordRow(w)).toMatchObject({ counts: { working: 2, drop: 1 }, minutes: 72 });
  });

  it('names three exercises and counts the others', () => {
    expect(recordRow(workout('2026-12-25', hard(7)))).toMatchObject({
      names: ['Lift 0', 'Lift 1', 'Lift 2'],
      more: 4,
    });
    expect(recordRow(workout('2026-12-25', hard(3))).more).toBe(0);
  });
});

describe('recordWeeks', () => {
  const rows = [
    workout('2027-01-04', hard(1)),
    // Started on Sunday evening and ended on Monday: it belongs to Sunday's week.
    workout('2027-01-03', hard(2), {
      startedAt: '2027-01-03T23:30:00.000Z',
      endedAt: '2027-01-04T00:40:00.000Z',
    }),
    workout('2026-12-28', [...hard(3), { type: 'drop' }]),
    workout('2026-12-27', hard(1)),
  ].map(recordRow);

  it('groups by local date, across the new year', () => {
    const weeks = recordWeeks(rows, false);
    expect(weeks.map((w) => w.rows.map((r) => r.localDate))).toEqual([
      ['2027-01-04'],
      ['2027-01-03', '2026-12-28'],
      ['2026-12-27'],
    ]);
    expect(weeks[1]).toMatchObject({ minutes: 142, counts: { working: 5, drop: 1 } });
    expect(weeks[1] && weekTotals(weeks[1])).toBe('2 workouts · 5 sets + 1 drop · 2 h 22 min');
  });

  it('holds back a week that may have more to load', () => {
    expect(recordWeeks(rows, true)).toHaveLength(2);
    expect(recordWeeks(rows.slice(0, 1), true)).toEqual([]);
    expect(recordWeeks([], false)).toEqual([]);
  });

  it('keeps a week whole when a flight west puts a later workout on an earlier day', () => {
    // As listFinishedWorkouts orders them: by local date first.
    const flight = [
      workout('2027-01-04', hard(1), { startedAt: '2027-01-04T00:00:00.000Z' }),
      workout('2027-01-03', hard(1), { startedAt: '2027-01-04T02:00:00.000Z' }),
    ].map(recordRow);
    expect(recordWeeks(flight, false).map((w) => w.week)).toEqual([
      weekIndex('2027-01-04'),
      weekIndex('2027-01-03'),
    ]);
  });
});

describe('trainedDays', () => {
  it('shows the hotter of two workouts in a day, whichever came first', () => {
    const [easy, all] = [workout('2026-12-25', hard(1)), workout('2026-12-25', hard(7))];
    const expected = { '2026-12-25': { heat: heatOf(all), workouts: 2 } };
    expect(trainedDays([easy, all])).toEqual(expected);
    expect(trainedDays([all, easy])).toEqual(expected);
    expect(trainedDays([])).toEqual({});
  });
});

describe('words', () => {
  const today = '2026-12-31';

  it('names weeks', () => {
    expect(weekTitle(weekIndex(today), today)).toBe('This week');
    expect(weekTitle(weekIndex('2026-12-27'), today)).toBe('Last week');
    expect(weekTitle(weekIndex('2026-12-16'), today)).toBe('Dec 14 – Dec 20');
    expect(weekTitle(weekIndex('2026-01-01'), today)).toBe('Dec 29, 2025 – Jan 4');
    // On New Year's Day it is still the same week.
    expect(weekTitle(weekIndex('2026-12-30'), '2027-01-01')).toBe('This week');
    // Ahead of this phone's date, after a flight west.
    expect(weekTitle(weekIndex('2027-01-04'), '2027-01-03')).toBe('Jan 4 – Jan 10');
  });

  it('names months, also for a week in two of them', () => {
    expect(weekMonths(weekIndex('2026-12-16'))).toBe('December 2026');
    expect(weekMonths(weekIndex('2026-11-30'))).toBe('Nov – Dec 2026');
    expect(weekMonths(weekIndex(today))).toBe('Dec 2026 – Jan 2027');
  });

  it('gives the year only when it is another one', () => {
    expect(shortDay('2026-12-25', today)).toBe('Fri, Dec 25');
    expect(shortDay('2025-12-25', today)).toBe('Thu, Dec 25, 2025');
  });

  it('says a row as one sentence', () => {
    const w = workout('2026-12-25', [...hard(7), { type: 'drop', exercise: 'Lift 0' }]);
    expect(spokenRow(recordRow(w), today)).toBe(
      'Upper, Friday, December 25, Blazing, 1 hour 12 minutes, 7 working sets and 1 drop set: ' +
        'Lift 0, Lift 1, Lift 2, 4 more.',
    );
    const none = recordRow(workout('2026-12-25', [], { endedAt: '2026-12-25T10:00:00.000Z' }));
    expect(spokenRow(none, today)).toBe(
      'Upper, Friday, December 25, Cold, 0 minutes, 0 working sets.',
    );
  });

  it('says a week and its totals', () => {
    const [week] = recordWeeks([recordRow(workout(today, hard(2)))], false);
    expect(week && spokenWeek('This week', week)).toBe(
      'This week, 1 workout, 2 working sets, 1 hour 12 minutes',
    );
  });

  it('says a calendar day', () => {
    const heat = { level: 3, name: 'Blazing' };
    expect(spokenCalendarDay('2026-12-25', today, { heat, workouts: 1 })).toBe(
      'Friday, December 25, trained, Blazing',
    );
    expect(spokenCalendarDay(today, today, { heat, workouts: 2 })).toBe(
      'Thursday, December 31, today, trained, Blazing, 2 workouts',
    );
    expect(spokenCalendarDay('2026-12-24', today, undefined)).toBe('Thursday, December 24');
  });
});
