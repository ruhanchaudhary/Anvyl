/**
 * Pure value logic for NumberStepper. No React here, so it can be unit tested.
 *
 * Values are converted to integer thousandths before any arithmetic, so 2.5 kg steps never
 * drift (0.1 + 0.2 style errors cannot happen).
 */

export type StepperConfig = {
  step: number;
  min: number;
  max: number;
  /** Reps are whole numbers; weights may have decimals. */
  integer?: boolean;
};

const SCALE = 1000;

function toUnits(n: number): number {
  return Math.round(n * SCALE);
}

function fromUnits(units: number): number {
  return units / SCALE;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The next value one step up (direction 1) or down (direction -1).
 * An off-grid value (typed 61.3 with a 2.5 step) snaps to the next grid point in that
 * direction. An empty value counts as `min`.
 */
export function stepValue(value: number | null, direction: 1 | -1, config: StepperConfig): number {
  const stepUnits = toUnits(config.step);
  const minUnits = toUnits(config.min);
  const maxUnits = toUnits(config.max);
  if (value === null || !Number.isFinite(value)) {
    const start = direction === 1 ? minUnits + stepUnits : minUnits;
    return fromUnits(clamp(start, minUnits, maxUnits));
  }
  const units = toUnits(value);
  const k = direction === 1 ? Math.floor(units / stepUnits) + 1 : Math.ceil(units / stepUnits) - 1;
  return fromUnits(clamp(k * stepUnits, minUnits, maxUnits));
}

export type ParseResult =
  | { ok: true; value: number | null }
  | { ok: false; reason: 'invalid' | 'not-whole' | 'below-min' | 'above-max' };

/**
 * Parse typed input. Blank input is allowed and means "no value".
 * Accepts a comma as the decimal mark ("62,5").
 */
export function parseStepperInput(text: string, config: StepperConfig): ParseResult {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d*\.?\d+$|^\d+\.$/.test(trimmed)) return { ok: false, reason: 'invalid' };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, reason: 'invalid' };
  if (config.integer && !Number.isInteger(value)) return { ok: false, reason: 'not-whole' };
  if (value < config.min) return { ok: false, reason: 'below-min' };
  if (value > config.max) return { ok: false, reason: 'above-max' };
  return { ok: true, value: fromUnits(toUnits(value)) };
}

/** Display text: 60 -> "60", 62.5 -> "62.5", null -> "". */
export function formatStepperValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  return String(fromUnits(toUnits(value)));
}
