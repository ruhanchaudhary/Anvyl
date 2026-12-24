import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MuscleKey } from '../db/types';
import { useSettings } from '../db/useSettings';
import type { MuscleLevels } from '../library/labels';
import { SkiaPart } from '../visuals/SkiaPart';
import { AppText } from './AppText';

export type MuscleMapProps = {
  levels: MuscleLevels;
  /** Leave out for a map that only shows the muscles. */
  onPick?: (muscle: MuscleKey) => void;
  height: number;
  /** Shown instead if the map can't be drawn here. */
  fallback: ReactNode;
};

/** The body map with an exercise's muscles in their level colors, as set up in Settings. */
export function MuscleMap({ levels, onPick, height, fallback }: MuscleMapProps) {
  const state = useSettings();
  const loading = (
    <View style={[styles.loading, { height }]}>
      <AppText tone="muted">Loading the body map…</AppText>
    </View>
  );
  if (state.status === 'loading') return loading;
  // If the settings can't be read, the map still works with the defaults.
  const { bodyShown, liteMode } =
    state.status === 'ready' ? state.settings : { bodyShown: 'male' as const, liteMode: false };
  return (
    <SkiaPart
      load={() => import('../visuals/body/LevelMap')}
      props={{ sex: bodyShown, lite: liteMode, levels, onPick, height }}
      loading={loading}
      failed={() => fallback}
    />
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center' },
});
