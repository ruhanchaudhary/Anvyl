/**
 * The bottom tabs, in display order. Each `name` must match a route file in app/(tabs)/.
 * `index` is the Today tab, so the app opens on it. Everything else (workout, messages,
 * settings, exercise library) is a screen in the root stack above the tabs; see routes.ts.
 */
export const TABS = [
  { name: 'index', title: 'Today', icon: 'today' },
  { name: 'feed', title: 'Feed', icon: 'feed' },
  { name: 'progress', title: 'Progress', icon: 'progress' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
] as const;

export type TabName = (typeof TABS)[number]['name'];
