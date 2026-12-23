import type { SqlDriver } from './driver';
import { MigrationError } from './errors';
import { MIGRATIONS, type Migration } from './migrations';

const CREATE_LOG = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id > 0),
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
) STRICT`;

/**
 * Applies every migration not yet recorded in `schema_migrations`, each in its own transaction
 * together with its log row. If one fails, that migration rolls back, later ones don't run and a
 * `MigrationError` is thrown. Nothing is ever deleted to recover. Returns the IDs applied now.
 */
export async function runMigrations(
  driver: SqlDriver,
  now: () => Date,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<number[]> {
  checkOrder(migrations);
  await driver.exec(CREATE_LOG);
  const done = new Set(
    (await driver.all<{ id: number }>('SELECT id FROM schema_migrations')).map((r) => r.id),
  );
  const known = new Set(migrations.map((m) => m.id));
  const unknown = [...done].filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new Error(
      `This database was updated by a newer version of the app (update ${Math.max(...unknown)}). ` +
        'Install the latest version. Your data was not changed.',
    );
  }

  const applied: number[] = [];
  for (const migration of migrations) {
    if (done.has(migration.id)) continue;
    try {
      await driver.transaction(async (tx) => {
        await tx.exec(migration.sql);
        await tx.run('INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)', [
          migration.id,
          migration.name,
          now().toISOString(),
        ]);
      });
    } catch (error) {
      throw new MigrationError(migration.id, migration.name, error);
    }
    applied.push(migration.id);
  }
  return applied;
}

function checkOrder(migrations: readonly Migration[]): void {
  migrations.forEach((m, i) => {
    if (m.id !== i + 1) {
      throw new Error(`Migrations must be numbered 1, 2, 3 … in order; found ${m.id} at ${i + 1}.`);
    }
  });
}

export type AppliedMigration = { id: number; name: string; appliedAt: string };

/** Migrations recorded as applied, oldest first. */
export async function getAppliedMigrations(driver: SqlDriver): Promise<AppliedMigration[]> {
  const rows = await driver.all<{ id: number; name: string; applied_at: string }>(
    'SELECT id, name, applied_at FROM schema_migrations ORDER BY id',
  );
  return rows.map((r) => ({ id: r.id, name: r.name, appliedAt: r.applied_at }));
}
