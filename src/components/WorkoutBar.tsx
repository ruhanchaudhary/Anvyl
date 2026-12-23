import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Icon } from './icons/Icon';
import { AnvylLogo } from './logo/AnvylLogo';

export type WorkoutBarProps = {
  /** Elapsed time, already formatted, such as "24 min". */
  elapsedLabel: string;
  onPress: () => void;
};

/**
 * Sits directly above the tab bar while a workout is open, so it is one tap away from any
 * tab. Shown only in the gallery until workouts exist (step 6).
 */
export function WorkoutBar({ elapsedLabel, onPress }: WorkoutBarProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Workout in progress, ${elapsedLabel}`}
      accessibilityHint="Opens the workout"
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <AnvylLogo size={t.layout.logoSmall} color={t.colors.text} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">Workout in progress</AppText>
        <AppText variant="label" tone="muted">
          {elapsedLabel}
        </AppText>
      </View>
      <Icon name="chevronRight" color={t.colors.textMuted} />
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.layout.buttonHeight,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.sm,
      backgroundColor: t.colors.surfaceRaised,
      borderTopWidth: t.layout.hairline,
      borderBottomWidth: t.layout.hairline,
      borderColor: t.colors.border,
    },
    pressed: { backgroundColor: t.colors.surfacePressed },
    text: { flex: 1 },
  });
