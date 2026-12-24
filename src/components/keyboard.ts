import { Platform } from 'react-native';

/**
 * Dragging a list or form puts the phone's keyboard away. Not on web: there, any scroll counts
 * as a drag, including the browser bringing a tapped field into view, so the field would lose
 * focus at once.
 */
export const keyboardDismissMode = Platform.OS === 'web' ? 'none' : 'on-drag';
