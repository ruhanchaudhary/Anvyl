import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { errorText, listExercises, type Db, type Exercise } from '../db';
import { useDatabase } from '../db/useDatabase';

export type ExercisesState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; db: Db; exercises: Exercise[]; reload: () => Promise<void> };

/** Every exercise, hidden ones included. Loads again each time the screen comes into view. */
export function useExercises(): ExercisesState {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (db === null) return;
    try {
      setExercises(await listExercises(db, { includeArchived: true }));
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

  if (database.status === 'error') {
    return { status: 'error', message: database.message, retry: database.retry };
  }
  if (error !== null) return { status: 'error', message: error, retry: () => void reload() };
  if (db === null || exercises === null) return { status: 'loading' };
  return { status: 'ready', db, exercises, reload };
}
