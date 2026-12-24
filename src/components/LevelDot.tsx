import { StyleSheet, View } from 'react-native';

import type { MuscleLevel } from '../library/labels';
import { useTheme } from '../theme';

/** The color of a muscle level on the body map. Always put the level's name next to it. */
export function LevelDot({ level }: { level: MuscleLevel }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.dot,
        {
          width: t.layout.levelDot,
          height: t.layout.levelDot,
          borderRadius: t.radius.pill,
          borderWidth: t.layout.hairline,
          // Keeps the color readable on a selected, pale segment.
          borderColor: t.colors.onPrimary,
          backgroundColor: t.colors.muscleLevel[level],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({ dot: { flexShrink: 0 } });
