import { useSyncExternalStore } from 'react';

/** Where the anvil sits on Today, in window coordinates, so the workout can lift it from there. */
export type AnvilOrigin = {
  centerX: number;
  centerY: number;
  /** The mark's size right now (it sinks while pressed), and at rest. */
  pressedSize: number;
  size: number;
};

export type Session = {
  /** A workout is unfinished. */
  open: boolean;
  /** Its heat when last worked out. */
  heat: number;
  /** Null when the workout wasn't opened from Today, such as after a browser refresh. */
  origin: AnvilOrigin | null;
  /** The workout screen is drawing the anvil, so Today hides its own. */
  lifted: boolean;
};

/**
 * What Today and the workout screen share while the app runs. The database is still the source of
 * truth: nothing here is saved, and `open` and `heat` are worked out from it.
 */
let session: Session = { open: false, heat: 0, origin: null, lifted: false };
const listeners = new Set<() => void>();

export const getSession = () => session;

export function updateSession(changes: Partial<Session>): void {
  session = { ...session, ...changes };
  for (const listener of listeners) listener();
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
