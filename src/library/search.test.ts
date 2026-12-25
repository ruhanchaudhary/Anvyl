/** @jest-environment node */
import { createExercise, listExercises, setExerciseArchived } from '../db/exercises';
import { createTestDb, type TestDb } from '../db/testing/testDb';
import { MUSCLE_KEYS, type Exercise } from '../db/types';
import { planOrder } from '../splits/plan';
import { MUSCLE_NAMES, weightEntryText } from './labels';
import {
  filterExercises,
  findDuplicateName,
  groupByMuscle,
  isFiltering,
  NO_FILTER,
  normalize,
  onlyMuscles,
  toggle,
  type ExerciseFilter,
} from './search';

// These run on the real built-in list.
let db: TestDb;
let list: Exercise[];
beforeAll(async () => {
  db = await createTestDb();
  list = await listExercises(db);
});
afterAll(() => db.close());

const names = (filter: Partial<ExerciseFilter>, from = list) =>
  filterExercises(from, { ...NO_FILTER, ...filter }).map((e) => e.name);

describe('groups by muscle', () => {
  it('list each exercise once, under the first of the muscles it targets', () => {
    const groups = groupByMuscle(list, MUSCLE_KEYS);
    expect(groups.map((g) => g.muscle)).toEqual([...MUSCLE_KEYS]);
    const ids = groups.flatMap((g) => g.exercises.map((e) => e.id));
    expect(ids).toHaveLength(list.length);
    expect(new Set(ids).size).toBe(list.length);
  });

  it('leave out empty groups, and nothing that only the given muscles have', () => {
    const chest = onlyMuscles(list, ['chest']);
    expect(chest.length).toBeGreaterThan(5);
    expect(groupByMuscle(chest, ['quads', 'chest'])).toEqual([
      { muscle: 'chest', exercises: chest },
    ]);
    expect(groupByMuscle([], MUSCLE_KEYS)).toEqual([]);
  });
});

describe('search', () => {
  it.each(['pullup', 'Pull-up', 'PULL UP', ' pull  up ', 'pull–up'])(
    'finds Pull-up first for "%s"',
    (query) => expect(names({ query })[0]).toBe('Pull-up'),
  );

  it('finds by nickname, best match first', () => {
    expect(names({ query: 'rdl' })).toEqual([
      'Romanian deadlift',
      'Dumbbell Romanian deadlift',
      'Single-leg Romanian deadlift',
      'Smith machine Romanian deadlift',
    ]);
    expect(names({ query: 'ohp' })).toEqual(['Overhead press']);
    expect(names({ query: 'squat' })[0]).toBe('Barbell back squat');
    expect(names({ query: 'bench press' })[0]).toBe('Barbell bench press');
  });

  it('matches word starts in any order, within one name', () => {
    expect(names({ query: 'bench db' })).toContain('Dumbbell bench press');
    expect(names({ query: 'curl leg' })).toEqual([
      'Lying leg curl',
      'Seated leg curl',
      'Stability ball leg curl',
      'Standing leg curl',
    ]);
  });

  it('shows everything for a blank or punctuation-only search, and nothing for no match', () => {
    expect(names({ query: '  ' })).toHaveLength(list.length);
    expect(names({ query: '-' })).toHaveLength(list.length);
    expect(names({ query: 'underwater' })).toEqual([]);
  });

  it('ignores accents and handles other alphabets', () => {
    expect(normalize('Développé couché')).toBe('developpecouche');
    expect(normalize('スクワット')).not.toBe('');
  });
});

