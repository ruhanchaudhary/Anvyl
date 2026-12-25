import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import {
  Easing,
  ReduceMotion,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../../theme';
import type { Pulse } from '../anvil/BurningAnvil';
import { hexToRgb } from '../heat';
import { GLOW_FADE_MS, glowAmount, glowReach, glowState } from './glow';
import { backdropShader } from './shader';

export type HeatBackdropProps = {
  /** The heat level, 0 (Cold) to 4 (White-hot). It glows from 3 (Blazing). */
  level: number;
  /** The anvil's pulse. The glow has no clock of its own, so the two can't drift apart. */
  pulse: Pulse;
  width: number;
  height: number;
  /** How far down the anvil's center is. */
  anvilY: number;
  lite: boolean;
};

/** The ember glow filling the screen behind a hot workout. It only redraws while it changes. */
export function HeatBackdrop({ level, pulse, width, height, anvilY, lite }: HeatBackdropProps) {
  const { colors } = useTheme();
  const effect = useMemo(() => {
    const made = Skia.RuntimeEffect.Make(backdropShader(lite));
    if (!made) throw new Error('Skia could not compile the background shader');
    return made;
  }, [lite]);

  const state = useSharedValue(0);
  const goal = glowState(level);
  useEffect(() => {
    state.set(
      withTiming(goal, {
        duration: GLOW_FADE_MS,
        easing: Easing.inOut(Easing.quad),
        // Skipping the fade would be a sudden change of the whole screen.
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [goal, state]);

  const fixed = useMemo(
    () => ({
      uSize: [width, height],
      uAnvil: anvilY,
      cBg: [...hexToRgb(colors.bg)],
      cEmber: [...hexToRgb(colors.steel.firstGlow)],
    }),
    [colors, width, height, anvilY],
  );
  const { breath } = pulse;
  const uniforms = useDerivedValue(() => ({
    ...fixed,
    uAmount: glowAmount(state.get(), breath.get()),
    uReach: glowReach(state.get()),
  }));

  return (
    <Canvas style={{ width, height }} colorSpace="srgb">
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}
