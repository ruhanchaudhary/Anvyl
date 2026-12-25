import { AppState, Platform } from 'react-native';

import type { Permission } from './restRules';

/**
 * The notification for when rest ends while the app isn't in front. It is a local one, planned on
 * the phone itself, so nothing is sent anywhere. `restAlert.web.ts` stands in for it in a browser.
 */
type Notifications = typeof import('expo-notifications');

export const ALERTS_AVAILABLE = true;

const ID = 'rest-done';
const CHANNEL = 'rest-timer';

let loading: Promise<Notifications> | null = null;

/** Loaded with the first rest. The system shows a planned notification without the app's help. */
function load(): Promise<Notifications> {
  loading ??= import('expo-notifications').then(async (n) => {
    n.setNotificationHandler({
      handleNotification: async () => {
        // With the app in front, the app says it itself. See `alertsInApp`.
        const show = AppState.currentState !== 'active';
        return {
          shouldShowBanner: show,
          shouldShowList: show,
          shouldPlaySound: show,
          shouldSetBadge: false,
        };
      },
    });
    if (Platform.OS === 'android') {
      await n.setNotificationChannelAsync(CHANNEL, {
        name: 'Rest timer',
        importance: n.AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: [0, 250, 150, 250],
      });
    }
    return n;
  });
  return loading;
}

type Response = Awaited<ReturnType<Notifications['getPermissionsAsync']>>;
function toPermission(n: Notifications, p: Response): Permission {
  if (p.granted || p.ios?.status === n.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  return p.canAskAgain ? 'undecided' : 'denied';
}

export async function alertPermission(): Promise<Permission> {
  const n = await load();
  return toPermission(n, await n.getPermissionsAsync());
}

/** Shows the phone's own question. Explain why first. */
export async function requestAlerts(): Promise<Permission> {
  const n = await load();
  return toPermission(
    n,
    await n.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } }),
  );
}

let queue: Promise<void> = Promise.resolve();

/**
 * Plans the notification for `endsAt`, in place of any planned or shown before, or with null only
 * removes those. One at a time, so the last call always wins. If it fails, the timer in the app
 * still works.
 */
export function planAlert(endsAt: Date | null): void {
  if (endsAt === null && loading === null) return;
  queue = queue
    .then(async () => {
      const n = await load();
      await n.cancelScheduledNotificationAsync(ID);
      await n.dismissNotificationAsync(ID);
      if (endsAt === null || endsAt <= new Date()) return;
      if (toPermission(n, await n.getPermissionsAsync()) !== 'granted') return;
      await n.scheduleNotificationAsync({
        identifier: ID,
        content: { title: 'Rest done', body: 'Time for your next set.', sound: true },
        trigger: {
          type: n.SchedulableTriggerInputTypes.DATE,
          date: endsAt,
          channelId: CHANNEL,
        },
      });
    })
    .catch(() => undefined);
}
