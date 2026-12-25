import { useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Exercise } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

/**
 * The exercises picked so far, in one row that scrolls sideways. It keeps its height when empty, so
 * the list under it never jumps. Tapping one takes it out.
 */
export function PickedStrip({
  exercises,
  onRemove,
}: {
  exercises: readonly Exercise[];
  onRemove: (exerciseId: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const width = useRef(0);
  return (
    <View style={styles.strip} role="group" accessibilityLabel="Picked exercises">
      {exercises.length === 0 ? (
        <AppText variant="label" tone="muted">
          Nothing picked yet. Tap exercises to add them.
        </AppText>
      ) : (
        <ScrollView
          ref={scroller}
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          // New ones go at the end, so show the end when it grows.
          onContentSizeChange={(next) => {
            if (next > width.current) scroller.current?.scrollToEnd({ animated: false });
            width.current = next;
          }}
        >
          {exercises.map((e) => (
            <Pressable
              key={e.id}
              onPress={() => onRemove(e.id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${e.name}`}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            >
              <AppText variant="label">{`${e.name}  ×`}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    strip: {
      minHeight: t.layout.minTouchTarget,
      marginTop: t.space.sm,
      justifyContent: 'center',
    },
    row: { gap: t.space.sm },
    chip: {
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceRaised,
    },
    pressed: { backgroundColor: t.colors.surfacePressed },
  });
