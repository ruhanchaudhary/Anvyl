import {
  BlendMode,
  Canvas,
  createPicture,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Picture,
  Skia,
  TileMode,
  type SkCanvas,
  type SkColor,
  type SkPaint,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import {
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { lightHaptic } from '../../components/haptics';
import { MUSCLE_KEYS, type MuscleKey } from '../../db/types';
import {
  groupByLevel,
  MUSCLE_LEVEL_NAMES,
  MUSCLE_NAMES,
  muscleList,
  type MuscleLevels,
} from '../../library/labels';
import { useTheme } from '../../theme';
import {
  approach,
  clamp01,
  fadeToBack,
  heatColor,
  hexToRgb,
  isBack,
  pulseShare,
  settleTurn,
  smoothstep,
  turnView,
  type Rgb,
} from '../heat';
import { BODY_LOOK_DEFAULT, type Look } from '../presets';
import { useFrameLoop, type FrameStats } from '../useFrameLoop';
import { getFigure, VIEW_HEIGHT, VIEW_WIDTH, type BodySex, type BodySide } from './artwork';
import { keepHalos, keepSide, type BakedSide, type Sprites } from './bake';
import { muscleAt } from './hit';
import { muscleShader } from './muscleShader';

export type MuscleHeat = Readonly<Partial<Record<MuscleKey, number>>>;

export type BodyMapProps = {
  sex: BodySex;
  side: BodySide;
  onSideChange: (side: BodySide) => void;
  /** Outlined, if any. */
  selected?: MuscleKey | null;
  /** A muscle was tapped, or null for a tap beside the muscles. Leave out to ignore taps. */
  onSelect?: (muscle: MuscleKey | null) => void;
  /** The figure keeps its shape and is centered in this space. */
  width: number;
  height: number;
  /** Steady glow, and a fade between front and back instead of a turn. */
  reduceMotion: boolean;
  /** Cheaper glow for slower phones. */
  lite: boolean;
  /** False pauses every animation. */
  active: boolean;
  /** Receives frame timing, for the lab's readout. */
  onStats?: (stats: SharedValue<FrameStats>) => void;
} & (
  | {
      /** Training effort per muscle, 0 (cold steel) to 1 (white-hot). Missing means cold. */
      heat: MuscleHeat;
      look?: Look;
      levels?: undefined;
    }
  | {
      /** Instead of heat: how much an exercise uses each muscle, in the level colors. Never pulses. */
      levels: MuscleLevels;
      look?: Look;
      heat?: undefined;
    }
);

/** Seconds for heat to flow most of the way to a new value. */
const HEAT_FLOW = 0.35;
const SPRING = { damping: 15, stiffness: 130, mass: 1 };
const FADE = { duration: 260 };

/**
 * The glowing body map. All drawing and motion runs on the animation thread, in one canvas.
 * Everything about the artwork stays inside this folder, so it can be swapped without changing
 * these props.
 */
export function BodyMap({
  sex,
  side,
  onSideChange,
  heat,
  levels,
  selected = null,
  onSelect,
  look = BODY_LOOK_DEFAULT,
  width,
  height,
  reduceMotion,
  lite,
  active,
  onStats,
}: BodyMapProps) {
  const { colors } = useTheme();
  const scale = Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT);
  const left = (width - VIEW_WIDTH * scale) / 2;
  const top = (height - VIEW_HEIGHT * scale) / 2;

  // Baked once per body and size, and kept. Three pixels per point is as sharp as any phone shows.
  const pixelsPerUnit = scale * Math.min(PixelRatio.get(), 3);
  const sides = useMemo(
    () => ({
      front: keepSide(getFigure(sex, 'front'), colors.steel, pixelsPerUnit),
      back: keepSide(getFigure(sex, 'back'), colors.steel, pixelsPerUnit),
    }),
    [sex, colors.steel, pixelsPerUnit],
  );
  const glowSize = lite ? look.glowSize * 0.6 : look.glowSize;
  const halos = useMemo(
    () => ({
      front: keepHalos(sides.front.muscles, glowSize),
      back: keepHalos(sides.back.muscles, glowSize),
    }),
    [sides, glowSize],
  );

  const byLevel = levels !== undefined;
  const goal = useMemo(
    () => MUSCLE_KEYS.map((key) => (levels ? (levels[key] ? 1 : 0) : clamp01(heat[key] ?? 0))),
    [heat, levels],
  );
  const goalHeat = useSharedValue(goal);
  const shownHeat = useSharedValue(goal);
  useEffect(() => goalHeat.set(goal), [goal, goalHeat]);
  /** Red, green and blue per muscle, one after the other. Only used by level. */
  const goalTints = useMemo(
    () =>
      MUSCLE_KEYS.flatMap((key) => {
        const level = levels?.[key];
        return level === undefined ? [0, 0, 0] : hexToRgb(colors.muscleLevel[level]);
      }),
    [levels, colors.muscleLevel],
  );
  const goalTint = useSharedValue(goalTints);
  const shownTint = useSharedValue(goalTints);
  useEffect(() => goalTint.set(goalTints), [goalTints, goalTint]);

  /** Where the pulse is in its cycle, in radians. */
  const phase = useSharedValue(0);
  // The pulse means effort, so levels never have it.
  const pulsing = !reduceMotion && !byLevel;
  const pulseRate = (look.pulseSpeed / 60) * Math.PI * 2;
  /** Moves the uneven heat inside the metal. */
  const time = useSharedValue(0);
  const skipped = useSharedValue(0);

  const step = useCallback(
    (seconds: number) => {
      'worklet';
      const target = goalHeat.get();
      const shown = shownHeat.get();
      let moving = false;
      let hot = false;
      for (let i = 0; i < target.length; i++) {
        if (shown[i] !== target[i]) moving = true;
        if ((shown[i] ?? 0) > 0.3) hot = true;
      }
      if (moving) {
        shownHeat.set(shown.map((h, i) => approach(h, target[i] ?? 0, seconds, HEAT_FLOW)));
      }
      if (byLevel) {
        const to = goalTint.get();
        const from = shownTint.get();
        const next = from.map((c, i) => {
          const muscle = Math.floor(i / 3);
          // A muscle that was just removed fades out in the color it had.
          if (target[muscle] === 0) return c;
          const color = to[i] ?? 0;
          return shown[muscle] === 0 ? color : approach(c, color, seconds, HEAT_FLOW);
        });
        if (next.some((c, i) => c !== from[i])) shownTint.set(next);
      }
      // With nothing hot, or reduce motion on, nothing changes, so nothing is redrawn.
      if (!pulsing || !hot) return;
      const waited = skipped.get() + seconds;
      // The pulse is slow, so lite mode redraws it at half the rate.
      if (lite && !moving && waited < 1 / 35) {
        skipped.set(waited);
        return;
      }
      skipped.set(0);
      phase.set((phase.get() + waited * pulseRate) % (Math.PI * 2));
      time.set(time.get() + waited);
    },
    [
      goalHeat,
      shownHeat,
      goalTint,
      shownTint,
      byLevel,
      phase,
      time,
      skipped,
      pulsing,
      pulseRate,
      lite,
    ],
  );
  const stats = useFrameLoop(active, step);
  useEffect(() => onStats?.(stats), [onStats, stats]);

  // Turning. `turn` counts half turns: 0 front, 1 back, 2 front again.
  const firstTurn = side === 'back' ? 1 : 0;
  const turn = useSharedValue(firstTurn);
  const turnGoal = useSharedValue(firstTurn);
  const dragging = useSharedValue(false);

  const settle = useCallback(
    (target: number, velocity: number) => {
      'worklet';
      turnGoal.set(target);
      turn.set(
        reduceMotion ? withTiming(target, FADE) : withSpring(target, { ...SPRING, velocity }),
      );
    },
    [reduceMotion, turn, turnGoal],
  );

  // The Front / Back button, or anything else that changes `side` from outside.
  const lastSide = useRef(side);
  useEffect(() => {
    if (lastSide.current === side) return;
    lastSide.current = side;
    const target = turnGoal.get();
    if (isBack(target) !== (side === 'back')) settle(isBack(target) ? target - 1 : target + 1, 0);
  }, [side, settle, turnGoal]);

  const reportSide = useCallback(
    (back: boolean) => {
      const next: BodySide = back ? 'back' : 'front';
      lastSide.current = next;
      onSideChange(next);
    },
    [onSideChange],
  );

  useAnimatedReaction(
    () => !dragging.get() && Math.abs(turn.get() - turnGoal.get()) < 0.03,
    (settled, before) => {
      if (settled && before === false) scheduleOnRN(lightHaptic);
    },
  );

  /** Dragging this far turns the figure halfway round. */
  const halfTurn = VIEW_WIDTH * scale * 0.9;

  const pick = (x: number, y: number) => {
    if (!onSelect) return;
    const shown: BodySide = isBack(turnGoal.get()) ? 'back' : 'front';
    const point = { x: (x - left) / scale, y: (y - top) / scale };
    const muscle = muscleAt(getFigure(sex, shown), point, 1 / scale);
    if (muscle !== null) lightHaptic();
    onSelect(muscle);
  };
  // Lets the gesture layer keep the same props while what a tap does changes.
  const latest = useRef({ pick, reportSide });
  useEffect(() => {
    latest.current = { pick, reportSide };
  });
  const onTap = useCallback((x: number, y: number) => latest.current.pick(x, y), []);
  const onTurned = useCallback((back: boolean) => latest.current.reportSide(back), []);
  const tappable = onSelect !== undefined;

  // Dull red first, then the heat scale, so a little heat looks dark and not washed out.
  const heatStops = useMemo(
    () => [colors.steel.firstGlow, ...colors.heat].map(hexToRgb),
    [colors.steel.firstGlow, colors.heat],
  );
  const effect = useMemo(() => compile(lite, byLevel), [lite, byLevel]);
  const metalColors = useMemo(() => {
    const { anvilLight, muscleLight, muscleDark, outline, firstGlow } = colors.steel;
    const inOrder = [anvilLight, muscleLight, muscleDark, outline, firstGlow, ...colors.heat];
    return inOrder.flatMap(hexToRgb);
  }, [colors]);
  const paints = useMemo(() => makePaints(colors.bg, colors.text), [colors.bg, colors.text]);
  const selectedIndex = selected === null ? -1 : MUSCLE_KEYS.indexOf(selected);
  const bounds = useMemo(() => Skia.XYWHRect(0, 0, width, height), [width, height]);

  const picture = useDerivedValue(() => {
    const heats = shownHeat.get();
    const tints = byLevel ? shownTint.get() : null;
    const beat = Math.sin(phase.get());
    const drift = time.get();
    const at = turn.get();
    return createPicture((canvas) => {
      canvas.translate(left, top);
      canvas.scale(scale, scale);
      const draw = (
        back: boolean,
        narrow: number,
        shade: number,
        turned: number,
        alpha: number,
      ) => {
        'worklet';
        if (narrow < 0.01 || alpha < 0.01) return;
        canvas.save();
        canvas.translate(VIEW_WIDTH / 2, 0);
        canvas.scale(narrow, 1);
        canvas.translate(-VIEW_WIDTH / 2, 0);
        if (alpha < 1) {
          paints.fade.setAlphaf(alpha);
          canvas.saveLayer(paints.fade);
        }
        drawSide(canvas, {
          baked: back ? sides.back : sides.front,
          halos: back ? halos.back : halos.front,
          heats,
          tints,
          heatStops,
          effect,
          metalColors,
          time: drift,
          turned,
          beat: pulsing ? beat : 0,
          selectedIndex,
          shade,
          lite,
          paints,
        });
        if (alpha < 1) canvas.restore();
        canvas.restore();
      };
      if (reduceMotion) {
        const back = fadeToBack(at);
        draw(false, 1, 0, 0, 1 - back);
        draw(true, 1, 0, 0, back);
      } else {
        const view = turnView(at);
        draw(view.back, view.width, view.shade, view.turned, 1);
      }
    }, bounds);
  });

  const name = levels
    ? groupByLevel(levels)
        .map(({ level, muscles }) => `${MUSCLE_LEVEL_NAMES[level]}: ${muscleList(muscles)}`)
        .join('. ') || 'No muscles chosen'
    : selected === null
      ? 'No muscle selected'
      : `${MUSCLE_NAMES[selected]} selected`;
  return (
    <View
      style={{ width, height }}
      collapsable={false}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Body map, ${sex}, ${side}. ${name}.`}
    >
      <Canvas style={{ width, height }} pointerEvents="none" colorSpace="srgb">
        <Picture picture={picture} />
      </Canvas>
      <GestureLayer
        // A fresh layer whenever a setting changes. See GestureLayer.
        key={`${halfTurn} ${reduceMotion} ${tappable}`}
        turn={turn}
        turnGoal={turnGoal}
        dragging={dragging}
        settle={settle}
        halfTurn={halfTurn}
        reduceMotion={reduceMotion}
        tappable={tappable}
        onTurned={onTurned}
        onTap={onTap}
      />
    </View>
  );
}

type GestureLayerProps = {
  turn: SharedValue<number>;
  turnGoal: SharedValue<number>;
  dragging: SharedValue<boolean>;
  settle: (target: number, velocity: number) => void;
  halfTurn: number;
  reduceMotion: boolean;
  tappable: boolean;
  onTurned: (back: boolean) => void;
  onTap: (x: number, y: number) => void;
};

/**
 * Takes the drags and taps, on top of the drawing. Its props never change, because rendering it
 * again would undo what TouchArea does. `key` replaces it instead.
 */
const GestureLayer = memo(function GestureLayer({
  turn,
  turnGoal,
  dragging,
  settle,
  halfTurn,
  reduceMotion,
  tappable,
  onTurned,
  onTap,
}: GestureLayerProps) {
  const dragStart = useSharedValue(0);
  const pan = usePanGesture({
    // Sideways only, so the page can still scroll up and down.
    activeOffsetX: [-10, 10],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      dragStart.set(turnGoal.get());
      dragging.set(true);
    },
    onUpdate: (e) => {
      'worklet';
      if (!reduceMotion) turn.set(dragStart.get() + e.translationX / halfTurn);
    },
    onDeactivate: (e) => {
      'worklet';
      const start = dragStart.get();
      const target = settleTurn(start + e.translationX / halfTurn, e.velocityX / halfTurn, start);
      dragging.set(false);
      settle(target, reduceMotion ? 0 : e.velocityX / halfTurn);
      if (target !== start) scheduleOnRN(onTurned, isBack(target));
    },
  });
  const tap = useTapGesture({
    enabled: tappable,
    maxDistance: 10,
    onDeactivate: (e) => {
      'worklet';
      // While the figure still turns, what is under the finger isn't what will be there.
      const still = Math.abs(turn.get() - turnGoal.get()) < 0.15;
      if (!e.canceled && still) scheduleOnRN(onTap, e.x, e.y);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);
  return <TouchArea gesture={gesture} />;
});

/**
 * Lets the page scroll up and down from a touch on the map. On web, gesture-handler 3.3 resets
 * `touchAction` whenever `useTapGesture` or `usePanGesture` sets a gesture up, right after the
 * detector mounts. Setting it one step later, in a component below those hooks, makes it stay.
 */
function TouchArea({ gesture }: { gesture: ReturnType<typeof useExclusiveGestures> }) {
  const [mounted, setMounted] = useState(false);
  return (
    <GestureDetector gesture={gesture} touchAction={mounted ? 'pan-y' : undefined}>
      <View style={StyleSheet.absoluteFill} collapsable={false} onLayout={() => setMounted(true)} />
    </GestureDetector>
  );
}

function compile(lite: boolean, byLevel: boolean): SkRuntimeEffect {
  const effect = Skia.RuntimeEffect.Make(muscleShader(lite, byLevel ? 'levels' : 'heat'));
  if (!effect) throw new Error('Skia could not compile the muscle shader');
  return effect;
}

type Paints = ReturnType<typeof makePaints>;

function makePaints(background: string, mark: string) {
  const base = Skia.Paint();
  const light = Skia.Paint();
  light.setBlendMode(BlendMode.Screen);
  const bloom = light.copy();
  bloom.setAlphaf(0.3);
  const muscles = Skia.Paint();
  const markUnder = Skia.Paint();
  markUnder.setAntiAlias(true);
  markUnder.setStyle(PaintStyle.Stroke);
  markUnder.setStrokeWidth(9);
  markUnder.setColor(Skia.Color(background));
  const markOver = Skia.Paint();
  markOver.setAntiAlias(true);
  markOver.setStyle(PaintStyle.Stroke);
  markOver.setStrokeWidth(4);
  markOver.setColor(Skia.Color(mark));
  // Darkens the side turning away more than the middle, which makes the turn read as depth.
  const shade = Skia.Paint();
  shade.setAntiAlias(true);
  const dark = Skia.Color(background);
  const middle = Float32Array.of(dark[0] ?? 0, dark[1] ?? 0, dark[2] ?? 0, 0.55);
  shade.setShader(
    Skia.Shader.MakeLinearGradient(
      Skia.Point(40, 0),
      Skia.Point(VIEW_WIDTH - 40, 0),
      [dark, middle, dark],
      [0, 0.5, 1],
      TileMode.Clamp,
    ),
  );
  return { base, light, bloom, muscles, markUnder, markOver, shade, fade: Skia.Paint() };
}

type SideDrawing = {
  baked: BakedSide;
  halos: Sprites;
  heats: readonly number[];
  /** The level colors, or null when the muscles show heat. */
  tints: readonly number[] | null;
  heatStops: readonly Rgb[];
  effect: SkRuntimeEffect;
  metalColors: readonly number[];
  /** Seconds the heat has been drifting. */
  time: number;
  /** Which way and how far turned, -1 to 1. */
  turned: number;
  /** The pulse right now, from -1 to 1. */
  beat: number;
  selectedIndex: number;
  /** How far turned away, 0 to 1. */
  shade: number;
  lite: boolean;
  paints: Paints;
};

function drawSide(canvas: SkCanvas, d: SideDrawing): void {
  'worklet';
  const { baked, halos, heats, heatStops, beat, paints } = d;
  const { base } = baked;
  canvas.drawImageRectOptions(
    base,
    Skia.XYWHRect(0, 0, base.width(), base.height()),
    Skia.XYWHRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT),
    FilterMode.Linear,
    MipmapMode.None,
    paints.base,
  );

  // Light in the air: only muscles with some heat cost anything to draw.
  const sources: Sprites['sources'] = [];
  const places: Sprites['places'] = [];
  const lights: SkColor[] = [];
  const facing = 1 - d.shade * 0.6;
  for (let i = 0; i < baked.muscles.length; i++) {
    const muscle = baked.muscles[i]?.index ?? 0;
    const h = heats[muscle] ?? 0;
    const source = halos.sources[i];
    const place = halos.places[i];
    if (h < 0.05 || !source || !place) continue;
    const [r, g, b] = d.tints
      ? [d.tints[muscle * 3] ?? 0, d.tints[muscle * 3 + 1] ?? 0, d.tints[muscle * 3 + 2] ?? 0]
      : heatColor(heatStops, 0.1 + h * 0.62);
    // Levels glow less than heat, so one muscle's color doesn't wash over its neighbor.
    const strength = d.tints ? h * 0.6 : smoothstep(0.1, 1, h) * (1 + 0.35 * beat * pulseShare(h));
    sources.push(source);
    places.push(place);
    lights.push(Float32Array.of(r, g, b, clamp01(strength * facing * 0.95)));
  }
  const addLight = (paint: SkPaint) => {
    'worklet';
    canvas.drawAtlas(halos.image, sources, places, paint, BlendMode.Modulate, lights, {
      filter: FilterMode.Linear,
      mipmap: MipmapMode.None,
    });
  };
  if (lights.length > 0) addLight(paints.light);

  // Every muscle, cold or hot, in one pass. The order matches the uniforms in muscleShader.ts.
  paints.muscles.setShader(
    d.effect.makeShaderWithChildren(
      [...heats, ...(d.tints ?? []), beat, d.time, d.turned, ...d.metalColors],
      baked.surface,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT), paints.muscles);

  // The same light again, faintly, over the metal: the hottest muscles bloom past their edges.
  if (lights.length > 0 && !d.lite && !d.tints) addLight(paints.bloom);

  const selected = baked.muscles.find((m) => m.index === d.selectedIndex);
  if (selected) {
    canvas.drawPath(selected.path, paints.markUnder);
    canvas.drawPath(selected.path, paints.markOver);
  }
  if (d.shade > 0.01) {
    paints.shade.setAlphaf(d.shade * 0.85);
    canvas.drawPath(baked.silhouette, paints.shade);
  }
}
