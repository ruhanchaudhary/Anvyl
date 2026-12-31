import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { LocalDate } from '../db/types';
import type { TrainedDays } from '../history/record';
import {
  MONTH_GAP,
  shortMonth,
  spokenMonth,
  trainedText,
  yearMonths,
  yearSizes,
  yearWeeks,
  type YearDay,
  type YearMonth,
  type YearSizes,
} from '../history/year';
import { monthOfWeek } from '../science/week';
import { HEAT_LEVELS } from '../science/workoutHeat';
import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { BackCloses } from './BackCloses';
import { metalOf } from './heatLook';
import { IconButton } from './IconButton';
import { Pager, type PagerHandle } from './Pager';

export type YearViewProps = {
  today: LocalDate;
  /** The month the calendar was showing, from `monthIndex`. The year opens out of it. */
  month: number;
  /** The first and last week there is anything to see in. */
  first: number;
  last: number;
  days: TrainedDays;
  /** The weeks `days` covers so far. */
  loaded: { from: number; to: number };
  onLoad: (from: number, to: number) => void;
  /** A month was picked. It can show at once, behind the year that is closing. */
  onMonth: (month: number) => void;
  onClosed: () => void;
};

/** How much larger a month is than its place in the year, where the zoom starts. */
const ZOOM = 2.8;

/** Every day of a year on one screen. A month opens in the calendar with a tap. */
export function YearView({
  today,
  month,
  first,
  last,
  days,
  loaded,
  onLoad,
  onMonth,
  onClosed,
}: YearViewProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduceMotion = useReducedMotion();
  const [firstMonth, lastMonth] = [monthOfWeek(first), monthOfWeek(last)];
  const [year, setYear] = useState(Math.floor(month / 12));
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const pager = useRef<PagerHandle>(null);

  useEffect(() => {
    // The year before it too, so it is there already when swiped to.
    for (const y of [year, year - 1]) {
      const { from, to } = yearWeeks(y);
      if (to >= first) onLoad(Math.max(from, first), to);
    }
  }, [year, first, onLoad]);

  const label = Math.ceil(t.type.label.lineHeight * t.maxNumberScale) + t.space.xs;
  const sizes = useMemo(
    () => box && yearSizes(box.width - t.space.md * 2, box.height, label),
    [box, label, t],
  );

  /** 0 zoomed in on `focus`, 1 the whole year. */
  const zoom = useSharedValue(0);
  const focus = useSharedValue({ x: 0, y: 0 });
  /** The middle of a month, from the middle of the year. */
  const middle = (m: number) => {
    if (sizes === null || box === null) return { x: 0, y: 0 };
    const i = m % 12;
    const x = (i % sizes.columns) * (sizes.width + MONTH_GAP) + sizes.width / 2 + t.space.md;
    const y = (Math.floor(i / sizes.columns) + 0.5) * sizes.height;
    return { x: x - box.width / 2, y: y - box.height / 2 };
  };
  const opened = useRef(false);
  useEffect(() => {
    if (sizes === null || opened.current) return;
    opened.current = true;
    focus.set(middle(month));
    const duration = reduceMotion ? 0 : t.motion.durationSettle;
    zoom.set(withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  });
  const [leaving, setLeaving] = useState(false);
  const close = (to: number | null) => {
    if (leaving) return;
    setLeaving(true);
    const target = to ?? month;
    focus.set(Math.floor(target / 12) === year ? middle(target) : { x: 0, y: 0 });
    if (to !== null) onMonth(to);
    zoom.set(
      withTiming(
        0,
        {
          duration: reduceMotion ? 0 : t.motion.durationClose,
          easing: Easing.inOut(Easing.cubic),
        },
        () => {
          'worklet';
          scheduleOnRN(onClosed);
        },
      ),
    );
  };
  const fade = useAnimatedStyle(() => ({
    opacity: interpolate(zoom.get(), [0, 0.7], [0, 1], 'clamp'),
  }));
  const zoomed = useAnimatedStyle(() => {
    const scale = interpolate(zoom.get(), [0, 1], [ZOOM, 1]);
    const { x, y } = focus.get();
    return {
      transform: [{ translateX: x * (1 - scale) }, { translateY: y * (1 - scale) }, { scale }],
    };
  });

  const { from, to } = yearWeeks(year);
  const known = loaded.from <= Math.max(from, first) && loaded.to >= Math.min(to, last);
  const total = useMemo(
    () => yearMonths(year, days).reduce((sum, m) => sum + m.trained, 0),
    [year, days],
  );
  const renderYear = (y: number) =>
    sizes === null ? null : (
      <View style={styles.months}>
        {yearMonths(y, days).map((m) => (
          <MiniMonth
            key={m.month}
            month={m}
            sizes={sizes}
            today={today}
            label={label}
            inRange={m.month >= firstMonth && m.month <= lastMonth}
            styles={styles}
            onPress={close}
          />
        ))}
      </View>
    );

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, fade]}
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityViewIsModal
    >
      <BackCloses onBack={() => close(null)} />
      <View style={styles.bar}>
        <View
          style={styles.title}
          accessible
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
        >
          <AppText variant="heading" style={styles.digits}>
            {year}
          </AppText>
          <AppText variant="label" tone="muted" numberOfLines={1} style={styles.digits}>
            {known ? trainedText(total) : ' '}
          </AppText>
        </View>
        <IconButton
          icon="back"
          accessibilityLabel="Previous year"
          onPress={year * 12 <= firstMonth ? undefined : () => pager.current?.turn(-1)}
        />
        <IconButton
          icon="chevronRight"
          accessibilityLabel="Next year"
          onPress={year * 12 + 11 >= lastMonth ? undefined : () => pager.current?.turn(1)}
        />
        <IconButton icon="close" accessibilityLabel="Close the year" onPress={() => close(null)} />
      </View>
      <Animated.View
        style={[styles.fill, zoomed]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setBox({ width, height });
        }}
      >
        {box === null ? null : (
          <Pager
            ref={pager}
            index={year}
            min={Math.floor(firstMonth / 12)}
            max={Math.floor(lastMonth / 12)}
            width={box.width}
            onTurn={setYear}
            render={renderYear}
          />
        )}
      </Animated.View>
      <View style={styles.legend} accessibilityElementsHidden aria-hidden>
        {HEAT_LEVELS.map(({ name }, level) => (
          <View key={name} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: metalOf(t.colors, level).face }]} />
            <AppText variant="label" tone="muted" maxFontSizeMultiplier={t.maxNumberScale}>
              {name}
            </AppText>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

