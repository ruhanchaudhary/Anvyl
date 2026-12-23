import { DatabaseSync } from 'node:sqlite';

import { createSerialDriver, type SqlDriver, type SqlExecutor } from '../driver';

/**
 * A real SQLite database for Jest, using Node's built-in `node:sqlite` (Node 22.5+), so tests
 * run the real migrations and SQL instead of mocks. Test files that use it need
 * `@jest-environment node` at the top.
 */
export function openNodeDriver(path = ':memory:'): { driver: SqlDriver; close: () => void } {
  const db = new DatabaseSync(path);
  // The app turns foreign keys on the same way when it opens the database.
  db.exec('PRAGMA foreign_keys = ON');
  const raw: SqlExecutor = {
    exec: async (sql) => {
      db.exec(sql);
    },
    run: async (sql, params = []) => {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    all: async <Row>(sql: string, params: readonly (string | number | null)[] = []) =>
      db.prepare(sql).all(...params) as Row[],
    first: async <Row>(sql: string, params: readonly (string | number | null)[] = []) =>
      (db.prepare(sql).get(...params) as Row | undefined) ?? null,
  };
  return { driver: createSerialDriver(raw), close: () => db.close() };
}
