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
} from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { PixelRatio, View } from 'react-native';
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
import { MUSCLE_NAMES } from '../../library/labels';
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
import type { Look } from '../presets';
import { useFrameLoop, type FrameStats } from '../useFrameLoop';
import { getFigure, VIEW_HEIGHT, VIEW_WIDTH, type BodySex, type BodySide } from './artwork';
import { bakeHalos, bakeSide, type BakedSide, type Sprites } from './bake';
import { muscleAt } from './hit';

export type MuscleHeat = Readonly<Partial<Record<MuscleKey, number>>>;

export type BodyMapProps = {
  sex: BodySex;
  side: BodySide;
  onSideChange: (side: BodySide) => void;
  /** Heat per muscle, 0 (cold steel) to 1 (white-hot). Missing means cold. */
  heat: MuscleHeat;
  selected: MuscleKey | null;
  onSelect: (muscle: MuscleKey | null) => void;
  look: Look;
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
};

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
  selected,
  onSelect,
  look,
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

  // Baked once per body and size. Three pixels per point is as sharp as any phone shows.
  const pixelsPerUnit = scale * Math.min(PixelRatio.get(), 3);
  const sides = useMemo(
    () => ({
      front: bakeSide(getFigure(sex, 'front'), colors.steel, pixelsPerUnit),
      back: bakeSide(getFigure(sex, 'back'), colors.steel, pixelsPerUnit),
    }),
    [sex, colors.steel, pixelsPerUnit],
  );
  const glowSize = lite ? look.glowSize * 0.6 : look.glowSize;
  const halos = useMemo(
    () => ({
      front: bakeHalos(sides.front.muscles, glowSize),
      back: bakeHalos(sides.back.muscles, glowSize),
    }),
    [sides, glowSize],
  );

  const goal = useMemo(() => MUSCLE_KEYS.map((key) => clamp01(heat[key] ?? 0)), [heat]);
  const goalHeat = useSharedValue(goal);
  const shownHeat = useSharedValue(goal);
  useEffect(() => goalHeat.set(goal), [goal, goalHeat]);

  /** Where the pulse is in its cycle, in radians. */
  const phase = useSharedValue(0);
  const pulsing = !reduceMotion;
  const pulseRate = (look.pulseSpeed / 60) * Math.PI * 2;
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
        if ((shown[i] ?? 0) > 0.7) hot = true;
      }
      if (moving) {
        shownHeat.set(shown.map((h, i) => approach(h, target[i] ?? 0, seconds, HEAT_FLOW)));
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
    },
    [goalHeat, shownHeat, phase, skipped, pulsing, pulseRate, lite],
  );
  const stats = useFrameLoop(active, step);
  useEffect(() => onStats?.(stats), [onStats, stats]);

  // Turning. `turn` counts half turns: 0 front, 1 back, 2 front again.
  const firstTurn = side === 'back' ? 1 : 0;
  const turn = useSharedValue(firstTurn);
  const turnGoal = useSharedValue(firstTurn);
  const dragStart = useSharedValue(0);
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
      if (target !== start) scheduleOnRN(reportSide, isBack(target));
    },
  });

  const pick = useCallback(
    (x: number, y: number) => {
      const shown: BodySide = isBack(turnGoal.get()) ? 'back' : 'front';
      const point = { x: (x - left) / scale, y: (y - top) / scale };
      const muscle = muscleAt(getFigure(sex, shown), point, 1 / scale);
      if (muscle !== null) lightHaptic();
      onSelect(muscle);
    },
    [sex, left, top, scale, onSelect, turnGoal],
  );
  const tap = useTapGesture({
    maxDistance: 10,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(pick, e.x, e.y);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  // Dull red first, then the heat scale, so a little heat looks dark and not washed out.
  const heatStops = useMemo(
    () => [colors.steel.firstGlow, ...colors.heat].map(hexToRgb),
    [colors.steel.firstGlow, colors.heat],
  );
  const paints = useMemo(() => makePaints(colors.bg, colors.text), [colors.bg, colors.text]);
  const selectedIndex = selected === null ? -1 : MUSCLE_KEYS.indexOf(selected);
  const bounds = useMemo(() => Skia.XYWHRect(0, 0, width, height), [width, height]);

  const picture = useDerivedValue(() => {
    const heats = shownHeat.get();
    const beat = Math.sin(phase.get());
    const at = turn.get();
    return createPicture((canvas) => {
      canvas.translate(left, top);
      canvas.scale(scale, scale);
      const draw = (back: boolean, narrow: number, shade: number, alpha: number) => {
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
          heatStops,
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
        draw(false, 1, 0, 1 - back);
        draw(true, 1, 0, back);
      } else {
        const view = turnView(at);
        draw(view.back, view.width, view.shade, 1);
      }
    }, bounds);
  });

  const name = selected === null ? 'No muscle selected' : `${MUSCLE_NAMES[selected]} selected`;
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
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
      </View>
    </GestureDetector>
  );
}

