/** @jest-environment node */
import { createSerialDriver, type SqlExecutor } from './driver';
import { MigrationError } from './errors';
import { runMigrations } from './migrate';
import { MIGRATIONS, type Migration } from './migrations';
import { openNodeDriver } from './testing/nodeDriver';
import { MUSCLE_KEYS } from './types';

const now = () => new Date('2026-12-23T12:00:00.000Z');

/** Every migration's row, and the number the next one would get. */
const LOGGED = MIGRATIONS.map(({ id }) => ({ id }));
const NEXT = MIGRATIONS.length + 1;

function open() {
  return openNodeDriver();
}

describe('runMigrations', () => {
  it('builds a new database from nothing', async () => {
    const { driver, close } = open();
    expect(await runMigrations(driver, now)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    const tables = await driver.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    expect(tables.map((t) => t.name)).toEqual([
      'exercise_muscles',
      'exercises',
      'muscles',
      'rest_timer',
      'routine_exercises',
      'routines',
      'schema_migrations',
      'sets',
      'settings',
      'split_days',
      'splits',
      'suggestions',
      'workout_exercises',
      'workouts',
    ]);
    const log = await driver.all('SELECT id, name, applied_at FROM schema_migrations');
    expect(log).toEqual([
      { id: 1, name: 'initial tables', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 2, name: 'exercise library', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 3, name: 'body map settings', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 4, name: 'RIR explained', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 5, name: 'more exercises', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 6, name: 'splits', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 7, name: 'shared split days', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 8, name: 'rest timer', applied_at: '2026-12-23T12:00:00.000Z' },
      { id: 9, name: 'suggestions', applied_at: '2026-12-23T12:00:00.000Z' },
    ]);
    close();
  });

  it('adds exactly the 18 muscles the app knows, in order', async () => {
    const { driver, close } = open();
    await runMigrations(driver, now);
    const rows = await driver.all<{ key: string }>('SELECT key FROM muscles ORDER BY rowid');
    expect(rows.map((r) => r.key)).toEqual([...MUSCLE_KEYS]);
    close();
  });

  it('starts settings at lb and 3 sessions a week', async () => {
    const { driver, close } = open();
    await runMigrations(driver, now);
    expect(await driver.all('SELECT weight_unit, weekly_session_goal FROM settings')).toEqual([
      { weight_unit: 'lb', weekly_session_goal: 3 },
    ]);
    close();
  });

  it('adds the body map settings to a version 2 database, keeping saved settings', async () => {
    const { driver, close } = open();
    await runMigrations(driver, now, MIGRATIONS.slice(0, 2));
    await driver.run("UPDATE settings SET weight_unit = 'kg', weekly_session_goal = 5");
    expect(await runMigrations(driver, now)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(
      await driver.all(
        'SELECT weight_unit, weekly_session_goal, body_shown, lite_mode FROM settings',
      ),
    ).toEqual([{ weight_unit: 'kg', weekly_session_goal: 5, body_shown: 'male', lite_mode: 0 }]);
    close();
  });

  it('does nothing the second time and keeps saved data', async () => {
    const { driver, close } = open();
    await runMigrations(driver, now);
    await driver.run('UPDATE settings SET weekly_session_goal = 5');
    expect(await runMigrations(driver, now)).toEqual([]);
    expect(await driver.first('SELECT weekly_session_goal FROM settings')).toEqual({
      weekly_session_goal: 5,
    });
    expect(await driver.all('SELECT id FROM schema_migrations')).toEqual(LOGGED);
    close();
  });

  it('rolls back a failed migration, keeps earlier data and can recover later', async () => {
    const { driver, close } = open();
    await runMigrations(driver, now);
    await driver.run('UPDATE settings SET weekly_session_goal = 4');

    const broken: Migration = {
      id: NEXT,
      name: 'broken',
      sql: 'CREATE TABLE extra (x INTEGER) STRICT; INSERT INTO no_such_table VALUES (1);',
    };
    const failure = runMigrations(driver, now, [...MIGRATIONS, broken]);
    await expect(failure).rejects.toBeInstanceOf(MigrationError);
    await expect(failure).rejects.toThrow(
      `Database update ${NEXT} (broken) failed and was rolled back. Your saved data was not changed.`,
    );

    // Its first statement was undone, it isn't logged, and older data is untouched.
    expect(await driver.first("SELECT name FROM sqlite_master WHERE name = 'extra'")).toBeNull();
    expect(await driver.all('SELECT id FROM schema_migrations')).toEqual(LOGGED);
    expect(await driver.first('SELECT weekly_session_goal FROM settings')).toEqual({
      weekly_session_goal: 4,
    });

    // A fixed version of the migration then applies normally.
    const fixed: Migration = {
      id: NEXT,
      name: 'fixed',
      sql: 'CREATE TABLE extra (x INTEGER) STRICT;',
    };
    expect(await runMigrations(driver, now, [...MIGRATIONS, fixed])).toEqual([NEXT]);
    close();
  });

  it('stops at the first failure and does not run later migrations', async () => {
    const { driver, close } = open();
    const later: Migration = {
      id: NEXT + 1,
      name: 'later',
      sql: 'CREATE TABLE later (x INTEGER);',
    };
    const broken: Migration = { id: NEXT, name: 'broken', sql: 'NOT SQL' };
    await expect(runMigrations(driver, now, [...MIGRATIONS, broken, later])).rejects.toThrow(
      MigrationError,
    );
    expect(await driver.all('SELECT id FROM schema_migrations')).toEqual(LOGGED);
    expect(await driver.first("SELECT name FROM sqlite_master WHERE name = 'later'")).toBeNull();
    close();
  });

  it('refuses a database from a newer app version without touching it', async () => {
    const { driver, close } = open();
    const newer: Migration = { id: NEXT, name: 'newer', sql: 'CREATE TABLE newer (x INTEGER);' };
    await runMigrations(driver, now, [...MIGRATIONS, newer]);
    await expect(runMigrations(driver, now)).rejects.toThrow(/newer version of the app/);
    expect(
      await driver.first("SELECT name FROM sqlite_master WHERE name = 'newer'"),
    ).not.toBeNull();
    close();
  });

  it('rejects migrations that are not numbered 1, 2, 3 in order', async () => {
    const { driver, close } = open();
    const skip: Migration = { id: NEXT + 1, name: 'skip', sql: 'SELECT 1;' };
    await expect(runMigrations(driver, now, [...MIGRATIONS, skip])).rejects.toThrow(/in order/);
    close();
  });

  it('runs with foreign keys on', async () => {
    const { driver, close } = open();
    expect(await driver.first('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
    close();
  });
});

describe('createSerialDriver', () => {
  it('rolls a transaction back when its work throws', async () => {
    const { driver, close } = open();
    await driver.exec('CREATE TABLE t (x INTEGER)');
    await expect(
      driver.transaction(async (tx) => {
        await tx.run('INSERT INTO t VALUES (1)');
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    expect(await driver.all('SELECT x FROM t')).toEqual([]);
    close();
  });

  it('never lets another call run in the middle of a transaction', async () => {
    const log: string[] = [];
    const raw: SqlExecutor = {
      exec: async (sql) => {
        log.push(sql);
      },
      run: async (sql) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        log.push(sql);
        return { changes: 1 };
      },
      all: async () => [],
      first: async () => null,
    };
    const driver = createSerialDriver(raw);
    const tx = driver.transaction(async (t) => {
      await t.run('first');
      await t.run('second');
    });
    const outside = driver.run('outside');
    await Promise.all([tx, outside]);
    expect(log).toEqual(['BEGIN IMMEDIATE', 'first', 'second', 'COMMIT', 'outside']);
  });

  it('keeps working after a failed call', async () => {
    const { driver, close } = open();
    await expect(driver.run('NOT SQL')).rejects.toThrow();
    expect(await driver.first('SELECT 1 AS one')).toEqual({ one: 1 });
    close();
  });
});
