import type { Db } from './context';
import { listFinishedWorkouts, type WorkoutCursor } from './history';
import { oneOf, rirOrNull } from './parse';
import { SET_TYPES, type IsoTime, type LocalDate, type Rir, type SetType } from './types';

// What the list of past workouts and its calendar show. Counts and heat are worked out from these
// rows in src/science/, and never stored.

/** A done set, with what its workout's heat and counts need. */
export type DoneSet = {
  exerciseId: string;
  setType: SetType;
  rir: Rir | null;
  completedAt: IsoTime;
};

/** A finished workout with its done sets, in exercise and set order. */
export type TrainedWorkout = {
  id: string;
  startedAt: IsoTime;
  endedAt: IsoTime;
  localDate: LocalDate;
  sets: DoneSet[];
};

export type RecordedWorkout = TrainedWorkout & {
  title: string;
  /** The names of exercises with a done set, in order. One done twice is named once. */
  exercises: string[];
};

type DoneSetRow = {
  workout_id: string;
  exercise_id: string;
  set_type: string;
  rir: number | null;
  completed_at: string;
};

const toDoneSet = (r: DoneSetRow): DoneSet => ({
  exerciseId: r.exercise_id,
  setType: oneOf(SET_TYPES, r.set_type, 'set_type'),
  rir: rirOrNull(r.rir),
  completedAt: r.completed_at,
});

/**
 * A page of `listFinishedWorkouts` with every workout's sets, read in one more query. Exercises that
 * were hidden or deleted since are still named.
 */
export async function listRecordedWorkouts(
  db: Db,
  options: { limit?: number; after?: WorkoutCursor | null } = {},
): Promise<{ workouts: RecordedWorkout[]; next: WorkoutCursor | null }> {
  const page = await listFinishedWorkouts(db, options);
  const ids = page.workouts.map((w) => w.id);
  const rows = await db.driver.all<DoneSetRow & { name: string }>(
    `SELECT we.workout_id, we.exercise_id, e.name, s.set_type, s.rir, s.completed_at
     FROM workout_exercises we
     JOIN exercises e ON e.id = we.exercise_id
     JOIN sets s ON s.workout_exercise_id = we.id
     WHERE we.workout_id IN (${ids.map(() => '?').join(', ')})
       AND we.deleted_at IS NULL AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL
     ORDER BY we.workout_id, we.position, s.position`,
    ids,
  );
  const byWorkout = new Map<string, { sets: DoneSet[]; names: Map<string, string> }>();
  for (const r of rows) {
    let found = byWorkout.get(r.workout_id);
    if (found === undefined) byWorkout.set(r.workout_id, (found = { sets: [], names: new Map() }));
    found.sets.push(toDoneSet(r));
    found.names.set(r.exercise_id, r.name);
  }
  return {
    workouts: page.workouts.map((w) => ({
      id: w.id,
      title: w.title,
      startedAt: w.startedAt,
      // Only finished workouts are listed, so there is always an end.
      endedAt: w.endedAt ?? w.startedAt,
      localDate: w.localDate,
      sets: byWorkout.get(w.id)?.sets ?? [],
      exercises: [...(byWorkout.get(w.id)?.names.values() ?? [])],
    })),
    next: page.next,
  };
}

/** Finished workouts on local dates from `from` to `to`, inclusive, oldest first, in one query. */
export async function getTrainedWorkouts(
  db: Db,
  from: LocalDate,
  to: LocalDate,
): Promise<TrainedWorkout[]> {
  const rows = await db.driver.all<
    { id: string; started_at: string; ended_at: string; local_date: string } & (
      DoneSetRow | { completed_at: null }
    )
  >(
    `SELECT w.id, w.started_at, w.ended_at, w.local_date,
       we.workout_id, we.exercise_id, s.set_type, s.rir, s.completed_at
     FROM workouts w
     LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
     LEFT JOIN sets s ON s.workout_exercise_id = we.id
       AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL
     WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL AND w.local_date BETWEEN ? AND ?
     ORDER BY w.local_date, w.started_at, w.id, we.position, s.position`,
    [from, to],
  );
  const workouts: TrainedWorkout[] = [];
  for (const r of rows) {
    let current = workouts[workouts.length - 1];
    if (current?.id !== r.id) {
      const { id, started_at: startedAt, ended_at: endedAt, local_date: localDate } = r;
      workouts.push((current = { id, startedAt, endedAt, localDate, sets: [] }));
    }
    if (r.completed_at !== null) current.sets.push(toDoneSet(r));
  }
  return workouts;
}

/** The local date of the first finished workout, or null if there is none. */
export async function getFirstTrainedDate(db: Db): Promise<LocalDate | null> {
  const row = await db.driver.first<{ first: string | null }>(
    `SELECT MIN(local_date) AS first FROM workouts
     WHERE ended_at IS NOT NULL AND deleted_at IS NULL`,
  );
  return row?.first ?? null;
}

/**
 * A number that grows with every row the app writes. While it stays the same, nothing read before
 * can be out of date.
 */
export async function getChangeCount(db: Db): Promise<number> {
  const row = await db.driver.first<{ n: number }>('SELECT total_changes() AS n');
  return row?.n ?? 0;
}
