import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Chip } from './Chip';

/** Long enough to notice a slip between sets. */
const SHOWN_MS = 8000;

export type UndoBarProps = { text: string; onUndo: () => void; onExpire: () => void };

/** Says what was deleted, with a way back, for a few seconds. Give each deletion its own `key`. */
export function UndoBar({ text, onUndo, onExpire }: UndoBarProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const timer = setTimeout(onExpire, SHOWN_MS);
    return () => clearTimeout(timer);
    // Counts from when it appeared, whatever renders in between.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View pointerEvents="box-none" style={[styles.place, { bottom: insets.bottom + t.space.md }]}>
      <View style={styles.bar} accessibilityLiveRegion="polite">
        <AppText style={styles.text}>{text}</AppText>
        <Chip label="Undo" onPress={onUndo} />
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    place: { position: 'absolute', left: t.space.md, right: t.space.md, alignItems: 'center' },
    bar: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingLeft: t.space.md,
      paddingRight: t.space.sm,
      paddingVertical: t.space.sm,
      borderRadius: t.radius.card,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      backgroundColor: t.colors.surfaceRaised,
    },
    text: { flex: 1 },
  });
