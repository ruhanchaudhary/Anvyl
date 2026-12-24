import type { MuscleKey } from '../../db/types';
import { getFigure, type BodyFigure, type BodyShape } from './artwork';
import { parseTransform, readPath } from './geometry';
import { muscleAt } from './hit';

function box(muscle: MuscleKey | null, x: number, y: number, w: number, h: number): BodyShape {
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    `C${x1} ${y1} ${x2} ${y2} ${x2} ${y2}`;
  const d = [
    `M${x} ${y}`,
    line(x, y, x + w, y),
    line(x + w, y, x + w, y + h),
    line(x + w, y + h, x, y + h),
    line(x, y + h, x, y),
    'Z',
  ].join(' ');
  return {
    ...readPath(d, parseTransform(undefined)),
    id: `${muscle}`,
    muscle,
    share: 1,
    grain: 0,
    thickness: 1,
  };
}

const figure = (...shapes: BodyShape[]): BodyFigure => ({
  shapes,
  silhouette: box(null, 0, 0, 1, 1),
});

describe('tapping', () => {
  // A big muscle with a small one 2 px to its right.
  const body = figure(box('lats', 0, 0, 100, 100), box('rear_delts', 102, 40, 12, 12));

  it('picks the muscle under the finger', () => {
    expect(muscleAt(body, { x: 50, y: 50 }, 1)).toBe('lats');
    expect(muscleAt(body, { x: 108, y: 46 }, 1)).toBe('rear_delts');
  });

  it('favors a small muscle just past its edge, even over a big one', () => {
    expect(muscleAt(body, { x: 96, y: 46 }, 1)).toBe('rear_delts');
    expect(muscleAt(body, { x: 85, y: 46 }, 1)).toBe('lats');
  });

  it('picks the nearest muscle for a near miss, and nothing far away', () => {
    expect(muscleAt(body, { x: 50, y: 115 }, 1)).toBe('lats');
    expect(muscleAt(body, { x: 50, y: 140 }, 1)).toBeNull();
  });

  it('measures reach in screen pixels', () => {
    // Drawn at half size, a miss of 30 units is only 15 px.
    expect(muscleAt(body, { x: 50, y: 130 }, 2)).toBe('lats');
  });

  it('does not pick a big neighbor from a part we do not track', () => {
    const knee = figure(box('quads', 0, 0, 100, 100), box(null, 0, 104, 100, 60));
    expect(muscleAt(knee, { x: 50, y: 110 }, 1)).toBeNull();
  });
});

describe('tapping the real artwork', () => {
  it.each(['male', 'female'] as const)('finds every muscle of the %s body', (sex) => {
    for (const side of ['front', 'back'] as const) {
      const real = getFigure(sex, side);
      for (const shape of real.shapes) {
        if (!shape.muscle) continue;
        // The deepest point of a grid over the shape: somewhere clearly inside it.
        const { left, right, top, bottom } = shape.bounds;
        const single = { ...real, shapes: [shape] };
        let hits = 0;
        for (let i = 1; i < 12; i++) {
          for (let j = 1; j < 12; j++) {
            const p = { x: left + ((right - left) * i) / 12, y: top + ((bottom - top) * j) / 12 };
            if (muscleAt(single, p, 0.001) === null) continue;
            if (muscleAt(real, p, 2.5) === shape.muscle) hits += 1;
          }
        }
        expect({ id: shape.id, found: hits > 0 }).toEqual({ id: shape.id, found: true });
      }
    }
  });
});
