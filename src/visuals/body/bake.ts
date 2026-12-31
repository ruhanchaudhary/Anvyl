import {
  BlendMode,
  BlurStyle,
  ClipOp,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkPath,
  type SkRect,
  type SkRSXform,
  type SkShader,
} from '@shopify/react-native-skia';

import { MUSCLE_KEYS } from '../../db/types';
import type { ColorScheme } from '../../theme';
import { VIEW_HEIGHT, VIEW_WIDTH, type BodyFigure, type BodyShape } from './artwork';
import { ID_STEP } from './muscleShader';

/**
 * Blurs are the slow part of a glow, so each muscle's light is blurred once, into a small white
 * picture. Every frame then only tints and stretches those pictures. Drawn on the CPU, so the
 * results can be used from the animation thread on any phone.
 */

/** One picture per muscle, packed into a single image and drawn together. */
export type Sprites = {
  image: SkImage;
  /** Where each muscle is in the image, and where it goes on the figure. */
  sources: SkRect[];
  places: SkRSXform[];
};

export type BakedMuscle = {
  /** Index in MUSCLE_KEYS. */
  index: number;
  path: SkPath;
};

export type BakedSide = {
  /** The body and the parts we don't track. */
  base: SkImage;
  silhouette: SkPath;
  muscles: BakedMuscle[];
  /** What the muscle shader reads: see muscleShader.ts. */
  surface: [relief: SkShader, parts: SkShader];
};

function svgPath(svg: string): SkPath {
  const path = Skia.Path.MakeFromSVGString(svg);
  if (!path) throw new Error('Skia could not read the body artwork');
  return path;
}

