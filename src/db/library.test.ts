/** @jest-environment node */
import { createHash } from 'node:crypto';

import type { SqlValue } from './driver';
import { getExercise, listExercises } from './exercises';
import { getWorkoutDetail } from './history';
import { runMigrations } from './migrate';
import { migration0001 } from './migrations/0001_initial';
import { migration0002 } from './migrations/0002_exercise_library';
import { openNodeDriver } from './testing/nodeDriver';
import { counterIds, createTestDb } from './testing/testDb';
import { MUSCLE_KEYS, type Exercise } from './types';

const now = () => new Date('2026-12-24T12:00:00.000Z');
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

describe('the built-in exercises', () => {
  let list: Exercise[];
  beforeAll(async () => {
    const db = await createTestDb();
    list = await listExercises(db);
    db.close();
  });

  it('are the 87 approved ones, all visible and built in', () => {
    expect(list).toHaveLength(87);
    expect(list.every((e) => !e.isCustom && !e.isArchived)).toBe(true);
  });

  it('never repeat an ID, name or nickname, ignoring case, spaces and hyphens', () => {
    const names = list.flatMap((e) => [e.name, ...e.nicknames]).map(plain);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
  });

  it('have 1 or 2 primary muscles and never list a muscle twice', () => {
    for (const e of list) {
      const primary = e.muscles.filter((m) => m.role === 'primary');
      expect([e.name, primary.length >= 1 && primary.length <= 2]).toEqual([e.name, true]);
      expect([e.name, new Set(e.muscles.map((m) => m.muscle)).size]).toEqual([
        e.name,
        e.muscles.length,
      ]);
    }
  });

  it('cover every muscle as primary at least twice', () => {
    const short = MUSCLE_KEYS.filter(
      (key) =>
        list.filter((e) => e.muscles.some((m) => m.muscle === key && m.role === 'primary')).length <
        2,
    );
    expect(short).toEqual([]);
  });

  it('match the approved table in a few spot checks', () => {
    const find = (name: string) => list.find((e) => e.name === name);
    expect(find('Sumo deadlift')).toMatchObject({
      equipment: 'barbell',
      movement: 'compound',
      muscles: [
        { muscle: 'glutes', role: 'primary' },
        { muscle: 'quads', role: 'primary' },
        { muscle: 'adductors', role: 'secondary', level: 1 },
        { muscle: 'hamstrings', role: 'secondary', level: 1 },
        { muscle: 'lower_back', role: 'secondary', level: 1 },
        { muscle: 'traps', role: 'secondary', level: 2 },
      ],
    });
    expect(find('Assisted pull-up')).toMatchObject({ loadType: 'assisted', loadIncrement: 10 });
    expect(find('Cable fly')).toMatchObject({ weightEntry: 'per_hand', movement: 'isolation' });
    expect(find('Push-up')).toMatchObject({ loadIncrement: null, loadIncrementUnit: null });
    // Pairs are entered per hand; one dumbbell is a total.
    expect(find('Dumbbell curl')?.weightEntry).toBe('per_hand');
    expect(find('Goblet squat')?.weightEntry).toBe('total');
  });

  it('are the same on every device', async () => {
    const [a, b] = [await createTestDb('2027-01-01T00:00:00.000Z'), await createTestDb()];
    const rows = (db: typeof a) => db.driver.all('SELECT * FROM exercise_muscles ORDER BY id');
    expect(await listExercises(a)).toEqual(await listExercises(b));
    expect(await rows(a)).toEqual(await rows(b));
    a.close();
    b.close();
  });

  // If this fails, migration 2 changed. Once it is merged, undo that and add a new migration.
  it('come from a migration that never changes', () => {
    const hash = createHash('sha256')
      .update(migration0002.sql.replace(/\r\n/g, '\n'))
      .digest('hex');
    expect(hash).toBe('7d90d1b2ae41e09385d7c244649932c6e3e3c3c14564a4aa19fa85b153e4adc7');
  });
});

