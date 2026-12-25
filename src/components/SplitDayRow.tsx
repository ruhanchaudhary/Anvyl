import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dayTitle } from '../splits/plan';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export type SplitDayRowProps = {
  index: number;
  name: string;
  detail: string;
  /** Opens its exercises. Left out for a rest day. */
  onPress?: () => void;
  /** Left out where it can't be done. The button then stays, dimmed, so the others don't move. */
  onUp?: () => void;
  onDown?: () => void;
  onRemove?: () => void;
};

/** One day of a split being made: tap it for its exercises, or use the buttons to move it. */
export function SplitDayRow({
  index,
  name,
  detail,
  onPress,
  onUp,
  onDown,
  onRemove,
}: SplitDayRowProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const title = dayTitle(index, name);
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onPress}
        disabled={onPress === undefined}
        accessibilityRole={onPress ? 'button' : 'text'}
        accessibilityLabel={`${title}, ${detail}`}
        accessibilityHint={onPress ? 'Opens its exercises' : undefined}
        style={({ pressed }) => [styles.text, pressed && styles.pressed]}
      >
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="label" tone="muted">
          {detail}
        </AppText>
      </Pressable>
      <IconButton icon="up" accessibilityLabel={`Move ${title} up`} onPress={onUp} />
      <IconButton icon="down" accessibilityLabel={`Move ${title} down`} onPress={onDown} />
      <IconButton icon="close" accessibilityLabel={`Remove ${title}`} onPress={onRemove} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: t.layout.buttonHeight,
      paddingLeft: t.space.md,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
    },
    text: {
      flex: 1,
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      paddingVertical: t.space.xs,
      borderRadius: t.radius.sm,
    },
    pressed: { backgroundColor: t.colors.surfacePressed },
  });
