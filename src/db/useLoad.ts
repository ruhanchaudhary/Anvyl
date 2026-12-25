import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { Db } from './context';
import { errorText } from './errors';
import { useDatabase } from './useDatabase';

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; db: Db; data: T; reload: () => Promise<void> };

/**
 * Reads something from the database, again each time the screen comes into view. `read` must keep
 * its identity between renders, or it is read again.
 */
export function useLoad<T>(read: (db: Db) => Promise<T>): LoadState<T> {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [loaded, setLoaded] = useState<{ data: T } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (db === null) return;
    try {
      const data = await read(db);
      setLoaded({ data });
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [db, read]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  if (database.status === 'error') {
    return { status: 'error', message: database.message, retry: database.retry };
  }
  if (error !== null) return { status: 'error', message: error, retry: () => void reload() };
  if (db === null || loaded === null) return { status: 'loading' };
  return { status: 'ready', db, data: loaded.data, reload };
}
