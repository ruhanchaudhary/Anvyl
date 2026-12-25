/**
 * Color tokens. Dark is the default and only scheme for now; a light scheme is added later
 * as another object of the same `ColorScheme` shape (see index.ts).
 *
 * "Heat means work": the interface is cool steel. The heat scale is reserved for training
 * effort and progress, never for decoration or ordinary buttons. Warnings and errors have
 * their own colors and always come with a text label.
 */
export type ColorScheme = {
  /** Screen background: near-black steel. */
  bg: string;
  /** Cards and grouped content. */
  surface: string;
  /** Controls sitting on a surface: stepper buttons, pressed cards. */
  surfaceRaised: string;
  /** Pressed state of a raised control. */
  surfacePressed: string;
  /** Hairline borders. */
  border: string;
  /** Borders that must be seen: secondary buttons, chips, the field being typed in. */
  borderStrong: string;
  /** The same over a workout's ember glow, where it stays at least 4.5:1. See `glowTheme`. */
  borderOnGlow: string;
  /** Main text and hero numbers. */
  text: string;
  /** Labels, units and secondary text. At least 4.5:1 on every surface. */
  textMuted: string;
  /** Disabled text. Exempt from 4.5:1, but kept at 3:1 so it is still readable. */
  textDisabled: string;
  /** Primary button fill: pale steel. */
  primary: string;
  primaryPressed: string;
  /** Text on the primary fill. */
  onPrimary: string;
  /** Warning text and marks. Always paired with the word "Warning". */
  warning: string;
  /** Error text and marks. Always paired with the word "Error". */
  danger: string;
  /**
   * Red outline and star on the exercises of the user's split, always with the words "In your
   * split". Not a heat stop and not the error color. For graphics only: 3:1, not 4.5:1.
   */
  highlight: string;
  /**
   * Heat scale, coolest to hottest: dull ember, orange, pale white-hot.
   * Only for effort and progress, and always next to a number or label.
   */
  heat: readonly [string, string, string, string, string];
  /**
   * How much an exercise uses a muscle: its target, then secondary level 1 and 2. Only for picking
   * and showing an exercise's muscles, never for effort, and always next to the level's name.
   */
  muscleLevel: Readonly<Record<'primary' | 1 | 2, string>>;
  /** Unheated metal in the body map and the anvil. The glow itself uses `heat`. */
  steel: {
    /** The body behind the muscles, and its rim. */
    body: string;
    bodyRim: string;
    /** A tracked muscle at no heat, lit from above. */
    muscleLight: string;
    muscleDark: string;
    /** Parts of the body we don't track: flatter and darker than a cold muscle. */
    untracked: string;
    /** Around every muscle. At least 3:1 on `bg`, so a cold muscle can still be seen. */
    outline: string;
    outlineUntracked: string;
    /** The anvil's faces: lit edge, face and shadow. */
    anvilLight: string;
    anvilFace: string;
    anvilDark: string;
    /** The first dull red of heating metal, below the coolest heat stop. */
    firstGlow: string;
  };
};

export const darkColors: ColorScheme = {
  bg: '#0B0D10',
  surface: '#14171B',
  surfaceRaised: '#1E2228',
  surfacePressed: '#292E35',
  border: '#272C33',
  borderStrong: '#5A626D',
  borderOnGlow: '#949DA8',
  text: '#E8EBEF',
  textMuted: '#A0A9B3',
  textDisabled: '#6E7680',
  primary: '#CDD5DE',
  primaryPressed: '#AEB8C3',
  onPrimary: '#0B0D10',
  warning: '#E5D25A',
  danger: '#FF7D96',
  highlight: '#F02D4B',
  heat: ['#BF4E2D', '#D85F2B', '#F0812F', '#F8B266', '#FFEBCF'],
  muscleLevel: { primary: '#63E6F5', 1: '#35A871', 2: '#9B6CF5' },
  steel: {
    body: '#13171C',
    bodyRim: '#2C343D',
    muscleLight: '#4C5662',
    muscleDark: '#323A44',
    untracked: '#1F252C',
    outline: '#71808F',
    outlineUntracked: '#39424C',
    anvilLight: '#A9B6C4',
    anvilFace: '#4A545F',
    anvilDark: '#1C2127',
    firstGlow: '#4F160D',
  },
};
