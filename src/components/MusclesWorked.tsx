import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import type { BodyShown, MuscleKey } from '../db/types';
import { trainedBy, uncountedText, type WorkoutPage } from '../history/detail';
import { MUSCLE_NAMES } from '../library/labels';
import { useTheme, type Theme } from '../theme';
import { hotSide, sideShowing } from '../visuals/body/hotSide';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../visuals/body/size';
import { heatColor, hexToRgb } from '../visuals/heat';
import { SkiaPart } from '../visuals/SkiaPart';
import { countText } from '../workout/logging';
import { AppText } from './AppText';
import { SegmentedControl } from './SegmentedControl';

const SIDES = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
] as const;

const loadMap = () => import('../visuals/body/HeatMap');

/** The map gets this share of the width beside the list of muscles, up to a limit. */
const MAP_SHARE = 0.46;
const MAP_MAX = 220;
/** From this text size on, names need the whole width, so the list goes under the map. */
const STACK_FROM = 1.25;

export type MusclesWorkedProps = {
  page: WorkoutPage;
  sex: BodyShown;
  lite: boolean;
  /** Draws the map. False while the page is still opening, because drawing it takes a moment. */
  ready: boolean;
  selected: MuscleKey | null;
  onSelect: (muscle: MuscleKey | null) => void;
};

/** The body map in heat colors beside each muscle's hard sets. */
export function MusclesWorked({ page, sex, lite, ready, selected, onSelect }: MusclesWorkedProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const window = useWindowDimensions();
  const stacked = window.fontScale > STACK_FROM;
  // Chosen once, so correcting a set never turns the figure.
  const [side, setSide] = useState(() => hotSide(page.hard.byMuscle));
  const [width, setWidth] = useState(
    Math.min(window.width, t.layout.maxContentWidth) - t.space.md * 2,
  );
  const mapWidth = Math.round(Math.min(width * MAP_SHARE, MAP_MAX));
  const mapHeight = Math.round((mapWidth * VIEW_HEIGHT) / VIEW_WIDTH);
  const stops = useMemo(() => t.colors.heat.map(hexToRgb), [t]);
  const colorOf = (muscle: MuscleKey) => {
    const [r, g, b] = heatColor(stops, page.mapHeat[muscle] ?? 0).map((x) => Math.round(x * 255));
    return `rgb(${r}, ${g}, ${b})`;
  };

  const pick = (muscle: MuscleKey | null) => {
    onSelect(muscle === selected ? null : muscle);
    if (muscle !== null) setSide(sideShowing(side, muscle));
  };
  const names = selected === null ? [] : trainedBy(page.exercises, selected);
  const hint =
    selected === null
      ? page.muscles.length === 0
        ? null
        : 'Tap a muscle to see what trained it.'
      : `${MUSCLE_NAMES[selected]}: ${names.length === 0 ? 'no hard sets' : names.join(', ')}`;
  const uncounted = uncountedText(page.hard);
  const space = <View style={{ width: mapWidth, height: mapHeight }} />;

  return (
    <View style={styles.section} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.heading}>
        <AppText variant="heading" accessibilityRole="header">
          Muscles worked
        </AppText>
        <View style={styles.sides}>
          <SegmentedControl
            segments={SIDES}
            value={side}
            onChange={setSide}
            accessibilityLabel="Side of the body"
          />
        </View>
      </View>
      <View style={stacked ? styles.stacked : styles.beside}>
        <GestureHandlerRootView
          style={[{ width: mapWidth, height: mapHeight }, stacked && styles.middle]}
        >
          {ready ? (
            <SkiaPart
              load={loadMap}
              props={{
                sex,
                side,
                onSideChange: setSide,
                heat: page.mapHeat,
                selected,
                onSelect: pick,
                width: mapWidth,
                height: mapHeight,
                lite,
              }}
              loading={space}
              failed={() => space}
            />
          ) : (
            space
          )}
        </GestureHandlerRootView>
        <View style={stacked ? null : styles.fill}>
          <AppText variant="label" tone="muted" style={styles.caption}>
            Hard sets
          </AppText>
          {page.muscles.length === 0 ? (
            <AppText tone="muted" style={styles.caption}>
              None
            </AppText>
          ) : null}
          {page.muscles.map(({ muscle, sets }) => (
            <Pressable
              key={muscle}
              onPress={() => pick(muscle)}
              accessibilityRole="button"
              accessibilityLabel={`${MUSCLE_NAMES[muscle]}, ${countText(sets, 'hard set')}`}
              accessibilityHint="Shows the exercises that trained it"
              accessibilityState={{ selected: muscle === selected }}
              style={({ pressed }) => [
                styles.muscle,
                muscle === selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.dot, { backgroundColor: colorOf(muscle) }]} />
              <AppText style={styles.fill}>{MUSCLE_NAMES[muscle]}</AppText>
              <AppText variant="bodyStrong" style={styles.digits}>
                {sets}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.notes}>
        <AppText variant="label" tone="muted">
          Hard sets: RIR 4 or less. Half for secondary muscles.
        </AppText>
        {uncounted ? (
          <AppText variant="label" tone="muted">
            {uncounted}
          </AppText>
        ) : null}
        {hint === null ? null : (
          <AppText variant="label" accessibilityLiveRegion="polite" style={styles.hint}>
            {hint}
          </AppText>
        )}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: t.space.md },
    heading: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.space.sm,
    },
    sides: { flexGrow: 1, maxWidth: 180 },
    beside: { flexDirection: 'row', gap: t.space.sm },
    stacked: { gap: t.space.md, alignItems: 'stretch' },
    middle: { alignSelf: 'center' },
    fill: { flex: 1 },
    caption: { textAlign: 'right', paddingRight: t.space.sm },
    muscle: {
      minHeight: t.layout.minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.md,
      borderWidth: t.layout.hairline,
      borderColor: 'transparent',
    },
    selected: { borderColor: t.colors.primary, backgroundColor: t.colors.surface },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    dot: { width: t.layout.dot, height: t.layout.dot, borderRadius: t.radius.pill },
    digits: { fontVariant: ['tabular-nums'] },
    notes: { gap: t.space.xs },
    // Two lines, so choosing a muscle doesn't move what is below.
    hint: { minHeight: t.type.label.lineHeight * 2 },
  });
