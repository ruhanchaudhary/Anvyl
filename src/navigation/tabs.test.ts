import { STACK_ROUTES, stackFallback } from './routes';
import { TABS } from './tabs';

describe('TABS', () => {
  it('lists the four tabs in display order, without the old History, Library and Settings', () => {
    expect(TABS.map((tab) => tab.title)).toEqual(['Today', 'Feed', 'Progress', 'Profile']);
  });

  it('opens on Today', () => {
    expect(TABS[0].name).toBe('index');
  });

  it('uses each route name and icon once', () => {
    const names = TABS.map((tab) => tab.name);
    const icons = TABS.map((tab) => tab.icon);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(icons).size).toBe(icons.length);
  });
});

describe('STACK_ROUTES', () => {
  it('puts workout, one past workout, splits, messages, settings and the library above the tabs', () => {
    expect(STACK_ROUTES.map((r) => r.name)).toEqual([
      'workout',
      'record',
      'split',
      'messages',
      'settings',
      'library',
    ]);
  });

  it('never reuses a tab name', () => {
    const tabNames: readonly string[] = TABS.map((tab) => tab.name);
    for (const route of STACK_ROUTES) expect(tabNames).not.toContain(route.name);
  });

  it('falls back to a tab, never to another stack screen', () => {
    const stackPaths = STACK_ROUTES.map((r) => `/${r.name}`);
    for (const route of STACK_ROUTES) {
      expect(stackPaths).not.toContain(route.fallback.split('?')[0]);
    }
  });

  it('sends the library back to the Lifts view of Profile', () => {
    expect(stackFallback('library')).toBe('/profile?view=lifts');
  });
});
