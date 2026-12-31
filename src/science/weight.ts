import type { WeightUnit } from '../db/types';
import { KG_PER_LB } from './constants';

/** For math only: a stored weight always stays as it was entered. Never rounds. */
export function convertWeight(weight: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return weight;
  return from === 'lb' ? weight * KG_PER_LB : weight / KG_PER_LB;
}

/** A usable amount: blank, 0, negative and broken numbers are not. */
export const isPositive = (n: number | null): n is number =>
  n !== null && Number.isFinite(n) && n > 0;
