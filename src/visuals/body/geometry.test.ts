import {
  compose,
  grainAngle,
  parseTransform,
  readPath,
  signedDistance,
  thickness,
} from './geometry';

const square = 'M0 0 C1 0 2 0 3 0 C3 1 3 2 3 3 C2 3 1 3 0 3 C0 2 0 1 0 0 Z';
const none = parseTransform(undefined);

describe('transforms', () => {
  it('reads both ways of writing translate', () => {
    expect(parseTransform('translate(9,11)')).toEqual({ scale: 1, dx: 9, dy: 11 });
    expect(parseTransform('translate(39 -43) scale(0.5)')).toEqual({ scale: 0.5, dx: 39, dy: -43 });
  });

  it('refuses a transform it would draw wrongly', () => {
    expect(() => parseTransform('rotate(45)')).toThrow('rotate');
  });

  it('applies the inner transform first', () => {
    const both = compose(parseTransform('translate(10 20) scale(0.5)'), {
      scale: 1,
      dx: 4,
      dy: 6,
    });
    expect(both).toEqual({ scale: 0.5, dx: 12, dy: 23 });
  });
});

describe('grain', () => {
  const angleOf = (points: [number, number][]) => grainAngle([points.map(([x, y]) => ({ x, y }))]);

  it('runs along the longest direction', () => {
    expect(
      angleOf([
        [0, 0],
        [10, 0],
        [10, 1],
        [0, 1],
      ]),
    ).toBeCloseTo(0);
    expect(
      angleOf([
        [0, 0],
        [1, 0],
        [1, 10],
        [0, 10],
      ]),
    ).toBeCloseTo(Math.PI / 2);
    expect(
      angleOf([
        [0, 10],
        [10, 0],
        [11, 1],
        [1, 11],
      ]),
    ).toBeCloseTo((3 * Math.PI) / 4);
  });
});

describe('thickness', () => {
  it('measures how thick a strip is, not how big its box is', () => {
    const strip = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(thickness([strip])).toBeCloseTo(10, 0);
    expect(thickness([])).toBe(0);
  });
});

describe('paths', () => {
  it('moves and scales every point', () => {
    const path = readPath(square, { scale: 2, dx: 10, dy: 20 });
    expect(path.bounds).toEqual({ left: 10, top: 20, right: 16, bottom: 26 });
    expect(path.svg.startsWith('M10.00 20.00C12.00 20.00')).toBe(true);
    expect(path.svg.endsWith('Z')).toBe(true);
  });

  it('refuses commands the artwork should not have', () => {
    expect(() => readPath('M0 0 L5 5 Z', none)).toThrow('L');
    expect(() => readPath('M0 0 C1 1 2 2 Z', none)).toThrow('Broken');
  });

  it('measures distance to the edge, negative inside', () => {
    const { polygons } = readPath(square, none);
    expect(signedDistance(polygons, { x: 1.5, y: 1 })).toBeCloseTo(-1);
    expect(signedDistance(polygons, { x: 5, y: 1.5 })).toBeCloseTo(2);
    expect(signedDistance(polygons, { x: 6, y: 7 })).toBeCloseTo(5);
  });
});
