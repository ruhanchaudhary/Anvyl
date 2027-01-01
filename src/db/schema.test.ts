/** @jest-environment node */
import type { SqlValue } from './driver';
import { createTestDb, type TestDb } from './testing/testDb';

// These tests write raw rows to prove the database itself rejects bad values, whatever code
// writes to it.

const T = '2026-12-21T10:00:00.000Z';
const T2 = '2026-12-21T11:00:00.000Z';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, 'a')}`;
const EXERCISE = id(1);
const WORKOUT = id(2);
const WORKOUT_EXERCISE = id(3);

let db: TestDb;

beforeEach(async () => {
  db = await createTestDb();
  await insert('exercises', {
    id: EXERCISE,
    name: 'Press',
    equipment: 'barbell',
    load_type: 'external',
  });
  await insert('workouts', {
    id: WORKOUT,
    title: 'Push',
    started_at: T,
    ended_at: T2,
    local_date: '2026-12-21',
  });
  await insert('workout_exercises', {
    id: WORKOUT_EXERCISE,
    workout_id: WORKOUT,
    exercise_id: EXERCISE,
    position: 0,
  });
});

afterEach(() => db.close());

let nextId = 100;

async function insert(table: string, values: Record<string, SqlValue>): Promise<void> {
  const row: Record<string, SqlValue> = { created_at: T, updated_at: T, ...values };
  if (table !== 'settings' && !('id' in row)) row.id = id(nextId++);
  const cols = Object.keys(row);
  await db.driver.run(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    cols.map((c) => row[c] ?? null),
  );
}

function set(values: Record<string, SqlValue>, position = nextId) {
  return insert('sets', {
    workout_exercise_id: WORKOUT_EXERCISE,
    position,
    weight: 100,
    weight_unit: 'lb',
    reps: 8,
    ...values,
  });
}

const rejects = (p: Promise<unknown>) =>
  expect(p).rejects.toThrow(/constraint|STRICT|cannot store/i);

describe('sets', () => {
  it('accepts RIR 0 to 5 and keeps blank RIR blank, not 0', async () => {
    for (const rir of [0, 1, 2, 3, 4, 5]) await set({ rir });
    await set({ rir: null, id: id(50) });
    const rows = await db.driver.all<{ rir: number | null }>(
      'SELECT rir FROM sets ORDER BY position',
    );
    expect(rows.map((r) => r.rir)).toEqual([0, 1, 2, 3, 4, 5, null]);
    expect(await db.driver.first('SELECT rir FROM sets WHERE id = ?', [id(50)])).toEqual({
      rir: null,
    });
  });

  it.each([6, -1, 2.5, 'two'])('rejects RIR %p', async (rir) => {
    await rejects(set({ rir }));
  });

  it('stores kg and lb exactly as entered', async () => {
    await set({ weight: 102.5, weight_unit: 'kg', position: 0 });
    await set({ weight: 225, weight_unit: 'lb', position: 1 });
    await set({ weight: 22.7, weight_unit: 'kg', position: 2 });
    expect(await db.driver.all('SELECT weight, weight_unit FROM sets ORDER BY position')).toEqual([
      { weight: 102.5, weight_unit: 'kg' },
      { weight: 225, weight_unit: 'lb' },
      { weight: 22.7, weight_unit: 'kg' },
    ]);
  });

  it('requires a unit with a weight, and no unit without one', async () => {
    await rejects(set({ weight: 100, weight_unit: null }));
    await rejects(set({ weight: null, weight_unit: 'kg' }));
    await set({ weight: null, weight_unit: null }); // bodyweight with nothing added
  });

  it.each([
    ['unit kgs', { weight_unit: 'kgs' }],
    ['negative weight', { weight: -5 }],
    ['huge weight', { weight: 10000 }],
    ['negative reps', { reps: -1 }],
    ['fractional reps', { reps: 8.5 }],
    ['text reps', { reps: 'eight' }],
    ['unknown set type', { set_type: 'failure' }],
    ['negative position', { position: -1 }],
    ['completed with no reps', { reps: null, completed_at: T }],
    ['completed at a non-UTC time', { completed_at: '2026-12-21 10:00:00' }],
  ])('rejects %s', async (_label, values) => {
    await rejects(set(values));
  });

  it('accepts warm-up, working and drop sets, defaulting to working', async () => {
    await set({ set_type: 'warmup', position: 0 });
    await set({ set_type: 'drop', position: 1 });
    await insert('sets', { workout_exercise_id: WORKOUT_EXERCISE, position: 2 });
    const rows = await db.driver.all<{ set_type: string }>(
      'SELECT set_type FROM sets ORDER BY position',
    );
    expect(rows.map((r) => r.set_type)).toEqual(['warmup', 'drop', 'working']);
  });

  it('needs an existing workout exercise', async () => {
    await expect(insert('sets', { workout_exercise_id: id(999), position: 0 })).rejects.toThrow(
      /FOREIGN KEY/,
    );
  });

  it('keeps positions unique, ignoring soft-deleted sets', async () => {
    await set({ position: 0, id: id(60) });
    await rejects(set({ position: 0 }));
    await db.driver.run('UPDATE sets SET deleted_at = ? WHERE id = ?', [T2, id(60)]);
    await set({ position: 0 });
  });
});

describe('workouts', () => {
  const workout = (values: Record<string, SqlValue>) =>
    insert('workouts', { title: 'Legs', started_at: T, local_date: '2026-12-21', ...values });

  it('allows only one unfinished workout, ignoring soft-deleted ones', async () => {
    await workout({ id: id(70) });
    await expect(workout({})).rejects.toThrow(/UNIQUE/);
    await workout({ ended_at: T2 }); // finished ones don't count
    await db.driver.run('UPDATE workouts SET deleted_at = ? WHERE id = ?', [T2, id(70)]);
    await workout({});
  });

  it('defaults the audience to only_me', async () => {
    await workout({ id: id(71), ended_at: T2 });
    expect(await db.driver.first('SELECT audience FROM workouts WHERE id = ?', [id(71)])).toEqual({
      audience: 'only_me',
    });
  });

  it.each([
    ['blank title', { title: '  ' }],
    ['unknown audience', { audience: 'public' }],
    ['end before start', { ended_at: '2026-12-21T09:59:59.999Z' }],
    ['impossible date', { local_date: '2026-02-30' }],
    ['month 13', { local_date: '2026-13-01' }],
    ['date with time', { local_date: '2026-12-21T00:00' }],
    ['impossible time', { started_at: '2026-02-30T10:00:00.000Z' }],
    ['time without milliseconds', { started_at: '2026-12-21T10:00:00Z' }],
    ['time with an offset', { started_at: '2026-12-21T10:00:00.000+01:00' }],
    ['id that is not a UUID', { id: 'workout-1' }],
    ['unknown routine', { routine_id: id(998) }],
  ])('rejects %s', async (_label, values) => {
    await expect(workout({ ended_at: T2, ...values })).rejects.toThrow(
      /constraint|FOREIGN KEY|CHECK/i,
    );
  });
});

describe('exercises', () => {
  const exercise = (values: Record<string, SqlValue>) =>
    insert('exercises', {
      name: 'Pull-up',
      equipment: 'bodyweight',
      load_type: 'bodyweight',
      ...values,
    });

  it('makes the load increment optional, but needs a unit when it is set', async () => {
    await exercise({});
    await exercise({ load_increment: 2.5, load_increment_unit: 'kg' });
    await rejects(exercise({ load_increment: 2.5 }));
    await rejects(exercise({ load_increment_unit: 'lb' }));
    await rejects(exercise({ load_increment: 0, load_increment_unit: 'lb' }));
  });

  it.each([
    ['unknown load type', { load_type: 'machine' }],
    ['unknown equipment', { equipment: 'rope' }],
    ['custom flag 2', { is_custom: 2 }],
    ['archived flag 2', { is_archived: 2 }],
    ['blank name', { name: '' }],
    ['unknown movement', { movement: 'both' }],
    ['unknown weight entry', { weight_entry: 'per_leg' }],
    ['nicknames that are not a list', { nicknames: '"RDL"' }],
  ])('rejects %s', async (_label, values) => {
    await rejects(exercise(values));
  });

  it('links only to known muscles, once each, with a valid role', async () => {
    const link = (values: Record<string, SqlValue>) =>
      insert('exercise_muscles', {
        exercise_id: EXERCISE,
        muscle_key: 'chest',
        role: 'primary',
        ...values,
      });
    await link({ id: id(80) });
    await expect(link({ muscle_key: 'pecs' })).rejects.toThrow(/FOREIGN KEY/);
    await rejects(link({ muscle_key: 'triceps', role: 'main' }));
    await expect(link({ role: 'secondary', level: 1 })).rejects.toThrow(/UNIQUE/);
    await db.driver.run('UPDATE exercise_muscles SET deleted_at = ? WHERE id = ?', [T2, id(80)]);
    await link({ role: 'secondary', level: 1 });
  });

  it('gives every secondary muscle a level of 1 or 2, and primary muscles none', async () => {
    const link = (values: Record<string, SqlValue>) =>
      insert('exercise_muscles', { exercise_id: EXERCISE, ...values });
    await rejects(link({ muscle_key: 'chest', role: 'secondary' }));
    await rejects(link({ muscle_key: 'chest', role: 'secondary', level: 3 }));
    await rejects(link({ muscle_key: 'chest', role: 'primary', level: 1 }));
    await link({ muscle_key: 'chest', role: 'secondary', level: 2 });
  });
});

describe('routines', () => {
  it('checks targets and keeps positions unique among live rows', async () => {
    await insert('routines', { id: id(90), name: 'Push day' });
    const item = (values: Record<string, SqlValue>) =>
      insert('routine_exercises', {
        routine_id: id(90),
        exercise_id: EXERCISE,
        position: 0,
        ...values,
      });
    await item({ target_sets: 3, target_rep_min: 6, target_rep_max: 10, target_rir: 2 });
    await expect(item({})).rejects.toThrow(/UNIQUE/);
    const bads: Record<string, SqlValue>[] = [
      { target_sets: 0 },
      { target_rep_min: 12, target_rep_max: 8 },
      { target_rir: 6 },
      { target_rep_max: 0 },
    ];
    for (const bad of bads) {
      await rejects(item({ position: 1, ...bad }));
    }
  });
});

describe('suggestions', () => {
  const suggestion = (values: Record<string, SqlValue>) =>
    insert('suggestions', {
      workout_exercise_id: WORKOUT_EXERCISE,
      action: 'add weight',
      reason: 'top of the range',
      weight: 105,
      weight_unit: 'lb',
      reps: '[6,6]',
      target_rir: 2,
      or_more: 1,
      top_sets: 0,
      rir_logged: 1,
      rules_version: 1,
      target_text: '105 × 6+',
      why: '',
      ...values,
    });

  it('has at most one live suggestion per workout exercise', async () => {
    await suggestion({ id: id(95) });
    await expect(suggestion({})).rejects.toThrow(/UNIQUE/);
    await db.driver.run('UPDATE suggestions SET deleted_at = ? WHERE id = ?', [T2, id(95)]);
    await suggestion({ weight: null, weight_unit: null });
  });

  it.each([
    ['unknown action', { action: 'push harder' }],
    ['blank reason', { reason: ' ' }],
    ['weight without a unit', { weight_unit: null }],
    ['reps that are not a list', { reps: '6' }],
    ['no target RIR', { target_rir: null }],
    ['rules version 0', { rules_version: 0 }],
  ])('rejects %s', async (_label, values) => {
    await rejects(suggestion(values));
  });
});

describe('settings', () => {
  it('has one row only, with valid values', async () => {
    await expect(insert('settings', { id: 2 })).rejects.toThrow(/constraint/i);
    await expect(insert('settings', { id: 1 })).rejects.toThrow(/UNIQUE|PRIMARY/);
    await rejects(db.driver.run("UPDATE settings SET weight_unit = 'stone'"));
    await rejects(db.driver.run('UPDATE settings SET weekly_session_goal = 0'));
    await rejects(db.driver.run("UPDATE settings SET body_shown = 'other'"));
    await rejects(db.driver.run('UPDATE settings SET lite_mode = 2'));
    await rejects(db.driver.run('UPDATE settings SET weekly_session_goal = 15'));
  });
});