type Paints = ReturnType<typeof makePaints>;

function makePaints(background: string, mark: string) {
  const base = Skia.Paint();
  const light = Skia.Paint();
  light.setBlendMode(BlendMode.Screen);
  const core = Skia.Paint();
  const solid = Skia.Paint();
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
  return { base, light, core, solid, markUnder, markOver, shade, fade: Skia.Paint() };
}

type SideDrawing = {
  baked: BakedSide;
  halos: Sprites;
  heats: readonly number[];
  heatStops: readonly Rgb[];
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

  // Only muscles with some heat cost anything to draw.
  const haloSources: Sprites['sources'] = [];
  const haloPlaces: Sprites['places'] = [];
  const haloColors: SkColor[] = [];
  const solidSources: Sprites['sources'] = [];
  const solidPlaces: Sprites['places'] = [];
  const solidColors: SkColor[] = [];
  const coreSources: Sprites['sources'] = [];
  const corePlaces: Sprites['places'] = [];
  const coreColors: SkColor[] = [];
  // The full version also heats the steel outline, or it would leave a grey ring. Lite mode keeps
  // the ring: without the inner light, it is what separates one muscle from the next.
  const solids = d.lite ? baked.solids : baked.outlinedSolids;
  const facing = 1 - d.shade * 0.6;
  for (let i = 0; i < baked.muscles.length; i++) {
    const muscle = baked.muscles[i];
    const h = heats[muscle?.index ?? 0] ?? 0;
    if (h < 0.01) continue;
    const pulse = 1 + beat * pulseShare(h);
    const haloSource = halos.sources[i];
    const haloPlace = halos.places[i];
    if (haloSource && haloPlace) {
      const [r, g, b] = heatColor(heatStops, 0.12 + h * 0.72);
      const strength = smoothstep(0.1, 1, h) * 0.85 + h * 0.15;
      const alpha = clamp01(strength * facing * (0.75 + 0.25 * pulse));
      haloSources.push(haloSource);
      haloPlaces.push(haloPlace);
      haloColors.push(Float32Array.of(r, g, b, alpha));
    }
    const solidSource = solids.sources[i];
    const solidPlace = solids.places[i];
    if (solidSource && solidPlace) {
      // Without the core layer, the solid carries the full color.
      const [r, g, b] = heatColor(heatStops, d.lite ? h * 0.95 : h * 0.72);
      solidSources.push(solidSource);
      solidPlaces.push(solidPlace);
      solidColors.push(Float32Array.of(r, g, b, smoothstep(0, 0.14, h)));
    }
    const coreSource = baked.cores.sources[i];
    const corePlace = baked.cores.places[i];
    if (!d.lite && coreSource && corePlace) {
      const [r, g, b] = heatColor(heatStops, 0.01 + h * 1.02 + 0.05 * (pulse - 1));
      const alpha = clamp01(smoothstep(0, 0.3, h) * (0.88 + 0.12 * pulse));
      coreSources.push(coreSource);
      corePlaces.push(corePlace);
      coreColors.push(Float32Array.of(r, g, b, alpha));
    }
  }
  const sampling = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
  if (haloColors.length > 0) {
    canvas.drawAtlas(
      halos.image,
      haloSources,
      haloPlaces,
      paints.light,
      BlendMode.Modulate,
      haloColors,
      sampling,
    );
  }
  if (solidColors.length > 0) {
    canvas.drawAtlas(
      solids.image,
      solidSources,
      solidPlaces,
      paints.solid,
      BlendMode.Modulate,
      solidColors,
      sampling,
    );
  }
  if (coreColors.length > 0) {
    canvas.drawAtlas(
      baked.cores.image,
      coreSources,
      corePlaces,
      paints.core,
      BlendMode.Modulate,
      coreColors,
      sampling,
    );
  }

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
