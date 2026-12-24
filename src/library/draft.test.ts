/** @jest-environment node */
import { createExercise, listExercises } from '../db/exercises';
import { createTestDb } from '../db/testing/testDb';
import {
  checkDraft,
  draftFrom,
  draftLevels,
  emptyDraft,
  musclesChanged,
  resolveOptions,
  removeMuscle,
  toggleMuscle,
  type ExerciseDraft,
} from './draft';
import { groupByLevel, levelsOf, MUSCLE_LEVELS } from './labels';

const draft = (over: Partial<ExerciseDraft> = {}): ExerciseDraft => ({
  ...emptyDraft('Zercher squat'),
  equipment: 'barbell',
  primary: ['quads'],
  ...over,
});

it('needs only a name, equipment and a primary muscle', () => {
  expect(checkDraft(draft())).toEqual({
    ok: true,
    input: {
      name: 'Zercher squat',
      nicknames: [],
      equipment: 'barbell',
      loadType: 'external',
      movement: 'isolation',
      weightEntry: 'total',
      loadIncrement: { amount: 5, unit: 'lb' },
      muscles: [{ muscle: 'quads', role: 'primary' }],
    },
  });
  const empty = checkDraft(emptyDraft('  '));
  expect(empty.ok ? [] : Object.keys(empty.errors)).toEqual(['name', 'equipment', 'primary']);
});

it('picks defaults from the equipment and muscles until the user chooses', () => {
  expect(resolveOptions(draft({ equipment: 'dumbbell' })).weightEntry).toBe('per_hand');
  expect(resolveOptions(draft({ equipment: 'machine' })).increment).toBe('10');
  expect(resolveOptions(draft({ equipment: 'bodyweight' }))).toMatchObject({
    loadType: 'bodyweight',
    weightEntry: 'total',
    increment: '',
  });
  expect(resolveOptions(draft({ secondary: { glutes: 1 } })).movement).toBe('compound');
  expect(resolveOptions(draft({ equipment: 'dumbbell', weightEntry: 'total' })).weightEntry).toBe(
    'total',
  );
  expect(resolveOptions(draft({ loadType: 'assisted', weightEntry: 'per_hand' }))).toMatchObject({
    weightEntry: 'total',
    increment: '10',
  });
});

it.each([
  ['', null],
  ['2.5', 2.5],
  ['2,5', 2.5],
  [' 5 ', 5],
  ['1000', 1000],
])('accepts "%s" as the weight jump', (increment, amount) => {
  const result = checkDraft(draft({ increment, incrementUnit: 'kg' }));
  expect(result.ok && result.input.loadIncrement).toEqual(
    amount === null ? null : { amount, unit: 'kg' },
  );
});

it.each(['0', '-5', 'five', '1001', '1e3', '5.', '.'])('rejects "%s" as the weight jump', (v) => {
  const result = checkDraft(draft({ increment: v }));
  expect(result.ok ? null : result.errors.increment).toMatch(/above 0/);
});

describe('picking muscles', () => {
  it('gives a muscle the picked level, and several can share one', () => {
    let d = toggleMuscle(emptyDraft(), 'chest', 'primary');
    d = toggleMuscle(d, 'triceps', 1);
    d = toggleMuscle(d, 'side_delts', 1);
    d = toggleMuscle(d, 'abs', 2);
    expect(draftLevels(d)).toEqual({ chest: 'primary', triceps: 1, side_delts: 1, abs: 2 });
  });

  it.each([
    ['primary', 1],
    ['primary', 2],
    [1, 'primary'],
    [1, 2],
    [2, 'primary'],
    [2, 1],
  ] as const)('moves a muscle from %s to %s, never keeping both', (from, to) => {
    const before = toggleMuscle(draft(), 'glutes', from);
    const after = toggleMuscle(before, 'glutes', to);
    expect(draftLevels(after)).toEqual({ quads: 'primary', glutes: to });
    expect(after.primary.includes('glutes') && 'glutes' in after.secondary).toBe(false);
    // The draft it came from is untouched.
    expect(draftLevels(before)).toEqual({ quads: 'primary', glutes: from });
  });

  it.each(MUSCLE_LEVELS)('removes a muscle tapped again at %s', (level) => {
    const d = toggleMuscle(toggleMuscle(draft(), 'glutes', level), 'glutes', level);
    expect(draftLevels(d)).toEqual({ quads: 'primary' });
  });

  it('removes a muscle at any level from its chip', () => {
    const d = draft({ primary: ['quads', 'glutes'], secondary: { abs: 1, calves: 2 } });
    expect(draftLevels(removeMuscle(removeMuscle(d, 'quads'), 'calves'))).toEqual({
      glutes: 'primary',
      abs: 1,
    });
    expect(draftLevels(removeMuscle(d, 'lats'))).toEqual(draftLevels(d));
  });

  it('asks for a primary muscle once the last one is moved or removed', () => {
    for (const d of [toggleMuscle(draft(), 'quads', 1), removeMuscle(draft(), 'quads')]) {
      const result = checkDraft(d);
      expect(result.ok ? null : result.errors.primary).toMatch(/at least one primary/);
    }
  });

  it('groups muscles by level in a fixed order, leaving out empty levels', () => {
    expect(groupByLevel({ abs: 2, triceps: 'primary', chest: 'primary' })).toEqual([
      { level: 'primary', muscles: ['chest', 'triceps'] },
      { level: 2, muscles: ['abs'] },
    ]);
    expect(groupByLevel({})).toEqual([]);
  });
});

it('loads the muscles of a saved exercise, ready to change', async () => {
  const db = await createTestDb();
  const bench = (await listExercises(db)).find((e) => e.name === 'Barbell bench press');
  if (!bench) throw new Error('Expected the built-in bench press');
  const d = draftFrom(bench);
  expect(draftLevels(d)).toEqual(levelsOf(bench.muscles));
  expect(draftLevels(d).chest).toBe('primary');
  const changed = checkDraft(toggleMuscle(d, 'chest', 2));
  expect(changed.ok).toBe(false);
  const moved = checkDraft(toggleMuscle(d, 'abs', 2));
  expect(moved.ok && musclesChanged(bench.muscles, moved.input.muscles)).toBe(true);
  db.close();
});

it('saves an exercise and opens it again unchanged', async () => {
  const db = await createTestDb();
  const result = checkDraft(
    draft({ nicknames: 'Zerch, , Front-loaded squat ', secondary: { glutes: 1, abs: 2 } }),
  );
  if (!result.ok) throw new Error('Expected a valid draft');
  const saved = await createExercise(db, result.input);
  const reopened = draftFrom(saved);
  expect(reopened).toMatchObject({
    nicknames: 'Zerch, Front-loaded squat',
    primary: ['quads'],
    secondary: { glutes: 1, abs: 2 },
    increment: '5',
  });
  const again = checkDraft(reopened);
  expect(again).toEqual(result);
  expect(again.ok && musclesChanged(saved.muscles, again.input.muscles)).toBe(false);
  db.close();
});

it('notices muscle changes, including level, but not order', () => {
  const quads = { muscle: 'quads', role: 'primary' } as const;
  const abs = (level: 1 | 2) => ({ muscle: 'abs', role: 'secondary', level }) as const;
  expect(musclesChanged([quads, abs(1)], [abs(1), quads])).toBe(false);
  expect(musclesChanged([quads, abs(1)], [quads, abs(2)])).toBe(true);
  expect(musclesChanged([quads, abs(1)], [quads])).toBe(true);
  expect(musclesChanged([quads], [{ muscle: 'quads', role: 'secondary', level: 1 }])).toBe(true);
});
