import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { LocalDate } from '../db/types';
import { DAY_BLOCK, type RecordSizes } from '../history/layout';
import {
  localNoon,
  monthTitle,
  spokenCalendarDay,
  weekMonths,
  type TrainedDay,
  type TrainedDays,
} from '../history/record';
import {
  MONTH_ROWS,
  monthIndex,
  monthOfWeek,
  monthStart,
  monthWeeks,
  weekDates,
  weekIndex,
} from '../science/week';
import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { metalOf } from './heatLook';
import { IconButton } from './IconButton';
import { Pager, type PagerHandle } from './Pager';

export type TrainingCalendarProps = {
  today: LocalDate;
  /** The week shown, from `weekIndex`. In a month it is the marked one. */
  week: number;
  /** The first and last week there is anything to see in. */
  first: number;
  last: number;
  days: TrainedDays;
  width: number;
  sizes: RecordSizes;
  /** Shows a month. Changes as it starts to open and once it has closed. */
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Zooms out to the whole year. */
  onYear: () => void;
  /** The user turned to another week, or to a month whose last week this is. */
  onWeek: (week: number) => void;
  /** A trained day was tapped. */
  onDay: (date: LocalDate) => void;
};

/**
 * The days trained, one week at a time, or a month when its handle is tapped or pulled down. The
 * month opens around the week shown, so that week never leaves the screen.
 */
