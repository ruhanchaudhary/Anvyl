import { router } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import type { LocalDate } from '../db/types';
import {
  calendarHeight,
  placeOf,
  recordItems,
  recordSizes,
  weekAt,
  type RecordItem,
} from '../history/layout';
import { setDeleted, setOpened, useDeleted } from '../history/open';
import { recordWeeks, type RecordRow as Row } from '../history/record';
import { useRecord } from '../history/useRecord';
import { MONTH_ROWS, monthOfWeek, monthWeeks, weekIndex } from '../science/week';
import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import type { AnvilPlace } from '../workout/session';
import { AppText } from './AppText';
import { Button } from './Button';
import { LoadStatus } from './LoadStatus';
import { RecordHeading, RecordRow, RecordSkeleton } from './RecordRow';
import {
  calendarEnds,
  lastWeekIn,
  TrainingCalendar,
  type TrainingCalendarProps,
} from './TrainingCalendar';
import { UndoBar } from './UndoBar';
import { useLate } from './useLate';
import { YearView } from './YearView';

type Item = { key: string; kind: 'top' } | { key: string; kind: 'calendar' } | RecordItem;

const TOP: Item = { key: 'top', kind: 'top' };
const CALENDAR: Item = { key: 'calendar', kind: 'calendar' };
/** Where the calendar is in the list. */
const PINNED = [1];

/** How long a workout stays outlined after a tap in the calendar, before it fades. */
const OUTLINE_MS = 1100;
/** A smooth scroll is surely over by now. */
const JUMP_MS = 900;

/** Passed around the list, so turning a week redraws the calendar and no rows. */
const CalendarContext = createContext<(TrainingCalendarProps & { drawn: number }) | null>(null);

function PinnedCalendar() {
  const props = useContext(CalendarContext);
  if (props === null) return null;
  const { drawn, ...calendar } = props;
  return <TrainingCalendar key={drawn} {...calendar} />;
}

/**
 * Every finished workout by week, under a calendar that stays pinned while `top` scrolls away.
 *
 * The list and the calendar follow each other without loops: only a tap on a day moves the list, only
 * a drag of the list moves the calendar, and a scroll that a tap started is ignored.
 */
