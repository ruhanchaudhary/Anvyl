import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  addWorkoutExercise,
  deleteSet,
  deleteWorkout,
  errorText,
  finishLoggedWorkout,
  getActiveSplit,
  getLiveWorkout,
  getUnfinishedWorkout,
  getWorkoutDetail,
  getWorkoutSplit,
  logSet,
  openWorkout,
  removeWorkoutExercise,
  reorderSets,
  reorderWorkoutExercises,
  restoreSet,
  restoreWorkoutExercise,
  saveUndoneSet,
  startSplitDay,
  UnfinishedWorkoutError,
  updateSet,
  type Db,
  type SplitDetail,
  type WorkoutDetail,
} from '../db';
import { useDatabase } from '../db/useDatabase';
import type { SplitExercises } from '../splits/plan';
import { workoutHeat } from '../science/workoutHeat';
import { minutesBetween, type SetDraft } from './logging';
import { updateSession } from './session';

/** Time adds heat slowly, so this is often enough. */
const TICK_MS = 15_000;
/** Holding + changes a number many times a second, so a set being entered is saved after a pause. */
const DRAFT_DELAY_MS = 300;

/** Every one saves right away, then reads the workout again. */
export type WorkoutActions = {
  addExercise: (exerciseId: string) => Promise<void>;
  /** Saves a set as done now. */
  logSet: (workoutExerciseId: string, draft: SetDraft) => Promise<void>;
  updateSet: (setId: string, draft: SetDraft) => Promise<void>;
  deleteSet: (setId: string) => Promise<void>;
  restoreSet: (setId: string) => Promise<void>;
  orderSets: (workoutExerciseId: string, ids: string[]) => Promise<void>;
  removeExercise: (workoutExerciseId: string) => Promise<void>;
  restoreExercise: (workoutExerciseId: string) => Promise<void>;
  orderExercises: (ids: string[]) => Promise<void>;
  /** Saves sets still waiting to be saved, and gives the workout as it is now. */
  refresh: () => Promise<WorkoutDetail | null>;
  finish: (endedAt: Date) => Promise<void>;
  discard: () => Promise<void>;
};

export type WorkoutState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  /** No workout is in progress. `start` begins one from a day of the split, or an empty one. */
  | {
      status: 'choosing';
      split: SplitDetail | null;
      start: (dayId: string | null) => Promise<void>;
    }
  | {
      status: 'ready';
      workout: WorkoutDetail;
      /** The user's split, whose exercises come first when adding one. */
      split: SplitExercises;
      actions: WorkoutActions;
    };

const NO_SPLIT: SplitExercises = { today: [], all: [] };

async function readSplit(db: Db, routineId: string | null): Promise<SplitExercises> {
  const found = await getWorkoutSplit(db, routineId);
  if (found === null) return NO_SPLIT;
  return {
    today: found.day?.exercises.map((e) => e.exerciseId) ?? [],
    all: found.detail.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)),
  };
}

const values = (d: SetDraft) => ({ ...d, weightUnit: d.weight === null ? null : d.weightUnit });

/**
 * The workout in progress. If there is none, the days to choose from, and nothing is made until one
 * is picked. With `finishedId`, that finished workout instead. `saveDraft` keeps a set that isn't done yet; null forgets it.
 */
