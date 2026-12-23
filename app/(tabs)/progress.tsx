import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { useTheme, type Theme } from '../../src/theme';

type MapMode = 'heat' | 'change';

const MAP_MODES = [
  { value: 'heat', label: 'Heat' },
  { value: 'change', label: 'Change' },
] as const;

const EMPTY_MAP: Record<MapMode, string> = {
  heat: 'No sets logged this week. Heat will show how many hard sets each muscle got, with the number beside it.',
  change:
    'Nothing to compare yet. Change will show how each muscle’s hard sets moved since last week.',
};

/**
 * Progress, in order: the body map (hero), lifts, and the weekly score (the former Strict
 * tab). The map's space, its Heat / Change switch and the week scrubber are reserved here;
 * the map itself is built in step 13.
 */
export default function ProgressScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { height } = useWindowDimensions();
  const [mode, setMode] = useState<MapMode>('heat');
  const heroHeight = Math.max(t.layout.heroMin, Math.round(height * t.layout.heroFraction));

  return (
    <Screen title="Progress">
      <Card style={[styles.hero, { minHeight: heroHeight }]}>
        <AppText variant="heading" accessibilityRole="header">
          Body map
        </AppText>
        <SegmentedControl
          segments={MAP_MODES}
          value={mode}
          onChange={setMode}
          accessibilityLabel="Body map view"
        />
        <View style={styles.mapArea}>
          <AppText tone="muted" style={styles.centerText}>
            {EMPTY_MAP[mode]}
          </AppText>
        </View>
        <View style={styles.scrubber}>
          <AppText variant="label" tone="muted">
            Week scrubber: no weeks logged yet
          </AppText>
        </View>
      </Card>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Lifts
        </AppText>
        <Card>
          <AppText tone="muted">
            {'No lifts yet. After a few sessions, each lift shows here as moved, held or stalled.'}
          </AppText>
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Weekly score
        </AppText>
        <Card>
          <AppText tone="muted">
            {
              'No score yet. Log a week of training and each principle gets its own result, so the total is never a mystery.'
            }
          </AppText>
        </Card>
      </View>
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    hero: { gap: t.space.md },
    // Reserved space for the map. Dashed so it reads as "nothing here yet", not as a shape.
    mapArea: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: t.space.lg,
      borderRadius: t.radius.md,
      borderWidth: t.layout.hairline,
      borderStyle: 'dashed',
      borderColor: t.colors.borderStrong,
    },
    centerText: { textAlign: 'center' },
    scrubber: {
      minHeight: t.layout.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      borderWidth: t.layout.hairline,
      borderStyle: 'dashed',
      borderColor: t.colors.borderStrong,
    },
    section: { gap: t.space.sm },
  });
