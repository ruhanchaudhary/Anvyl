import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type Segment<T extends string> = {
  value: T;
  label: string;
  /** A small decoration before the label, such as a color. */
  mark?: ReactNode;
};

export type SegmentedControlProps<T extends string> = {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What a screen reader calls the whole control, such as "Profile view". */
  accessibilityLabel: string;
};

/**
 * Switches between two or three views of the same screen. The selected segment is filled
 * and bold, so the choice never depends on color alone.
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            onPress={() => onChange(s.value)}
            // The track's own edge counts too, which makes the target full size.
            hitSlop={{ top: t.space.xs, bottom: t.space.xs }}
            accessibilityRole="tab"
            accessibilityLabel={s.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.selected,
              s.mark !== undefined && styles.marked,
              pressed && !selected && styles.pressed,
            ]}
          >
            {s.mark}
            <AppText
              variant={selected ? 'labelStrong' : 'label'}
              tone={selected ? 'onPrimary' : 'muted'}
            >
              {s.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      borderRadius: t.radius.pill,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      padding: t.space.xs,
      gap: t.space.xs,
    },
    segment: {
      flex: 1,
      minHeight: t.layout.minTouchTarget - t.space.sm,
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Longer labels get more of the width, so they stay on one line on a small phone.
    marked: {
      flexDirection: 'row',
      flexBasis: 'auto',
      gap: t.space.xs,
      paddingHorizontal: t.space.xs,
    },
    selected: { backgroundColor: t.colors.primary },
    pressed: { backgroundColor: t.colors.surfaceRaised },
  });
