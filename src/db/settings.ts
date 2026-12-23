import { nowIso, type Db } from './context';
import { oneOf } from './parse';
import { WEIGHT_UNITS, type Settings, type WeightUnit } from './types';

type SettingsRow = { weight_unit: string; weekly_session_goal: number; updated_at: string };

export async function getSettings(db: Db): Promise<Settings> {
  const row = await db.driver.first<SettingsRow>(
    'SELECT weight_unit, weekly_session_goal, updated_at FROM settings WHERE id = 1',
  );
  if (row === null) throw new Error('The settings row is missing; migration 1 adds it.');
  return {
    weightUnit: oneOf(WEIGHT_UNITS, row.weight_unit, 'weight_unit'),
    weeklySessionGoal: row.weekly_session_goal,
    updatedAt: row.updated_at,
  };
}

/** Changing the unit changes only new entries; saved weights are never converted. */
export async function updateSettings(
  db: Db,
  changes: { weightUnit?: WeightUnit; weeklySessionGoal?: number },
): Promise<Settings> {
  const current = await getSettings(db);
  await db.driver.run(
    'UPDATE settings SET weight_unit = ?, weekly_session_goal = ?, updated_at = ? WHERE id = 1',
    [
      changes.weightUnit ?? current.weightUnit,
      changes.weeklySessionGoal ?? current.weeklySessionGoal,
      nowIso(db),
    ],
  );
  return getSettings(db);
}
