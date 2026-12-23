import { useCallback, useEffect, useState } from 'react';

import type { Db } from './context';
import { openAppDatabase } from './database';
import { errorText } from './errors';

export type DatabaseState =
  { status: 'loading' } | { status: 'ready'; db: Db } | { status: 'error'; message: string };

/**
 * Opens the database for a screen that needs it. Only screens that call this wait for storage,
 * so if storage fails, every other screen keeps working.
 */
export function useDatabase(): DatabaseState & { retry: () => void } {
  const [state, setState] = useState<DatabaseState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    openAppDatabase().then(
      (db) => {
        if (active) setState({ status: 'ready', db });
      },
      (error: unknown) => {
        if (active) setState({ status: 'error', message: errorText(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
