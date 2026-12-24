import { MUSCLE_KEYS, type MuscleKey } from '../../db/types';
import { getFigure, VIEW_HEIGHT, VIEW_WIDTH, type BodySex, type BodySide } from './artwork';
import femaleJson from '../artwork/female-map-data.json';
import maleJson from '../artwork/male-map-data.json';
import { heatShare, muscleForShape, SHAPE_TO_MUSCLE } from './muscleMap';

const SEXES: BodySex[] = ['male', 'female'];
const SIDES: BodySide[] = ['front', 'back'];

const FRONT: MuscleKey[] = [
  'abs',
  'adductors',
  'biceps',
  'calves',
  'chest',
  'forearms',
  'front_delts',
  'obliques',
  'quads',
  'side_delts',
  'traps',
];
const BACK: MuscleKey[] = [
  'adductors',
  'calves',
  'forearms',
  'glutes',
  'hamstrings',
  'lats',
  'lower_back',
  'obliques',
  'rear_delts',
  'side_delts',
  'traps',
  'triceps',
  'upper_back',
];

const musclesOn = (sex: BodySex, side: BodySide) =>
  [...new Set(getFigure(sex, side).shapes.flatMap((s) => (s.muscle ? [s.muscle] : [])))].sort();

describe('muscle mapping', () => {
  it.each(SEXES)('shows the same muscles on each side of the %s body', (sex) => {
    expect(musclesOn(sex, 'front')).toEqual(FRONT);
    expect(musclesOn(sex, 'back')).toEqual(BACK);
  });

  it('covers all 18 muscles', () => {
    expect([...new Set([...FRONT, ...BACK])].sort()).toEqual([...MUSCLE_KEYS].sort());
  });

  it('builds upper back and traps the way we agreed', () => {
    expect(muscleForShape('posterior_rotator_cuff', null)).toBe('upper_back');
    expect(muscleForShape('trapezius', 'middle_lower')).toBe('upper_back');
    expect(muscleForShape('trapezius', 'upper')).toBe('traps');
    expect(muscleForShape('trapezius', 'upper_lateral')).toBe('traps');
  });

  it('shows the brachialis at half the heat of the biceps', () => {
    expect(muscleForShape('brachialis', null)).toBe('biceps');
    expect(heatShare('brachialis')).toBe(0.5);
    expect(heatShare('biceps_brachii')).toBe(1);
  });

  it('keeps shapes we do not track neutral', () => {
    expect(muscleForShape('serratus_anterior', 'lower')).toBeNull();
    expect(muscleForShape('patella_region', null)).toBeNull();
  });

  it('refuses a shape nobody has mapped', () => {
    expect(() => muscleForShape('new_muscle', null)).toThrow('new_muscle');
    expect(() => muscleForShape('trapezius', null)).toThrow('trapezius');
  });

  it('lists nothing the artwork does not have', () => {
    const used = new Set(
      [...maleJson.shapes, ...femaleJson.shapes].flatMap(({ region }) =>
        region ? [region.muscleId, `${region.muscleId}/${region.subregion}`] : [],
      ),
    );
    expect(Object.keys(SHAPE_TO_MUSCLE).filter((key) => !used.has(key))).toEqual([]);
  });
});

describe('figures', () => {
  it.each(SEXES.flatMap((sex) => SIDES.map((side) => [sex, side] as const)))(
    '%s %s has mirrored muscles and fits the drawing area',
    (sex, side) => {
      const { shapes, silhouette } = getFigure(sex, side);
      const { left, right, top, bottom } = silhouette.bounds;
      expect(Math.min(left, top)).toBeGreaterThan(20);
      expect(VIEW_WIDTH - right).toBeCloseTo(left);
      expect(VIEW_HEIGHT - bottom).toBeGreaterThan(20);
      for (const muscle of musclesOn(sex, side)) {
        const own = shapes.filter((s) => s.muscle === muscle);
        const onLeft = own.filter((s) => (s.bounds.left + s.bounds.right) / 2 < VIEW_WIDTH / 2);
        expect(onLeft.length * 2).toBe(own.length);
      }
      for (const shape of shapes) {
        expect(shape.bounds.left).toBeGreaterThan(left - 1);
        expect(shape.bounds.right).toBeLessThan(right + 1);
      }
    },
  );
});
