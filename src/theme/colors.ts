/**
 * Color tokens. Dark is the default and only scheme for now; a light scheme can be added
 * later as another object of the same `ColorScheme` shape.
 *
 * "Heat means work": the interface is cool steel. The heat scale is reserved for training
 * effort and progress, never for decoration or ordinary buttons.
 */
export type ColorScheme = {
  /** Screen background: near-black steel. */
  bg: string;
  /** Cards and grouped content. */
  surface: string;
  /** Controls sitting on a surface (stepper buttons, chips). */
  surfaceRaised: string;
  /** Hairline borders. */
  border: string;
  /** Borders that must be seen: focused fields, outlines of secondary buttons. */
  borderStrong: string;
  /** Main text and hero numbers. */
  text: string;
  /** Labels, units and secondary text. Still 4.5:1 on every surface. */
  textMuted: string;
  /** Primary button fill: pale steel. */
  primary: string;
  /** Text on the primary fill. */
  onPrimary: string;
  /** Heat scale, coolest to hottest. Only for effort and progress. */
  heat: {
    ember: string;
    orange: string;
    whiteHot: string;
  };
};

export const darkColors: ColorScheme = {
  bg: '#0B0D10',
  surface: '#14171B',
  surfaceRaised: '#1C2026',
  border: '#272C33',
  borderStrong: '#3B424B',
  text: '#E8EBEF',
  textMuted: '#A0A9B3',
  primary: '#CDD5DE',
  onPrimary: '#0B0D10',
  heat: {
    ember: '#B5482A',
    orange: '#F0812F',
    whiteHot: '#FFEBCF',
  },
};
