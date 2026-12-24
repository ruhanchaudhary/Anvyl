import type { Exercise, Rir, SetRecord, WeightUnit } from '../db/types';

export function rirText(rir: Rir | null): string {
  if (rir === null) return 'RIR blank';
  return rir === 5 ? 'RIR 5+' : `RIR ${rir}`;
}

type WeightMeaning = Pick<Exercise, 'loadType' | 'weightEntry'>;

/** What the weight of a set means for this exercise, as a label. */
export function weightLabel({ loadType, weightEntry }: WeightMeaning): string {
  if (loadType === 'bodyweight') return 'Added weight · blank if none';
  if (loadType === 'assisted') return 'Assistance · less is harder';
  return weightEntry === 'per_hand' ? 'Weight · per hand' : 'Weight · total';
}

/** One set on one line, such as "185 lb × 8 · RIR 2". Weights are shown as entered. */
export function setText(
  set: Pick<SetRecord, 'weight' | 'weightUnit' | 'reps' | 'rir' | 'setType'>,
  { loadType, weightEntry }: WeightMeaning,
): string {
  const amount = `${set.weight} ${set.weightUnit ?? ''}`.trim();
  const weight =
    set.weight === null
      ? loadType === 'external'
        ? 'No weight'
        : 'Bodyweight'
      : loadType === 'bodyweight'
        ? `+${amount}`
        : loadType === 'assisted'
          ? `${amount} assistance`
          : weightEntry === 'per_hand'
            ? `${amount} per hand`
            : amount;
  const type = set.setType === 'warmup' ? ' · Warmup' : set.setType === 'drop' ? ' · Drop' : '';
  return `${weight} × ${set.reps ?? '?'} · ${rirText(set.rir)}${type}`;
}

const DEFAULT_STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };

/** How much + and − change the weight. An increment in the other unit is never converted. */
export function weightStep(
  exercise: Pick<Exercise, 'loadIncrement' | 'loadIncrementUnit'>,
  unit: WeightUnit,
): number {
  const { loadIncrement, loadIncrementUnit } = exercise;
  return loadIncrement !== null && loadIncrementUnit === unit ? loadIncrement : DEFAULT_STEP[unit];
}

/** A clock time, with the weekday if it isn't today. */
export function timeText(time: Date, now: Date): string {
  const clock: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  const today = time.toDateString() === now.toDateString();
  return time.toLocaleString(undefined, today ? clock : { weekday: 'short', ...clock });
}
