import { memo, useCallback, useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeOut } from 'react-native-reanimated';

import type { LocalDate } from '../db/types';
import { addRow, useLifted } from '../history/open';
import { ROW_PADDING, rowHeight, type RecordSizes } from '../history/layout';
import {
  shortDay,
  spokenRow,
  spokenWeek,
  weekTitle,
  weekTotals,
  type RecordRow as Row,
  type RecordWeek,
} from '../history/record';
import { useTheme, type Theme } from '../theme';
import { durationText } from '../workout/logging';
import type { AnvilPlace } from '../workout/session';
import { AppText } from './AppText';
import { HeatAnvil } from './HeatAnvil';

/** Heights come from `recordSizes`: every text here must stay on the lines counted there. */
const ANVIL = 44;
/** Wide enough for "White-hot" under the anvil. */
const ANVIL_COLUMN = 64;

export type RecordRowProps = {
  row: Row;
  today: LocalDate;
  sizes: RecordSizes;
  /** The first of its week: the heading above it needs no line. */
  first: boolean;
  /** Just reached from the calendar. */
  outlined: boolean;
  /** `from` is where its anvil is in the window. */
  onOpen: (row: Row, from: AnvilPlace) => void;
};

/** One finished workout. The title and the working sets stand out; the rest is quiet. */
export const RecordRow = memo(function RecordRow({
  row,
  today,
  sizes,
  first,
  outlined,
  onOpen,
}: RecordRowProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, sizes), [t, sizes]);
  const { counts } = row;
  const lifted = useLifted(row.id);
  const anvil = useRef<ComponentRef<typeof View>>(null);
  const measure = useCallback((done: (place: AnvilPlace | null) => void) => {
    if (anvil.current === null) return done(null);
    anvil.current.measureInWindow((x, y, width, height) =>
      done({ centerX: x + width / 2, centerY: y + height / 2, size: ANVIL }),
    );
  }, []);
  useEffect(() => addRow(row.id, measure), [row.id, measure]);
  const count = (
    <View style={styles.count}>
      <AppText
        variant="numberSmall"
        maxFontSizeMultiplier={t.maxNumberScale}
        numberOfLines={1}
        style={styles.number}
      >
        {counts.working}
        <AppText variant="unit" tone="muted" maxFontSizeMultiplier={t.maxNumberScale}>
          {counts.working === 1 ? ' set' : ' sets'}
          {sizes.stacked && counts.drop > 0 ? ` + ${counts.drop} drop` : ''}
        </AppText>
      </AppText>
      {!sizes.stacked && counts.drop > 0 ? (
        <AppText variant="label" tone="muted" numberOfLines={1} style={styles.digits}>
          + {counts.drop} drop
        </AppText>
      ) : null}
    </View>
  );
  const day = shortDay(row.localDate, today);
  const length = durationText(row.minutes);
  return (
    <Pressable
      style={[styles.row, { height: rowHeight(row, sizes) }]}
      onPress={() => measure((from) => from && onOpen(row, from))}
      accessibilityRole="button"
      accessibilityLabel={spokenRow(row, today)}
    >
      {({ pressed }) => (
        <>
          {pressed ? <View style={styles.pressed} /> : null}
          {first ? null : <View style={styles.line} />}
          {outlined ? <Outline /> : null}
          <View style={styles.anvil}>
            <View ref={anvil} collapsable={false} style={lifted ? styles.lifted : null}>
              <HeatAnvil size={ANVIL} level={row.heat.level} />
            </View>
            <AppText variant="label" tone="muted" numberOfLines={1}>
              {row.heat.name}
            </AppText>
          </View>
          <View style={styles.body}>
            <View style={styles.top}>
              <View style={styles.names}>
                <AppText variant="heading" numberOfLines={1}>
                  {row.title}
                </AppText>
                {sizes.stacked ? count : null}
                <AppText variant="label" tone="muted" numberOfLines={1} style={styles.digits}>
                  {sizes.stacked ? day : `${day} · ${length}`}
                </AppText>
                {sizes.stacked ? (
                  <AppText variant="label" tone="muted" numberOfLines={1} style={styles.digits}>
                    {length}
                  </AppText>
                ) : null}
              </View>
              {sizes.stacked ? null : count}
            </View>
            {row.names.map((name, i) => (
              <View key={name} style={styles.exercise}>
                <AppText variant="label" tone="muted" numberOfLines={1} style={styles.name}>
                  {name}
                </AppText>
                {row.more > 0 && i === row.names.length - 1 ? (
                  <AppText variant="label" tone="muted" numberOfLines={1} style={styles.more}>
                    +{row.more} more
                  </AppText>
                ) : null}
              </View>
            ))}
          </View>
        </>
      )}
    </Pressable>
  );
});

