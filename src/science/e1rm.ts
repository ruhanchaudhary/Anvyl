import type { LoadType, LocalDate, SetRecord, WeightEntry, WeightUnit } from '../db/types';
import {
  E1RM_MAX_REPS_TO_FAILURE,
  EPLEY_REPS,
  RIR_OPEN_ENDED,
  TREND_HALF_LIFE_DAYS,
  TREND_MIN_DAYS,
} from './constants';
import { dayDistance } from './week';
import { convertWeight, isPositive } from './weight';

// Estimated 1RM (e1RM): only for comparing a lift with itself, never with other lifts or people.

/** One set with what its weight means. `getSetsBetween` returns these. */
export type LiftSet = Pick<
  SetRecord,
  'id' | 'weight' | 'weightUnit' | 'reps' | 'rir' | 'setType' | 'completedAt'
> & { loadType: LoadType; weightEntry: WeightEntry };

/** Why a set has no e1RM. A set with several reasons gives the first one in this order. */
export type NoE1rmReason =
  | 'not done'
  | 'warmup'
  | 'drop set'
  | 'bodyweight lift'
  | 'assisted lift'
  | 'no weight'
  | 'no reps'
  | 'blank RIR'
  | 'RIR 5 or more'
  | 'too many reps';

export type E1rm<S> = {
  /** Not rounded, in `unit`. For one hand if `perHand`. */
  value: number;
  unit: WeightUnit;
  perHand: boolean;
  /** The set it was worked out from. */
  set: S;
  reason: null;
};

type None<Reason> = { value: null; reason: Reason };

/** One set's e1RM by Epley, counting the reps left in reserve as if they had been done. */
export function estimateE1rm<S extends LiftSet>(
  set: S,
  unit: WeightUnit,
): E1rm<S> | None<NoE1rmReason> {
  const none = (reason: NoE1rmReason): None<NoE1rmReason> => ({ value: null, reason });
  if (set.completedAt === null) return none('not done');
  if (set.setType === 'warmup') return none('warmup');
  if (set.setType === 'drop') return none('drop set');
  if (set.loadType === 'bodyweight') return none('bodyweight lift');
  if (set.loadType === 'assisted') return none('assisted lift');
  if (!isPositive(set.weight) || set.weightUnit === null) return none('no weight');
  if (!isPositive(set.reps)) return none('no reps');
  if (set.rir === null) return none('blank RIR');
  if (set.rir >= RIR_OPEN_ENDED) return none('RIR 5 or more');
  const toFailure = set.reps + set.rir;
  if (toFailure > E1RM_MAX_REPS_TO_FAILURE) return none('too many reps');

  const load = convertWeight(set.weight, set.weightUnit, unit);
  return {
    // One rep to failure is already a max, so the formula must not add to it.
    value: toFailure === 1 ? load : (load * (EPLEY_REPS + toFailure)) / EPLEY_REPS,
    unit,
    perHand: set.weightEntry === 'per_hand',
    set,
    reason: null,
  };
}

/** When a set was done, then its ID: a fixed order for sets with equal e1RMs. */
const orderKey = ({ completedAt, id }: LiftSet) => `${completedAt ?? ''} ${id}`;

/** Equal ones go to the set done first, so the order of the input never matters. */
const beats = (a: E1rm<LiftSet>, b: E1rm<LiftSet>): boolean =>
  a.value === b.value ? orderKey(a.set) < orderKey(b.set) : a.value > b.value;

export type BestE1rm<S> = E1rm<S> | None<'no sets' | 'no valid set'>;

/** The best e1RM of these sets, which must all be of one exercise. */
export function bestE1rm<S extends LiftSet>(sets: readonly S[], unit: WeightUnit): BestE1rm<S> {
  let best: E1rm<S> | null = null;
  for (const set of sets) {
    const e1rm = estimateE1rm(set, unit);
    if (e1rm.value !== null && (best === null || beats(e1rm, best))) best = e1rm;
  }
  if (best !== null) return best;
  const done = sets.some((s) => s.completedAt !== null);
  return { value: null, reason: done ? 'no valid set' : 'no sets' };
}

/** A session's e1RM for one exercise, also if the exercise was added to the workout twice. */
export const sessionE1rm = <S extends LiftSet & { workoutId: string; exerciseId: string }>(
  sets: readonly S[],
  { workoutId, exerciseId }: { workoutId: string; exerciseId: string },
  unit: WeightUnit,
): BestE1rm<S> =>
  bestE1rm(
    sets.filter((s) => s.workoutId === workoutId && s.exerciseId === exerciseId),
    unit,
  );

export type TrendPoint<S> = {
  localDate: LocalDate;
  /** That day's best e1RM. */
  raw: number;
  /** The moving average up to and including that day. */
  smoothed: number;
  perHand: boolean;
  set: S;
};

export type E1rmTrend<S> = {
  /** Points are returned either way, but too few of them must not be shown as a trend. */
  status: 'ok' | 'not enough data';
  unit: WeightUnit;
  /** One per day with a valid set, oldest first. Days without one are left out, never filled in. */
  points: TrendPoint<S>[];
};

/**
 * One exercise's e1RM over time. The average is weighted by the days between points, not by how many
 * there are. A point uses only its own day and earlier ones, so a new session never changes the past.
 */
export function e1rmTrend<S extends LiftSet & { exerciseId: string; localDate: LocalDate }>(
  sets: readonly S[],
  exerciseId: string,
  unit: WeightUnit,
): E1rmTrend<S> {
  const days = new Map<LocalDate, S[]>();
  for (const set of sets) {
    if (set.exerciseId !== exerciseId) continue;
    const day = days.get(set.localDate);
    if (day === undefined) days.set(set.localDate, [set]);
    else day.push(set);
  }
  const points: TrendPoint<S>[] = [];
  for (const localDate of [...days.keys()].sort()) {
    const best = bestE1rm(days.get(localDate) ?? [], unit);
    if (best.value === null) continue;
    const last = points[points.length - 1];
    const kept =
      last === undefined
        ? 0
        : 0.5 ** (dayDistance(last.localDate, localDate) / TREND_HALF_LIFE_DAYS);
    points.push({
      localDate,
      raw: best.value,
      smoothed: best.value + ((last?.smoothed ?? best.value) - best.value) * kept,
      perHand: best.perHand,
      set: best.set,
    });
  }
  return { status: points.length < TREND_MIN_DAYS ? 'not enough data' : 'ok', unit, points };
}
