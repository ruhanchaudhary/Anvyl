import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /** Primary is pale steel, for the main action on a screen. Secondary is outlined. */
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  /** Shows a spinner and ignores presses. The button keeps its size. */
  loading?: boolean;
  /** Keeps the label on one line, smaller if it must be, so a longer one never makes it grow. */
  oneLine?: boolean;
  accessibilityHint?: string;
};

/**
 * Pressed, disabled and loading change only color and content, never size: both variants
 * always have the same border width, and the label stays laid out (invisible) under the
 * spinner while loading.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  oneLine = false,
  accessibilityHint,
}: ButtonProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const inactive = disabled || loading;
  const primary = variant === 'primary';
  const labelTone = disabled ? 'disabled' : primary ? 'onPrimary' : 'default';
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        pressed && (primary ? styles.primaryPressed : styles.secondaryPressed),
        disabled && styles.disabled,
        disabled && !primary && styles.secondaryDisabled,
      ]}
    >
      <AppText
        variant="bodyStrong"
        tone={labelTone}
        numberOfLines={oneLine ? 1 : undefined}
        adjustsFontSizeToFit={oneLine}
        style={[styles.label, loading && styles.hidden]}
      >
        {label}
      </AppText>
      {loading ? (
        <View style={styles.spinner} pointerEvents="none">
          <ActivityIndicator color={primary ? t.colors.onPrimary : t.colors.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: t.layout.buttonHeight,
      paddingHorizontal: t.space.lg,
      paddingVertical: t.space.sm,
      borderRadius: t.radius.pill,
      borderWidth: t.layout.hairline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    primaryPressed: {
      backgroundColor: t.colors.primaryPressed,
      borderColor: t.colors.primaryPressed,
    },
    secondary: { backgroundColor: 'transparent', borderColor: t.colors.borderStrong },
    secondaryPressed: { backgroundColor: t.colors.surfaceRaised },
    disabled: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    secondaryDisabled: { backgroundColor: 'transparent' },
    // A long label, such as an exercise's name, wraps.
    label: { textAlign: 'center' },
    hidden: { opacity: 0 },
    spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  });
