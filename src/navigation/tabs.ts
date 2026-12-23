/**
 * The bottom tabs, in display order. Each `name` must match a route file in app/(tabs)/.
 * `index` is the Today tab, so the app opens on it.
 */
export const TABS = [
  { name: 'index', title: 'Today' },
  { name: 'history', title: 'History' },
  { name: 'progress', title: 'Progress' },
  { name: 'library', title: 'Library' },
  { name: 'settings', title: 'Settings' },
] as const;

export type TabName = (typeof TABS)[number]['name'];