export function RecordList({ top }: { top: ReactNode }) {
  const t = useTheme();
  const window = useWindowDimensions();
  const sizes = useMemo(() => recordSizes(window.fontScale), [window.fontScale]);
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduceMotion = useReducedMotion();
  const { data, error, retry, loadMore, loadTo, loadWeeks, restore } = useRecord();
  const deleted = useDeleted();

  const [today, setToday] = useState<LocalDate | null>(null);
  const [week, setWeek] = useState(0);
  if (data && data.today !== today) {
    // First load, or a new day: show the week it is now.
    setToday(data.today);
    setWeek(weekIndex(data.today));
  }
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(false);
  /** Goes up when a month is picked in the year, which draws the calendar anew, already open. */
  const [drawn, setDrawn] = useState(0);
  const [topHeight, setTopHeight] = useState(0);
  const [height, setHeight] = useState(0);
  const [width, setWidth] = useState(
    Math.min(window.width, t.layout.maxContentWidth) - t.space.md * 2,
  );

  const more = data !== null && data.next !== null;
  const rows = data?.rows;
  const items = useMemo(
    () => recordItems(recordWeeks(rows ?? [], more), sizes),
    [rows, more, sizes],
  );
  const listed = useMemo((): Item[] => [TOP, CALENDAR, ...items], [items]);
  const calendar = calendarHeight(sizes, open ? MONTH_ROWS : 1) + sizes.overlap;
  const getItemLayout = useCallback(
    (_: unknown, index: number) => {
      if (index === 0) return { index, offset: 0, length: topHeight };
      if (index === 1) return { index, offset: topHeight, length: calendar };
      const item = items[index - 2];
      const offset = topHeight + calendar + (item?.y ?? 0);
      return { index, offset, length: item?.height ?? 0 };
    },
    [items, topHeight, calendar],
  );

  // The calendar needs the weeks beside the one shown, or the months beside its month.
  useEffect(() => {
    if (week === 0) return;
    const month = monthOfWeek(week);
    const from = open ? monthWeeks(month - 1)[0] : week - 3;
    const to = open ? monthWeeks(month + 1)[MONTH_ROWS - 1] : week + 1;
    loadWeeks(from ?? week, to ?? week);
  }, [week, open, loadWeeks]);

  const list = useRef<ComponentRef<typeof FlatList<Item>>>(null);
  const scrolled = useRef(0);
  /** The list doesn't move the calendar until the user drags the list again. */
  const held = useRef<{ until: number; jumped: boolean } | null>(null);
  /** After a jump, the week at the top of the list then. It counts as the one that was tapped. */
  const landed = useRef<number | null>(null);

  const topOf = topHeight + sizes.overlap;
  const readWeek = (y: number) => {
    const visible = height - calendarHeight(sizes, open ? MONTH_ROWS : 1);
    return weekAt(items, y - topOf, visible, more);
  };
  const release = () => {
    if (held.current === null) return;
    landed.current = held.current.jumped ? readWeek(scrolled.current) : null;
    held.current = null;
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    // A browser doesn't say when a drag starts, so there a pause ends the hold.
    if (Platform.OS === 'web' && held.current && Date.now() > held.current.until) release();
    scrolled.current = y;
    if (held.current || data === null) return;
    const at = readWeek(y);
    if (landed.current !== null && at === landed.current) return;
    landed.current = null;
    setWeek(at ?? weekIndex(data.today));
  };

  const [outlined, setOutlined] = useState<LocalDate | null>(null);
  const outlineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(outlineTimer.current ?? undefined), []);
  /** A tapped day whose workouts are still being loaded. */
  const [wanted, setWanted] = useState<LocalDate | null>(null);

  const goTo = (date: LocalDate, target: RecordItem) => {
    const y = Math.max(0, topOf + (placeOf(items, target.key) ?? 0));
    held.current = { until: Date.now() + JUMP_MS, jumped: true };
    // Gliding past months of workouts would only be a blur.
    const near = Math.abs(y - scrolled.current) < height * 2;
    list.current?.scrollToOffset({ offset: y, animated: near && !reduceMotion });
    setOutlined(date);
    if (outlineTimer.current) clearTimeout(outlineTimer.current);
    outlineTimer.current = setTimeout(() => setOutlined(null), OUTLINE_MS);
  };
  /** The day's first workout in the list, which is its latest. */
  const find = (date: LocalDate) => items.find((i) => i.kind === 'row' && i.row.localDate === date);
  const onDay = (date: LocalDate) => {
    setWeek(weekIndex(date));
    const target = find(date);
    if (target) return goTo(date, target);
    held.current = { until: Date.now() + JUMP_MS, jumped: true };
    setWanted(date);
    loadTo(date);
  };
  const arrive = useRef(() => {});
  useEffect(() => {
    arrive.current = () => {
      const target = wanted === null ? undefined : find(wanted);
      if (wanted === null || target === undefined) return;
      setWanted(null);
      goTo(wanted, target);
    };
  });
  useEffect(() => {
    // The list must be as long as the jump first.
    const frame = requestAnimationFrame(() => arrive.current());
    return () => cancelAnimationFrame(frame);
  }, [items]);

  const latestDay = useRef(onDay);
  useEffect(() => {
    latestDay.current = onDay;
  });
  const pressDay = useCallback((date: LocalDate) => latestDay.current(date), []);
  const turnTo = useCallback((next: number) => {
    held.current = { until: Date.now() + JUMP_MS / 2, jumped: false };
    setWeek(next);
  }, []);

  const late = useLate(data === null);
  const ends = data && calendarEnds(data.today, data.oldest, data.rows[0]?.localDate);
  const calendarProps = useMemo(
    () =>
      data && {
        drawn,
        today: data.today,
        week,
        first: ends?.first ?? week,
        last: ends?.last ?? week,
        days: data.days,
        width,
        sizes,
        open,
        onOpen: setOpen,
        onYear: () => setYear(true),
        onWeek: turnTo,
        onDay: pressDay,
      },
    [data, drawn, week, ends?.first, ends?.last, width, sizes, open, turnTo, pressDay],
  );

  const renderItem = useCallback(
    ({ item }: { item: Item }) => {
      if (item.kind === 'top') {
        return (
          <View onLayout={(e) => setTopHeight(e.nativeEvent.layout.height)} style={styles.top}>
            {top}
          </View>
        );
      }
      if (item.kind === 'calendar') {
        return (
          <View style={{ minHeight: calendarHeight(sizes, 1) + sizes.overlap }}>
            <PinnedCalendar />
          </View>
        );
      }
      const day = data?.today ?? '';
      if (item.kind === 'week') {
        return <RecordHeading week={item.week} today={day} sizes={sizes} first={item.y === 0} />;
      }
      return (
        <RecordRow
          row={item.row}
          today={day}
          sizes={sizes}
          first={item.week.rows[0] === item.row}
          outlined={outlined === item.row.localDate}
          onOpen={openRow}
        />
      );
    },
    [top, styles, sizes, data?.today, outlined],
  );

  const footer =
    error !== null ? (
      <View style={styles.message}>
        <LoadStatus state={{ status: 'error', message: error, retry }} />
      </View>
    ) : data === null ? (
      late && <RecordSkeleton rows={3} sizes={sizes} />
    ) : data.rows.length === 0 ? (
      <View style={styles.message}>
        <AppText tone="muted">No workouts yet. Each one you finish is kept here.</AppText>
        <Button label="Go to Today" variant="secondary" onPress={() => router.navigate('/')} />
      </View>
    ) : more ? (
      <RecordSkeleton rows={2} sizes={sizes} />
    ) : null;

  return (
    <GestureHandlerRootView style={styles.fill}>
      <View
        style={styles.fill}
        aria-hidden={year}
        importantForAccessibility={year ? 'no-hide-descendants' : 'auto'}
      >
        <CalendarContext.Provider value={calendarProps}>
          <FlatList
            ref={list}
            style={styles.fill}
            contentContainerStyle={styles.content}
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              setHeight(h);
              setWidth(Math.min(w, t.layout.maxContentWidth) - t.space.md * 2);
            }}
            data={listed}
            keyExtractor={(item) => item.key}
            renderItem={renderItem}
            getItemLayout={getItemLayout}
            stickyHeaderIndices={PINNED}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={7}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onScrollBeginDrag={release}
            onEndReached={loadMore}
            onEndReachedThreshold={2}
            ListFooterComponent={footer || undefined}
          />
        </CalendarContext.Provider>
      </View>
      {year && data ? (
        <YearView
          today={data.today}
          month={monthOfWeek(week)}
          first={ends?.first ?? week}
          last={ends?.last ?? week}
          days={data.days}
          loaded={data.weeks}
          onLoad={loadWeeks}
          onMonth={(month) => {
            setOpen(true);
            setDrawn(drawn + 1);
            turnTo(lastWeekIn(month, ends?.first ?? week, ends?.last ?? week));
          }}
          onClosed={() => setYear(false)}
        />
      ) : null}
      {deleted ? (
        <UndoBar
          key={deleted.at}
          text={deleted.text}
          onExpire={() => setDeleted(null)}
          onUndo={() => {
            setDeleted(null);
            restore(deleted.removed);
          }}
        />
      ) : null}
    </GestureHandlerRootView>
  );
}

function openRow(row: Row, from: AnvilPlace): void {
  setOpened({ row, from });
  router.push({ pathname: '/record/[id]', params: { id: row.id } });
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    content: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: t.space.md,
      paddingBottom: t.space.xl,
    },
    top: { gap: t.space.md, paddingTop: t.space.md, paddingBottom: t.space.sm },
    message: { gap: t.space.md },
  });
