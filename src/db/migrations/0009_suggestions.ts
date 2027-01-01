import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead.

const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col}`;
const HEX = (n: number) => '[0-9a-f]'.repeat(n);
const UUID = [8, 4, 4, 4, 12].map(HEX).join('-');

const sql = `
-- What the app suggested when an exercise was first opened in a workout, kept as it was. Whether it
-- was followed is worked out from the sets, never stored.
CREATE TABLE suggestions (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36 AND id GLOB '${UUID}'),
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises (id) ON DELETE CASCADE,
  action TEXT NOT NULL
    CHECK (action IN ('start', 'add weight', 'add reps', 'hold', 'reduce', 'ease back')),
  -- The engine's reason code. Not a fixed list, because later rules can have others.
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  weight REAL CHECK (weight IS NULL OR weight BETWEEN 0 AND 9999),
  weight_unit TEXT CHECK (weight_unit IS NULL OR weight_unit IN ('kg', 'lb')),
  -- A JSON list with the reps of each set, such as [12,11].
  reps TEXT NOT NULL CHECK (json_valid(reps) AND json_type(reps) = 'array'),
  target_rir INTEGER NOT NULL CHECK (target_rir BETWEEN 0 AND 5),
  -- The reps are a minimum ("6+").
  or_more INTEGER NOT NULL CHECK (or_more IN (0, 1)),
  -- How many heavier sets the session it came from had.
  top_sets INTEGER NOT NULL CHECK (top_sets >= 0),
  -- Every set it was worked out from had an RIR.
  rir_logged INTEGER NOT NULL CHECK (rir_logged IN (0, 1)),
  rules_version INTEGER NOT NULL CHECK (rules_version >= 1),
  -- The words shown, which quote the history as it was then.
  target_text TEXT NOT NULL,
  note TEXT,
  why TEXT NOT NULL,
  created_at TEXT NOT NULL CHECK (${time('created_at')}),
  updated_at TEXT NOT NULL CHECK (${time('updated_at')}),
  deleted_at TEXT CHECK (deleted_at IS NULL OR (${time('deleted_at')})),
  CHECK ((weight IS NULL) = (weight_unit IS NULL))
) STRICT;
CREATE UNIQUE INDEX suggestions_one_per_exercise
  ON suggestions (workout_exercise_id) WHERE deleted_at IS NULL;
-- Finds, and cascades to, deleted ones too.
CREATE INDEX suggestions_by_workout_exercise ON suggestions (workout_exercise_id);
`;

export const migration0009: Migration = { id: 9, name: 'suggestions', sql };
