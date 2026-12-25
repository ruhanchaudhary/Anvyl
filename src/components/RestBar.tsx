import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { useRestSeconds } from '../workout/rest';
import { clockText, REST_STEP, spokenTime } from '../workout/restRules';
import { AppText } from './AppText';
import { Chip } from './Chip';

export type RestBarProps = { onAdjust: (seconds: number) => void; onSkip: () => void };

/**
 * The rest that is running, under "Log set". Its place is kept when there is none, so nothing moves
 * when it starts or ends. It is the only part of the workout that redraws every second.
 */
export function RestBar({ onAdjust, onSkip }: RestBarProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const left = useRestSeconds();
  if (left === null) return <View style={styles.bar} />;
  const over = left === 0;
  return (
    <View style={styles.bar} role="group" accessibilityLabel="Rest timer">
      <AppText
        variant="bodyStrong"
        numberOfLines={1}
        accessibilityRole="timer"
        accessibilityLabel={over ? 'Rest done' : `Rest, ${spokenTime(left)} left`}
        style={styles.time}
      >
        {over ? 'Rest done' : `Rest ${clockText(left)}`}
      </AppText>
      <Chip
        label={`−${REST_STEP} s`}
        accessibilityLabel={`Rest ${REST_STEP} seconds less`}
        disabled={over}
        onPress={() => onAdjust(-REST_STEP)}
      />
      <Chip
        label={`+${REST_STEP} s`}
        accessibilityLabel={`Rest ${REST_STEP} seconds more`}
        onPress={() => onAdjust(REST_STEP)}
      />
      <Chip
        label={over ? 'Clear' : 'Skip'}
        accessibilityLabel={over ? 'Clear the rest timer' : 'Skip rest'}
        onPress={onSkip}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: t.layout.minTouchTarget,
    },
    // Digits of one width, so the time doesn't shake.
    time: { flex: 1, fontVariant: ['tabular-nums'] },
  });
