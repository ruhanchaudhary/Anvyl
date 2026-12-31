import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { PixelRatio, View } from 'react-native';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '../../theme';
import { approach, clamp01, FLARE_GAP, flaredHeat, hexToRgb } from '../heat';
import { ANVIL_MARK_SHARE, type Look } from '../presets';
import { useFrameLoop, type FrameStats } from '../useFrameLoop';
import { anvilShader } from './shader';

/** A brief burst on top of the heat. A new `id` starts one; `strength` is 0 to 1. */
export type Flare = { id: number; strength: number };

/** The anvil's pulse, for anything that moves in time with it. The anvil writes it. */
export type Pulse = {
  /** -1 to 1, and 0 when calm or with reduce motion. */
  breath: SharedValue<number>;
};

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
  flare?: Flare | null;
  /** Lets the pulse and drift ease to a stop, after which nothing is redrawn. The glow stays. */
  calm?: boolean;
  /** Changes heat very slowly, like metal left to cool. */
  cooling?: boolean;
  pulse?: Pulse;
  /** Called once, when it is there to be seen. */
  onReady?: () => void;
  onStats?: (stats: SharedValue<FrameStats>) => void;
};

const HEAT_FLOW = 0.45;
/** The same for metal left to cool after a workout: about half a minute to go cold. */
const COOLING_FLOW = 7;
/** Seconds a flare takes to rise and to fade. Both ease, so the light never jumps. */
const FLARE_RISE = 0.06;
const FLARE_FADE = 0.55;
/** How much a flare adds to the pulse, which brightens metal that is already hot. */
const FLARE_BEAT = 1.6;
const CALM_FLOW = 0.9;
/** Eases a change of pulse speed, so the pulse never skips. */
const PULSE_FLOW = 1;
const MARK_SIZE = 48;

type Effect = NonNullable<ReturnType<typeof Skia.RuntimeEffect.Make>>;
/** Compiled once each, so a second anvil (the workout's, after Today's) appears at once. */
const compiled = new Map<boolean, Effect>();

function compile(lite: boolean): Effect {
  const ready = compiled.get(lite);
  if (ready) return ready;
  const effect = Skia.RuntimeEffect.Make(anvilShader(lite));
  if (!effect) throw new Error('Skia could not compile the anvil shader');
  compiled.set(lite, effect);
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
  flare = null,
  calm = false,
  cooling = false,
  pulse,
  onReady,
  onStats,
}: BurningAnvilProps) {
  const { colors } = useTheme();
  const effect = useMemo(() => compile(lite), [lite]);

  const goalHeat = useSharedValue(clamp01(heat));
  const shownHeat = useSharedValue(clamp01(heat));
  const flow = cooling ? COOLING_FLOW : HEAT_FLOW;
  useEffect(() => {
    goalHeat.set(clamp01(heat));
    // Nobody is watching a paused anvil, so it is already at the right heat when it comes back.
    if (!active) shownHeat.set(clamp01(heat));
  }, [heat, active, goalHeat, shownHeat]);
  // A flare raises `flareGoal`, which fades; the light shown follows it, so a second flare during
  // the first adds to it smoothly.
  const flareGoal = useSharedValue(0);
  const shownFlare = useSharedValue(0);
  const flareId = flare?.id;
  const flareStrength = flare?.strength ?? 0;
  const flaredAt = useRef(-Infinity);
  useEffect(() => {
    if (flareId === undefined || reduceMotion) return;
    const now = performance.now() / 1000;
    if (now - flaredAt.current < FLARE_GAP) return;
    flaredAt.current = now;
    flareGoal.set(Math.max(flareGoal.get(), clamp01(flareStrength)));
  }, [flareId, flareStrength, reduceMotion, flareGoal]);
  const goalEnergy = useSharedValue(calm ? 0 : 1);
  const energy = useSharedValue(calm ? 0 : 1);
  useEffect(() => goalEnergy.set(calm ? 0 : 1), [calm, goalEnergy]);
  const phase = useSharedValue(0);
  const time = useSharedValue(0);
  const skipped = useSharedValue(0);
  const pulseSpeed = look.pulseSpeed;
  const shownSpeed = useSharedValue(pulseSpeed);
  const breath = pulse?.breath;

  const step = useCallback(
    (seconds: number) => {
      'worklet';
      const target = goalHeat.get();
      const shown = shownHeat.get();
      if (shown !== target) shownHeat.set(approach(shown, target, seconds, flow));
      const flaring = flareGoal.get() > 0 || shownFlare.get() > 0;
      if (flaring) {
        shownFlare.set(approach(shownFlare.get(), flareGoal.get(), seconds, FLARE_RISE));
        flareGoal.set(approach(flareGoal.get(), 0, seconds, FLARE_FADE));
      }
      if (energy.get() !== goalEnergy.get()) {
        energy.set(approach(energy.get(), goalEnergy.get(), seconds, CALM_FLOW));
      }
      const speed = approach(shownSpeed.get(), pulseSpeed, seconds, PULSE_FLOW);
      if (shownSpeed.get() !== speed) shownSpeed.set(speed);
      const moving = shown !== target || flaring;
      // Cold steel, calm or reduce motion: nothing changes, so nothing is redrawn.
      if (reduceMotion || (shown < 0.01 && !flaring) || energy.get() === 0) {
        if (breath && breath.get() !== 0) breath.set(0);
        return;
      }
      const waited = skipped.get() + seconds;
      if (lite && !moving && waited < 1 / 35) {
        skipped.set(waited);
        return;
      }
      skipped.set(0);
      const pace = waited * energy.get();
      phase.set((phase.get() + pace * (speed / 60) * Math.PI * 2) % (Math.PI * 2));
      time.set(time.get() + pace);
      breath?.set(Math.sin(phase.get()) * energy.get());
    },
    [
      goalHeat,
      shownHeat,
      flareGoal,
      shownFlare,
      goalEnergy,
      energy,
      phase,
      time,
      skipped,
      pulseSpeed,
      shownSpeed,
      breath,
      reduceMotion,
      lite,
      flow,
    ],
  );
  const stats = useFrameLoop(active, step);
  useEffect(() => onStats?.(stats), [onStats, stats]);
  useEffect(() => onReady?.(), [onReady]);

  const scale = (Math.min(width, height) * ANVIL_MARK_SHARE) / MARK_SIZE;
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
    const burst = reduceMotion ? 0 : shownFlare.get();
    const h = flaredHeat(shownHeat.get(), burst);
    const beat = reduceMotion ? 0 : Math.sin(phase.get()) * h * h * 0.6 * energy.get();
    return {
      ...fixed,
      uHeat: h,
      uBeat: beat + burst * FLARE_BEAT,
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
