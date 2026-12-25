import type { Movement, RestAlert, SetType } from '../db/types';

/** What the rest buttons add or take off, and the steps in Settings, in seconds. */
export const REST_STEP = 15;
/** The shortest and longest rest to choose in Settings. */
export const REST_MIN = 15;
export const REST_MAX = 900;
/** Product defaults: `needs source`. Never show them as science. */
export const REST_DEFAULTS = { restCompoundSeconds: 180, restIsolationSeconds: 90 } as const;

type RestLengths = { restCompoundSeconds: number; restIsolationSeconds: number };

/** How long to rest after a set, or null after a warmup, which starts none. */
export function restAfter(
  setType: SetType,
  movement: Movement,
  lengths: RestLengths,
): number | null {
  if (setType === 'warmup') return null;
  return movement === 'compound' ? lengths.restCompoundSeconds : lengths.restIsolationSeconds;
}

/** Whole seconds left, and 0 once it is over. Rounded up, so 0 only shows at the very end. */
export const secondsLeft = (endsAt: Date, now: Date): number =>
  Math.max(Math.ceil((endsAt.getTime() - now.getTime()) / 1000), 0);

/** Milliseconds until `secondsLeft` changes next. */
export const nextTick = (endsAt: Date, now: Date): number =>
  (endsAt.getTime() - now.getTime()) % 1000 || 1000;

/** The new end, or null if nothing is left. More time after the end counts from now. */
export function adjustedEnd(endsAt: Date, now: Date, seconds: number): Date | null {
  const from = Math.max(endsAt.getTime(), now.getTime());
  const end = from + seconds * 1000;
  return end > now.getTime() ? new Date(end) : null;
}

/** Such as "2:41". */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The same for a screen reader, such as "2 minutes 41 seconds". */
export function spokenTime(seconds: number): string {
  const part = (n: number, word: string) => (n === 0 ? [] : [`${n} ${word}${n === 1 ? '' : 's'}`]);
  const parts = [...part(Math.floor(seconds / 60), 'minute'), ...part(seconds % 60, 'second')];
  return parts.join(' ') || '0 seconds';
}

/** A timer can run a little late, but no later than this. */
const LATE_MS = 5000;

/**
 * Whether the app itself says that rest is over, with a haptic. Only if it was open when that
 * happened. Otherwise the notification has said it, or it was too long ago to matter.
 * `activeSince` is when the app last came to the front, or null while it isn't there.
 */
export function alertsInApp(endsAt: Date, now: Date, activeSince: Date | null): boolean {
  const late = now.getTime() - endsAt.getTime();
  return activeSince !== null && activeSince <= endsAt && late >= 0 && late <= LATE_MS;
}

/** What the phone says about notifications. */
export type Permission = 'granted' | 'denied' | 'undecided' | 'unavailable';

/** Whether to explain rest alerts and ask. Once answered, or if the phone decided, never again. */
export const shouldAsk = (alert: RestAlert, permission: Permission): boolean =>
  alert === 'ask' && permission === 'undecided';
