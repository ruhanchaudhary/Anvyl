import type { TextStyle } from 'react-native';

/** Spacing on an 8-point grid, with 4 for tight gaps. */
export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Corner radius. Cards are softly rounded; buttons, chips and stepper buttons are round. */
export const radius = {
  sm: 8,
  md: 12,
  card: 16,
  pill: 999,
} as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

/**
 * Type scale. System font throughout. Numbers are the heroes: big, bold and with
 * fixed-width (tabular) digits so they don't shift as they change. Labels and units are
 * small and quiet.
 */
export const type = {
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  labelStrong: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  number: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '700',
    letterSpacing: -1.5,
    fontVariant: tabular,
  },
  numberSmall: { fontSize: 28, lineHeight: 34, fontWeight: '700', fontVariant: tabular },
  unit: { fontSize: 14, lineHeight: 18, fontWeight: '500' },
  glyph: { fontSize: 28, lineHeight: 32, fontWeight: '500' },
  tab: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} as const satisfies Record<string, TextStyle>;

/** The largest a font-size setting may scale hero numbers, so a stepper row still fits. */
export const maxNumberScale = 1.3;

/** Motion. Feedback starts on touch and never waits for an animation to finish. */
export const motion = {
  durationFast: 90,
  durationBase: 180,
  /** Pressable cards and stepper buttons shrink this much while held. */
  pressedScale: 0.96,
  /** The Today logo button sinks further, then springs back: weighty but quick. */
  heavyPressedScale: 0.92,
  /** The anvil lifting from Today into a workout, and settling back. Opening the screen adds about
   * 0.1 s before the lift, and the whole must stay under 0.6 s. */
  durationLift: 440,
  durationSettle: 320,
  /** A slow, heavy start and a long, soft landing (a cubic bezier). */
  liftCurve: [0.5, 0.02, 0.12, 1],
  /** A workout opening from its row in Profile, and going back. Both stay under 0.4 s. */
  durationOpen: 300,
  durationClose: 240,
  /** Moves on the first frame and lands softly. */
  openCurve: [0.3, 0.1, 0.12, 1],
  springSpeed: 24,
  springBounciness: 6,
} as const;

export const layout = {
  /** Content never gets wider than this on web or tablets, so lines stay readable. */
  maxContentWidth: 640,
  /** Smallest touch target for ordinary controls. */
  minTouchTarget: 44,
  /** Touch target for stepper buttons: big enough for sweaty, one-handed use. */
  stepperTarget: 56,
  /** Height of primary and secondary buttons. */
  buttonHeight: 56,
  hairline: 1,
  /** Heat swatch and indicator sizes. */
  dot: 10,
  indicator: 3,
  /** The Anvyl mark: hero size on Today, and the smallest size it must still read at. */
  logoHero: 200,
  logoSmall: 24,
  /** Icons: one size and stroke for the whole set. */
  icon: 24,
  iconStroke: 2,
  /** Profile photo circle. */
  avatar: 48,
  /** The body map hero takes this share of the window height, but never less than heroMin. */
  heroFraction: 0.62,
  heroMin: 360,
  /** The body map in the exercise form: tall enough to tap small muscles, with room to scroll. */
  muscleMapPicker: 480,
  /** The anvil above a workout: with the keyboard open, and its smallest and largest height. */
  anvilKeyboard: 72,
  anvilMin: 80,
  anvilMax: 240,
  /** How much a dialog hides what is behind it. */
  scrimOpacity: 0.8,
  /** The line with last time's sets, above the active set. */
  lastSets: 24,
  /** The box of something that can be ticked. */
  tickBox: 28,
  /** The color of a muscle level, next to its name. */
  levelDot: 14,
} as const;
