import { useEffect, useRef } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

import { getRest, getSettings } from '../db';
import { useDatabase } from '../db/useDatabase';
import { setRest, useRest } from '../workout/rest';
import { planAlert } from '../workout/restAlert';
import { alertsInApp } from '../workout/restRules';
import { restHaptic } from './haptics';

/** A timer may fire a moment early, so it is set a little late. */
const MARGIN_MS = 30;

/**
 * Draws nothing. Whatever screen is open, it brings a rest back after a restart and says once when
 * it is over: with a haptic if the app is in front, else with a notification.
 */
export function RestKeeper() {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const rest = useRest();
  /** When the app last came to the front, or null while it isn't there. */
  const activeSince = useRef<Date | null>(null);

  useEffect(() => {
    if (db !== null) getRest(db).then(setRest, () => undefined);
  }, [db]);

  useEffect(() => {
    const note = (state: string) => {
      if (state === 'active') activeSince.current ??= new Date();
      else activeSince.current = null;
    };
    note(AppState.currentState ?? 'active');
    const sub = AppState.addEventListener('change', note);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (db === null) return;
    if (rest === null) return planAlert(null);
    const endsAt = new Date(rest.endsAt);
    let current = true;
    getSettings(db).then(
      ({ restAlert }) => {
        if (current) planAlert(restAlert === 'on' ? endsAt : null);
      },
      () => undefined,
    );
    const timer = setTimeout(
      () => {
        if (!alertsInApp(endsAt, new Date(), activeSince.current)) return;
        restHaptic();
        AccessibilityInfo.announceForAccessibility('Rest done');
      },
      Math.max(endsAt.getTime() - Date.now(), 0) + MARGIN_MS,
    );
    // Back in the app after it ended: the notification has done its job.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && endsAt <= new Date()) planAlert(null);
    });
    return () => {
      current = false;
      clearTimeout(timer);
      sub.remove();
    };
  }, [db, rest]);

  return null;
}
