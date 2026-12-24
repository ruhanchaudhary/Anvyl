import { useMemo } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type ToggleProps = {
  label: string;
  note: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

/** An on / off switch with a line saying what it does. */
export function Toggle({ label, note, value, onChange }: ToggleProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="caption" tone="muted">
          {note}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: t.colors.surfacePressed, true: t.colors.primaryPressed }}
        thumbColor={t.colors.text}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.layout.minTouchTarget,
    },
    flex: { flex: 1 },
  });
