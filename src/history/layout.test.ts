import { calendarHeight, placeOf, recordItems, recordSizes, rowHeight, weekAt } from './layout';
import type { RecordRow, RecordWeek } from './record';

const row = (id: string): RecordRow => ({
  id,
  localDate: '2026-12-25',
  title: 'Upper',
  heat: { level: 0, name: 'Cold' },
  minutes: 60,
  counts: { working: 1, drop: 0 },
  names: [],
  more: 0,
});
const week = (n: number, ids: string[]): RecordWeek => ({
  week: n,
  rows: ids.map(row),
  minutes: 0,
  counts: { working: 0, drop: 0 },
});

const sizes = recordSizes(1);
const items = recordItems([week(9, ['a', 'b']), week(8, ['c']), week(6, ['d', 'e', 'f'])], sizes);
const H = sizes.heading;
/** Every heading after the first has space above it. */
const G = H + sizes.gap;
const R = rowHeight({ names: [] }, sizes);

describe('recordItems', () => {
  it('stacks headings and rows without gaps', () => {
    expect(items.map((i) => [i.key, i.y])).toEqual([
      ['week 9', 0],
      ['a', H],
      ['b', H + R],
      ['week 8', H + 2 * R],
      ['c', H + G + 2 * R],
      ['week 6', H + G + 3 * R],
      ['d', H + 2 * G + 3 * R],
      ['e', H + 2 * G + 4 * R],
      ['f', H + 2 * G + 5 * R],
    ]);
  });
});

describe('rowHeight', () => {
  it('has a line for each exercise named', () => {
    expect(rowHeight({ names: ['a', 'b', 'c'] }, sizes)).toBe(R + 2 * sizes.line);
    expect(rowHeight({ names: ['a'] }, sizes)).toBe(R);
  });
});

describe('placeOf', () => {
  it('brings the heading along for the first workout of a week', () => {
    expect(placeOf(items, 'c')).toBe(H + 2 * R);
    expect(placeOf(items, 'b')).toBe(H + R);
    expect(placeOf(items, 'gone')).toBeNull();
  });
});

describe('weekAt', () => {
  const visible = 2 * R;

  it('is null at the top, then the week under the calendar', () => {
    expect(weekAt(items, 0, visible, true)).toBeNull();
    expect(weekAt(items, -40, visible, true)).toBeNull();
    expect(weekAt(items, 1, visible, true)).toBe(9);
    expect(weekAt(items, H + 2 * R - 2, visible, true)).toBe(9);
    expect(weekAt([], 50, visible, false)).toBeNull();
  });

  it('agrees with placeOf, so a jump never moves the calendar away again', () => {
    for (const item of items) {
      if (item.kind === 'week') continue;
      const y = placeOf(items, item.row.id) ?? NaN;
      if (y > 0) expect(weekAt(items, y, visible, true)).toBe(item.week.week);
    }
  });

  it('gets to the last week at the end, passing each on the way', () => {
    const last = items[items.length - 1];
    const furthest = (last?.y ?? 0) + R - visible;
    const seen = new Set<number | null>();
    for (let y = 1; y <= furthest; y++) seen.add(weekAt(items, y, visible, false));
    expect([...seen]).toEqual([9, 8, 6]);
  });
});

describe('recordSizes', () => {
  it('grows with the text, and moves the numbers below the title when it is large', () => {
    const large = recordSizes(1.5);
    expect(sizes.stacked).toBe(false);
    expect(large.stacked).toBe(true);
    expect(large.row).toBeGreaterThan(sizes.row);
    expect(large.heading).toBeGreaterThan(sizes.heading);
    // Smaller text than usual keeps the usual touch targets.
    expect(recordSizes(0.8)).toEqual(sizes);
  });

  it('keeps every target at 44 points or more', () => {
    for (const s of [sizes, recordSizes(1.5)]) {
      expect(Math.min(s.bar, s.week, s.handle + s.overlap)).toBeGreaterThanOrEqual(44);
    }
  });

  it('leaves most of a small phone to the list', () => {
    expect(calendarHeight(sizes, 1)).toBeLessThan(140);
  });
});
