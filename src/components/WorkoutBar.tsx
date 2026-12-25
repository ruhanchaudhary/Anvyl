import { useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { useRestPhase, useRestSeconds } from '../workout/rest';
import { clockText } from '../workout/restRules';
import { AppText } from './AppText';
import { Icon } from './icons/Icon';
import { AnvylLogo } from './logo/AnvylLogo';
import type { MarkPlace } from './TodayButton';

export type WorkoutBarProps = {
  /** Elapsed time, already formatted, such as "24 min". */
  elapsedLabel: string;
  /** `place` is where the bar's mark is in the window, or null if it can't be measured. */
  onPress: (place: MarkPlace | null) => void;
};

const REST_SPOKEN = { none: '', resting: ', resting', done: ', rest done' } as const;

/** On its own, so the bar isn't redrawn every second. */
function RestText() {
  const left = useRestSeconds();
  if (left === null) return null;
  return left === 0 ? ' · Rest done' : ` · Rest ${clockText(left)}`;
}

/**
 * Sits directly above the tab bar while a workout is open, so it is one tap away from any
 * tab.
 */
export function WorkoutBar({ elapsedLabel, onPress }: WorkoutBarProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const phase = useRestPhase();
  const mark = useRef<ComponentRef<typeof View>>(null);
  const press = () => {
    if (mark.current === null) return onPress(null);
    mark.current.measureInWindow((x, y, width, height) =>
      onPress(width > 0 ? { centerX: x + width / 2, centerY: y + height / 2, size: width } : null),
    );
  };
  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={`Workout in progress, ${elapsedLabel}${REST_SPOKEN[phase]}`}
      accessibilityHint="Opens the workout"
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <View ref={mark} collapsable={false}>
        <AnvylLogo size={t.layout.logoSmall} color={t.colors.text} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">Workout in progress</AppText>
        <AppText variant="label" tone="muted">
          {elapsedLabel}
          <RestText />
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
