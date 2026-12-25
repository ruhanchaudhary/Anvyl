import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Rest } from '../db/rest';
import { nextTick, secondsLeft } from './restRules';

/**
 * The rest that is running, shared by the workout, the bar above the tabs and `RestKeeper`. It
 * copies what the database has. Only the few small parts that show the time follow the clock, so a
 * countdown never redraws a whole screen or wakes the anvil.
 */
let rest: Rest | null = null;
const listeners = new Set<() => void>();

export function setRest(next: Rest | null): void {
  rest = next;
  for (const listener of listeners) listener();
}

/** Looks at the alert again, after the user allowed or refused it. */
export const refreshRest = () => setRest(rest && { ...rest });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useRest = () => useSyncExternalStore(subscribe, () => rest);

/** Follows the clock until `endsAt`, and catches up when the app comes back. */
function useClock<T>(endsAt: string | null, read: () => T): T {
  const follow = useCallback(
    (changed: () => void) => {
      if (endsAt === null) return () => undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const wait = () => {
        clearTimeout(timer);
        const [end, now] = [new Date(endsAt), new Date()];
        if (now < end) timer = setTimeout(tick, nextTick(end, now));
      };
      const tick = () => {
        changed();
        wait();
      };
      wait();
      const sub = AppState.addEventListener('change', tick);
      return () => {
        clearTimeout(timer);
        sub.remove();
      };
    },
    [endsAt],
  );
  return useSyncExternalStore(follow, read);
}

/** Whole seconds left of the rest: 0 once it is over, null if there is none. */
export function useRestSeconds(): number | null {
  const endsAt = useRest()?.endsAt ?? null;
  return useClock(endsAt, () =>
    endsAt === null ? null : secondsLeft(new Date(endsAt), new Date()),
  );
}

/** Changes only when a rest starts or ends, not every second. */
export function useRestPhase(): 'none' | 'resting' | 'done' {
  const endsAt = useRest()?.endsAt ?? null;
  return useClock(endsAt, () =>
    endsAt === null ? 'none' : new Date() < new Date(endsAt) ? 'resting' : 'done',
  );
}
