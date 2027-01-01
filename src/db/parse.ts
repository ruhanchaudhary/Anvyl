import { InvalidOperationError } from './errors';
import { RIR_VALUES, type Rir } from './types';

/** Narrows a value read from the database to one of `allowed`, or throws. */
export function oneOf<T extends string | number>(
  allowed: readonly T[],
  value: unknown,
  column: string,
): T {
  const match = allowed.find((a) => a === value);
  if (match === undefined) {
    throw new InvalidOperationError(`Unexpected value in ${column}: ${String(value)}`);
  }
  return match;
}

export function oneOfOrNull<T extends string | number>(
  allowed: readonly T[],
  value: unknown,
  column: string,
): T | null {
  return value === null ? null : oneOf(allowed, value, column);
}

export function rirOrNull(value: unknown, column = 'rir'): Rir | null {
  return oneOfOrNull(RIR_VALUES, value, column);
}

export function bool(value: number): boolean {
  return value === 1;
}

/** Reads a JSON list of text, such as an exercise's nicknames. */
export function textList(value: string, column: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((v): v is string => typeof v === 'string')) {
    throw new InvalidOperationError(`Unexpected value in ${column}: ${value}`);
  }
  return parsed;
}

/** Reads a JSON list of numbers, such as a suggestion's reps for each set. */
export function numberList(value: string, column: string): number[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((v): v is number => typeof v === 'number')) {
    throw new InvalidOperationError(`Unexpected value in ${column}: ${value}`);
  }
  return parsed;
}