describe('filters', () => {
  it('matches primary muscles only', () => {
    expect(names({ muscles: ['adductors'] })).toEqual([
      'Cable hip adduction',
      'Copenhagen adduction',
      'Hip adduction machine',
    ]);
  });

  it('matches any muscle and any equipment, but needs both kinds', () => {
    const found = filterExercises(list, {
      ...NO_FILTER,
      muscles: ['biceps', 'triceps'],
      equipment: ['cable'],
    });
    expect(found.map((e) => e.name)).toEqual([
      'Bayesian cable curl',
      'Cable curl',
      'Cable preacher curl',
      'Cable triceps kickback',
      'Cross-body cable triceps extension',
      'High cable curl',
      'Katana triceps extension',
      'Lying cable curl',
      'Overhead cable triceps extension',
      'Reverse-grip triceps pushdown',
      'Rope hammer curl',
      'Single-arm overhead cable extension',
      'Single-arm triceps pushdown',
      'Straight-bar triceps pushdown',
      'Triceps pushdown',
    ]);
    expect(names({ muscles: ['chest'], equipment: ['kettlebell'] })).toEqual([]);
  });

  it('combines with search', () => {
    expect(names({ query: 'press', equipment: ['machine'], muscles: ['quads'] })).toEqual([
      'Horizontal leg press',
      'Leg press',
      'Single-leg press',
    ]);
  });

  it('shows hidden exercises only when asked', async () => {
    const id = list.find((e) => e.name === 'Dip')?.id ?? '';
    await setExerciseArchived(db, id, true);
    const all = await listExercises(db, { includeArchived: true });
    await setExerciseArchived(db, id, false);
    expect(names({}, all)).not.toContain('Dip');
    expect(names({ hidden: true }, all)).toEqual(['Dip']);
  });

  it('knows when something is active', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering({ ...NO_FILTER, query: ' ' })).toBe(false);
    expect(isFiltering({ ...NO_FILTER, query: 'a' })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, muscles: ['abs'] })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, equipment: ['band'] })).toBe(true);
    expect(isFiltering({ ...NO_FILTER, hidden: true })).toBe(true);
  });

  it('toggles values', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe("today's exercises", () => {
  const id = (name: string) => list.find((e) => e.name === name)?.id ?? '';
  const found = (filter: Partial<ExerciseFilter>) => {
    const first = planOrder([id('Triceps pushdown'), id('Cable crunch'), id('Cable curl')]);
    return filterExercises(list, { ...NO_FILTER, ...filter }, first).map((e) => e.name);
  };

  it("come first: today's in their order, then all others", () => {
    const names = found({});
    expect(names.slice(0, 4)).toEqual([
      'Triceps pushdown',
      'Cable crunch',
      'Cable curl',
      'Ab wheel rollout',
    ]);
    expect(names).toHaveLength(list.length);
    expect(new Set(names).size).toBe(list.length);
  });

  it('still come first in a search, even when another name matches better', () => {
    expect(found({ query: 'curl' }).slice(0, 2)).toEqual(['Cable curl', 'Barbell curl']);
    expect(found({ query: 'zercher' })).toEqual(['Zercher squat']);
  });

  it('are left out by filters like any other', () => {
    const names = found({ equipment: ['cable'], muscles: ['triceps'] });
    expect(names[0]).toBe('Triceps pushdown');
    expect(names).not.toContain('Cable crunch');
  });
});

describe('duplicate names', () => {
  it('compares names and nicknames, and prefers the name', () => {
    expect(findDuplicateName(list, 'pull up')?.name).toBe('Pull-up');
    expect(findDuplicateName(list, 'military-press')?.name).toBe('Overhead press');
    expect(findDuplicateName(list, 'Jefferson squat')).toBeNull();
    expect(findDuplicateName(list, ' ')).toBeNull();
  });

  it('ignores the exercise being edited', async () => {
    const own = await createExercise(db, {
      name: 'Jefferson squat',
      equipment: 'barbell',
      loadType: 'external',
      muscles: [{ muscle: 'quads', role: 'primary' }],
    });
    expect(findDuplicateName([...list, own], 'jefferson squat', own.id)).toBeNull();
    expect(findDuplicateName([...list, own], 'jefferson squat')?.id).toBe(own.id);
  });
});

describe('labels', () => {
  it('match the muscle names in the database', async () => {
    const rows = await db.driver.all<{ key: string; name: string }>(
      'SELECT key, name FROM muscles',
    );
    expect(Object.fromEntries(rows.map((r) => [r.key, r.name]))).toEqual(MUSCLE_NAMES);
  });

  it('explain how weight is entered', () => {
    const text = (name: string) => {
      const e = list.find((x) => x.name === name);
      return e === undefined ? '' : weightEntryText(e);
    };
    expect(text('Barbell bench press')).toMatch(/including the bar/);
    expect(text('Dumbbell curl')).toMatch(/one dumbbell, not the pair/);
    expect(text('Goblet squat')).toMatch(/one dumbbell you use/);
    expect(text('Cable fly')).toMatch(/one side/);
    expect(text('Pull-up')).toMatch(/only the weight you add/);
    expect(text('Assisted dip')).toMatch(/assistance/);
  });
});
