/**
 * Screens in the root stack, above the tabs. Each `name` must match a file in app/.
 * `fallback` is where its back or close button goes when there is no screen to go back
 * to, such as after a browser refresh.
 */
export const STACK_ROUTES = [
  { name: 'workout', opensFrom: 'Today', fallback: '/' },
  { name: 'messages', opensFrom: 'Feed', fallback: '/feed' },
  { name: 'settings', opensFrom: 'Profile', fallback: '/profile' },
  { name: 'library', opensFrom: 'Profile > Lifts', fallback: '/profile?view=lifts' },
] as const;

export type StackRouteName = (typeof STACK_ROUTES)[number]['name'];

export function stackFallback(name: StackRouteName): (typeof STACK_ROUTES)[number]['fallback'] {
  const route = STACK_ROUTES.find((r) => r.name === name);
  if (route === undefined) throw new Error(`Unknown stack route: ${name}`);
  return route.fallback;
}
