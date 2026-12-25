import type { SqlDriver, SqlValue } from '../driver';

export type RawRow = Record<string, SqlValue>;

/**
 * Saves a row as it is. For databases older than the app: the usual functions write columns those
 * don't have yet.
 */
export function insertRow(driver: SqlDriver, table: string, values: RawRow, at: string) {
  const row = { created_at: at, updated_at: at, ...values };
  const columns = Object.keys(row);
  return driver.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    Object.values(row),
  );
}

const DATA = ['exercises', 'exercise_muscles', 'workouts', 'workout_exercises', 'sets'];

/** Every row of the user's data so far, to check that an update keeps it. */
export async function readRows(driver: SqlDriver, tables: readonly string[] = DATA) {
  const all: Record<string, RawRow[]> = {};
  for (const t of tables) all[t] = await driver.all<RawRow>(`SELECT * FROM ${t} ORDER BY id`);
  return all;
}

/** A workout with one set of one exercise. It is finished unless `values` says otherwise. */
export async function insertWorkout(
  driver: SqlDriver,
  ids: readonly [workout: string, item: string, set: string],
  exerciseId: string,
  at: string,
  values: RawRow = {},
) {
  const [workout, item, set] = ids;
  const day = { local_date: at.slice(0, 10), started_at: at, ended_at: at };
  await insertRow(driver, 'workouts', { id: workout, title: 'Old', ...day, ...values }, at);
  const link = { workout_id: workout, exercise_id: exerciseId, position: 0 };
  await insertRow(driver, 'workout_exercises', { id: item, ...link }, at);
  const reps = { position: 0, reps: 9, rir: null, completed_at: at };
  await insertRow(driver, 'sets', { id: set, workout_exercise_id: item, ...reps }, at);
}
