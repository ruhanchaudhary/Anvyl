import { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Icon } from './icons/Icon';

export type SuggestionNoteProps = {
  /** Such as "Up 5 lb". */
  note: string;
  /** The why line is showing. */
  open: boolean;
  onPress: () => void;
};

/**
 * What changed since last time, at the end of the Weight label's row. Tapping it shows why. Its touch
 * area reaches into the space above and below the row, so it takes no more room than the label.
 */
export function SuggestionNote({ note, open, onPress }: SuggestionNoteProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${note}. Why?`}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => [styles.note, pressed && styles.pressed]}
    >
      <AppText variant="label" tone="muted" numberOfLines={1}>
        {note}
      </AppText>
      <Icon name={open ? 'up' : 'down'} color={t.colors.textMuted} size={t.space.md} />
    </Pressable>
  );
}

const makeStyles = (t: Theme) => {
  // Down to where the stepper buttons start, and the rest upward.
  const below = t.space.sm * 2;
  const above = t.layout.minTouchTarget - t.type.label.lineHeight - below;
  return StyleSheet.create({
    note: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.xs,
      paddingTop: above,
      marginTop: -above,
      paddingBottom: below,
      marginBottom: -below,
      paddingLeft: t.space.md,
    },
    pressed: { opacity: t.layout.scrimOpacity },
  });
};