export function useWorkout(finishedId: string | null) {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [workout, setWorkout] = useState<WorkoutDetail | null>(null);
  const [split, setSplit] = useState(NO_SPLIT);
  /** Set while there is no workout: the split in use. */
  const [choice, setChoice] = useState<{ split: SplitDetail | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (db === null) return;
    try {
      const id = finishedId ?? (await getUnfinishedWorkout(db))?.id;
      if (id === undefined) {
        setChoice({ split: await getActiveSplit(db) });
        setWorkout(null);
        setError(null);
        return;
      }
      const detail = await getWorkoutDetail(db, id);
      setSplit(await readSplit(db, detail?.workout.routineId ?? null));
      setWorkout(detail);
      setChoice(null);
      setError(detail === null ? "This workout isn't here anymore." : null);
    } catch (e) {
      setError(errorText(e));
    }
  }, [db, finishedId]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const waiting = useRef(new Map<string, SetDraft | null>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (db === null) return;
    const all = [...waiting.current];
    waiting.current.clear();
    for (const [id, draft] of all) await saveUndoneSet(db, id, draft && values(draft));
  }, [db]);
  const saveDraft = useCallback(
    (workoutExerciseId: string, draft: SetDraft | null) => {
      waiting.current.set(workoutExerciseId, draft);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        flush().catch((e: unknown) => setError(errorText(e)));
      }, DRAFT_DELAY_MS);
    },
    [flush],
  );
  // The phone may close the app any time after it goes to the background.
  useEffect(() => {
    const save = () => void flush().catch(() => undefined);
    const sub = AppState.addEventListener('change', save);
    return () => {
      sub.remove();
      save();
    };
  }, [flush]);

  const state = ((): WorkoutState => {
    if (database.status === 'error') {
      return { status: 'error', message: database.message, retry: database.retry };
    }
    if (error !== null) return { status: 'error', message: error, retry: () => void load() };
    if (db === null) return { status: 'loading' };
    if (workout === null) {
      return choice === null ? { status: 'loading' } : { status: 'choosing', ...choice, start };
    }
    return { status: 'ready', workout, split, actions: actionsFor(db, workout.workout.id) };
  })();

  async function start(dayId: string | null) {
    if (db === null) return;
    try {
      await (dayId === null ? openWorkout(db) : startSplitDay(db, dayId));
    } catch (e) {
      // One was already open after all, such as in another tab. Show that one.
      if (!(e instanceof UnfinishedWorkoutError)) throw e;
    }
    await load();
  }

  function actionsFor(live: Db, id: string): WorkoutActions {
    const reload = async () => {
      const detail = await getWorkoutDetail(live, id);
      setWorkout(detail);
      return detail;
    };
    const then = async (work: Promise<unknown>) => {
      await work;
      await reload();
    };
    return {
      addExercise: (exerciseId) => then(addWorkoutExercise(live, id, exerciseId)),
      logSet: (itemId, draft) => {
        waiting.current.delete(itemId);
        return then(logSet(live, itemId, values(draft)));
      },
      updateSet: (setId, draft) => then(updateSet(live, setId, values(draft))),
      deleteSet: (setId) => then(deleteSet(live, setId)),
      restoreSet: (setId) => then(restoreSet(live, setId)),
      orderSets: (itemId, ids) => then(flush().then(() => reorderSets(live, itemId, ids))),
      removeExercise: (itemId) => then(flush().then(() => removeWorkoutExercise(live, itemId))),
      restoreExercise: (itemId) => then(restoreWorkoutExercise(live, itemId)),
      orderExercises: (ids) => then(reorderWorkoutExercises(live, id, ids)),
      refresh: async () => {
        await flush();
        return reload();
      },
      finish: async (endedAt) => {
        await flush();
        await then(finishLoggedWorkout(live, id, endedAt));
        updateSession({ open: false, heat: 0, minutes: 0 });
      },
      discard: async () => {
        waiting.current.clear();
        await deleteWorkout(live, id);
        updateSession({ open: false, heat: 0, minutes: 0 });
      },
    };
  }

  return { state, saveDraft };
}

/**
 * The heat and length of the workout in progress, kept up to date as time passes and shared with
 * the tabs. Both come from the saved start time, so closing the app never loses any.
 */
export function useProgress(workout: WorkoutDetail | null): { heat: number; minutes: number } {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), TICK_MS);
    const sub = AppState.addEventListener('change', () => setNow(new Date()));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const live = workout !== null && workout.workout.endedAt === null;
  const startedAt = new Date(live ? workout.workout.startedAt : now);
  const heat = live
    ? workoutHeat({ startedAt, now, sets: workout.exercises.flatMap((e) => e.sets) })
    : 0;
  const minutes = minutesBetween(startedAt, now);
  useEffect(() => {
    if (live) updateSession({ open: true, heat, minutes });
  }, [live, heat, minutes]);
  return { heat, minutes };
}

/** Reads whether a workout is open, with its heat and length, while the tabs are in view. */
export function useLiveSession(): void {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  useFocusEffect(
    useCallback(() => {
      if (db === null) return;
      const read = () => void readSession(db).catch(() => undefined);
      read();
      const timer = setInterval(read, TICK_MS);
      const sub = AppState.addEventListener('change', read);
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [db]),
  );
}

async function readSession(db: Db): Promise<void> {
  const live = await getLiveWorkout(db);
  if (live === null) return updateSession({ open: false, heat: 0, minutes: 0 });
  const startedAt = new Date(live.startedAt);
  const now = db.now();
  updateSession({
    open: true,
    heat: workoutHeat({ startedAt, now, sets: live.sets }),
    minutes: minutesBetween(startedAt, now),
  });
}
