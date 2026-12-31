import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LocalDate } from '../db/types';
import { localNoon, monthTitle, spokenDay } from '../history/record';
import { monthIndex, monthStart, monthWeeks, weekDates } from '../science/week';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export type DayPickerProps = {
  value: LocalDate;
  /** Later days can't be picked. */
  last: LocalDate;
  onPick: (date: LocalDate) => void;
};

/** A month of days to pick one from. Always six weeks high, so nothing jumps between months. */
export function DayPicker({ value, last, onPick }: DayPickerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [month, setMonth] = useState(monthIndex(value));
  return (
    <View>
      <View style={styles.bar}>
        <AppText variant="bodyStrong" accessibilityLiveRegion="polite" style={styles.title}>
          {monthTitle(monthStart(month))}
        </AppText>
        <IconButton
          icon="back"
          accessibilityLabel="Previous month"
          onPress={() => setMonth(month - 1)}
        />
        <IconButton
          icon="chevronRight"
          accessibilityLabel="Next month"
          onPress={month >= monthIndex(last) ? undefined : () => setMonth(month + 1)}
        />
      </View>
      {monthWeeks(month).map((week) => (
        <View key={week} style={styles.week}>
          {weekDates(week).map((date) => {
            const chosen = date === value;
            const disabled = date > last;
            const quiet = monthIndex(date) !== month;
            return (
              <Pressable
                key={date}
                onPress={() => onPick(date)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={spokenDay(date, last)}
                accessibilityState={{ selected: chosen, disabled }}
                style={({ pressed }) => [
                  styles.day,
                  chosen && styles.chosen,
                  pressed && !chosen && styles.pressed,
                ]}
              >
                <AppText
                  variant={chosen ? 'bodyStrong' : 'body'}
                  tone={chosen ? 'onPrimary' : disabled ? 'disabled' : quiet ? 'muted' : 'default'}
                  maxFontSizeMultiplier={t.maxNumberScale}
                  style={styles.digits}
                >
                  {localNoon(date).getDate()}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center' },
    title: { flex: 1 },
    week: { flexDirection: 'row' },
    day: {
      flex: 1,
      height: t.layout.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: t.radius.pill,
    },
    chosen: { backgroundColor: t.colors.primary },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    digits: { fontVariant: ['tabular-nums'] },
  });
