export const MAX_DAYS = 7;

/**
 * The day to do next: the one after the last day trained, going round to the first. With nothing
 * trained yet, or if that day is gone, it is the first. `lastRoutineId` is that day's routine.
 */
export function nextDayIndex(
  days: readonly { routineId: string }[],
  lastRoutineId: string | null,
): number {
  const last = days.findIndex((d) => d.routineId === lastRoutineId);
  return last < 0 ? 0 : (last + 1) % days.length;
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
