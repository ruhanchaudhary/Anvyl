import type { SetRecord } from '../db/types';

export type SetCounts = {
  /** Done sets that are neither warmups nor drop sets. */
  working: number;
  /** Kept apart: they count toward volume, but not as working or hard sets (A7 in PROJECT.md). */
  drop: number;
};

/** Counts done sets. Warmups never count. */
export function countSets(sets: readonly Pick<SetRecord, 'setType' | 'completedAt'>[]): SetCounts {
  const done = sets.filter((s) => s.completedAt !== null);
  return {
    working: done.filter((s) => s.setType === 'working').length,
    drop: done.filter((s) => s.setType === 'drop').length,
  };
}