export function TrainingCalendar({
  today,
  week,
  first,
  last,
  days,
  width,
  sizes,
  open,
  onOpen,
  onYear,
  onWeek,
  onDay,
}: TrainingCalendarProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, sizes), [t, sizes]);
  const reduceMotion = useReducedMotion();
  const pager = useRef<PagerHandle>(null);
  const month = monthOfWeek(week);
  const rowInMonth = monthWeeks(month).indexOf(week);

  /** 0 shows the week, 1 the month. */
  const shown = useSharedValue(open ? 1 : 0);
  const from = useSharedValue(0);
  const travel = sizes.week * (MONTH_ROWS - 1);
  const duration = reduceMotion ? 0 : t.motion.durationSettle;
  const settle = useCallback(
    (to: 0 | 1) => {
      'worklet';
      if (to === 1) scheduleOnRN(onOpen, true);
      shown.set(
        withTiming(to, { duration, easing: Easing.out(Easing.cubic) }, (finished) => {
          if (finished && to === 0) scheduleOnRN(onOpen, false);
        }),
      );
    },
    [shown, duration, onOpen],
  );
  const [wide, setWide] = useState(open);
  const toggle = () => {
    setWide(!wide);
    settle(wide ? 0 : 1);
  };
  const pull = usePanGesture({
    activeOffsetY: [-4, 4],
    onActivate: () => {
      'worklet';
      from.set(shown.get());
      scheduleOnRN(onOpen, true);
    },
    onUpdate: (e) => {
      'worklet';
      shown.set(Math.min(1, Math.max(0, from.get() + e.translationY / travel)));
    },
    onDeactivate: (e) => {
      'worklet';
      const quick = Math.abs(e.velocityY) > 300;
      const to = (quick ? e.velocityY > 0 : shown.get() > 0.5) ? 1 : 0;
      settle(to);
      scheduleOnRN(setWide, to === 1);
    },
  });
  const clip = useAnimatedStyle(() => ({ height: sizes.week + travel * shown.get() }));
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(shown.get(), [0, 1], [-rowInMonth * sizes.week, 0]) }],
  }));

  const letters = useMemo(
    () =>
      weekDates(week).map((d) => localNoon(d).toLocaleDateString(undefined, { weekday: 'narrow' })),
    [week],
  );
  const renderWeek = (w: number) => (
    <WeekRow week={w} month={null} today={today} days={days} styles={styles} onDay={onDay} />
  );
  const renderMonth = (m: number) =>
    monthWeeks(m).map((w) => (
      <WeekRow
        key={w}
        week={w}
        month={m}
        marked={w === week}
        today={today}
        days={days}
        styles={styles}
        onDay={onDay}
      />
    ));
  const turnMonth = (m: number) => onWeek(lastWeekIn(m, first, last));
  const unit = open ? 'month' : 'week';
  const [atStart, atEnd] = open
    ? [month <= monthOfWeek(first), month >= monthOfWeek(last)]
    : [week <= first, week >= last];

  return (
    <View pointerEvents="box-none">
      <View style={styles.solid}>
        <View style={styles.bar}>
          <AppText
            variant="bodyStrong"
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            numberOfLines={1}
            style={styles.title}
          >
            {open ? monthTitle(monthStart(month)) : weekMonths(week)}
          </AppText>
          <Pressable
            onPress={onYear}
            accessibilityRole="button"
            accessibilityLabel="Show the whole year"
            style={({ pressed }) => [styles.year, pressed && styles.dayPressed]}
          >
            <AppText variant="labelStrong" tone="muted" maxFontSizeMultiplier={t.maxNumberScale}>
              Year
            </AppText>
          </Pressable>
          <IconButton
            icon="back"
            accessibilityLabel={`Previous ${unit}`}
            onPress={atStart ? undefined : () => pager.current?.turn(-1)}
          />
          <IconButton
            icon="chevronRight"
            accessibilityLabel={`Next ${unit}`}
            onPress={atEnd ? undefined : () => pager.current?.turn(1)}
          />
        </View>
        <View style={styles.letters} aria-hidden importantForAccessibility="no-hide-descendants">
          {letters.map((letter, i) => (
            <AppText key={i} variant="label" tone="muted" style={styles.letter}>
              {letter}
            </AppText>
          ))}
        </View>
        <Animated.View style={[styles.clip, clip]}>
          {open ? (
            <Animated.View style={[styles.month, slide]}>
              <Pager
                key="month"
                ref={pager}
                index={month}
                min={monthOfWeek(first)}
                max={monthOfWeek(last)}
                width={width}
                onTurn={turnMonth}
                render={renderMonth}
              />
            </Animated.View>
          ) : (
            <Pager
              key="week"
              ref={pager}
              index={week}
              min={first}
              max={last}
              width={width}
              onTurn={onWeek}
              render={renderWeek}
            />
          )}
        </Animated.View>
        <View style={styles.under} />
      </View>
      <View pointerEvents="box-none" style={styles.handlePlace}>
        <GestureDetector gesture={pull} touchAction="none">
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={wide ? 'Show one week' : 'Show the whole month'}
            aria-expanded={wide}
            style={styles.handle}
            collapsable={false}
          >
            {({ pressed }) => <View style={[styles.grip, pressed && styles.gripPressed]} />}
          </Pressable>
        </GestureDetector>
      </View>
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;

const WeekRow = memo(function WeekRow({
  week,
  month,
  marked = false,
  today,
  days,
  styles,
  onDay,
}: {
  week: number;
  /** The month being shown, whose other days are quieter. Null in a single week. */
  month: number | null;
  marked?: boolean;
  today: LocalDate;
  days: TrainedDays;
  styles: Styles;
  onDay: (date: LocalDate) => void;
}) {
  return (
    <View style={[styles.weekRow, marked && styles.marked]}>
      {weekDates(week).map((date) => (
        <Day
          key={date}
          date={date}
          today={today}
          trained={days[date]}
          quiet={date > today || (month !== null && monthIndex(date) !== month)}
          styles={styles}
          onDay={onDay}
        />
      ))}
    </View>
  );
});

const Day = memo(function Day({
  date,
  today,
  trained,
  quiet,
  styles,
  onDay,
}: {
  date: LocalDate;
  today: LocalDate;
  trained: TrainedDay | undefined;
  quiet: boolean;
  styles: Styles;
  onDay: (date: LocalDate) => void;
}) {
  const t = useTheme();
  const label = spokenCalendarDay(date, today, trained);
  const isToday = date === today;
  const metal = trained && metalOf(t.colors, trained.heat.level);
  const content = (
    <>
      <View style={[styles.number, isToday && styles.today]}>
        <AppText
          variant={isToday ? 'labelStrong' : 'label'}
          tone={isToday ? 'onPrimary' : quiet ? 'disabled' : trained ? 'default' : 'muted'}
          style={styles.digits}
        >
          {Number(date.slice(8))}
        </AppText>
      </View>
      <View>
        <View
          style={[
            styles.block,
            metal && {
              backgroundColor: metal.face,
              borderTopColor: metal.edge,
              borderBottomColor: metal.base,
            },
          ]}
        />
        {trained && trained.workouts > 1 ? (
          <AppText variant="labelStrong" style={styles.count}>
            {trained.workouts}
          </AppText>
        ) : null}
      </View>
    </>
  );
  if (!trained) {
    return (
      <View style={styles.day} accessible accessibilityLabel={label}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => onDay(date)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Goes to it in the list"
      style={({ pressed }) => [styles.day, pressed && styles.dayPressed]}
    >
      {content}
    </Pressable>
  );
});

/** The week to mark when a month is opened: its last one that can be shown. */
export function lastWeekIn(month: number, first: number, last: number): number {
  const own = monthWeeks(month).filter((w) => monthOfWeek(w) === month);
  return Math.min(last, Math.max(first, own[own.length - 1] ?? last));
}

/** The first and last week the calendar can show. */
export function calendarEnds(
  today: LocalDate,
  oldest: LocalDate | null,
  newest: LocalDate | undefined,
): { first: number; last: number } {
  const now = weekIndex(today);
  return {
    first: oldest === null ? now : Math.min(now, weekIndex(oldest)),
    // A workout can be dated ahead of the phone after a flight west.
    last: newest === undefined ? now : Math.max(now, weekIndex(newest)),
  };
}

const BLOCK_WIDTH = 26;
/** The lit and shaded edges that make a block look forged. */
const BEVEL = 2;

const makeStyles = (t: Theme, sizes: RecordSizes) =>
  StyleSheet.create({
    solid: {
      backgroundColor: t.colors.bg,
      borderBottomWidth: t.layout.hairline,
      borderBottomColor: t.colors.border,
    },
    bar: {
      height: sizes.bar,
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: -t.space.sm,
    },
    title: { flex: 1 },
    year: {
      minWidth: t.layout.minTouchTarget,
      height: t.layout.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: t.radius.pill,
    },
    letters: { height: sizes.letters, flexDirection: 'row' },
    letter: { flex: 1, textAlign: 'center' },
    clip: { overflow: 'hidden' },
    month: { height: sizes.week * MONTH_ROWS },
    // The line under the calendar is part of this height.
    under: { height: sizes.handle - t.layout.hairline },
    weekRow: { height: sizes.week, flexDirection: 'row', borderRadius: t.radius.md },
    marked: { backgroundColor: t.colors.surface },
    day: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.xs,
      borderRadius: t.radius.md,
    },
    dayPressed: { backgroundColor: t.colors.surfaceRaised },
    number: { minWidth: BLOCK_WIDTH, alignItems: 'center', borderRadius: t.radius.pill },
    today: { backgroundColor: t.colors.primary },
    digits: { fontVariant: ['tabular-nums'] },
    block: {
      width: BLOCK_WIDTH,
      height: DAY_BLOCK,
      borderRadius: t.space.xs,
      borderTopWidth: BEVEL,
      borderBottomWidth: BEVEL,
      backgroundColor: t.colors.steel.untracked,
      borderTopColor: t.colors.steel.bodyRim,
      borderBottomColor: t.colors.steel.body,
    },
    // Beside the block, where it is as readable on every heat color.
    count: { position: 'absolute', left: BLOCK_WIDTH + 2, top: 1 },
    handlePlace: {
      height: sizes.handle + sizes.overlap,
      marginTop: -sizes.handle,
      alignItems: 'center',
    },
    handle: {
      width: 120,
      height: sizes.handle + sizes.overlap,
      alignItems: 'center',
      paddingTop: t.space.sm + t.space.xs / 2,
    },
    grip: {
      width: t.space.xl,
      height: t.space.xs,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.borderStrong,
    },
    gripPressed: { backgroundColor: t.colors.text },
  });
