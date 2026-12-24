import type { MuscleKey } from '../../db/types';
import femaleJson from '../artwork/female-map-data.json';
import maleJson from '../artwork/male-map-data.json';
import {
  compose,
  grainAngle,
  parseTransform,
  readPath,
  type Affine,
  type Outline,
  thickness,
} from './geometry';
import { heatShare, muscleForShape } from './muscleMap';

export type BodySex = 'male' | 'female';
export type BodySide = 'front' | 'back';

export type BodyShape = Outline & {
  id: string;
  /** Null for a shape we don't track. */
  muscle: MuscleKey | null;
  /** How much of the muscle's heat this shape shows, 0 to 1. */
  share: number;
  /** Which way its fibers run, 0 to pi. */
  grain: number;
  thickness: number;
};

/** Everything is moved so the drawing area starts at 0, with the figure's middle at its center. */
export type BodyFigure = {
  silhouette: Outline;
  shapes: BodyShape[];
};

/** The parts of the published files that we use. */
type ArtworkFile = {
  shapes: {
    id: string;
    view: string;
    transform: string;
    paths: { d: string; transform?: string }[];
    region?: { muscleId: string; subregion: string | null };
  }[];
};

const files: Record<BodySex, ArtworkFile> = { male: maleJson, female: femaleJson };

/** The drawing area in the artwork's units: the figure, with room for light to spill past it. */
export const VIEW_WIDTH = 608;
export const VIEW_HEIGHT = 1178;
/** Where the drawing area starts in the files, above both heads. */
const TOP = 14;

const cache = new Map<string, BodyFigure>();

/** One side of one body, ready to draw. Read once, then kept. */
export function getFigure(sex: BodySex, side: BodySide): BodyFigure {
  const key = `${sex}-${side}`;
  const known = cache.get(key);
  if (known) return known;
  const figure = readFigure(files[sex], side);
  cache.set(key, figure);
  return figure;
}

function readFigure(file: ArtworkFile, side: BodySide): BodyFigure {
  const view = side === 'front' ? 'front' : 'rear';
  const own = file.shapes.filter((s) => s.view === view);
  const outline = own.find((s) => !s.region);
  if (!outline) throw new Error(`No ${view} silhouette in the artwork`);

  const { left, right } = readShape(outline, { scale: 1, dx: 0, dy: 0 }).bounds;
  const origin = { scale: 1, dx: VIEW_WIDTH / 2 - (left + right) / 2, dy: -TOP };
  return {
    silhouette: readShape(outline, origin),
    shapes: own.flatMap((shape) => {
      if (!shape.region) return [];
      const muscle = muscleForShape(shape.region.muscleId, shape.region.subregion);
      const outline = readShape(shape, origin);
      return [
        {
          ...outline,
          id: shape.id,
          muscle,
          share: heatShare(shape.region.muscleId),
          grain: grainOf(shape.region.muscleId, outline),
          thickness: thickness(outline.polygons),
        },
      ];
    }),
  };
}

/**
 * Fiber directions for the muscles whose drawn shape is about as wide as it is tall, or whose
 * fibers don't follow it. As seen on the left half of the drawing; the right half mirrors them.
 */
const GRAIN: Readonly<Record<string, number>> = {
  pectoralis_major: 0.3,
  rectus_abdominis: Math.PI / 2,
  gluteus_maximus: 2.4,
};

function grainOf(muscleId: string, outline: Outline): number {
  const known = GRAIN[muscleId];
  if (known === undefined) return grainAngle(outline.polygons);
  const { left, right } = outline.bounds;
  return (left + right) / 2 < VIEW_WIDTH / 2 ? known : Math.PI - known;
}

function readShape(shape: ArtworkFile['shapes'][number], origin: Affine): Outline {
  const [path, ...others] = shape.paths;
  if (!path || others.length > 0) throw new Error(`Expected one path in ${shape.id}`);
  const outer = compose(origin, parseTransform(shape.transform));
  return readPath(path.d, compose(outer, parseTransform(path.transform)));
}
