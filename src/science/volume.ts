import type { WeightUnit } from '../db/types';
import { HANDS } from './constants';
import type { LiftSet } from './e1rm';
import { convertWeight, isPositive } from './weight';

/** Why a done set adds no volume. A set with several reasons gives the first one in this order. */
export type NoVolumeReason =
  'warmup' | 'assisted lift' | 'no added weight' | 'no weight' | 'no reps';

type SetVolume =
  { value: number; reason: null } | { value: null; reason: NoVolumeReason | 'not done' };

/** One set's weight × reps in `unit`, for both hands together. Never rounded. */
export function setVolume(set: LiftSet, unit: WeightUnit): SetVolume {
  const none = (reason: NoVolumeReason | 'not done') => ({ value: null, reason });
  if (set.completedAt === null) return none('not done');
  if (set.setType === 'warmup') return none('warmup');
  if (set.loadType === 'assisted') return none('assisted lift');
  if (!isPositive(set.weight) || set.weightUnit === null) {
    return none(set.loadType === 'bodyweight' ? 'no added weight' : 'no weight');
  }
  if (!isPositive(set.reps)) return none('no reps');
  const hands = set.weightEntry === 'per_hand' ? HANDS : 1;
  return {
    value: convertWeight(set.weight, set.weightUnit, unit) * set.reps * hands,
    reason: null,
  };
}

export type VolumeLoad = {
  /** Null if no set counted, because 0 would claim that nothing was lifted. */
  total: number | null;
  unit: WeightUnit;
  /** Why `total` is null. */
  reason: 'no sets' | 'no counted sets' | null;
  /** Sets in the total. */
  counted: number;
  /** Done sets not in the total, by reason. Reasons that didn't occur are absent. */
  leftOut: Partial<Record<NoVolumeReason, number>>;
};

/** Volume load over any sets: a workout's, a week's or an exercise's. */
export function volumeLoad(sets: readonly LiftSet[], unit: WeightUnit): VolumeLoad {
  let sum = 0;
  let counted = 0;
  const leftOut: VolumeLoad['leftOut'] = {};
  for (const set of sets) {
    const volume = setVolume(set, unit);
    if (volume.value !== null) {
      sum += volume.value;
      counted += 1;
    } else if (volume.reason !== 'not done') {
      leftOut[volume.reason] = (leftOut[volume.reason] ?? 0) + 1;
    }
  }
  if (counted > 0) return { total: sum, unit, reason: null, counted, leftOut };
  const reason = Object.keys(leftOut).length > 0 ? 'no counted sets' : 'no sets';
  return { total: null, unit, reason, counted, leftOut };
}
