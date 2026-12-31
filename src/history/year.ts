import type { LocalDate } from '../db/types';
import {
  addDays,
  dayDistance,
  monthIndex,
  monthStart,
  weekIndex,
  weekStart,
} from '../science/week';
import { countText } from '../workout/logging';
import { localNoon, type TrainedDays } from './record';

// A whole year of days on one screen, as twelve small months. Pure: no React and no clock.

export type YearDay = {
  date: LocalDate;
  /** Its place in the month: the week, and the day from Monday. Both from 0. */
  row: number;
  column: number;
  /** The heat level, or null if it wasn't a trained day. */
  level: number | null;
};

export type YearMonth = {
  /** From `monthIndex`. */
  month: number;
  trained: number;
  days: YearDay[];
};

export const yearOf = (date: LocalDate): number => Math.floor(monthIndex(date) / 12);

/** The first and last week with a day in this year. */
export function yearWeeks(year: number): { from: number; to: number } {
  return {
    from: weekIndex(monthStart(year * 12)),
    to: weekIndex(addDays(monthStart((year + 1) * 12), -1)),
  };
}

export function yearMonths(year: number, trained: TrainedDays): YearMonth[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = year * 12 + i;
    const start = monthStart(month);
    const top = weekIndex(start);
    const days = Array.from({ length: dayDistance(start, monthStart(month + 1)) }, (__, n) => {
      const date = addDays(start, n);
      const week = weekIndex(date);
      return {
        date,
        row: week - top,
        column: dayDistance(weekStart(week), date),
        level: trained[date]?.heat.level ?? null,
      };
    });
    return { month, days, trained: days.filter((d) => d.level !== null).length };
  });
}

export const trainedText = (days: number): string => `${countText(days, 'day')} trained`;

/** Such as "December, 18 days trained". */
export const spokenMonth = ({ month, trained }: YearMonth): string =>
  `${localNoon(monthStart(month)).toLocaleDateString(undefined, { month: 'long' })}, ${trainedText(trained)}`;

export const shortMonth = (month: number): string =>
  localNoon(monthStart(month)).toLocaleDateString(undefined, { month: 'short' });

export type YearSizes = {
  /** Months side by side, and how many rows of them. */
  columns: number;
  rows: number;
  /** One day with the gap after it. */
  cell: number;
  /** One month's own width and height, with its name. */
  width: number;
  height: number;
};

/** The space between two months side by side. */
export const MONTH_GAP = 16;

/** The largest days that let all twelve months fit in this space. `label` is a month's name row. */
export function yearSizes(width: number, height: number, label: number): YearSizes {
  const columns = width > height ? 6 : 3;
  const rows = 12 / columns;
  const wide = (width - MONTH_GAP * (columns - 1)) / columns;
  const high = height / rows;
  const cell = Math.max(Math.floor(Math.min(wide / 7, (high - label) / 6) * 2) / 2, 4);
  return { columns, rows, cell, width: wide, height: high };
}
