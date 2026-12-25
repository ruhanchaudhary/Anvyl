import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { clockText, REST_MAX, REST_MIN, REST_STEP, spokenTime } from '../workout/restRules';
import { AppText } from './AppText';
import { Chip } from './Chip';

export type TimeStepperProps = {
  label: string;
  seconds: number;
  onChange: (seconds: number) => void;
};

/** A length of time, such as "3:00", changed 15 seconds at a time. */
export function TimeStepper({ label, seconds, onChange }: TimeStepperProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const button = (by: number, sign: string, word: string) => (
    <Chip
      label={`${sign}${REST_STEP} s`}
      accessibilityLabel={`${label}: ${REST_STEP} seconds ${word}`}
      disabled={seconds + by < REST_MIN || seconds + by > REST_MAX}
      onPress={() => onChange(seconds + by)}
    />
  );
  return (
    <View style={styles.wrap}>
      <AppText variant="bodyStrong">{label}</AppText>
      <View style={styles.row}>
        <AppText
          variant="numberSmall"
          maxFontSizeMultiplier={t.maxNumberScale}
          accessibilityLabel={spokenTime(seconds)}
          accessibilityLiveRegion="polite"
          style={styles.time}
        >
          {clockText(seconds)}
        </AppText>
        {button(-REST_STEP, '−', 'less')}
        {button(REST_STEP, '+', 'more')}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    time: { flex: 1 },
  });
