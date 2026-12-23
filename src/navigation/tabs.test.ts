import { TABS } from './tabs';

describe('TABS', () => {
  it('lists the five tabs in display order', () => {
    expect(TABS.map((tab) => tab.title)).toEqual([
      'Today',
      'History',
      'Progress',
      'Library',
      'Settings',
    ]);
  });

  it('opens on Today', () => {
    expect(TABS[0].name).toBe('index');
  });

  it('uses each route name once', () => {
    const names = TABS.map((tab) => tab.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