type Styles = ReturnType<typeof makeStyles>;

/** Many small blocks as one shape, which is far cheaper than a view for each day. */
function blocks(days: readonly YearDay[], cell: number, side: number, round: number): string {
  const flat = side - round * 2;
  const turn = (x: number, y: number) => `a${round} ${round} 0 0 1 ${x} ${y}`;
  return days
    .map(
      ({ row, column }) =>
        `M${column * cell + round} ${row * cell}h${flat}${turn(round, round)}v${flat}${turn(-round, round)}h${-flat}${turn(-round, -round)}v${-flat}${turn(round, -round)}z`,
    )
    .join('');
}

const MiniMonth = memo(function MiniMonth({
  month,
  sizes,
  today,
  label,
  inRange,
  styles,
  onPress,
}: {
  month: YearMonth;
  sizes: YearSizes;
  today: LocalDate;
  label: number;
  /** There can be something in it, so it can be opened. */
  inRange: boolean;
  styles: Styles;
  onPress: (month: number) => void;
}) {
  const t = useTheme();
  const { cell } = sizes;
  const side = cell - Math.max(1.5, cell * 0.16);
  const round = side * 0.2;
  const draw = (days: readonly YearDay[]) => blocks(days, cell, side, round);
  const none = month.days.filter((d) => d.level === null);
  const now = month.days.filter((d) => d.date === today);
  return (
    <Pressable
      onPress={() => onPress(month.month)}
      disabled={!inRange}
      accessibilityRole="button"
      accessibilityLabel={spokenMonth(month)}
      accessibilityHint="Opens the month"
      style={({ pressed }) => [
        { width: sizes.width, height: sizes.height },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.name, { height: label, width: cell * 7 }]}>
        <AppText
          variant="labelStrong"
          tone={inRange ? 'default' : 'disabled'}
          maxFontSizeMultiplier={t.maxNumberScale}
        >
          {shortMonth(month.month)}
        </AppText>
        <AppText
          variant="label"
          tone="muted"
          maxFontSizeMultiplier={t.maxNumberScale}
          style={styles.digits}
        >
          {month.trained > 0 ? month.trained : ''}
        </AppText>
      </View>
      <Svg width={cell * 7} height={cell * 6}>
        <Path d={draw(none.filter((d) => d.date <= today))} fill={t.colors.steel.untracked} />
        <Path d={draw(none.filter((d) => d.date > today))} fill={t.colors.surface} />
        {HEAT_LEVELS.map(({ name }, level) => {
          const lit = month.days.filter((d) => d.level === level);
          return lit.length === 0 ? null : (
            <Path key={name} d={draw(lit)} fill={metalOf(t.colors, level).face} />
          );
        })}
        {now.length === 0 ? null : (
          <Path
            d={draw(now)}
            fill="none"
            stroke={t.colors.primary}
            strokeWidth={t.layout.iconStroke * 0.75}
          />
        )}
      </Svg>
    </Pressable>
  );
});

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { backgroundColor: t.colors.bg, overflow: 'hidden' },
    fill: { flex: 1 },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: t.space.md,
      paddingRight: t.space.sm,
      paddingTop: t.space.sm,
      paddingBottom: t.space.md,
    },
    title: { flex: 1 },
    digits: { fontVariant: ['tabular-nums'] },
    months: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: MONTH_GAP,
      paddingHorizontal: t.space.md,
    },
    name: { flexDirection: 'row', justifyContent: 'space-between' },
    pressed: { opacity: t.layout.scrimOpacity },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      columnGap: t.space.md,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.md,
    },
    key: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs },
    swatch: { width: t.layout.dot, height: t.layout.dot, borderRadius: t.layout.indicator },
  });
