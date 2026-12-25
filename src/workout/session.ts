import { useSyncExternalStore } from 'react';

import { logHeat, seeHeat, type Reached } from '../science/levelUp';

/** Where an anvil sits, in window coordinates, so the workout can lift it from there. */
export type AnvilPlace = { centerX: number; centerY: number; size: number };

export type Session = {
  /** A workout is unfinished. */
  open: boolean;
  /** Its heat and length when last worked out. */
  heat: number;
  minutes: number;
  /** Today's anvil at rest. It moves when the bar above the tabs appears. */
  today: AnvilPlace | null;
  /**
   * What the workout was opened from, and where that was when pressed. Null if neither, such as
   * after a browser refresh.
   */
  origin: { from: 'today' | 'bar'; place: AnvilPlace } | null;
  /** The workout screen is drawing the anvil, so Today hides its own. */
  lifted: boolean;
};

/**
 * What the tabs and the workout screen share while the app runs. The database is still the source
 * of truth: nothing here is saved, and the workout's values are worked out from it.
 */
let session: Session = {
  open: false,
  heat: 0,
  minutes: 0,
  today: null,
  origin: null,
  lifted: false,
};
const listeners = new Set<() => void>();

export const getSession = () => session;

export function updateSession(changes: Partial<Session>): void {
  session = { ...session, ...changes };
  for (const listener of listeners) listener();
}

/** Outlives the workout screen, so closing and opening it can't play a level's burst twice. */
let reached: Reached | null = null;

/** Notes the level a workout is at, without a burst. */
export function noteHeat(workoutId: string, heat: number): void {
  reached = seeHeat(reached, workoutId, heat);
}

/** Notes a logged set. Gives the level to celebrate, or null. */
export function noteLoggedSet(workoutId: string, before: number, after: number): number | null {
  const result = logHeat(reached, workoutId, before, after);
  reached = result.reached;
  return result.burst;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSession(): Session {
  return useSyncExternalStore(subscribe, getSession, getSession);
}
