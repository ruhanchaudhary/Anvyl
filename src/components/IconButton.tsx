import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { Icon, type IconName } from './icons/Icon';

export type IconButtonProps = {
  icon: IconName;
  /** Required: what a screen reader says, such as "Messages" or "Close workout". */
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
};

/** A round, icon-only button with a 44 px touch target. */
export function IconButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: IconButtonProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      hitSlop={t.space.xs}
      style={({ pressed }) => [styles.base, pressed && styles.pressed]}
    >
      <Icon name={icon} color={t.colors.text} />
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      width: t.layout.minTouchTarget,
      height: t.layout.minTouchTarget,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: t.colors.surfaceRaised },
  });
