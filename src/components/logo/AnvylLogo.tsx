import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/**
 * The Anvyl mark ("Blocks", chosen in step 3.5): an anvil built from three separate blocks,
 * the face with its horn, the waist and the base. One filled path on a 48-unit grid with
 * no part thinner than 4 units, so it reads from 24 px up and works in any one color.
 */
export const ANVYL_MARK_PATH = 'M2 8 H46 V18 H12 Z M18 22 H36 V30 H18 Z M14 34 H40 L44 42 H10 Z';

export type AnvylLogoProps = {
  size: number;
  color: string;
  /** Screen-reader label. Leave out when the mark sits inside a labelled control. */
  accessibilityLabel?: string;
};

export function AnvylLogo({ size, color, accessibilityLabel }: AnvylLogoProps) {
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
        <Path d={ANVYL_MARK_PATH} fill={color} />
      </Svg>
    </View>
  );
}
