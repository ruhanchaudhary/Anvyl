import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MuscleKey } from '../db/types';
import {
  groupByLevel,
  LEVEL_NAMES,
  MUSCLE_LEVEL_NAMES,
  type MuscleLevel,
  type MuscleLevels,
} from '../library/labels';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { LevelDot } from './LevelDot';

export type MuscleGroupsProps = {
  levels: MuscleLevels;
  children: (muscles: readonly MuscleKey[], level: MuscleLevel) => ReactNode;
};

/** An exercise's muscles in words, grouped under each level's name and color. */
export function MuscleGroups({ levels, children }: MuscleGroupsProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return groupByLevel(levels).map(({ level, muscles }) => (
    <View key={level} style={styles.group} role="group" accessibilityLabel={nameOf(level)}>
      <View style={styles.name}>
        <LevelDot level={level} />
        <AppText variant="label" tone="muted" style={styles.flex}>
          {nameOf(level)}
        </AppText>
      </View>
      {children(muscles, level)}
    </View>
  ));
}

const nameOf = (level: MuscleLevel) =>
  level === 'primary'
    ? MUSCLE_LEVEL_NAMES.primary
    : `${MUSCLE_LEVEL_NAMES[level]}: ${LEVEL_NAMES[level].toLowerCase()}`;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    group: { gap: t.space.xs },
    name: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    flex: { flex: 1 },
  });
