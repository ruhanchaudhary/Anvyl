import type { Db } from '../context';
import { runMigrations } from '../migrate';
import { openNodeDriver } from './nodeDriver';

export type TestDb = Db & {
  close: () => void;
  /** Moves the test clock forward. */
  advance: (ms: number) => void;
  setNow: (iso: string) => void;
};

/** Counting UUIDs (00000000-0000-4000-8000-000000000001, …) so failures are easy to read. */
export function counterIds(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  };
}

/** A fresh, fully migrated in-memory database with a fixed clock. */
export async function createTestDb(startIso = '2026-12-21T10:00:00.000Z'): Promise<TestDb> {
  const { driver, close } = openNodeDriver();
  let current = new Date(startIso).getTime();
  const now = () => new Date(current);
  await runMigrations(driver, now);
  return {
    driver,
    newId: counterIds(),
    now,
    close,
    advance: (ms) => {
      current += ms;
    },
    setNow: (iso) => {
      current = new Date(iso).getTime();
    },
  };
}
