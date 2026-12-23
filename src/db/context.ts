import type { SqlDriver } from './driver';
import type { IsoTime, LocalDate } from './types';

/**
 * Everything the repository needs: the database, and where IDs and the time come from. The app
 * uses random UUIDs and the real clock; tests pass fixed ones.
 */
export type Db = {
  driver: SqlDriver;
  newId: () => string;
  now: () => Date;
};

export function nowIso(db: Db): IsoTime {
  return db.now().toISOString();
}

/** The calendar date of `date` in the device's time zone, as YYYY-MM-DD. */
export function localDateOf(date: Date): LocalDate {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
