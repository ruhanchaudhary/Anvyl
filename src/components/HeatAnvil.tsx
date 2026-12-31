import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../theme';
import { metalOf } from './heatLook';
import { ANVYL_MARK_PATH } from './logo/AnvylLogo';

/** How far the light reaches past the 48-unit mark, on every side. */
const SPILL = 16;

export type HeatAnvilProps = {
  size: number;
  /** 0 (Cold) to 4 (White-hot). Always show its name beside the anvil. */
  level: number;
};

/**
 * The Blocks anvil in the color of a heat level, drawn once and still, so a long list can have one in
 * every row. The live one is `Anvil`.
 */
export const HeatAnvil = memo(function HeatAnvil({ size, level }: HeatAnvilProps) {
  const t = useTheme();
  const { edge, face, side, base, glow } = metalOf(t.colors, level);
  // On web every drawing shares one page, so equal levels share a name.
  const [heat, light] = [`anvil-heat-${level}`, `anvil-light-${level}`];
  const spill = (size * SPILL) / 48;
  const drawn = size + 2 * spill;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: size }}
    >
      {/* The light spills out of the box without taking up room. */}
      <View style={{ position: 'absolute', left: -spill, top: -spill }}>
        <Svg
          width={drawn}
          height={drawn}
          viewBox={`${-SPILL} ${-SPILL} ${48 + 2 * SPILL} ${48 + 2 * SPILL}`}
        >
          <Defs>
            <LinearGradient id={heat} x1="0" y1="8" x2="0" y2="42" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={face} />
              <Stop offset="0.3" stopColor={face} />
              <Stop offset="0.6" stopColor={side} />
              <Stop offset="1" stopColor={base} />
            </LinearGradient>
            <RadialGradient id={light} cx="26" cy="17" r="32" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={side} stopOpacity={glow} />
              <Stop offset="0.55" stopColor={side} stopOpacity={glow * 0.32} />
              <Stop offset="1" stopColor={side} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {glow > 0 ? (
            <Rect
              x={-SPILL}
              y={-SPILL}
              width={48 + 2 * SPILL}
              height={48 + 2 * SPILL}
              fill={`url(#${light})`}
            />
          ) : null}
          <Path d={ANVYL_MARK_PATH} fill={`url(#${heat})`} />
          <Path d="M2 8 H46 V9.4 H3.4 Z" fill={edge} />
        </Svg>
      </View>
    </View>
  );
});
