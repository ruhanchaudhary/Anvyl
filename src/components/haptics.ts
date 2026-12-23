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
