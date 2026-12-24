/** @jest-environment node */
import { createExercise } from '../db/exercises';
import { createTestDb } from '../db/testing/testDb';
import {
  checkDraft,
  draftFrom,
  emptyDraft,
  musclesChanged,
  resolveOptions,
  togglePrimary,
  toggleSecondary,
  type ExerciseDraft,
} from './draft';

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

it('keeps each muscle in one place', () => {
  let d = toggleSecondary(draft(), 'glutes', 1);
  expect(d.secondary).toEqual({ glutes: 1 });
  d = toggleSecondary(d, 'glutes', 2);
  expect(d.secondary).toEqual({ glutes: 2 });
  d = togglePrimary(d, 'glutes');
  expect([d.primary, d.secondary]).toEqual([['quads', 'glutes'], {}]);
  d = toggleSecondary(d, 'quads', 1);
  expect([d.primary, d.secondary]).toEqual([['glutes'], { quads: 1 }]);
  d = toggleSecondary(d, 'quads', 1);
  expect(d.secondary).toEqual({});
  expect(togglePrimary(d, 'glutes').primary).toEqual([]);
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
