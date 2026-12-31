import type { RecordedWorkout, TrainedWorkout } from '../db/record';
import type { LocalDate } from '../db/types';
import { levelIndex } from '../science/levelUp';
import { countSets, type SetCounts } from '../science/setCounts';
import { addDays, weekIndex, weekStart } from '../science/week';
import { finalHeat, HEAT_LEVELS } from '../science/workoutHeat';
import { countText, durationText, minutesBetween } from '../workout/logging';
import { dateText } from '../workout/lastSets';

// Turns saved workouts into what the list and the calendar show. Pure: no React and no clock.

/** 0 (Cold) to 4 (White-hot), and its name. */
export type Heat = { level: number; name: string };

export function heatOf(workout: TrainedWorkout): Heat {
  const level = levelIndex(finalHeat(workout, workout.sets));
  return { level, name: HEAT_LEVELS[level]?.name ?? HEAT_LEVELS[0].name };
}

export type RecordRow = {
  id: string;
  localDate: LocalDate;
  title: string;
  heat: Heat;
  minutes: number;
  counts: SetCounts;
  /** The first few exercises. */
  names: string[];
  /** How many more there were. */
  more: number;
};

/** How many exercises a row names. */
export const NAMES_SHOWN = 3;

export function recordRow(workout: RecordedWorkout): RecordRow {
  return {
    id: workout.id,
    localDate: workout.localDate,
    title: workout.title,
    heat: heatOf(workout),
    minutes: minutesBetween(new Date(workout.startedAt), new Date(workout.endedAt)),
    counts: countSets(workout.sets),
    names: workout.exercises.slice(0, NAMES_SHOWN),
    more: Math.max(workout.exercises.length - NAMES_SHOWN, 0),
  };
}

export type RecordWeek = {
  week: number;
  rows: RecordRow[];
  minutes: number;
  counts: SetCounts;
};

/**
 * The rows by week, newest first. While there are `more` rows to load, the last week may be
 * incomplete, so it waits: a heading's totals are never wrong and never change while scrolling.
 */
export function recordWeeks(rows: readonly RecordRow[], more: boolean): RecordWeek[] {
  const weeks: RecordWeek[] = [];
  for (const row of rows) {
    const week = weekIndex(row.localDate);
    let current = weeks[weeks.length - 1];
    if (current?.week !== week) {
      weeks.push((current = { week, rows: [], minutes: 0, counts: { working: 0, drop: 0 } }));
    }
    current.rows.push(row);
    current.minutes += row.minutes;
    current.counts = {
      working: current.counts.working + row.counts.working,
      drop: current.counts.drop + row.counts.drop,
    };
  }
  return more ? weeks.slice(0, -1) : weeks;
}

export type TrainedDay = {
  /** The hottest workout of the day. */
  heat: Heat;
  workouts: number;
};

export type TrainedDays = Readonly<Record<LocalDate, TrainedDay>>;

export function trainedDays(workouts: readonly TrainedWorkout[]): TrainedDays {
  const days: Record<LocalDate, TrainedDay> = {};
  for (const workout of workouts) {
    const heat = heatOf(workout);
    const day = days[workout.localDate];
    days[workout.localDate] = {
      heat: day !== undefined && day.heat.level >= heat.level ? day.heat : heat,
      workouts: (day?.workouts ?? 0) + 1,
    };
  }
  return days;
}

/** "This week", "Last week", then its first and last day. */
export function weekTitle(week: number, today: LocalDate): string {
  const ago = weekIndex(today) - week;
  if (ago === 0) return 'This week';
  if (ago === 1) return 'Last week';
  const now = localNoon(today);
  return `${dateText(weekStart(week), now)} – ${dateText(addDays(weekStart(week), 6), now)}`;
}

/** Noon exists on every date in every time zone, so formatting it can't slip a day. */
export function localNoon(date: LocalDate): Date {
  const [year = NaN, month = NaN, day = NaN] = date.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

/** Such as "Fri, Dec 25", with the year if it isn't this one. */
export function shortDay(date: LocalDate, today: LocalDate): string {
  const weekday = localNoon(date).toLocaleDateString(undefined, { weekday: 'short' });
  return `${weekday}, ${dateText(date, localNoon(today))}`;
}

/** Such as "Friday, December 25", for screen readers. */
export function spokenDay(date: LocalDate, today: LocalDate): string {
  return localNoon(date).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

const monthName = (date: LocalDate, year: boolean, month: 'long' | 'short') =>
  localNoon(date).toLocaleDateString(undefined, { month, year: year ? 'numeric' : undefined });

/** The month or months a week is in: "December 2026" or "Dec 2026 – Jan 2027". */
export function weekMonths(week: number): string {
  const [from, to] = [weekStart(week), addDays(weekStart(week), 6)];
  if (from.slice(0, 7) === to.slice(0, 7)) return monthName(from, true, 'long');
  const years = from.slice(0, 4) !== to.slice(0, 4);
  return `${monthName(from, years, 'short')} – ${monthName(to, true, 'short')}`;
}

export const monthTitle = (first: LocalDate) => monthName(first, true, 'long');

/** "18 sets", or "18 sets + 2 drop". */
export const setsText = ({ working, drop }: SetCounts): string =>
  countText(working, 'set') + (drop === 0 ? '' : ` + ${drop} drop`);

export const weekTotals = ({ rows, counts, minutes }: RecordWeek): string =>
  `${countText(rows.length, 'workout')} · ${setsText(counts)} · ${durationText(minutes)}`;

function spokenDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const parts = [
    hours && countText(hours, 'hour'),
    minutes % 60 && countText(minutes % 60, 'minute'),
  ];
  return parts.filter(Boolean).join(' ') || '0 minutes';
}

const spokenSets = ({ working, drop }: SetCounts) =>
  countText(working, 'working set') + (drop === 0 ? '' : ` and ${countText(drop, 'drop set')}`);

/** A whole row as one sentence. */
export function spokenRow(row: RecordRow, today: LocalDate): string {
  const names = [...row.names, ...(row.more > 0 ? [`${row.more} more`] : [])];
  const exercises = names.length === 0 ? '' : `: ${names.join(', ')}`;
  return (
    `${row.title}, ${spokenDay(row.localDate, today)}, ${row.heat.name}, ` +
    `${spokenDuration(row.minutes)}, ${spokenSets(row.counts)}${exercises}.`
  );
}

export const spokenWeek = (title: string, { rows, counts, minutes }: RecordWeek): string =>
  `${title}, ${countText(rows.length, 'workout')}, ${spokenSets(counts)}, ${spokenDuration(minutes)}`;

export function spokenCalendarDay(
  date: LocalDate,
  today: LocalDate,
  trained: TrainedDay | undefined,
): string {
  const parts = [spokenDay(date, today)];
  if (date === today) parts.push('today');
  if (trained) {
    parts.push('trained', trained.heat.name);
    if (trained.workouts > 1) parts.push(`${trained.workouts} workouts`);
  }
  return parts.join(', ');
}
