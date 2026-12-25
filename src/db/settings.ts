import { nowIso, type Db } from './context';
import { oneOf } from './parse';
import { BODIES_SHOWN, REST_ALERTS, WEIGHT_UNITS, type Settings } from './types';

type SettingsRow = {
  weight_unit: string;
  weekly_session_goal: number;
  body_shown: string;
  lite_mode: number;
  rir_explained: number;
  rest_compound_seconds: number;
  rest_isolation_seconds: number;
  rest_alert: string;
  updated_at: string;
};

export async function getSettings(db: Db): Promise<Settings> {
  const row = await db.driver.first<SettingsRow>(
    `SELECT weight_unit, weekly_session_goal, body_shown, lite_mode, rir_explained,
       rest_compound_seconds, rest_isolation_seconds, rest_alert, updated_at
     FROM settings WHERE id = 1`,
  );
  if (row === null) throw new Error('The settings row is missing; migration 1 adds it.');
  return {
    weightUnit: oneOf(WEIGHT_UNITS, row.weight_unit, 'weight_unit'),
    weeklySessionGoal: row.weekly_session_goal,
    bodyShown: oneOf(BODIES_SHOWN, row.body_shown, 'body_shown'),
    liteMode: row.lite_mode === 1,
    rirExplained: row.rir_explained === 1,
    restCompoundSeconds: row.rest_compound_seconds,
    restIsolationSeconds: row.rest_isolation_seconds,
    restAlert: oneOf(REST_ALERTS, row.rest_alert, 'rest_alert'),
    updatedAt: row.updated_at,
  };
}

export type SettingsChanges = Partial<Omit<Settings, 'updatedAt'>>;

/**
 * Changes only what is given, in one statement, so two quick changes can't undo each other.
 * Changing the unit changes only new entries; saved weights are never converted.
 */
export async function updateSettings(db: Db, changes: SettingsChanges): Promise<Settings> {
  const { weightUnit, weeklySessionGoal, bodyShown, liteMode, rirExplained } = changes;
  const { restCompoundSeconds, restIsolationSeconds, restAlert } = changes;
  await db.driver.run(
    `UPDATE settings SET
       weight_unit = COALESCE(?, weight_unit),
       weekly_session_goal = COALESCE(?, weekly_session_goal),
       body_shown = COALESCE(?, body_shown),
       lite_mode = COALESCE(?, lite_mode),
       rir_explained = COALESCE(?, rir_explained),
       rest_compound_seconds = COALESCE(?, rest_compound_seconds),
       rest_isolation_seconds = COALESCE(?, rest_isolation_seconds),
       rest_alert = COALESCE(?, rest_alert),
       updated_at = ?
     WHERE id = 1`,
    [
      weightUnit ?? null,
      weeklySessionGoal ?? null,
      bodyShown ?? null,
      liteMode === undefined ? null : Number(liteMode),
      rirExplained === undefined ? null : Number(rirExplained),
      restCompoundSeconds ?? null,
      restIsolationSeconds ?? null,
      restAlert ?? null,
      nowIso(db),
    ],
  );
  return getSettings(db);
}
