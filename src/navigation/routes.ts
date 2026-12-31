/**
 * Screens in the root stack that open from a tab. Each `name` must match a file or folder in
 * app/. Screens inside the library (app/library/) go back to the library instead.
 * `fallback` is where its back or close button goes when there is no screen to go back
 * to, such as after a browser refresh.
 */
export const STACK_ROUTES = [
  { name: 'workout', opensFrom: 'Today', fallback: '/' },
  // One finished workout: record/[id].
  { name: 'record', opensFrom: 'Profile > Sessions', fallback: '/profile' },
  // Holds every split screen. They open from the workout, before a day is picked.
  { name: 'split', opensFrom: 'Workout', fallback: '/' },
  { name: 'messages', opensFrom: 'Feed', fallback: '/feed' },
  { name: 'settings', opensFrom: 'Profile', fallback: '/profile' },
  { name: 'library', opensFrom: 'Profile > Lifts', fallback: '/profile?view=lifts' },
] as const;

/** Where every screen inside the library goes when there is nothing to go back to. */
export const LIBRARY_FALLBACK = '/library';

export type StackRouteName = (typeof STACK_ROUTES)[number]['name'];

export function stackFallback(name: StackRouteName): (typeof STACK_ROUTES)[number]['fallback'] {
  const route = STACK_ROUTES.find((r) => r.name === name);
  if (route === undefined) throw new Error(`Unknown stack route: ${name}`);
  return route.fallback;
}
