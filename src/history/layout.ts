import { type as text, maxNumberScale, space } from '../theme/tokens';
import type { RecordRow, RecordWeek } from './record';

/**
 * Exact heights of everything in the list of past workouts, worked out from the text size. The list
 * can then go straight to any workout and always knows which week is at the top, without drawing or
 * measuring what is in between. Every line in a row is therefore one line of text, cut short if needed.
 */

/** From this text size on, a row puts its numbers below the title, not beside it. */
const STACK_FROM = 1.25;

const lines = (style: keyof typeof text, scale: number) =>
  Math.ceil(text[style].lineHeight * scale);

export type RecordSizes = {
  scale: number;
  stacked: boolean;
  /** A row without its exercises, and each line of those. */
  row: number;
  line: number;
  /** A heading, and the space above every one but the first. */
  heading: number;
  gap: number;
  /** The calendar: its title row, weekday letters, one week, and the handle's visible part. */
  bar: number;
  letters: number;
  week: number;
  handle: number;
  /** The rest of the handle's touch area, see-through, over the top of the list. */
  overlap: number;
};

export const DAY_BLOCK = 20;
export const ROW_PADDING = 12;

export function recordSizes(fontScale: number): RecordSizes {
  const scale = Math.max(fontScale, 1);
  const stacked = scale > STACK_FROM;
  const number = lines('numberSmall', Math.min(scale, maxNumberScale));
  const quiet = lines('label', scale);
  const title = lines('heading', scale);
  const top = stacked
    ? title + number + quiet * 2
    : Math.max(title + space.xs + quiet, number + quiet);
  return {
    scale,
    stacked,
    row: ROW_PADDING + top + space.xs + ROW_PADDING,
    line: quiet,
    heading: title + quiet + space.sm,
    gap: space.md,
    bar: 44,
    letters: quiet,
    week: Math.max(quiet + space.xs + DAY_BLOCK + space.sm, 48),
    handle: 24,
    overlap: 20,
  };
}

/** How much of the calendar covers the list. */
export const calendarHeight = (s: RecordSizes, weeks: number): number =>
  s.bar + s.letters + s.week * weeks + s.handle;

export type RecordItem =
  | { key: string; kind: 'week'; week: RecordWeek; y: number; height: number }
  | { key: string; kind: 'row'; week: RecordWeek; row: RecordRow; y: number; height: number };

/** Each exercise has its own line, and so does an empty workout, which keeps rows from collapsing. */
export const rowHeight = (row: Pick<RecordRow, 'names'>, s: RecordSizes): number =>
  s.row + s.line * Math.max(row.names.length, 1);

/** Every heading and row, with where it starts below the calendar. */
export function recordItems(weeks: readonly RecordWeek[], sizes: RecordSizes): RecordItem[] {
  const items: RecordItem[] = [];
  let y = 0;
  for (const week of weeks) {
    const heading = sizes.heading + (y === 0 ? 0 : sizes.gap);
    items.push({ key: `week ${week.week}`, kind: 'week', week, y, height: heading });
    y += heading;
    for (const row of week.rows) {
      const height = rowHeight(row, sizes);
      items.push({ key: row.id, kind: 'row', week, row, y, height });
      y += height;
    }
  }
  return items;
}

const endOf = (items: readonly RecordItem[]): number => {
  const last = items[items.length - 1];
  return last === undefined ? 0 : last.y + last.height;
};

/** Where to scroll so this item is just under the calendar. A week's first workout brings its heading. */
export function placeOf(items: readonly RecordItem[], id: string): number | null {
  const i = items.findIndex((item) => item.key === id);
  const [item, before] = [items[i], items[i - 1]];
  if (item === undefined) return null;
  return before?.kind === 'week' ? before.y : item.y;
}

/**
 * The week being read when the list has moved `y` past the calendar, or null at the very top. Near
 * the end, where the last weeks can't reach the top, it moves on down the screen to the last one.
 * `visible` is the height of the list below the calendar.
 */
export function weekAt(
  items: readonly RecordItem[],
  y: number,
  visible: number,
  more: boolean,
): number | null {
  if (y <= 0) return null;
  let line = y + 1;
  const furthest = endOf(items) - visible;
  const zone = Math.min(visible, furthest);
  const left = furthest - y;
  if (!more && zone > 0 && left < zone) line += ((zone - left) / zone) * visible;
  let [low, high] = [0, items.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((items[middle]?.y ?? 0) <= line) low = middle;
    else high = middle - 1;
  }
  return items[low]?.week.week ?? null;
}
