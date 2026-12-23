import { Platform } from 'react-native';

/**
 * DRAFT for step 3, stage 1. Two candidate directions for type, spacing and shape, shown
 * side by side in the dev gallery. Once one is picked, it becomes the real tokens and this
 * file is deleted. Colors are shared by both (see colors.ts).
 */
export type Direction = {
  id: 'machined' | 'forged';
  name: string;
  summary: string;
  space: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { card: number; control: number };
  borderWidth: number;
  type: {
    /** Fixed-width digits: monospace face, or proportional face with tabular figures. */
    numberFamily: string | undefined;
    numberWeight: '500' | '600' | '700';
    numberSize: number;
    numberLetterSpacing: number;
    titleSize: number;
    titleWeight: '600' | '700';
    labelSize: number;
    labelUppercase: boolean;
    labelLetterSpacing: number;
    bodySize: number;
  };
  /** Machined uses a rule under the header; forged uses a large title alone. */
  headerRule: boolean;
  /** Circular or square stepper buttons. */
  stepperShape: 'square' | 'round';
};

const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});

export const DIRECTIONS: readonly Direction[] = [
  {
    id: 'machined',
    name: 'A. Machined',
    summary:
      'Tight 4-point grid, near-square corners, hairline borders. Numbers in a monospace face, labels in small spaced capitals. Reads like a gauge.',
    space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
    radius: { card: 4, control: 4 },
    borderWidth: 1,
    type: {
      numberFamily: mono,
      numberWeight: '500',
      numberSize: 40,
      numberLetterSpacing: -1,
      titleSize: 22,
      titleWeight: '600',
      labelSize: 11,
      labelUppercase: true,
      labelLetterSpacing: 1.2,
      bodySize: 15,
    },
    headerRule: true,
    stepperShape: 'square',
  },
  {
    id: 'forged',
    name: 'B. Forged',
    summary:
      'Roomier 8-point grid, softer rounded corners, surfaces separated by tone more than lines. Numbers in the bold system face with tabular figures, labels in sentence case.',
    space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
    radius: { card: 16, control: 28 },
    borderWidth: 0,
    type: {
      numberFamily: undefined,
      numberWeight: '700',
      numberSize: 44,
      numberLetterSpacing: -1.5,
      titleSize: 32,
      titleWeight: '700',
      labelSize: 13,
      labelUppercase: false,
      labelLetterSpacing: 0,
      bodySize: 16,
    },
    headerRule: false,
    stepperShape: 'round',
  },
];
