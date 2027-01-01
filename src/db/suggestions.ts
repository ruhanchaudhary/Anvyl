import { PROGRESSION_RULES_VERSION } from '../science/constants';
import { suggestNext } from '../science/progression';
import type { SavedSuggestion, SuggestionResult } from '../science/suggestion';
import { nowIso, type Db } from './context';
import type { SqlExecutor } from './driver';
import { getExerciseSessions } from './exerciseSessions';
import { getExercise } from './exercises';
import { oneOf, oneOfOrNull } from './parse';
import {
  cols,
  SET_COLUMNS,
  SUGGESTION_COLUMNS,
  TARGETS,
  toSet,
  toSuggestion,
  toTargets,
  type SetRow,
  type SuggestionRow,
  type TargetRow,
} from './rows';
import { SAMPLE_NOTES } from './sample';
import { IS_SAMPLE } from './sampleYear';
import { getSettings } from './settings';
import { LOAD_TYPES, WEIGHT_UNITS, type LocalDate, type SetRecord } from './types';

// One suggestion for an exercise of a workout, made when it is first opened there and never changed.

/**
 * Undoing a delete can leave an exercise that is in a workout twice with two suggestions. Only the
 * first one made is shown and measured.
 */
const FIRST_OF_EXERCISE = `NOT EXISTS (
  SELECT 1 FROM suggestions g2 JOIN workout_exercises we2 ON we2.id = g2.workout_exercise_id
  WHERE we2.workout_id = we.workout_id AND we2.exercise_id = we.exercise_id
    AND g2.deleted_at IS NULL AND (g2.created_at, g2.id) < (g.created_at, g.id))`;

/** The suggestions saved for a workout's exercises, by workout exercise ID. */
export async function getSuggestions(
  db: Db,
  workoutId: string,
): Promise<Map<string, SavedSuggestion>> {
  const rows = await db.driver.all<SuggestionRow>(
    `SELECT ${cols('g', SUGGESTION_COLUMNS)} FROM suggestions g
     JOIN workout_exercises we ON we.id = g.workout_exercise_id
     WHERE we.workout_id = ? AND we.deleted_at IS NULL AND g.deleted_at IS NULL
       AND ${FIRST_OF_EXERCISE}`,
    [workoutId],
  );
  return new Map(rows.map((r) => [r.workout_exercise_id, toSuggestion(r)]));
}

type Candidate = TargetRow & { exercise_id: string; local_date: LocalDate };

/**
 * A workout exercise that may get a suggestion: in the workout in progress, the first of its exercise
 * there, with none yet and no working set done. A suggestion nobody saw before the first set would
 * only spoil the measurements.
 */
function candidate(tx: SqlExecutor, workoutExerciseId: string): Promise<Candidate | null> {
  return tx.first<Candidate>(
    `SELECT we.exercise_id, w.local_date, ${cols('we', TARGETS)}
     FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
     WHERE we.id = ? AND we.deleted_at IS NULL AND w.deleted_at IS NULL AND w.ended_at IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM workout_exercises o
         WHERE o.workout_id = we.workout_id AND o.exercise_id = we.exercise_id
           AND o.deleted_at IS NULL
           AND (o.position < we.position OR EXISTS (
             SELECT 1 FROM suggestions g
             WHERE g.workout_exercise_id = o.id AND g.deleted_at IS NULL)))
       AND NOT EXISTS (
         SELECT 1 FROM sets s
         WHERE s.workout_exercise_id = we.id AND s.deleted_at IS NULL
           AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup')`,
    [workoutExerciseId],
  );
}

/**
 * Works out and saves the suggestion for a workout exercise, if it may have one and has none. Reading
 * the history holds nothing up: a set logged meanwhile is saved first, and then none is made.
 */
export async function makeSuggestion(db: Db, workoutExerciseId: string): Promise<void> {
  const item = await candidate(db.driver, workoutExerciseId);
  if (item === null) return;
  const [exercise, sessions, settings] = await Promise.all([
    getExercise(db, item.exercise_id),
    getExerciseSessions(db, item.exercise_id),
    getSettings(db),
  ]);
  if (exercise === null) return;
  const s = suggestNext({
    today: item.local_date,
    exercise,
    targets: toTargets(item),
    sessions,
    settingsUnit: settings.weightUnit,
  });
  const rir = s.sets[0]?.rir;
  if (rir === undefined) return;
  await db.driver.transaction(async (tx) => {
    if ((await candidate(tx, workoutExerciseId)) === null) return;
    const now = nowIso(db);
    const values = {
      id: db.newId(),
      created_at: now,
      updated_at: now,
      workout_exercise_id: workoutExerciseId,
      action: s.action,
      reason: s.reason,
      weight: s.weight,
      weight_unit: s.unit,
      reps: JSON.stringify(s.sets.map(({ reps }) => reps)),
      target_rir: rir,
      or_more: s.orMore ? 1 : 0,
      top_sets: s.topSets,
      rir_logged: s.rirLogged ? 1 : 0,
      rules_version: PROGRESSION_RULES_VERSION,
      target_text: s.display.target,
      note: s.display.note,
      why: s.display.why,
    } satisfies SuggestionRow;
    await tx.run(
      `INSERT INTO suggestions (${SUGGESTION_COLUMNS.join(', ')})
       VALUES (${SUGGESTION_COLUMNS.map(() => '?').join(', ')})`,
      SUGGESTION_COLUMNS.map((c) => values[c]),
    );
  });
}

/**
 * Every suggestion of a finished workout, with the exercise's done sets, for `suggestionTotals`. Also
 * those of exercises that finishing left out because no set was done. Sample workouts are left out.
 */
export async function getSuggestionResults(db: Db): Promise<SuggestionResult[]> {
  const from = `FROM suggestions g
     JOIN workout_exercises we ON we.id = g.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id`;
  const where = `WHERE g.deleted_at IS NULL AND w.deleted_at IS NULL AND w.ended_at IS NOT NULL
       AND w.id NOT ${IS_SAMPLE} AND w.notes IS NOT ? AND ${FIRST_OF_EXERCISE}`;
  const [rows, setRows] = await Promise.all([
    db.driver.all<
      SuggestionRow & {
        load_type: string;
        load_increment: number | null;
        load_increment_unit: string | null;
      }
    >(
      `SELECT ${cols('g', SUGGESTION_COLUMNS)}, e.load_type, e.load_increment, e.load_increment_unit
       ${from} ${where} ORDER BY g.created_at, g.id`,
      [SAMPLE_NOTES],
    ),
    db.driver.all<SetRow>(
      `SELECT ${cols('s', SET_COLUMNS)} ${from} JOIN sets s ON s.workout_exercise_id = we.id
       ${where} AND s.deleted_at IS NULL AND s.completed_at IS NOT NULL ORDER BY s.position`,
      [SAMPLE_NOTES],
    ),
  ]);
  const sets = new Map<string, SetRecord[]>();
  for (const set of setRows.map(toSet)) {
    const { workoutExerciseId: id } = set;
    sets.set(id, [...(sets.get(id) ?? []), set]);
  }
  return rows.map((r) => ({
    suggestion: toSuggestion(r),
    exercise: {
      loadType: oneOf(LOAD_TYPES, r.load_type, 'load_type'),
      loadIncrement: r.load_increment,
      loadIncrementUnit: oneOfOrNull(WEIGHT_UNITS, r.load_increment_unit, 'load_increment_unit'),
    },
    sets: sets.get(r.workout_exercise_id) ?? [],
  }));
}
