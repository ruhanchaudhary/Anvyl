/** @jest-environment node */
import { listExercises } from '../db/exercises';
import { createTestDb } from '../db/testing/testDb';
import { DAY_KINDS } from '../db/types';
import { onlyMuscles } from '../library/search';
import {
  DAY_MUSCLES,
  isTraining,
  KIND_NAMES,
  lostLists,
  MAX_DAYS,
  nameDays,
  newListName,
  newToDay,
  patternText,
  QUICK_PATTERNS,
  splitName,
} from './pattern';
import { suggestedIds } from './presets';

it('has the quick patterns that were asked for, read out in full', () => {
  expect(QUICK_PATTERNS.map((q) => [q.label, patternText(q.kinds)])).toEqual([
    ['U L U L', 'Upper, Lower, Upper, Lower'],
    ['U L U L U L Rest', 'Upper, Lower, Upper, Lower, Upper, Lower, Rest'],
    ['P P L P P L', 'Push, Pull, Legs, Push, Pull, Legs'],
    ['U L P P L', 'Upper, Lower, Push, Pull, Legs'],
  ]);
  for (const { kinds } of QUICK_PATTERNS) expect(kinds.length).toBeLessThanOrEqual(MAX_DAYS);
});

it('names a split after its days, without rest', () => {
  const name = (kinds: Parameters<typeof nameDays>[0]) => splitName(nameDays(kinds));
  expect(name(['upper', 'lower', 'upper', 'lower', 'rest'])).toBe('Upper/Lower');
  expect(name(['push', 'pull', 'legs'])).toBe('Push/Pull/Legs');
  expect(name(['full_body', 'rest', 'custom', 'custom'])).toBe('Full body/Custom/Custom 2');
  expect(name([])).toBe('My split');
  expect(name(['rest'])).toBe('My split');
  // "Upper B" is still an Upper day.
  expect(
    splitName([
      { kind: 'upper', name: 'Upper' },
      { kind: 'upper', name: 'Upper B' },
      { kind: 'custom', name: 'Arms' },
    ]),
  ).toBe('Upper/Arms');
});

it('finds a free name for a new list, whatever the case', () => {
  expect(newListName('upper', 'Upper', [])).toBe('Upper');
  expect(newListName('upper', 'Upper', ['upper'])).toBe('Upper B');
  expect(newListName('upper', 'Upper', ['Upper', ' upper b '])).toBe('Upper C');
  expect(newListName('custom', 'Custom', ['Custom', 'Custom 2'])).toBe('Custom 3');
});

it('says which picked lists a new pattern would delete', () => {
  const day = (kind: 'upper' | 'lower' | 'custom', name: string, exercises: string[]) => ({
    kind,
    name,
    routineId: name,
    exercises,
  });
  const days = [
    day('upper', 'Upper', ['a']),
    day('lower', 'Lower', []),
    day('upper', 'Upper B', ['b']),
    day('custom', 'Arms', ['c']),
    { kind: 'rest' as const, name: 'Rest', routineId: null, exercises: [] },
  ];
  expect(lostLists(days, ['upper', 'lower'])).toEqual(['Upper B', 'Arms']);
  // Lower is empty, so losing it doesn't matter.
  expect(lostLists(days, ['push'])).toEqual(['Upper', 'Upper B', 'Arms']);
  expect(lostLists(days.slice(0, 2), ['upper', 'rest'])).toEqual([]);
  expect(lostLists([], ['upper'])).toEqual([]);
});

it('shows every suggestion when a day opens on its own muscles', async () => {
  const db = await createTestDb();
  const all = await listExercises(db);
  for (const kind of DAY_KINDS) {
    const muscles = DAY_MUSCLES[kind];
    if (muscles === null) continue;
    const shown = onlyMuscles(all, muscles).map((e) => e.id);
    expect(suggestedIds(kind).length).toBeGreaterThan(0);
    expect(suggestedIds(kind).filter((s) => !shown.includes(s))).toEqual([]);
  }
  db.close();
});

it('offers only what the day does not list, once, in the order done', () => {
  expect(newToDay(['c', 'a', 'c', 'b'], ['a', 'z'])).toEqual(['c', 'b']);
  expect(newToDay(['a'], ['a'])).toEqual([]);
  expect(newToDay([], [])).toEqual([]);
});

it('has a name for every type of day, and only rest is not training', () => {
  expect(DAY_KINDS.map((k) => KIND_NAMES[k])).toHaveLength(8);
  expect(DAY_KINDS.filter((kind) => !isTraining({ kind }))).toEqual(['rest']);
});