function render(width: number, height: number, draw: (canvas: SkCanvas) => void): SkImage {
  const surface = Skia.Surface.Make(Math.ceil(width), Math.ceil(height));
  if (!surface) throw new Error('Skia could not make a drawing surface');
  draw(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
}

export function bakeSide(
  figure: BodyFigure,
  steel: ColorScheme['steel'],
  pixelsPerUnit: number,
): BakedSide {
  const silhouette = svgPath(figure.silhouette.svg);
  const shapes = figure.shapes.map((s) => ({ ...s, path: svgPath(s.svg) }));

  const base = render(VIEW_WIDTH * pixelsPerUnit, VIEW_HEIGHT * pixelsPerUnit, (canvas) => {
    canvas.scale(pixelsPerUnit, pixelsPerUnit);
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    const line = Skia.Paint();
    line.setAntiAlias(true);
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeJoin(StrokeJoin.Round);

    fill.setColor(Skia.Color(steel.body));
    canvas.drawPath(silhouette, fill);
    line.setColor(Skia.Color(steel.bodyRim));
    line.setStrokeWidth(3);
    canvas.drawPath(silhouette, line);

    fill.setColor(Skia.Color(steel.untracked));
    line.setColor(Skia.Color(steel.outlineUntracked));
    line.setStrokeWidth(1.5);
    for (const { muscle, path } of shapes) {
      if (muscle !== null) continue;
      canvas.drawPath(path, fill);
      canvas.drawPath(path, line);
    }
  });

  const muscles = MUSCLE_KEYS.flatMap((key, index): BakedMuscle[] => {
    const own = shapes.filter((s) => s.muscle === key);
    if (own.length === 0) return [];
    const builder = Skia.PathBuilder.Make();
    own.forEach((s) => builder.addPath(s.path));
    return [{ index, path: builder.build() }];
  });

  return { base, silhouette, muscles, surface: bakeSurface(shapes, pixelsPerUnit) };
}

const OUTLINE = 2.2;

/** The two pictures the muscle shader reads. */
function bakeSurface(
  shapes: readonly (BodyShape & { path: SkPath })[],
  pixelsPerUnit: number,
): BakedSide['surface'] {
  const tracked = shapes.filter((s) => s.muscle !== null);
  const width = VIEW_WIDTH * pixelsPerUnit;
  const height = VIEW_HEIGHT * pixelsPerUnit;

  const relief = render(width, height, (canvas) => {
    canvas.clear(Skia.Color('black'));
    canvas.scale(pixelsPerUnit, pixelsPerUnit);
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    const add = fill.copy();
    add.setBlendMode(BlendMode.Plus);
    const line = add.copy();
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(OUTLINE);
    line.setColor(Float32Array.of(0, 0, 1, 1));
    const edge = fill.copy();
    edge.setStyle(PaintStyle.Stroke);

    for (const { path, thickness } of tracked) {
      // Lower toward the edge: a crisp rim, then a slope that reaches the middle of the muscle.
      const slope = Math.min(26, Math.max(4, thickness * 0.55));
      canvas.save();
      canvas.clipPath(path, ClipOp.Intersect, true);
      fill.setColor(Float32Array.of(1, 0, 0, 1));
      canvas.drawPath(path, fill);
      for (const [strokeWidth, sigma, alpha] of [
        [slope, slope * 0.42, 0.8],
        [slope * 0.32, slope * 0.13, 0.85],
      ] as const) {
        edge.setStrokeWidth(strokeWidth);
        edge.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
        edge.setColor(Float32Array.of(0, 0, 0, alpha));
        canvas.drawPath(path, edge);
      }
      canvas.restore();
      add.setColor(Float32Array.of(0, 1, 1, 1));
      canvas.drawPath(path, add);
      canvas.drawPath(path, line);
    }
  });

  // Exact values, so no smoothing. Each part reaches past its edge to cover its outline.
  const parts = render(width, height, (canvas) => {
    canvas.clear(Skia.Color('black'));
    canvas.scale(pixelsPerUnit, pixelsPerUnit);
    const fill = Skia.Paint();
    fill.setAntiAlias(false);
    const line = fill.copy();
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(OUTLINE + 2);
    for (const { path, muscle, grain, share } of tracked) {
      const id = muscle === null ? 0 : MUSCLE_KEYS.indexOf(muscle) + 1;
      const color = Float32Array.of((id * ID_STEP) / 255, grain / Math.PI, share, 1);
      fill.setColor(color);
      line.setColor(color);
      canvas.drawPath(path, line);
      canvas.drawPath(path, fill);
    }
  });

  const shader = (image: SkImage, filter: FilterMode) =>
    image.makeShaderOptions(
      TileMode.Clamp,
      TileMode.Clamp,
      filter,
      MipmapMode.None,
      Skia.Matrix().scale(1 / pixelsPerUnit, 1 / pixelsPerUnit),
    );
  return [shader(relief, FilterMode.Linear), shader(parts, FilterMode.Nearest)];
}

/** Light that spills past each muscle's edges: a tight bright rim and a wide soft one. */
export function bakeHalos(muscles: readonly BakedMuscle[], glowSize: number): Sprites {
  const wide = 7 + glowSize * 50;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  // Blurred pictures hold no fine detail, so they can be small.
  return bakeSprites(muscles, Math.min(0.5, 5 / wide), wide * 3, (canvas, path) => {
    for (const [sigma, alpha] of [
      [wide, 0.85],
      [wide * 0.3, 0.55],
    ] as const) {
      paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
      paint.setColor(Float32Array.of(1, 1, 1, alpha));
      canvas.drawPath(path, paint);
    }
  });
}

/** Draws each muscle into its own part of one image, stacked in rows. */
function bakeSprites(
  muscles: readonly BakedMuscle[],
  scale: number,
  margin: number,
  draw: (canvas: SkCanvas, path: SkPath) => void,
): Sprites {
  const GAP = 2;
  const boxes = muscles.map(({ path }) => {
    const b = path.getBounds();
    return {
      x: b.x - margin,
      y: b.y - margin,
      width: Math.ceil((b.width + margin * 2) * scale),
      height: Math.ceil((b.height + margin * 2) * scale),
    };
  });
  const width = Math.max(1024, ...boxes.map((b) => b.width));
  let x = 0;
  let y = 0;
  let row = 0;
  const spots = boxes.map((b) => {
    if (x + b.width > width) {
      x = 0;
      y += row + GAP;
      row = 0;
    }
    const spot = { x, y };
    x += b.width + GAP;
    row = Math.max(row, b.height);
    return spot;
  });
  const image = render(width, y + row, (canvas) => {
    boxes.forEach((b, i) => {
      const spot = spots[i];
      const muscle = muscles[i];
      if (!spot || !muscle) return;
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(spot.x, spot.y, b.width, b.height), ClipOp.Intersect, false);
      canvas.translate(spot.x, spot.y);
      canvas.scale(scale, scale);
      canvas.translate(-b.x, -b.y);
      draw(canvas, muscle.path);
      canvas.restore();
    });
  });
  return {
    image,
    sources: boxes.map((b, i) =>
      Skia.XYWHRect(spots[i]?.x ?? 0, spots[i]?.y ?? 0, b.width, b.height),
    ),
    places: boxes.map((b) => Skia.RSXform(1 / scale, 0, b.x, b.y)),
  };
}

/** The last pictures of each side, so opening the map again doesn't draw them again. */
const keptSides = new WeakMap<
  BodyFigure,
  { steel: ColorScheme['steel']; pixelsPerUnit: number; baked: BakedSide }
>();
const keptHalos = new WeakMap<readonly BakedMuscle[], { glowSize: number; halos: Sprites }>();

/** `bakeSide`, or what it gave last time if nothing changed. */
export function keepSide(
  figure: BodyFigure,
  steel: ColorScheme['steel'],
  pixelsPerUnit: number,
): BakedSide {
  const kept = keptSides.get(figure);
  if (kept && kept.steel === steel && kept.pixelsPerUnit === pixelsPerUnit) return kept.baked;
  const baked = bakeSide(figure, steel, pixelsPerUnit);
  keptSides.set(figure, { steel, pixelsPerUnit, baked });
  return baked;
}

/** `bakeHalos`, or what it gave last time if nothing changed. */
export function keepHalos(muscles: readonly BakedMuscle[], glowSize: number): Sprites {
  const kept = keptHalos.get(muscles);
  if (kept?.glowSize === glowSize) return kept.halos;
  const halos = bakeHalos(muscles, glowSize);
  keptHalos.set(muscles, { glowSize, halos });
  return halos;
}
