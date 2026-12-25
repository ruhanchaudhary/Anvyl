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

export type SplitExercises = {
  /** The exercises of today's day, in its order. Empty without one. */
  today: readonly string[];
  /** Every exercise in the split, day by day. May repeat. */
  all: readonly string[];
};

/** Where each split exercise goes in a list: today's first, then the rest of the split. */
export function splitOrder({ today, all }: SplitExercises): ReadonlyMap<string, SplitPlace> {
  const places = new Map<string, SplitPlace>();
  for (const id of today) if (!places.has(id)) places.set(id, { group: 0, index: places.size });
  for (const id of all) if (!places.has(id)) places.set(id, { group: 1, index: places.size });
  return places;
}

export type SplitPlace = { group: 0 | 1; index: number };

type Item = { id: string; done: readonly { completedAt: string | null }[] };

/**
 * The exercise a planned day opens on: the one with the latest set, so reopening the app carries on
 * where it was, or the first.
 */
export function whereLeftOff<T extends Item>(items: readonly T[]): T | undefined {
  let best = items[0];
  let latest = '';
  for (const item of items) {
    for (const { completedAt } of item.done) {
      if (completedAt !== null && completedAt > latest) {
        latest = completedAt;
        best = item;
      }
    }
  }
  return best;
}
