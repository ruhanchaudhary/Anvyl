import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

/** A small, quiet way to do something else. Still a full-size touch target. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <AppText variant="labelStrong" tone="muted" style={styles.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    link: {
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      alignSelf: 'center',
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.sm,
    },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    text: { textDecorationLine: 'underline' },
  });
