import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** When the haptic playing now is over, so the one for rest never overlaps another. */
let busyUntil = 0;
/** When the rest haptic is over. Small ticks stay silent during it. */
let restUntil = 0;
const busyFor = (ms: number) => {
  busyUntil = Math.max(busyUntil, Date.now() + ms);
};
/** Milliseconds until then. None if it is far off: then the phone's clock was set back. */
const until = (time: number) => {
  const left = time - Date.now();
  return left > 0 && left < 2000 ? left : 0;
};
/** How long one tap is felt. */
const TAP_MS = 80;

/**
 * A light tick for small value changes (stepper +/-). Does nothing on web.
 * Fire and forget: never awaited, so it can't delay the change itself.
 */
export function stepHaptic(): void {
  if (Platform.OS === 'web' || until(restUntil) > 0) return;
  busyFor(TAP_MS);
  Haptics.selectionAsync().catch(() => {});
}

/** A firmer thump for big actions, such as pressing the Today logo. Does nothing on web. */
export function heavyHaptic(): void {
  if (Platform.OS === 'web' || until(restUntil) > 0) return;
  busyFor(TAP_MS);
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

let settling: ReturnType<typeof setTimeout>[] = [];

/** Stops the light taps still to come, so they never overlap another set's haptic. */
function stopSettling(): void {
  settling.forEach(clearTimeout);
  settling = [];
  busyUntil = 0;
  restUntil = 0;
}

/** How a level-up settles after the strike: when each tap comes, in milliseconds. */
const SETTLE_AT = [120, 210, 320, 450] as const;
/** By level, Warm to White-hot. */
const SETTLE_TAPS = [2, 2, 3, 4] as const;

/**
 * A level-up: one heavy hit, then 2 to 4 lighter taps that fade like settling sparks. Used instead
 * of `setHaptic`. `level` is 1 (Warm) to 4 (White-hot). With reduce motion, only the hit. Nothing
 * on web.
 */
export function burstHaptic(level: number, reduceMotion: boolean): void {
  if (Platform.OS === 'web') return;
  stopSettling();
  const { Heavy, Medium, Light, Soft } = Haptics.ImpactFeedbackStyle;
  Haptics.impactAsync(Heavy).catch(() => {});
  busyFor(TAP_MS);
  if (reduceMotion) return;
  const taps = SETTLE_TAPS[Math.min(Math.max(level, 1), SETTLE_TAPS.length) - 1] ?? 2;
  busyFor((SETTLE_AT[taps - 1] ?? 0) + TAP_MS);
  settling = SETTLE_AT.slice(0, taps).map((at, i) =>
    setTimeout(() => {
      if (i === taps - 1) Haptics.selectionAsync().catch(() => {});
      else Haptics.impactAsync([Medium, Light, Soft][i] ?? Soft).catch(() => {});
    }, at),
  );
}

/** A set was logged: firmer the harder it was. `strength` is 0 to 1. Nothing on web. */
export function setHaptic(strength: number): void {
  if (Platform.OS === 'web') return;
  stopSettling();
  const { Heavy, Medium, Light } = Haptics.ImpactFeedbackStyle;
  const style = strength >= 0.85 ? Heavy : strength >= 0.55 ? Medium : Light;
  busyFor(TAP_MS);
  Haptics.impactAsync(style).catch(() => {});
}

/** The workout was finished and saved. Nothing on web. */
export function successHaptic(): void {
  if (Platform.OS === 'web') return;
  stopSettling();
  busyFor(3 * TAP_MS);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** A light tap: a muscle was picked, or the body map settled after a turn. Nothing on web. */
export function lightHaptic(): void {
  if (Platform.OS === 'web' || until(restUntil) > 0) return;
  busyFor(TAP_MS);
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Three even knocks, unlike anything else in the app: when each comes, in milliseconds. */
const REST_AT = [0, 220, 440] as const;

/**
 * Rest is over. Waits for a haptic that is still playing, and logging a set cuts it short. Nothing
 * on web.
 */
export function restHaptic(): void {
  if (Platform.OS === 'web') return;
  const wait = until(busyUntil);
  restUntil = Date.now() + wait + REST_AT[2] + TAP_MS;
  busyUntil = restUntil;
  settling.push(
    ...REST_AT.map((at) =>
      setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }, wait + at),
    ),
  );
}
