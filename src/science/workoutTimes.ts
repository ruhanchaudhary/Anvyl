import type { LocalDate } from '../db/types';
import { addDays } from './week';

/** The same clock time some days later or earlier, also across a change to summer time. */
export function moveDays(time: Date, days: number): Date {
  const moved = new Date(time);
  moved.setDate(moved.getDate() + days);
  return moved;
}

const DAY_MS = 86_400_000;
const dayOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;

/**
 * A workout's date after its start moved. It moves by as many days as the start did on this phone's
 * calendar. So a workout from another time zone keeps its own date while only its hour changes.
 */
export const movedDate = (date: LocalDate, from: Date, to: Date): LocalDate =>
  addDays(date, dayOf(to) - dayOf(from));

export const TIME_STEP_MINUTES = 5;

/** The next or previous round five minutes, so odd minutes disappear with the first tap. */
export function stepTime(time: Date, by: -1 | 1): Date {
  const step = TIME_STEP_MINUTES * 60_000;
  const at = time.getTime() / step;
  return new Date((by > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1) * step);
}

export type Times = { startedAt: Date; endedAt: Date };

/** What is wrong with these times, or null. A workout can last no time, but not less. */
export const badTimes = ({ startedAt, endedAt }: Times): 'end before start' | null =>
  endedAt.getTime() < startedAt.getTime() ? 'end before start' : null;