describe('upgrading a version 1 database', () => {
  const T = '2026-12-23T10:00:00.000Z';
  const id = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;

  async function version1() {
    const { driver, close } = openNodeDriver();
    await runMigrations(driver, now, [migration0001]);
    const insert = (table: string, values: Record<string, SqlValue>) => {
      const row = { created_at: T, updated_at: T, ...values };
      return driver.run(
        `INSERT INTO ${table} (${Object.keys(row).join(', ')})
         VALUES (${Object.keys(row)
           .map(() => '?')
           .join(', ')})`,
        Object.values(row),
      );
    };
    // Same name as a built-in, to show that the user's own exercise is kept as it is.
    const exercise = { equipment: 'bodyweight', load_type: 'bodyweight' };
    await insert('exercises', { id: id(1), name: 'Pull-up', ...exercise });
    await insert('exercises', { id: id(2), name: 'Hidden one', is_archived: 1, ...exercise });
    const link = { exercise_id: id(1) };
    await insert('exercise_muscles', { id: id(3), ...link, muscle_key: 'lats', role: 'primary' });
    await insert('exercise_muscles', {
      id: id(4),
      ...link,
      muscle_key: 'biceps',
      role: 'secondary',
    });
    await insert('exercise_muscles', {
      id: id(5),
      ...link,
      muscle_key: 'abs',
      role: 'secondary',
      deleted_at: T,
    });
    await insert('workouts', {
      id: id(6),
      title: 'Back',
      started_at: T,
      ended_at: '2026-12-23T11:00:00.000Z',
      local_date: '2026-12-23',
    });
    await insert('workout_exercises', {
      id: id(7),
      workout_id: id(6),
      exercise_id: id(1),
      position: 0,
    });
    await insert('sets', { id: id(8), workout_exercise_id: id(7), position: 0, reps: 9, rir: 1 });
    return { driver, close };
  }

  const TABLES = ['exercises', 'exercise_muscles', 'workouts', 'workout_exercises', 'sets'];

  it('loses nothing, duplicates nothing and adds the library', async () => {
    const { driver, close } = await version1();
    const read = async (table: string) =>
      driver.all<Record<string, SqlValue>>(
        `SELECT * FROM ${table} WHERE id LIKE '11111111-%' ORDER BY id`,
      );
    const before = Object.fromEntries(
      await Promise.all(TABLES.map(async (t) => [t, await read(t)] as const)),
    );

    expect(await runMigrations(driver, now)).toEqual([2, 3, 4]);

    for (const table of TABLES) {
      const after = await read(table);
      expect(after).toHaveLength(before[table]?.length ?? -1);
      after.forEach((row, i) => expect(row).toMatchObject(before[table]?.[i] ?? {}));
    }
    expect(await driver.first('SELECT COUNT(*) AS n FROM exercises')).toEqual({ n: 87 + 2 });
    expect(await driver.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(await driver.first('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });

    const db = { driver, newId: counterIds(), now };
    expect(await getExercise(db, id(1))).toMatchObject({
      name: 'Pull-up',
      nicknames: [],
      movement: 'compound',
      weightEntry: 'total',
      isCustom: true,
      muscles: [
        { muscle: 'lats', role: 'primary' },
        { muscle: 'biceps', role: 'secondary', level: 1 },
      ],
    });
    expect((await getExercise(db, id(2)))?.isArchived).toBe(true);
    const workout = await getWorkoutDetail(db, id(6));
    expect(workout?.exercises[0]?.exercise.id).toBe(id(1));
    expect(workout?.exercises[0]?.sets).toMatchObject([{ id: id(8), reps: 9, rir: 1 }]);

    // Opening the app again adds nothing.
    expect(await runMigrations(driver, now)).toEqual([]);
    expect(await driver.first('SELECT COUNT(*) AS n FROM exercises')).toEqual({ n: 87 + 2 });
    close();
  });

  it('leaves version 1 untouched if the update fails partway', async () => {
    const { driver, close } = await version1();
    const broken = { ...migration0002, sql: `${migration0002.sql} NOT SQL;` };
    await expect(runMigrations(driver, now, [migration0001, broken])).rejects.toThrow(
      /rolled back/,
    );
    expect(await driver.first('SELECT COUNT(*) AS n FROM exercises')).toEqual({ n: 2 });
    expect(await driver.first('SELECT COUNT(*) AS n FROM exercise_muscles')).toEqual({ n: 3 });
    expect(await runMigrations(driver, now)).toEqual([2, 3, 4]);
    close();
  });
});
