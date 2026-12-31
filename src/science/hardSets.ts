import { MUSCLE_KEYS, type ExerciseMuscle, type MuscleKey, type SetRecord } from '../db/types';

/** "Training math definitions" in PROJECT.md: a hard set is a working set at this RIR or less. */
export const HARD_SET_MAX_RIR = 4;
/** What one hard set gives each muscle of its exercise. A secondary muscle's level changes nothing. */
export const SET_CREDIT = { primary: 1, secondary: 0.5 } as const;

/** One set with the muscles of its exercise. */
export type MuscleSet = Pick<SetRecord, 'setType' | 'rir' | 'completedAt'> & {
  muscles: readonly ExerciseMuscle[];
};

export type HardSets = {
  /** Hard sets for each muscle that had any. */
  byMuscle: Partial<Record<MuscleKey, number>>;
  /** Working sets left out because their RIR is blank, which is unknown and never 0. */
  blankRir: number;
  /** Drop sets left out. Whether they count is still open (A7 in PROJECT.md). */
  drop: number;
};

/** Done, not a warmup or a drop set, and at RIR 4 or less. */
export const isHardSet = (set: Omit<MuscleSet, 'muscles'>): boolean =>
  set.completedAt !== null &&
  set.setType === 'working' &&
  set.rir !== null &&
  set.rir <= HARD_SET_MAX_RIR;

/** Hard sets per muscle over any sets: one workout's here, or a week's. */
export function countHardSets(sets: readonly MuscleSet[]): HardSets {
  const result: HardSets = { byMuscle: {}, blankRir: 0, drop: 0 };
  for (const set of sets) {
    if (set.completedAt === null) continue;
    if (set.setType === 'drop') result.drop += 1;
    else if (set.setType === 'working' && set.rir === null) result.blankRir += 1;
    if (!isHardSet(set)) continue;
    for (const { muscle, role } of set.muscles) {
      result.byMuscle[muscle] = (result.byMuscle[muscle] ?? 0) + SET_CREDIT[role];
    }
  }
  return result;
}

/** The muscles that had hard sets, most first. Equal ones keep the order of `MUSCLE_KEYS`. */
export function rankMuscles(byMuscle: HardSets['byMuscle']): { muscle: MuscleKey; sets: number }[] {
  return MUSCLE_KEYS.flatMap((muscle) => {
    const sets = byMuscle[muscle] ?? 0;
    return sets > 0 ? [{ muscle, sets }] : [];
  }).sort((a, b) => b.sets - a.sets);
}

/**
 * How many hard sets in one workout make a muscle white-hot on the body map. A product choice by Ruhan
 * (2026-12-31): low enough that the map never rewards piling more sets onto one muscle. It isn't
 * science: never show it as a goal, or as how much is enough.
 */
export const WHITE_HOT_SETS_PER_WORKOUT = 4;

/** The body map's heat for one workout, 0 to 1, rising evenly. */
export function workoutMuscleHeat(
  byMuscle: HardSets['byMuscle'],
): Partial<Record<MuscleKey, number>> {
  return Object.fromEntries(
    rankMuscles(byMuscle).map(({ muscle, sets }) => [
      muscle,
      Math.min(sets / WHITE_HOT_SETS_PER_WORKOUT, 1),
    ]),
  );
}
