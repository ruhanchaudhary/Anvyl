import { useSyncExternalStore } from 'react';

import type { Removed } from '../db';
import type { AnvilPlace } from '../workout/session';
import type { RecordRow } from './record';

/**
 * What the list of workouts and one workout's page share while the app runs: where the anvil flies
 * from and to, and an undo that outlives the page. Nothing here is saved.
 */
export type Opened = { row: RecordRow; from: AnvilPlace };

type State = {
  /** The row whose anvil the page is drawing, so the row hides its own. */
  lifted: string | null;
  /** A workout deleted from its page, which the list offers to bring back. */
  deleted: { removed: Removed; text: string; at: number } | null;
  /** Goes up with every change made on a page, so the list can read again behind it. */
  changes: number;
};

let state: State = { lifted: null, deleted: null, changes: 0 };
let opened: Opened | null = null;
const listeners = new Set<() => void>();

function update(changes: Partial<State>): void {
  state = { ...state, ...changes };
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const setOpened = (next: Opened): void => {
  opened = next;
};
/** What this workout was opened from. Null after a browser refresh. */
export const openedFrom = (id: string): Opened | null => (opened?.row.id === id ? opened : null);

export const setLifted = (lifted: string | null): void => update({ lifted });
export const setDeleted = (deleted: State['deleted']): void => update({ deleted });
export const noteChange = (): void => update({ changes: state.changes + 1 });

export const useLifted = (id: string): boolean => {
  const read = () => state.lifted === id;
  return useSyncExternalStore(subscribe, read, read);
};
export const useDeleted = (): State['deleted'] => {
  const read = () => state.deleted;
  return useSyncExternalStore(subscribe, read, read);
};
export const useChanges = (): number => {
  const read = () => state.changes;
  return useSyncExternalStore(subscribe, read, read);
};

type Measure = (done: (place: AnvilPlace | null) => void) => void;
/** Every row on screen, so a page that closes can find where its row is now. */
const rows = new Map<string, Measure>();

export function addRow(id: string, measure: Measure): () => void {
  rows.set(id, measure);
  return () => {
    if (rows.get(id) === measure) rows.delete(id);
  };
}

/** Where a workout's row has its anvil now, or null if the row isn't drawn. */
export function findRow(id: string, done: (place: AnvilPlace | null) => void): void {
  const measure = rows.get(id);
  if (measure) measure(done);
  else done(null);
}
