import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RIR_VALUES, type Rir } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { stepHaptic } from './haptics';

export type RirPickerProps = {
  value: Rir | null;
  onChange: (value: Rir | null) => void;
};

/** Reps in reserve, 0 to 5+. Tapping the chosen one again leaves it blank. */
export function RirPicker({ value, onChange }: RirPickerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.wrap} role="group" accessibilityLabel="RIR">
      <AppText variant="label" tone="muted">
        {value === null ? 'RIR · blank' : 'RIR · tap again to clear'}
      </AppText>
      <View style={styles.row}>
        {RIR_VALUES.map((rir) => {
          const selected = rir === value;
          const text = rir === 5 ? '5+' : String(rir);
          return (
            <Pressable
              key={rir}
              onPress={() => {
                stepHaptic();
                onChange(selected ? null : rir);
              }}
              accessibilityRole="button"
              accessibilityLabel={`RIR ${rir === 5 ? '5 or more' : rir}`}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.option,
                selected && styles.selected,
                pressed && !selected && styles.pressed,
              ]}
            >
              <AppText
                variant={selected ? 'bodyStrong' : 'body'}
                tone={selected ? 'onPrimary' : 'default'}
                maxFontSizeMultiplier={t.maxNumberScale}
              >
                {text}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    row: { flexDirection: 'row', gap: t.space.sm },
    option: {
      flex: 1,
      minHeight: t.layout.minTouchTarget,
      borderRadius: t.radius.md,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  });
