import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col}`;

const sql = `
-- The rest that is running, if any: at most one row. Only for this phone, so it is never synced,
-- and it is really deleted. set_id is the set that started it.
CREATE TABLE rest_timer (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  workout_id TEXT NOT NULL REFERENCES workouts (id) ON DELETE CASCADE,
  set_id TEXT REFERENCES sets (id) ON DELETE CASCADE,
  ends_at TEXT NOT NULL CHECK (${time('ends_at')})
) STRICT;

ALTER TABLE settings ADD COLUMN rest_compound_seconds INTEGER NOT NULL DEFAULT 180
  CHECK (rest_compound_seconds BETWEEN 15 AND 900);
ALTER TABLE settings ADD COLUMN rest_isolation_seconds INTEGER NOT NULL DEFAULT 90
  CHECK (rest_isolation_seconds BETWEEN 15 AND 900);
-- Whether to send a notification when rest ends. 'ask' until the user has answered once.
ALTER TABLE settings ADD COLUMN rest_alert TEXT NOT NULL DEFAULT 'ask'
  CHECK (rest_alert IN ('ask', 'on', 'off'));
`;

export const migration0008: Migration = { id: 8, name: 'rest timer', sql };
