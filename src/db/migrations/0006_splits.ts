import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col}`;
const HEX = (n: number) => '[0-9a-f]'.repeat(n);
const UUID = [8, 4, 4, 4, 12].map(HEX).join('-');

const synced = `
  created_at TEXT NOT NULL CHECK (${time('created_at')}),
  updated_at TEXT NOT NULL CHECK (${time('updated_at')}),
  deleted_at TEXT CHECK (deleted_at IS NULL OR (${time('deleted_at')}))`;

const sql = `
-- An ordered set of days. preset_key names the preset it was copied from; empty if made by hand.
CREATE TABLE splits (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36 AND id GLOB '${UUID}'),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  preset_key TEXT CHECK (preset_key IS NULL OR length(trim(preset_key)) > 0),
  ${synced}
) STRICT;
-- One copy of each preset, so choosing it again goes back to that copy.
CREATE UNIQUE INDEX splits_one_per_preset
  ON splits (preset_key) WHERE preset_key IS NOT NULL AND deleted_at IS NULL;

-- Each day is a routine, which holds its name and exercises. The app keeps 1 to 7 days.
CREATE TABLE split_days (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36 AND id GLOB '${UUID}'),
  split_id TEXT NOT NULL REFERENCES splits (id),
  routine_id TEXT NOT NULL REFERENCES routines (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  ${synced}
) STRICT;
CREATE UNIQUE INDEX split_days_position
  ON split_days (split_id, position) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX split_days_one_per_routine
  ON split_days (routine_id) WHERE deleted_at IS NULL;

-- The split in use, if any.
ALTER TABLE settings ADD COLUMN active_split_id TEXT REFERENCES splits (id) ON DELETE SET NULL;
`;

export const migration0006: Migration = { id: 6, name: 'splits', sql };
