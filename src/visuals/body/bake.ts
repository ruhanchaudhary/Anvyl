import {
  BlendMode,
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkPath,
  type SkRect,
  type SkRSXform,
} from '@shopify/react-native-skia';

import { MUSCLE_KEYS } from '../../db/types';
import type { ColorScheme } from '../../theme';
import { VIEW_HEIGHT, VIEW_WIDTH, type BodyFigure } from './artwork';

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
  /** The cold figure: body, steel muscles and outlines. */
  base: SkImage;
  silhouette: SkPath;
  muscles: BakedMuscle[];
  /** Each muscle's whole shape, and the same with its outline. In the order of `muscles`. */
  solids: Sprites;
  outlinedSolids: Sprites;
  /** Light inside each muscle, brightest in the middle. In the order of `muscles`. */
  cores: Sprites;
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
  const shapes = figure.shapes.map((s) => ({ muscle: s.muscle, path: svgPath(s.svg) }));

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

    for (const { muscle, path } of shapes) {
      const box = path.getBounds();
      if (muscle === null) {
        fill.setShader(null);
        fill.setColor(Skia.Color(steel.untracked));
      } else {
        // Lit from the top left, like the anvil.
        fill.setShader(
          Skia.Shader.MakeLinearGradient(
            Skia.Point(box.x, box.y),
            Skia.Point(box.x + box.width * 0.4, box.y + box.height),
            [Skia.Color(steel.muscleLight), Skia.Color(steel.muscleDark)],
            null,
            TileMode.Clamp,
          ),
        );
      }
      canvas.drawPath(path, fill);
      line.setColor(Skia.Color(muscle === null ? steel.outlineUntracked : steel.outline));
      line.setStrokeWidth(muscle === null ? 1.5 : OUTLINE);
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

  return {
    base,
    silhouette,
    muscles,
    solids: bakeSolids(muscles, pixelsPerUnit, false),
    outlinedSolids: bakeSolids(muscles, pixelsPerUnit, true),
    cores: bakeCores(muscles),
  };
}

const OUTLINE = 2.2;

/** Sharp shapes, so they are baked at the size they are shown. */
function bakeSolids(
  muscles: readonly BakedMuscle[],
  pixelsPerUnit: number,
  outlined: boolean,
): Sprites {
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(Skia.Color('white'));
  const line = fill.copy();
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(OUTLINE + 0.2);
  return bakeSprites(muscles, pixelsPerUnit, 3, (canvas, path) => {
    canvas.drawPath(path, fill);
    if (outlined) canvas.drawPath(path, line);
  });
}

/** Light inside each muscle that fades toward its edges, which cool first. */
function bakeCores(muscles: readonly BakedMuscle[]): Sprites {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const edge = Skia.Paint();
  edge.setAntiAlias(true);
  edge.setStyle(PaintStyle.Stroke);
  edge.setBlendMode(BlendMode.DstOut);
  return bakeSprites(muscles, 0.8, 2, (canvas, path) => {
    canvas.save();
    canvas.clipPath(path, ClipOp.Intersect, true);
    paint.setColor(Skia.Color('white'));
    canvas.drawPath(path, paint);
    // A crisp cool rim, then a wide soft falloff that gives big muscles some roundness.
    for (const [strokeWidth, sigma, alpha] of [
      [12, 5, 0.9],
      [34, 14, 0.5],
    ] as const) {
      edge.setStrokeWidth(strokeWidth);
      edge.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
      edge.setColor(Float32Array.of(0, 0, 0, alpha));
      canvas.drawPath(path, edge);
    }
    canvas.restore();
  });
}

/** Light that spills past each muscle's edges: a tight bright rim and a wide soft one. */
export function bakeHalos(muscles: readonly BakedMuscle[], glowSize: number): Sprites {
  const wide = 6 + glowSize * 42;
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
