import { View, type ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../../theme';

/**
 * Anvyl's own icon set. One style for all: a 24-unit grid, 2-unit round-capped strokes, no
 * fills. Icons are decorative; the control around them carries the screen-reader label.
 */
export type IconName =
  | 'today'
  | 'feed'
  | 'progress'
  | 'profile'
  | 'messages'
  | 'settings'
  | 'back'
  | 'close'
  | 'chevronRight'
  | 'plus'
  | 'info'
  | 'more'
  | 'star'
  | 'up'
  | 'down'
  | 'check';

/** A gear outline: 8 teeth around a ring, built once from angles. */
function gearPath(): string {
  const point = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  };
  const parts: string[] = [];
  for (let k = 0; k < 8; k++) {
    const a = k * 45;
    parts.push(point(a - 15, 7), point(a - 8, 9.5), point(a + 8, 9.5), point(a + 15, 7));
  }
  return `M${parts.join(' L')} Z`;
}

const PATHS: Record<Exclude<IconName, 'profile' | 'settings'>, string> = {
  // The anvil, outlined: face with horn, waist, base.
  today: 'M3 5 H21 V9 H8 Z M10 9 V14 M16 9 V14 M7 19 L9 14 H17 L19 19 Z',
  // Two stacked session cards.
  feed: 'M6 4 H18 A2 2 0 0 1 20 6 V9 A2 2 0 0 1 18 11 H6 A2 2 0 0 1 4 9 V6 A2 2 0 0 1 6 4 Z M6 13 H18 A2 2 0 0 1 20 15 V18 A2 2 0 0 1 18 20 H6 A2 2 0 0 1 4 18 V15 A2 2 0 0 1 6 13 Z',
  // A rising line with an arrowhead.
  progress: 'M4 18 L9 12 L13 15 L20 7 M15 7 H20 V12',
  messages:
    'M5 5 H19 A1 1 0 0 1 20 6 V15 A1 1 0 0 1 19 16 H10 L6 20 V16 H5 A1 1 0 0 1 4 15 V6 A1 1 0 0 1 5 5 Z',
  back: 'M15 5 L8 12 L15 19',
  close: 'M6 6 L18 18 M18 6 L6 18',
  chevronRight: 'M9 5 L16 12 L9 19',
  up: 'M5 15 L12 8 L19 15',
  down: 'M5 9 L12 16 L19 9',
  check: 'M5 12.5 L10 17.5 L19 7.5',
  plus: 'M12 5 V19 M5 12 H19',
  info: 'M12 3 A9 9 0 0 1 12 21 A9 9 0 0 1 12 3 Z M12 11 V16 M12 7.5 V7.51',
  star: 'M12 3.5 L14.6 9 L20.5 9.7 L16.1 13.8 L17.3 19.7 L12 16.8 L6.7 19.7 L7.9 13.8 L3.5 9.7 L9.4 9 Z',
  more: 'M5 12 H5.01 M12 12 H12.01 M19 12 H19.01',
};

const GEAR = gearPath();

export type IconProps = {
  name: IconName;
  color: ColorValue;
  size?: number;
};

export function Icon({ name, color, size }: IconProps) {
  const t = useTheme();
  const px = size ?? t.layout.icon;
  const stroke = {
    stroke: color,
    strokeWidth: t.layout.iconStroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Svg width={px} height={px} viewBox="0 0 24 24">
        {name === 'profile' ? (
          <>
            <Circle cx={12} cy={8} r={4} {...stroke} />
            <Path d="M4 20 C4 16 8 14 12 14 C16 14 20 16 20 20" {...stroke} />
          </>
        ) : name === 'settings' ? (
          <>
            <Path d={GEAR} {...stroke} />
            <Circle cx={12} cy={12} r={3} {...stroke} />
          </>
        ) : (
          <Path d={PATHS[name]} {...stroke} />
        )}
      </Svg>
    </View>
  );
}
