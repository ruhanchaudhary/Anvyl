import { darkColors, type ColorScheme } from './colors';
import { layout, maxNumberScale, motion, radius, space, type } from './tokens';

export type Theme = {
  scheme: 'dark' | 'light';
  colors: ColorScheme;
  space: typeof space;
  radius: typeof radius;
  type: typeof type;
  motion: typeof motion;
  layout: typeof layout;
  maxNumberScale: number;
};

export const darkTheme: Theme = {
  scheme: 'dark',
  colors: darkColors,
  space,
  radius,
  type,
  motion,
  layout,
  maxNumberScale,
};

/**
 * The active theme. Dark is the only scheme for now. To add light: define `lightColors`
 * with the same `ColorScheme` shape, build `lightTheme`, and choose between them here
 * (from a setting or `useColorScheme()`). Components already read everything from this
 * hook, so they need no changes.
 */
export function useTheme(): Theme {
  return darkTheme;
}

export type { ColorScheme } from './colors';
