import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import {
  addSet,
  addWorkoutExercise,
  deleteWorkout,
  errorText,
  getLiveWorkout,
  getWorkoutDetail,
  openWorkout,
  type Db,
  type NewSet,
  type WorkoutDetail,
} from '../db';
import { useDatabase } from '../db/useDatabase';
import { workoutHeat } from '../science/workoutHeat';
import { updateSession } from './session';

/** Time adds heat slowly, so this is often enough. */
const HEAT_TICK_MS = 15_000;

export type WorkoutState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | {
      status: 'ready';
      workout: WorkoutDetail;
      addExercise: (exerciseId: string) => Promise<void>;
      /** Saves a set as done now. */
      logSet: (workoutExerciseId: string, set: Omit<NewSet, 'completedAt'>) => Promise<void>;
      /** Deletes the workout. Development only until finishing is built. */
      discard: () => Promise<void>;
    };

/** The workout in progress, starting an empty one if there is none. Reads it on every focus. */
export function useWorkout(): WorkoutState {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [workout, setWorkout] = useState<WorkoutDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (db === null) return;
    try {
      const { id } = await openWorkout(db);
      setWorkout(await getWorkoutDetail(db, id));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (database.status === 'error') {
    return { status: 'error', message: database.message, retry: database.retry };
  }
  if (error !== null) return { status: 'error', message: error, retry: () => void load() };
  if (db === null || workout === null) return { status: 'loading' };
  const { id } = workout.workout;
  const reload = async () => setWorkout(await getWorkoutDetail(db, id));
  return {
    status: 'ready',
    workout,
    addExercise: async (exerciseId) => {
      await addWorkoutExercise(db, id, exerciseId);
      await reload();
    },
    logSet: async (workoutExerciseId, set) => {
      await addSet(db, workoutExerciseId, { ...set, completedAt: db.now() });
      await reload();
    },
    discard: () => deleteWorkout(db, id),
  };
}

/** The heat of a loaded workout, kept up to date as time passes and shared with Today. */
export function useWorkoutHeat(workout: WorkoutDetail | null): number {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), HEAT_TICK_MS);
    return () => clearInterval(timer);
  }, []);
  const heat =
    workout === null
      ? null
      : workoutHeat({
          startedAt: new Date(workout.workout.startedAt),
          now,
          sets: workout.exercises.flatMap((e) => e.sets),
        });
  useEffect(() => {
    if (heat !== null) updateSession({ open: true, heat });
  }, [heat]);
  return heat ?? 0;
}

/** Reads whether a workout is open, and its heat, each time a screen comes into view. */
export function useLiveSession(): void {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  useFocusEffect(
    useCallback(() => {
      if (db === null) return;
      const read = () => readSession(db).catch(() => undefined);
      void read();
      const timer = setInterval(() => void read(), HEAT_TICK_MS);
      return () => clearInterval(timer);
    }, [db]),
  );
}

async function readSession(db: Db): Promise<void> {
  const live = await getLiveWorkout(db);
  updateSession({
    open: live !== null,
    heat:
      live === null
        ? 0
        : workoutHeat({ startedAt: new Date(live.startedAt), now: db.now(), sets: live.sets }),
  });
}
