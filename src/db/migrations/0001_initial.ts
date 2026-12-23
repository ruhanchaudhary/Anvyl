import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead. The helpers below belong
// to this migration only, so changing them later can't change what it did.

const hex = (n: number) => '[0-9a-f]'.repeat(n);
const UUID = `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
const uuid = (col: string) => `length(${col}) = 36 AND ${col} GLOB '${UUID}'`;

// UTC ISO time with milliseconds, and a real date and time (SQLite rewrites impossible ones).
const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `(${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col})`;
const timeOrNull = (col: string) => `(${col} IS NULL OR ${time(col)})`;
const localDate = (col: string) =>
  `(${col} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(${col}) IS ${col})`;
const notBlank = (col: string) => `length(trim(${col})) > 0`;
const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

const id = `id TEXT PRIMARY KEY NOT NULL CHECK (${uuid('id')})`;
const synced = `
  created_at TEXT NOT NULL CHECK ${time('created_at')},
  updated_at TEXT NOT NULL CHECK ${time('updated_at')},
  deleted_at TEXT CHECK ${timeOrNull('deleted_at')}`;
const targets = `
  target_sets INTEGER CHECK (target_sets IS NULL OR target_sets BETWEEN 1 AND 20),
  target_rep_min INTEGER CHECK (target_rep_min IS NULL OR target_rep_min BETWEEN 1 AND 100),
  target_rep_max INTEGER CHECK (target_rep_max IS NULL OR target_rep_max BETWEEN 1 AND 100),
  target_rir INTEGER CHECK (target_rir IS NULL OR target_rir BETWEEN 0 AND 5)`;
// A table constraint, so it goes after the columns.
const repRange = `CHECK (target_rep_min IS NULL OR target_rep_max IS NULL OR target_rep_min <= target_rep_max)`;

const sql = `
CREATE TABLE muscles (
  key TEXT PRIMARY KEY NOT NULL CHECK (key NOT GLOB '*[^a-z_]*' AND ${notBlank('key')}),
  name TEXT NOT NULL CHECK (${notBlank('name')})
) STRICT;

INSERT INTO muscles (key, name) VALUES
  ('chest', 'Chest'),
  ('front_delts', 'Front delts'),
  ('side_delts', 'Side delts'),
  ('rear_delts', 'Rear delts'),
  ('lats', 'Lats'),
  ('upper_back', 'Upper back'),
  ('traps', 'Traps'),
  ('biceps', 'Biceps'),
  ('triceps', 'Triceps'),
  ('forearms', 'Forearms'),
  ('abs', 'Abs'),
  ('obliques', 'Obliques'),
  ('lower_back', 'Lower back'),
  ('glutes', 'Glutes'),
  ('quads', 'Quads'),
  ('hamstrings', 'Hamstrings'),
  ('calves', 'Calves'),
  ('adductors', 'Adductors');

CREATE TABLE exercises (
  ${id},
  name TEXT NOT NULL CHECK (${notBlank('name')}),
  equipment TEXT NOT NULL CHECK (equipment IN
    ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'band', 'kettlebell', 'other')),
  load_type TEXT NOT NULL CHECK (load_type IN ('external', 'bodyweight', 'assisted')),
  load_increment REAL CHECK (load_increment IS NULL OR (load_increment > 0 AND load_increment <= 1000)),
  load_increment_unit TEXT CHECK (load_increment_unit IS NULL OR load_increment_unit IN ('kg', 'lb')),
  is_custom INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1)),
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  ${synced},
  CHECK ((load_increment IS NULL) = (load_increment_unit IS NULL))
) STRICT;

CREATE TABLE exercise_muscles (
  ${id},
  exercise_id TEXT NOT NULL REFERENCES exercises (id),
  muscle_key TEXT NOT NULL REFERENCES muscles (key),
  role TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  ${synced}
) STRICT;
CREATE UNIQUE INDEX exercise_muscles_one_per_muscle
  ON exercise_muscles (exercise_id, muscle_key) WHERE deleted_at IS NULL;
CREATE INDEX exercise_muscles_by_exercise ON exercise_muscles (exercise_id);

