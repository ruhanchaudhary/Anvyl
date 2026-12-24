import { migration0001 } from './0001_initial';
import { migration0002 } from './0002_exercise_library';
import type { Migration } from './types';

export type { Migration } from './types';

/** Every migration, in order. Append new ones; never edit or reorder a merged one. */
export const MIGRATIONS: readonly Migration[] = [migration0001, migration0002];
