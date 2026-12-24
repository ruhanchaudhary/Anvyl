import { useState } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '../../components/AppText';
import type { FrameStats } from '../useFrameLoop';

/** Frames per second on the animation thread, twice a second. It re-renders only itself. */
export function FrameReadout({ stats }: { stats: SharedValue<FrameStats> | null }) {
  return stats ? <Readout stats={stats} /> : <AppText variant="label"> </AppText>;
}

function Readout({ stats }: { stats: SharedValue<FrameStats> }) {
  const [text, setText] = useState('Measuring…');
  useAnimatedReaction(
    () => {
      const { fps, slowest } = stats.get();
      return fps === 0
        ? 'Measuring…'
        : `${Math.round(fps)} fps · slowest frame ${Math.round(slowest)} ms`;
    },
    (next, before) => {
      if (next !== before) scheduleOnRN(setText, next);
    },
  );
  return (
    <AppText variant="label" tone="muted" accessibilityLabel={`Frame rate: ${text}`}>
      {text}
    </AppText>
  );
}
