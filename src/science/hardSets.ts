import {
  MUSCLE_KEYS,
  type ExerciseMuscle,
  type LocalDate,
  type MuscleKey,
  type SetRecord,
} from '../db/types';
import { HARD_SET_MAX_RIR, SET_CREDIT } from './constants';
import { weekEnd, weekStart } from './week';
import { isPositive } from './weight';

/** One set with the muscles of its exercise. */
export type MuscleSet = Pick<SetRecord, 'setType' | 'reps' | 'rir' | 'completedAt'> & {
  muscles: readonly ExerciseMuscle[];
};

/** Credit from hard sets: 1 for each as a primary muscle (direct), 0.5 as a secondary one (indirect). */
export type MuscleCredit = { direct: number; indirect: number; total: number };

export type HardSets = {
  /** Total credit for each muscle that had any. */
  byMuscle: Partial<Record<MuscleKey, number>>;
  /** All 18 muscles, zeros included. */
  muscles: Record<MuscleKey, MuscleCredit>;
  /** Working sets left out because no rep was done, or none was entered, whatever their RIR. */
  noReps: number;
  /** Other working sets left out because their RIR is blank, which is unknown and never 0. */
  blankRir: number;
  /** Working sets left out because they were too easy: RIR 5, which means "5 or more". */
  rirFivePlus: number;
  /** Drop sets left out: they count toward volume only (A7 in PROJECT.md). */
  drop: number;
};

/** Done with at least one rep, not a warmup or a drop set, and at RIR 4 or less. */
export const isHardSet = (set: Omit<MuscleSet, 'muscles'>): boolean =>
  set.completedAt !== null &&
  set.setType === 'working' &&
  isPositive(set.reps) &&
  set.rir !== null &&
  set.rir <= HARD_SET_MAX_RIR;

/** Hard sets per muscle over any sets: one workout's here, or a week's. */
export function countHardSets(sets: readonly MuscleSet[]): HardSets {
  const muscles = Object.fromEntries(
    MUSCLE_KEYS.map((muscle) => [muscle, { direct: 0, indirect: 0, total: 0 }]),
  ) as Record<MuscleKey, MuscleCredit>;
  const result: HardSets = {
    byMuscle: {},
    muscles,
    noReps: 0,
    blankRir: 0,
    rirFivePlus: 0,
    drop: 0,
  };
  for (const set of sets) {
    if (!isHardSet(set)) {
      if (set.completedAt === null || set.setType === 'warmup') continue;
      if (set.setType === 'drop') result.drop += 1;
      else if (!isPositive(set.reps)) result.noReps += 1;
      else if (set.rir === null) result.blankRir += 1;
      else result.rirFivePlus += 1;
      continue;
    }
    for (const { muscle, role } of set.muscles) {
      const credit = muscles[muscle];
      credit[role === 'primary' ? 'direct' : 'indirect'] += SET_CREDIT[role];
      credit.total = credit.direct + credit.indirect;
      result.byMuscle[muscle] = credit.total;
    }
  }
  return result;
}

/** Weekly effective sets: the hard sets of one Monday-to-Sunday week, from `weekIndex`. */
export function hardSetsInWeek(
  sets: readonly (MuscleSet & { localDate: LocalDate })[],
  week: number,
): HardSets {
  // YYYY-MM-DD sorts as text, which is far quicker than working out every set's week.
  const [from, to] = [weekStart(week), weekEnd(week)];
  return countHardSets(sets.filter((s) => s.localDate >= from && s.localDate <= to));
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
