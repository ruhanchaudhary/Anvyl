import type { LocalDate, SetRecord, SetType } from '../db/types';

/**
 * Which of last time's sets matches the one being entered: the same place, not counting warmups.
 * Null for a warmup, or if there were fewer sets last time. `done` are the sets before this one.
 */
export function matchingSet(
  last: readonly SetRecord[],
  done: readonly Pick<SetRecord, 'setType'>[],
  setType: SetType,
): number | null {
  if (setType === 'warmup') return null;
  const place = done.filter((s) => s.setType !== 'warmup').length;
  return place < last.length ? place : null;
}

/** Such as "Dec 18", with the year if it isn't this one. */
export function dateText(date: LocalDate, now: Date): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const sameYear = year === now.getFullYear();
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}
