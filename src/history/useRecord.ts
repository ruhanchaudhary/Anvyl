import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  errorText,
  getChangeCount,
  getFirstTrainedDate,
  getTrainedWorkouts,
  listRecordedWorkouts,
  restoreRemoved,
  type Db,
  type LocalDate,
  type Removed,
  type WorkoutCursor,
} from '../db';
import { localDateOf } from '../db/context';
import { useDatabase } from '../db/useDatabase';
import { addDays, weekIndex, weekStart } from '../science/week';
import { useChanges } from './open';
import { recordRow, trainedDays, type RecordRow, type TrainedDays } from './record';

const PAGE = 24;
/** For jumping far back: the most `listFinishedWorkouts` gives at once. */
const LONG_PAGE = 200;

/** Weeks from `weekIndex`, both included. */
type Weeks = { from: number; to: number };

export type RecordData = {
  today: LocalDate;
  rows: RecordRow[];
  /** Null once every workout is loaded. */
  next: WorkoutCursor | null;
  /** The date of the first workout ever. */
  oldest: LocalDate | null;
  days: TrainedDays;
  /** The weeks `days` covers. A day outside them isn't known yet. */
  weeks: Weeks;
};

type Loaded = RecordData & { changes: number };

export type RecordState = {
  /** Null while it is read for the first time. */
  data: RecordData | null;
  error: string | null;
  retry: () => void;
  /** Loads the next page, if there is one. */
  loadMore: () => void;
  /** Loads the list down to this date's week. */
  loadTo: (date: LocalDate) => void;
  /** Loads the calendar for these weeks. */
  loadWeeks: (from: number, to: number) => void;
  /** Brings a deleted workout back. */
  restore: (removed: Removed) => void;
};

async function readDays(db: Db, { from, to }: Weeks): Promise<TrainedDays> {
  if (from > to) return {};
  return trainedDays(await getTrainedWorkouts(db, weekStart(from), addDays(weekStart(to), 6)));
}

async function readRows(db: Db, limit: number, after: WorkoutCursor | null) {
  const page = await listRecordedWorkouts(db, { limit: Math.min(limit, LONG_PAGE), after });
  return { rows: page.workouts.map(recordRow), next: page.next };
}

/** Everything again, as far as it was loaded before. */
async function readAll(db: Db, before: Loaded | null): Promise<Loaded> {
  // Counted first: a change made while reading is then noticed the next time.
  const changes = await getChangeCount(db);
  const today = localDateOf(db.now());
  const wanted = Math.max(before?.rows.length ?? 0, PAGE);
  let { rows, next } = await readRows(db, wanted, null);
  while (next !== null && rows.length < wanted) {
    const page = await readRows(db, wanted - rows.length, next);
    rows = [...rows, ...page.rows];
    next = page.next;
  }
  const now = weekIndex(today);
  const weeks = before?.weeks ?? { from: now - 3, to: now + 1 };
  const [oldest, days] = [await getFirstTrainedDate(db), await readDays(db, weeks)];
  return { today, rows, next, oldest, days, weeks, changes };
}

/**
 * The finished workouts and trained days read so far. It looks again each time the screen comes into
 * view, but reads again only if something was written since, and then keeps what was loaded.
 */
export function useRecord(): RecordState {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<Loaded | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  /** One at a time, each starting from what the one before it loaded. */
  const run = useCallback(
    (work: (live: Db, now: Loaded | null) => Promise<Loaded | null>) => {
      if (db === null) return;
      queue.current = queue.current.then(async () => {
        try {
          const result = await work(db, latest.current);
          if (result === latest.current) return;
          latest.current = result;
          setLoaded(result);
          setError(null);
        } catch (e) {
          setError(errorText(e));
        }
      });
    },
    [db],
  );

  const refresh = useCallback(
    () =>
      run(async (live, now) => {
        const same = now !== null && (await getChangeCount(live)) === now.changes;
        if (!same) return readAll(live, now);
        const today = localDateOf(live.now());
        return today === now.today ? now : { ...now, today };
      }),
    [run],
  );
  useFocusEffect(refresh);
  // A workout's page is open over the list and changed something: be ready before it closes.
  const changed = useChanges();
  useEffect(() => {
    if (changed > 0) refresh();
  }, [changed, refresh]);
  useEffect(() => {
    // It may be another day by now.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const actions = useMemo(
    () => ({
      loadMore: () =>
        run(async (live, now) => {
          if (now === null || now.next === null) return now;
          const page = await readRows(live, PAGE, now.next);
          return { ...now, rows: [...now.rows, ...page.rows], next: page.next };
        }),
      loadTo: (date: LocalDate) =>
        run(async (live, now) => {
          if (now === null) return now;
          let { rows, next } = now;
          const reached = () => {
            const last = rows[rows.length - 1];
            return last !== undefined && last.localDate < weekStart(weekIndex(date));
          };
          while (next !== null && !reached()) {
            const page = await readRows(live, LONG_PAGE, next);
            rows = [...rows, ...page.rows];
            next = page.next;
          }
          return rows === now.rows ? now : { ...now, rows, next };
        }),
      restore: (removed: Removed) =>
        run(async (live, now) => {
          await restoreRemoved(live, removed);
          return readAll(live, now);
        }),
      loadWeeks: (from: number, to: number) =>
        run(async (live, now) => {
          if (now === null || (from >= now.weeks.from && to <= now.weeks.to)) return now;
          const weeks = { from: Math.min(from, now.weeks.from), to: Math.max(to, now.weeks.to) };
          const earlier = await readDays(live, { from: weeks.from, to: now.weeks.from - 1 });
          const later = await readDays(live, { from: now.weeks.to + 1, to: weeks.to });
          return { ...now, weeks, days: { ...now.days, ...earlier, ...later } };
        }),
    }),
    [run],
  );

  const failed = database.status === 'error' ? database.message : error;
  const retry = database.status === 'error' ? database.retry : refresh;
  return { data: loaded, error: failed, retry, ...actions };
}
