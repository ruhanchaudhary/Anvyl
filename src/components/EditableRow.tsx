import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { Chip } from './Chip';
import { IconButton } from './IconButton';

export type EditableRowProps = {
  title: string;
  detail: string;
  /** Opens the item. Left out if there is nothing to open. */
  onPress?: () => void;
  /** Left out for the first or last one. */
  onUp?: () => void;
  onDown?: () => void;
  /** Left out if it can't be removed. */
  onRemove?: () => void;
};

/** One item of a list the user can put in order, with its options behind "...". */
export function EditableRow({ title, detail, onPress, onUp, onDown, onRemove }: EditableRowProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [open, setOpen] = useState(false);
  const text = (
    <>
      <AppText variant="bodyStrong">{title}</AppText>
      <AppText variant="label" tone="muted">
        {detail}
      </AppText>
    </>
  );
  return (
    <Card>
      <View style={styles.row}>
        {onPress ? (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${detail}`}
            accessibilityHint="Opens it to edit"
            style={({ pressed }) => [styles.text, pressed && styles.pressed]}
          >
            {text}
          </Pressable>
        ) : (
          <View style={styles.text}>{text}</View>
        )}
        <IconButton
          icon="more"
          accessibilityLabel={`Options for ${title}`}
          onPress={() => setOpen((on) => !on)}
        />
      </View>
      {open ? (
        <View style={styles.chips}>
          <Chip label="Move up" disabled={onUp === undefined} onPress={() => onUp?.()} />
          <Chip label="Move down" disabled={onDown === undefined} onPress={() => onDown?.()} />
          <Chip
            label="Remove"
            accessibilityLabel={`Remove ${title}`}
            disabled={onRemove === undefined}
            onPress={() => onRemove?.()}
          />
        </View>
      ) : null}
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    text: {
      flex: 1,
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      gap: t.space.xs,
      borderRadius: t.radius.sm,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    pressed: { backgroundColor: t.colors.surfacePressed },
  });
