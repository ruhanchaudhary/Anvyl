import type { DayKind } from '../db/types';
import { isTraining } from './pattern';

/**
 * The day to do next: the first training day after the last one trained, going round. Rest days are
 * skipped. With nothing trained yet, or if that day is gone, it starts from the top. Null if there
 * are only rest days.
 */
export function nextDayIndex(
  days: readonly { id: string; kind: DayKind }[],
  lastDayId: string | null,
): number | null {
  const last = days.findIndex((d) => d.id === lastDayId);
  for (let step = 1; step <= days.length; step++) {
    const i = (last + step) % days.length;
    const day = days[i];
    if (day !== undefined && isTraining(day)) return i;
  }
  return null;
}

/** "Day 2 · Pull", or only "Day 2" for a day that was never named. */
export function dayTitle(index: number, name: string): string {
  const day = `Day ${index + 1}`;
  return /^day \d+$/i.test(name.trim()) ? day : `${day} · ${name}`;
}

/** The place of each of today's exercises, to list them first. */
export function planOrder(exerciseIds: readonly string[]): ReadonlyMap<string, number> {
  return new Map(exerciseIds.map((id, i) => [id, i]));
}
