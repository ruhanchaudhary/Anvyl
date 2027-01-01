import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  addDayExercises,
  addExerciseToWorkout,
  adjustRest,
  clearRest,
  deleteSet,
  deleteWorkout,
  errorText,
  finishLoggedWorkout,
  getActiveSplit,
  getLiveWorkout,
  getRest,
  getSuggestions,
  getUnfinishedWorkout,
  getWorkoutDetail,
  getWorkoutDay,
  logSet,
  makeSuggestion,
  openWorkout,
  removeWorkoutExercise,
  reorderSets,
  reorderWorkoutExercises,
  restoreSet,
  restoreWorkoutExercise,
  saveUndoneSet,
  startRest,
  startSplitDay,
  UnfinishedWorkoutError,
  updateSet,
  type Db,
  type SplitDay,
  type SplitDetail,
  type WorkoutDetail,
} from '../db';
import { useDatabase } from '../db/useDatabase';
import type { SavedSuggestion } from '../science/suggestion';
import { workoutHeat } from '../science/workoutHeat';
import { heatSets, minutesBetween, type SetDraft, valuesOf } from './logging';
import { setRest } from './rest';
import { updateSession } from './session';

/** Time adds heat slowly, so this is often enough. */
const TICK_MS = 15_000;
/** Holding + changes a number many times a second, so a set being entered is saved after a pause. */
const DRAFT_DELAY_MS = 300;

/** Every one saves right away, then reads the workout again. */
export type WorkoutActions = {
  addExercise: (exerciseId: string) => Promise<void>;
  /** Saves a set as done now, and starts a rest unless `restSeconds` is null. */
  logSet: (workoutExerciseId: string, draft: SetDraft, restSeconds: number | null) => Promise<void>;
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
  /** Starts a rest that no set is behind. Development only. */
  testRest: (seconds: number) => Promise<void>;
  adjustRest: (seconds: number) => Promise<void>;
  skipRest: () => Promise<void>;
  /** Adds exercises to the split day this workout was started from. */
  saveToDay: (exerciseIds: string[]) => Promise<void>;
};

type Suggestions = ReadonlyMap<string, SavedSuggestion>;
const NO_SUGGESTIONS: Suggestions = new Map();
/** Logging works without them, so one that can't be read is just not there. */
const readSuggestions = (db: Db, workoutId: string): Promise<Suggestions> =>
  getSuggestions(db, workoutId).catch(() => NO_SUGGESTIONS);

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
      /** The day of a split it was started from, whose exercises come first when adding one. */
      day: SplitDay | null;
      /** By workout exercise. One is missing until its exercise is opened, and after a failure. */
      suggestions: Suggestions;
      actions: WorkoutActions;
    };

/**
 * The workout in progress. If there is none, the days to choose from, and nothing is made until one
 * is picked. With `finishedId`, that finished workout instead. `saveDraft` keeps a set that isn't done yet; null forgets it. `suggest` is for the exercise
 * being shown: it makes its suggestion the first time.
 */
export function useWorkout(finishedId: string | null) {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [workout, setWorkout] = useState<WorkoutDetail | null>(null);
  const [day, setDay] = useState<SplitDay | null>(null);
  /** Set while there is no workout: the split in use. */
  const [choice, setChoice] = useState<{ split: SplitDetail | null } | null>(null);
  const [suggestions, setSuggestions] = useState(NO_SUGGESTIONS);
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
      setDay(await getWorkoutDay(db, detail?.workout.splitDayId ?? null));
      if (finishedId === null) setSuggestions(await readSuggestions(db, id));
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

  /** Exercises that were opened, so one that can't have a suggestion is asked about once. */
  const opened = useRef(new Set<string>());
  const suggest = useCallback(
    (workoutId: string, workoutExerciseId: string) => {
      if (db === null || opened.current.has(workoutExerciseId)) return;
      opened.current.add(workoutExerciseId);
      makeSuggestion(db, workoutExerciseId)
        .then(() => getSuggestions(db, workoutId))
        .then(setSuggestions)
        // Not worth an error over the logging, which works without it.
        .catch(() => undefined);
    },
    [db],
  );

  const waiting = useRef(new Map<string, SetDraft | null>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (db === null) return;
    const all = [...waiting.current];
    waiting.current.clear();
    for (const [id, draft] of all) await saveUndoneSet(db, id, draft && valuesOf(draft));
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
    return {
      status: 'ready',
      workout,
      day,
      suggestions,
      actions: actionsFor(db, workout.workout.id),
    };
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
      const saved = await readSuggestions(live, id);
      setWorkout(detail);
      setSuggestions(saved);
      return detail;
    };
    const then = async (work: Promise<unknown>) => {
      await work;
      await reload();
    };
    /** For work that may have deleted the set behind a rest, or ended the workout. */
    const thenRest = async (work: Promise<unknown>) => {
      await work;
      setRest(await getRest(live));
      await reload();
    };
    return {
      addExercise: (exerciseId) => then(addExerciseToWorkout(live, id, exerciseId)),
      logSet: async (itemId, draft, seconds) => {
        waiting.current.delete(itemId);
        const { id: setId, completedAt } = await logSet(live, itemId, valuesOf(draft));
        if (seconds !== null) {
          const from = completedAt === null ? live.now() : new Date(completedAt);
          // The set is saved, so a timer that fails must not look like a set that failed.
          await startRest(live, { workoutId: id, setId, from, seconds }).then(setRest, () =>
            setRest(null),
          );
        }
        await reload();
      },
      updateSet: (setId, draft) => then(updateSet(live, setId, valuesOf(draft))),
      deleteSet: (setId) => thenRest(deleteSet(live, setId)),
      restoreSet: (setId) => then(restoreSet(live, setId)),
      orderSets: (itemId, ids) => then(flush().then(() => reorderSets(live, itemId, ids))),
      removeExercise: (itemId) => thenRest(flush().then(() => removeWorkoutExercise(live, itemId))),
      restoreExercise: (itemId) => then(restoreWorkoutExercise(live, itemId)),
      orderExercises: (ids) => then(reorderWorkoutExercises(live, id, ids)),
      refresh: async () => {
        await flush();
        return reload();
      },
      finish: async (endedAt) => {
        await flush();
        await thenRest(finishLoggedWorkout(live, id, endedAt));
        updateSession({ open: false, heat: 0, minutes: 0 });
      },
      testRest: async (seconds) =>
        setRest(await startRest(live, { workoutId: id, setId: null, from: live.now(), seconds })),
      adjustRest: async (seconds) => setRest(await adjustRest(live, seconds)),
      skipRest: async () => setRest(await clearRest(live)),
      saveToDay: async (exerciseIds) => {
        if (day !== null) await addDayExercises(live, day.id, exerciseIds);
      },
      discard: async () => {
        waiting.current.clear();
        await deleteWorkout(live, id);
        setRest(await getRest(live));
        updateSession({ open: false, heat: 0, minutes: 0 });
      },
    };
  }

  return { state, saveDraft, suggest };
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
  const heat = live ? workoutHeat({ startedAt, now, sets: heatSets(workout) }) : 0;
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
