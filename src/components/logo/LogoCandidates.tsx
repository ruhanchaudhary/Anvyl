import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * Three draft Anvyl marks for step 3.5. One is picked and becomes the app's logo; the other
 * two are then deleted. Each is a single filled path on a 48-unit grid, drawn so no part is
 * thinner than about 4 units (2 px at 24 px), and works in any one color.
 */
export type LogoCandidateId = 'profile' | 'monogram' | 'blocks';

export type LogoCandidate = {
  id: LogoCandidateId;
  letter: 'A' | 'B' | 'C';
  name: string;
  idea: string;
  path: string;
  /** Path has a hole cut out of it, so it needs the even-odd fill rule. */
  evenOdd?: boolean;
};

export const logoCandidates: readonly LogoCandidate[] = [
  {
    id: 'profile',
    letter: 'A',
    name: 'Profile',
    idea: 'A solid anvil seen from the side: pointed horn, narrow waist, wide base.',
    path: 'M15 10 H46 V19 C41 19 36 21 34 27 V31 L41 36 V42 H7 V36 L14 31 V27 C12 21 7 16 2 12 C6 10.5 10 10 15 10 Z',
  },
  {
    id: 'monogram',
    letter: 'B',
    name: 'Monogram',
    idea: 'The letter A with a flat anvil face for its top and a horn on the left.',
    path: 'M2 8 H44 V16 H35 L44 40 H36 L32.6 31 H15.4 L12 40 H4 L13 16 C8 15 4 12 2 8 Z M21 16 H27 L30 24 H18 Z',
    evenOdd: true,
  },
  {
    id: 'blocks',
    letter: 'C',
    name: 'Blocks',
    idea: 'An anvil built from three separate blocks: face with horn, waist and base.',
    path: 'M2 8 H46 V18 H12 Z M18 22 H36 V30 H18 Z M14 34 H40 L44 42 H10 Z',
  },
];

export type LogoMarkProps = {
  candidate: LogoCandidate;
  size: number;
  color: string;
  /** Screen-reader label. Leave out when text next to the mark already names it. */
  accessibilityLabel?: string;
};

export function LogoMark({ candidate, size, color, accessibilityLabel }: LogoMarkProps) {
  // The label goes on a View: on web, react-native-svg passes accessibility props to the DOM.
  const labelled = accessibilityLabel !== undefined;
  return (
    <View
      accessible={labelled}
      accessibilityRole={labelled ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={labelled ? 'yes' : 'no-hide-descendants'}
    >
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path
          d={candidate.path}
          fill={color}
          fillRule={candidate.evenOdd ? 'evenodd' : 'nonzero'}
        />
      </Svg>
    </View>
  );
}
