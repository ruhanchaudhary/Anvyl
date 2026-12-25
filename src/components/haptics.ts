import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * A light tick for small value changes (stepper +/-). Does nothing on web.
 * Fire and forget: never awaited, so it can't delay the change itself.
 */
export function stepHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => {});
}

/** A firmer thump for big actions, such as pressing the Today logo. Does nothing on web. */
export function heavyHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

let settling: ReturnType<typeof setTimeout>[] = [];

/** Stops the light taps still to come, so they never overlap another set's haptic. */
function stopSettling(): void {
  settling.forEach(clearTimeout);
  settling = [];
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
  if (reduceMotion) return;
  const taps = SETTLE_TAPS[Math.min(Math.max(level, 1), SETTLE_TAPS.length) - 1] ?? 2;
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
  Haptics.impactAsync(style).catch(() => {});
}

/** The workout was finished and saved. Nothing on web. */
export function successHaptic(): void {
  if (Platform.OS === 'web') return;
  stopSettling();
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** A light tap: a muscle was picked, or the body map settled after a turn. Nothing on web. */
export function lightHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
