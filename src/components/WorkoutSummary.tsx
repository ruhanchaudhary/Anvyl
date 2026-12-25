import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { durationText, type Summary } from '../workout/logging';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

/** What a finished workout came to. */
export function WorkoutSummary({
  summary,
  onDone,
  children,
}: {
  summary: Summary;
  onDone: () => void;
  /** Between the numbers and "Done". */
  children?: ReactNode;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const rows = [
    ['Duration', durationText(summary.minutes)],
    ['Exercises', String(summary.exercises)],
    ['Sets done', String(summary.sets)],
  ] as const;
  return (
    <View style={styles.wrap}>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>
        Workout done
      </AppText>
      <Card>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
            <AppText tone="muted" style={styles.label}>
              {label}
            </AppText>
            <AppText variant="numberSmall" maxFontSizeMultiplier={t.maxNumberScale}>
              {value}
            </AppText>
          </View>
        ))}
      </Card>
      {children}
      <Button label="Done" onPress={onDone} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.lg, paddingTop: t.space.md },
    center: { textAlign: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    label: { flex: 1 },
  });
