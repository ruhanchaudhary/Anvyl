import type { LocalDate } from '../db/types';

/**
 * Calendar math on local dates (YYYY-MM-DD). It never uses a time zone or the clock, so a date means
 * the same day wherever the phone is. Weeks run Monday to Sunday (PROJECT.md).
 */

const DAY_MS = 86_400_000;
/** 1970-01-05, the first Monday, counted in days from 1970-01-01. */
const FIRST_MONDAY = 4;

function dayNumber(date: LocalDate): number {
  // Slices, because splitting was the slowest part of a year of trends.
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

const dateOfDay = (n: number): LocalDate => new Date(n * DAY_MS).toISOString().slice(0, 10);

export const addDays = (date: LocalDate, days: number): LocalDate =>
  dateOfDay(dayNumber(date) + days);

/** Days from one date to another, negative if it is earlier. */
export const dayDistance = (from: LocalDate, to: LocalDate): number =>
  dayNumber(to) - dayNumber(from);

/** Weeks counted from the first Monday of 1970, so neighbors differ by 1, also across years. */
export const weekIndex = (date: LocalDate): number =>
  Math.floor((dayNumber(date) - FIRST_MONDAY) / 7);

/** The Monday of a week from `weekIndex`. */
export const weekStart = (week: number): LocalDate => dateOfDay(week * 7 + FIRST_MONDAY);

/** The Sunday of a week from `weekIndex`. */
export const weekEnd = (week: number): LocalDate => addDays(weekStart(week), 6);

export const weekDates = (week: number): LocalDate[] =>
  Array.from({ length: 7 }, (_, i) => addDays(weekStart(week), i));

/** Months counted from January of year 0. */
export function monthIndex(date: LocalDate): number {
  const [year = NaN, month = NaN] = date.split('-').map(Number);
  return year * 12 + month - 1;
}

export function monthStart(month: number): LocalDate {
  const year = String(Math.floor(month / 12)).padStart(4, '0');
  return `${year}-${String((month % 12) + 1).padStart(2, '0')}-01`;
}

/** The month most of a week is in: the one its Thursday is in. */
export const monthOfWeek = (week: number): number => monthIndex(addDays(weekStart(week), 3));

/** A month is always shown as this many weeks, so turning a page never changes its height. */
export const MONTH_ROWS = 6;

export const monthWeeks = (month: number): number[] =>
  Array.from({ length: MONTH_ROWS }, (_, i) => weekIndex(monthStart(month)) + i);
