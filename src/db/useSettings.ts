import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { errorText } from './errors';
import { getSettings, updateSettings, type SettingsChanges } from './settings';
import type { Settings } from './types';
import { useDatabase } from './useDatabase';

export type SettingsState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | {
      status: 'ready';
      settings: Settings;
      /** Saves, then shows the saved values. Rejects if it couldn't save. */
      update: (changes: SettingsChanges) => Promise<void>;
    };

/** The saved settings. Loads again each time the screen comes into view. */
export function useSettings(): SettingsState {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (db === null) return;
    try {
      setSettings(await getSettings(db));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const update = useCallback(
    async (changes: SettingsChanges) => {
      if (db !== null) setSettings(await updateSettings(db, changes));
    },
    [db],
  );

  if (database.status === 'error') {
    return { status: 'error', message: database.message, retry: database.retry };
  }
  if (error !== null) return { status: 'error', message: error, retry: () => void reload() };
  if (settings === null) return { status: 'loading' };
  return { status: 'ready', settings, update };
}
