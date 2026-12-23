import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type { Db } from './context';
import { createSerialDriver, type SqlExecutor } from './driver';
import { errorText } from './errors';
import { runMigrations } from './migrate';

export const DATABASE_NAME = 'anvyl.db';

/** Storage can't work in this browser or tab. The rest of the app still works. */
export class StorageUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

let opening: Promise<Db> | null = null;

/**
 * Opens the app's database once, turns on foreign keys and applies pending migrations. Later
 * calls share the same connection. After a failure the next call tries again; nothing is deleted.
 */
export function openAppDatabase(): Promise<Db> {
  if (opening === null) {
    opening = open().catch((error: unknown) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

async function open(): Promise<Db> {
  if (Platform.OS === 'web') checkWebSupport();

  let sqlite: SQLite.SQLiteDatabase;
  try {
    sqlite = await SQLite.openDatabaseAsync(DATABASE_NAME);
  } catch (error) {
    if (Platform.OS === 'web') {
      throw new StorageUnavailableError(
        `This browser couldn't open local storage (${errorText(error)}). ` +
          'Private windows and Safari may not support it; try a normal Chrome, Edge or Firefox window.',
      );
    }
    throw error;
  }

  try {
    // The Expo docs recommend WAL on phones. Web storage manages its own journal.
    if (Platform.OS !== 'web') await sqlite.execAsync('PRAGMA journal_mode = WAL');
    // Foreign keys are a per-connection setting, so they are turned on every time.
    await sqlite.execAsync('PRAGMA foreign_keys = ON');
    const check = await sqlite.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
    if (check?.foreign_keys !== 1) throw new Error('SQLite would not turn on foreign keys.');

    const raw: SqlExecutor = {
      exec: (sql) => sqlite.execAsync(sql),
      run: async (sql, params = []) => {
        const result = await sqlite.runAsync(sql, [...params]);
        return { changes: result.changes };
      },
      all: <Row>(sql: string, params: readonly (string | number | null)[] = []) =>
        sqlite.getAllAsync<Row>(sql, [...params]),
      first: <Row>(sql: string, params: readonly (string | number | null)[] = []) =>
        sqlite.getFirstAsync<Row>(sql, [...params]),
    };
    const db: Db = {
      driver: createSerialDriver(raw),
      // iOS gives upper-case UUIDs; the database only accepts lower case.
      newId: () => Crypto.randomUUID().toLowerCase(),
      now: () => new Date(),
    };
    await runMigrations(db.driver, db.now);
    return db;
  } catch (error) {
    await sqlite.closeAsync().catch(() => undefined);
    throw error;
  }
}

/**
 * SQLite on web needs SharedArrayBuffer, which browsers only give a cross-origin isolated page
 * (metro.config.js sends the headers for `npx expo start`).
 */
function checkWebSupport(): void {
  const isolated = (globalThis as { crossOriginIsolated?: unknown }).crossOriginIsolated === true;
  if (typeof SharedArrayBuffer === 'undefined' || !isolated) {
    throw new StorageUnavailableError(
      "Local storage isn't available in this browser tab: it needs a cross-origin isolated page. " +
        'Open the app from `npx expo start` in Chrome, Edge or Firefox. Safari is not supported yet.',
    );
  }
}
