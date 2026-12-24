export type Point = { x: number; y: number };
export type Bounds = { left: number; top: number; right: number; bottom: number };

export type Affine = { scale: number; dx: number; dy: number };

const TRANSLATE = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/;
const SCALE = /scale\(\s*(-?[\d.]+)\s*\)/;

/** Reads the artwork's transforms: an optional translate, then an optional uniform scale. */
export function parseTransform(text: string | undefined): Affine {
  if (!text) return { scale: 1, dx: 0, dy: 0 };
  const rest = text.replace(TRANSLATE, '').replace(SCALE, '').trim();
  if (rest !== '') throw new Error(`Unsupported artwork transform: ${text}`);
  const t = TRANSLATE.exec(text);
  const s = SCALE.exec(text);
  return { scale: s ? Number(s[1]) : 1, dx: t ? Number(t[1]) : 0, dy: t ? Number(t[2]) : 0 };
}

/** `outer` applied after `inner`. */
export function compose(outer: Affine, inner: Affine): Affine {
  return {
    scale: outer.scale * inner.scale,
    dx: outer.dx + outer.scale * inner.dx,
    dy: outer.dy + outer.scale * inner.dy,
  };
}

export type Outline = {
  /** The path as SVG text, in the artwork's own units, with every transform applied. */
  svg: string;
  /** Closed outlines as points along the curves, for finding what was tapped. */
  polygons: Point[][];
  bounds: Bounds;
};

/** Points taken along each curve. The shapes are small and smooth, so a few are enough. */
const STEPS = 4;

/** Applies a transform to a path made of M, C and Z commands, the only ones the artwork uses. */
export function readPath(d: string, t: Affine): Outline {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const svg: string[] = [];
  const polygons: Point[][] = [];
  const bounds: Bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  let polygon: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  let i = 0;

  const point = (): Point => {
    const x = Number(tokens[i]);
    const y = Number(tokens[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Broken artwork path');
    i += 2;
    return { x: x * t.scale + t.dx, y: y * t.scale + t.dy };
  };
  const text = (p: Point) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  const add = (p: Point) => {
    polygon.push(p);
    bounds.left = Math.min(bounds.left, p.x);
    bounds.right = Math.max(bounds.right, p.x);
    bounds.top = Math.min(bounds.top, p.y);
    bounds.bottom = Math.max(bounds.bottom, p.y);
  };
  const isNumber = () => i < tokens.length && !/^[A-Za-z]$/.test(tokens[i] ?? '');

  while (i < tokens.length) {
    const command = tokens[i];
    i += 1;
    if (command === 'M') {
      at = point();
      polygon = [];
      polygons.push(polygon);
      add(at);
      svg.push(`M${text(at)}`);
    } else if (command === 'C') {
      while (isNumber()) {
        const a = point();
        const b = point();
        const end = point();
        for (let s = 1; s <= STEPS; s++) add(cubic(at, a, b, end, s / STEPS));
        svg.push(`C${text(a)} ${text(b)} ${text(end)}`);
        at = end;
      }
    } else if (command === 'Z') {
      svg.push('Z');
    } else {
      throw new Error(`Unsupported artwork path command: ${command}`);
    }
  }
  return { svg: svg.join(''), polygons, bounds };
}

function cubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

/** Which way an outline is longest, as an angle from 0 to pi. Muscle fibers are drawn this way. */
export function grainAngle(polygons: readonly Point[][]): number {
  const points = polygons.flat();
  const mean = { x: 0, y: 0 };
  for (const p of points) {
    mean.x += p.x / points.length;
    mean.y += p.y / points.length;
  }
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of points) {
    xx += (p.x - mean.x) ** 2;
    yy += (p.y - mean.y) ** 2;
    xy += (p.x - mean.x) * (p.y - mean.y);
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2;
  return angle < 0 ? angle + Math.PI : angle;
}

/** Roughly how thick an outline is: exact for a long strip, half the width of a circle. */
export function thickness(polygons: readonly Point[][]): number {
  let area = 0;
  let length = 0;
  for (const polygon of polygons) {
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length] ?? a;
      area += (a.x * b.y - b.x * a.y) / 2;
      length += Math.hypot(b.x - a.x, b.y - a.y);
    });
  }
  return length === 0 ? 0 : (2 * Math.abs(area)) / length;
}

/** Distance from a point to the edge of the outline: negative inside, positive outside. */
export function signedDistance(polygons: readonly Point[][], p: Point): number {
  let nearest = Infinity;
  let inside = false;
  for (const polygon of polygons) {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const a = polygon[j];
      const b = polygon[i];
      if (!a || !b) continue;
      nearest = Math.min(nearest, distanceToSegment(p, a, b));
      if (a.y > p.y !== b.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) {
        inside = !inside;
      }
    }
  }
  return inside ? -nearest : nearest;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t =
    length2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
