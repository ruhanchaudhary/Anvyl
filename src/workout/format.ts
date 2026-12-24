import type { Exercise, Rir, SetRecord, WeightUnit } from '../db/types';

export function rirText(rir: Rir | null): string {
  if (rir === null) return 'RIR blank';
  return rir === 5 ? 'RIR 5+' : `RIR ${rir}`;
}

/** One logged set on one line, such as "185 lb × 8 · RIR 2". Weights are shown as entered. */
export function setText(set: Pick<SetRecord, 'weight' | 'weightUnit' | 'reps' | 'rir'>): string {
  const weight = set.weight === null ? 'No weight' : `${set.weight} ${set.weightUnit ?? ''}`.trim();
  return `${weight} × ${set.reps ?? '?'} · ${rirText(set.rir)}`;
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