function Outline() {
  const t = useTheme();
  const styles = useMemo(() => makeOutline(t), [t]);
  const fade = FadeOut.duration(t.motion.durationLift).easing(Easing.out(Easing.quad));
  return <Animated.View pointerEvents="none" exiting={fade} style={styles.outline} />;
}

/** A week's heading: which one, and what it came to. */
export const RecordHeading = memo(function RecordHeading({
  week,
  today,
  sizes,
  first,
}: {
  week: RecordWeek;
  today: LocalDate;
  sizes: RecordSizes;
  /** The first heading, right under the calendar. */
  first: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, sizes), [t, sizes]);
  const title = weekTitle(week.week, today);
  return (
    <View
      style={[styles.heading, !first && styles.headingLater]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={spokenWeek(title, week)}
    >
      <AppText variant="heading" numberOfLines={1}>
        {title}
      </AppText>
      <AppText variant="label" tone="muted" numberOfLines={1} style={styles.digits}>
        {weekTotals(week)}
      </AppText>
    </View>
  );
});

/** Quiet shapes the size of real rows. */
export function RecordSkeleton({ rows, sizes }: { rows: number; sizes: RecordSizes }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t, sizes), [t, sizes]);
  return (
    <View accessible accessibilityLabel="Loading workouts">
      <View style={styles.heading}>
        <View style={[styles.shape, { width: '34%', height: t.space.md }]} />
      </View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.row, { height: sizes.row + sizes.line * 3 }]}>
          <View style={styles.anvil}>
            <View style={[styles.shape, { width: ANVIL, height: ANVIL }]} />
          </View>
          <View style={[styles.body, styles.shapes]}>
            <View style={[styles.shape, { width: '46%', height: t.space.md }]} />
            <View style={[styles.shape, { width: '64%', height: t.space.sm }]} />
            <View style={[styles.shape, { width: '88%', height: t.space.sm }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const makeOutline = (t: Theme) =>
  StyleSheet.create({
    outline: {
      ...StyleSheet.absoluteFill,
      top: t.space.xs,
      bottom: t.space.xs,
      left: -t.space.sm,
      right: -t.space.sm,
      borderRadius: t.radius.md,
      borderWidth: t.layout.iconStroke,
      borderColor: t.colors.primary,
    },
  });

const makeStyles = (t: Theme, sizes: RecordSizes) =>
  StyleSheet.create({
    heading: { height: sizes.heading },
    headingLater: { height: sizes.heading + sizes.gap, paddingTop: sizes.gap },
    row: {
      flexDirection: 'row',
      gap: t.space.md,
      paddingVertical: ROW_PADDING,
    },
    anvil: { width: ANVIL_COLUMN * Math.min(sizes.scale, 1.5), alignItems: 'center' },
    lifted: { opacity: 0 },
    // Reaches past the text on both sides, and never moves it.
    pressed: {
      ...StyleSheet.absoluteFill,
      left: -t.space.sm,
      right: -t.space.sm,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.surface,
    },
    body: { flex: 1 },
    top: { flex: 1, flexDirection: 'row', gap: t.space.sm },
    // Under the words only, so the anvils stand in one clear column.
    line: {
      position: 'absolute',
      top: 0,
      right: 0,
      left: ANVIL_COLUMN * Math.min(sizes.scale, 1.5) + t.space.md,
      height: t.layout.hairline,
      backgroundColor: t.colors.border,
    },
    names: { flex: 1, gap: sizes.stacked ? 0 : t.space.xs },
    count: sizes.stacked ? {} : { alignItems: 'flex-end' },
    number: { fontVariant: ['tabular-nums'] },
    digits: { fontVariant: ['tabular-nums'] },
    exercise: { height: sizes.line, flexDirection: 'row' },
    // Only a long name gives way, so how many more there are is always there.
    name: { flexShrink: 1 },
    more: { flexShrink: 0, marginLeft: t.space.sm, fontVariant: ['tabular-nums'] },
    shape: { backgroundColor: t.colors.surface, borderRadius: t.radius.sm },
    shapes: { gap: t.space.sm },
  });
