import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col}`;
const HEX = (n: number) => '[0-9a-f]'.repeat(n);
const UUID = [8, 4, 4, 4, 12].map(HEX).join('-');
const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

const sql = `
-- 1 while the split names itself from its days. Names from before this are kept as they are.
ALTER TABLE splits ADD COLUMN auto_name INTEGER NOT NULL DEFAULT 0 CHECK (auto_name IN (0, 1));

-- Days get a type, may share a routine (their exercise list), and rest days have none. SQLite
-- can't change a column, so the table is rebuilt with every row, deleted ones included.
CREATE TABLE split_days_new (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36 AND id GLOB '${UUID}'),
  split_id TEXT NOT NULL REFERENCES splits (id),
  routine_id TEXT REFERENCES routines (id),
  kind TEXT NOT NULL CHECK (kind IN
    ('upper', 'lower', 'push', 'pull', 'legs', 'full_body', 'rest', 'custom')),
  position INTEGER NOT NULL CHECK (position >= 0),
  created_at TEXT NOT NULL CHECK (${time('created_at')}),
  updated_at TEXT NOT NULL CHECK (${time('updated_at')}),
  deleted_at TEXT CHECK (deleted_at IS NULL OR (${time('deleted_at')})),
  CHECK ((kind = 'rest') = (routine_id IS NULL))
) STRICT;
-- A day's type comes from its name.
INSERT INTO split_days_new
    (id, split_id, routine_id, kind, position, created_at, updated_at, deleted_at)
  SELECT d.id, d.split_id, d.routine_id,
    CASE lower(trim(r.name))
      WHEN 'upper' THEN 'upper' WHEN 'lower' THEN 'lower' WHEN 'push' THEN 'push'
      WHEN 'pull' THEN 'pull' WHEN 'legs' THEN 'legs' WHEN 'full body' THEN 'full_body'
      ELSE 'custom' END,
    d.position, d.created_at, d.updated_at, d.deleted_at
  FROM split_days d JOIN routines r ON r.id = d.routine_id;
DROP TABLE split_days;
ALTER TABLE split_days_new RENAME TO split_days;
CREATE UNIQUE INDEX split_days_position
  ON split_days (split_id, position) WHERE deleted_at IS NULL;
CREATE INDEX split_days_by_routine ON split_days (routine_id);

-- Which day a workout was started from. Two days can share a routine, so that isn't enough. Until
-- now each day had a routine of its own.
ALTER TABLE workouts ADD COLUMN split_day_id TEXT REFERENCES split_days (id) ON DELETE SET NULL;
UPDATE workouts SET split_day_id =
    (SELECT d.id FROM split_days d WHERE d.routine_id = workouts.routine_id
     ORDER BY d.deleted_at IS NOT NULL LIMIT 1)
  WHERE routine_id IS NOT NULL;

-- Days of the same type whose lists are identical now share one. Lists that differ stay apart.
CREATE TABLE day_lists AS
  SELECT d.id AS day_id, d.split_id, d.position, d.kind, d.routine_id,
    COALESCE((SELECT group_concat(item, ',') FROM
      (SELECT exercise_id || ':' || COALESCE(target_sets, '') || ':' ||
         COALESCE(target_rep_min, '') || ':' || COALESCE(target_rep_max, '') || ':' ||
         COALESCE(target_rir, '') AS item
       FROM routine_exercises re
       WHERE re.routine_id = d.routine_id AND re.deleted_at IS NULL ORDER BY re.position)), '')
      AS items
  FROM split_days d WHERE d.deleted_at IS NULL AND d.kind <> 'custom';
UPDATE split_days SET routine_id =
    (SELECT o.routine_id FROM day_lists o JOIN day_lists me ON me.day_id = split_days.id
     WHERE o.split_id = me.split_id AND o.kind = me.kind AND o.items = me.items
     ORDER BY o.position LIMIT 1)
  WHERE id IN (SELECT day_id FROM day_lists);
UPDATE routine_exercises SET deleted_at = ${NOW}, updated_at = ${NOW}
  WHERE deleted_at IS NULL AND routine_id IN
    (SELECT routine_id FROM day_lists WHERE routine_id NOT IN
      (SELECT routine_id FROM split_days WHERE deleted_at IS NULL AND routine_id IS NOT NULL));
UPDATE routines SET deleted_at = ${NOW}, updated_at = ${NOW}
  WHERE deleted_at IS NULL AND id IN
    (SELECT routine_id FROM day_lists WHERE routine_id NOT IN
      (SELECT routine_id FROM split_days WHERE deleted_at IS NULL AND routine_id IS NOT NULL));
DROP TABLE day_lists;
`;

export const migration0007: Migration = { id: 7, name: 'shared split days', sql };
