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

/** A set was logged: firmer the harder it was. `strength` is 0 to 1. Nothing on web. */
export function setHaptic(strength: number): void {
  if (Platform.OS === 'web') return;
  const { Heavy, Medium, Light } = Haptics.ImpactFeedbackStyle;
  const style = strength >= 0.85 ? Heavy : strength >= 0.55 ? Medium : Light;
  Haptics.impactAsync(style).catch(() => {});
}

/** The workout was finished and saved. Nothing on web. */
export function successHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** A light tap: a muscle was picked, or the body map settled after a turn. Nothing on web. */
export function lightHaptic(): void {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
