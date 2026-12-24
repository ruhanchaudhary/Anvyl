import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo } from 'react';
import { PixelRatio, View } from 'react-native';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '../../theme';
import { approach, clamp01, hexToRgb } from '../heat';
import type { Look } from '../presets';
import { useFrameLoop, type FrameStats } from '../useFrameLoop';
import { anvilShader } from './shader';

export type BurningAnvilProps = {
  /** 0 (cold steel) to 1 (white-hot). */
  heat: number;
  look: Look;
  /** The canvas. The anvil itself takes about 70% of the smaller side, leaving room for light. */
  width: number;
  height: number;
  /** Steady glow: no pulse, drift or mist. */
  reduceMotion: boolean;
  /** No mist, simpler texture and half the frames, for slower phones. */
  lite: boolean;
  /** False pauses every animation. */
  active: boolean;
  onStats?: (stats: SharedValue<FrameStats>) => void;
};

const HEAT_FLOW = 0.45;
const MARK_SIZE = 48;

function compile(lite: boolean) {
  const effect = Skia.RuntimeEffect.Make(anvilShader(lite));
  if (!effect) throw new Error('Skia could not compile the anvil shader');
  return effect;
}

/** The Anvyl mark as heated metal. One canvas and one shader, driven by the animation thread. */
export function BurningAnvil({
  heat,
  look,
  width,
  height,
  reduceMotion,
  lite,
  active,
  onStats,
}: BurningAnvilProps) {
  const { colors } = useTheme();
  const effect = useMemo(() => compile(lite), [lite]);

  const goalHeat = useSharedValue(clamp01(heat));
  const shownHeat = useSharedValue(clamp01(heat));
  useEffect(() => goalHeat.set(clamp01(heat)), [heat, goalHeat]);
  const phase = useSharedValue(0);
  const time = useSharedValue(0);
  const skipped = useSharedValue(0);
  const pulseRate = (look.pulseSpeed / 60) * Math.PI * 2;

  const step = useCallback(
    (seconds: number) => {
      'worklet';
      const target = goalHeat.get();
      const shown = shownHeat.get();
      const moving = shown !== target;
      if (moving) shownHeat.set(approach(shown, target, seconds, HEAT_FLOW));
      // Cold steel, or reduce motion: nothing changes, so nothing is redrawn.
      if (reduceMotion || shown < 0.01) return;
      const waited = skipped.get() + seconds;
      if (lite && !moving && waited < 1 / 35) {
        skipped.set(waited);
        return;
      }
      skipped.set(0);
      phase.set((phase.get() + waited * pulseRate) % (Math.PI * 2));
      time.set(time.get() + waited);
    },
    [goalHeat, shownHeat, phase, time, skipped, pulseRate, reduceMotion, lite],
  );
  const stats = useFrameLoop(active, step);
  useEffect(() => onStats?.(stats), [onStats, stats]);

  const scale = (Math.min(width, height) * 0.7) / MARK_SIZE;
  const fixed = useMemo(() => {
    const [c0, c1, c2, c3, c4] = colors.heat;
    return {
      uSize: [width, height],
      // The mark sits a little low in its 48-unit grid, so center the drawing itself.
      uOrigin: [width / 2 - 24 * scale, height / 2 - 25 * scale],
      uScale: scale,
      uSoft: 0.6 / (scale * PixelRatio.get()),
      uGlow: 0.4 + look.glowSize * 9 * (lite ? 0.6 : 1),
      uMist: reduceMotion ? 0 : look.mist,
      cLight: [...hexToRgb(colors.steel.anvilLight)],
      cFace: [...hexToRgb(colors.steel.anvilFace)],
      cDark: [...hexToRgb(colors.steel.anvilDark)],
      cFirst: [...hexToRgb(colors.steel.firstGlow)],
      c0: [...hexToRgb(c0)],
      c1: [...hexToRgb(c1)],
      c2: [...hexToRgb(c2)],
      c3: [...hexToRgb(c3)],
      c4: [...hexToRgb(c4)],
    };
  }, [colors, width, height, scale, look.glowSize, look.mist, reduceMotion, lite]);

  const uniforms = useDerivedValue(() => {
    const h = shownHeat.get();
    return {
      ...fixed,
      uHeat: h,
      uBeat: reduceMotion ? 0 : Math.sin(phase.get()) * h * h * 0.6,
      uTime: time.get(),
    };
  });

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Burning anvil, heat ${Math.round(clamp01(heat) * 100)} of 100`}
    >
      <Canvas style={{ width, height }} colorSpace="srgb">
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