CREATE TABLE routines (
  ${id},
  name TEXT NOT NULL CHECK (${notBlank('name')}),
  notes TEXT,
  ${synced}
) STRICT;

CREATE TABLE routine_exercises (
  ${id},
  routine_id TEXT NOT NULL REFERENCES routines (id),
  exercise_id TEXT NOT NULL REFERENCES exercises (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  notes TEXT,
  ${targets},
  ${synced},
  ${repRange}
) STRICT;
CREATE UNIQUE INDEX routine_exercises_position
  ON routine_exercises (routine_id, position) WHERE deleted_at IS NULL;
CREATE INDEX routine_exercises_by_routine ON routine_exercises (routine_id);
CREATE INDEX routine_exercises_by_exercise ON routine_exercises (exercise_id);

CREATE TABLE workouts (
  ${id},
  title TEXT NOT NULL CHECK (${notBlank('title')}),
  started_at TEXT NOT NULL CHECK ${time('started_at')},
  ended_at TEXT CHECK (${timeOrNull('ended_at')} AND (ended_at IS NULL OR ended_at >= started_at)),
  local_date TEXT NOT NULL CHECK ${localDate('local_date')},
  notes TEXT,
  audience TEXT NOT NULL DEFAULT 'only_me' CHECK (audience IN ('only_me', 'friends', 'everyone')),
  routine_id TEXT REFERENCES routines (id) ON DELETE SET NULL,
  ${synced}
) STRICT;
-- At most one unfinished workout. Every such row indexes the same value, 1.
CREATE UNIQUE INDEX workouts_one_unfinished
  ON workouts ((1)) WHERE ended_at IS NULL AND deleted_at IS NULL;
CREATE INDEX workouts_by_local_date ON workouts (local_date) WHERE deleted_at IS NULL;
CREATE INDEX workouts_finished_newest
  ON workouts (started_at DESC, id DESC) WHERE ended_at IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX workouts_by_routine ON workouts (routine_id);

CREATE TABLE workout_exercises (
  ${id},
  workout_id TEXT NOT NULL REFERENCES workouts (id),
  exercise_id TEXT NOT NULL REFERENCES exercises (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  notes TEXT,
  ${targets},
  ${synced},
  ${repRange}
) STRICT;
CREATE UNIQUE INDEX workout_exercises_position
  ON workout_exercises (workout_id, position) WHERE deleted_at IS NULL;
CREATE INDEX workout_exercises_by_workout ON workout_exercises (workout_id);
CREATE INDEX workout_exercises_by_exercise ON workout_exercises (exercise_id);

CREATE TABLE sets (
  ${id},
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  weight REAL CHECK (weight IS NULL OR weight BETWEEN 0 AND 9999),
  weight_unit TEXT CHECK (weight_unit IS NULL OR weight_unit IN ('kg', 'lb')),
  reps INTEGER CHECK (reps IS NULL OR reps BETWEEN 0 AND 999),
  rir INTEGER CHECK (rir IS NULL OR rir BETWEEN 0 AND 5),
  set_type TEXT NOT NULL DEFAULT 'working' CHECK (set_type IN ('warmup', 'working', 'drop')),
  completed_at TEXT CHECK ${timeOrNull('completed_at')},
  ${synced},
  CHECK ((weight IS NULL) = (weight_unit IS NULL)),
  CHECK (completed_at IS NULL OR reps IS NOT NULL)
) STRICT;
CREATE UNIQUE INDEX sets_position
  ON sets (workout_exercise_id, position) WHERE deleted_at IS NULL;
CREATE INDEX sets_by_workout_exercise ON sets (workout_exercise_id);

CREATE TABLE settings (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  weight_unit TEXT NOT NULL DEFAULT 'lb' CHECK (weight_unit IN ('kg', 'lb')),
  weekly_session_goal INTEGER NOT NULL DEFAULT 3 CHECK (weekly_session_goal BETWEEN 1 AND 14),
  created_at TEXT NOT NULL CHECK ${time('created_at')},
  updated_at TEXT NOT NULL CHECK ${time('updated_at')}
) STRICT;
INSERT INTO settings (id, created_at, updated_at) VALUES (1, ${NOW}, ${NOW});
`;

export const migration0001: Migration = { id: 1, name: 'initial tables', sql };
