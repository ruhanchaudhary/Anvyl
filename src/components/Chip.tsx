import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type ChipProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/**
 * A small toggle for filters and choices. Selected chips are filled and show a check mark,
 * so selection never depends on color alone.
 */
export function Chip({ label, selected = false, disabled = false, onPress }: ChipProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const tone = disabled ? 'disabled' : selected ? 'onPrimary' : 'default';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.base,
        selected && styles.selected,
        pressed && (selected ? styles.selectedPressed : styles.pressed),
        disabled && styles.disabled,
      ]}
    >
      <AppText variant="label" tone={tone}>
        {selected ? '✓ ' : ''}
        {label}
      </AppText>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: t.layout.minTouchTarget,
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    selectedPressed: {
      backgroundColor: t.colors.primaryPressed,
      borderColor: t.colors.primaryPressed,
    },
    disabled: { backgroundColor: 'transparent', borderColor: t.colors.border },
  });
