import { migration0001 } from './0001_initial';
import { migration0002 } from './0002_exercise_library';
import { migration0003 } from './0003_body_settings';
import { migration0004 } from './0004_rir_explained';
import { migration0005 } from './0005_more_exercises';
import { migration0006 } from './0006_splits';
import { migration0007 } from './0007_shared_days';
import { migration0008 } from './0008_rest_timer';
import { migration0009 } from './0009_suggestions';
import type { Migration } from './types';

export type { Migration } from './types';

/** Every migration, in order. Append new ones; never edit or reorder a merged one. */
export const MIGRATIONS: readonly Migration[] = [
  migration0001,
  migration0002,
  migration0003,
  migration0004,
  migration0005,
  migration0006,
  migration0007,
  migration0008,
  migration0009,
];
