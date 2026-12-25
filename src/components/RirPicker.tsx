import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RIR_VALUES, type Rir } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { stepHaptic } from './haptics';
import { Icon } from './icons/Icon';

export type RirPickerProps = {
  value: Rir | null;
  onChange: (value: Rir | null) => void;
  /** What today's plan asks for, if anything. */
  target?: Rir | null;
  /** Shows what RIR means. The info button turns it on and off. */
  explained: boolean;
  onExplain: () => void;
};

export const RIR_EXPLANATION =
  "RIR is how many more reps you could have done. If you leave it blank, the set won't count as a hard set.";

/** Reps in reserve, 0 to 5+. Tapping the chosen one again leaves it blank. */
export function RirPicker({
  value,
  onChange,
  target = null,
  explained,
  onExplain,
}: RirPickerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.wrap} role="group" accessibilityLabel="RIR">
      <View style={styles.heading}>
        <AppText variant="label" tone="muted">
          {`RIR${target === null ? '' : ` · target ${target}`} · ${value === null ? 'blank' : 'tap again to clear'}`}
        </AppText>
        <Pressable
          onPress={onExplain}
          accessibilityRole="button"
          accessibilityLabel={explained ? 'Hide what RIR means' : 'What RIR means'}
          accessibilityState={{ expanded: explained }}
          hitSlop={(t.layout.minTouchTarget - t.layout.icon) / 2}
          style={({ pressed }) => pressed && styles.infoPressed}
        >
          <Icon name="info" color={t.colors.textMuted} />
        </Pressable>
      </View>
      {explained ? <AppText variant="caption">{RIR_EXPLANATION}</AppText> : null}
      <View style={styles.row}>
        {RIR_VALUES.map((rir) => {
          const selected = rir === value;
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
                {rir === 5 ? '5+' : rir}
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
    wrap: { gap: t.space.xs },
    heading: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    infoPressed: { opacity: t.layout.scrimOpacity },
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
