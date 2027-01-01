import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { DisplayText } from '../science/progressionText';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type SuggestionWhyProps = {
  display: DisplayText;
  /** Puts the suggested numbers back. Left out while they are unchanged. */
  onUse?: () => void;
};

/** The target and why, in the place and at the height of last session's line (`LastSets`). */
export function SuggestionWhy({ display, onUse }: SuggestionWhyProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.line}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.fill}
        contentContainerStyle={styles.content}
      >
        <AppText variant="label" accessibilityLiveRegion="polite" style={styles.text}>
          {`${display.target} · ${display.why}`}
        </AppText>
      </ScrollView>
      {onUse ? (
        <Pressable
          onPress={onUse}
          accessibilityRole="button"
          accessibilityLabel={`Use ${display.target}`}
          style={({ pressed }) => [styles.use, pressed && styles.pressed]}
        >
          <AppText variant="labelStrong" numberOfLines={1} style={styles.useText}>
            {`Use ${display.target}`}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) => {
  // The line is lower than a touch target. The note's own touch area starts just under it, so this one
  // reaches up, over the exercise's name.
  const below = t.layout.hairline;
  const above = t.layout.minTouchTarget - t.type.label.lineHeight - below;
  return StyleSheet.create({
    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: t.layout.lastSets,
      zIndex: 1,
    },
    fill: { flex: 1 },
    content: { alignItems: 'center' },
    // The same outline as last session's sets have, so large text makes both lines equally high.
    text: { borderWidth: t.layout.hairline, borderColor: 'transparent' },
    use: {
      maxWidth: '55%',
      paddingTop: above,
      marginTop: -above,
      paddingBottom: below,
      marginBottom: -below,
    },
    useText: { textDecorationLine: 'underline' },
    pressed: { opacity: t.layout.scrimOpacity },
  });
};
