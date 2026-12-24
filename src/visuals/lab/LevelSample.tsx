import { useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText } from '../../components/AppText';
import { useTheme } from '../../theme';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { BodySide } from '../body/artwork';
import { BodyMap, type MuscleLevels } from '../body/BodyMap';
import { useScreenActive } from '../useFrameLoop';

const SAMPLE: MuscleLevels = {
  chest: 'primary',
  abs: 1,
  triceps: 1,
  front_delts: 2,
  lats: 'primary',
  upper_back: 1,
  rear_delts: 2,
  quads: 'primary',
  glutes: 1,
  adductors: 2,
};

/** The three muscle level colors on the body, for the gallery. */
export default function LevelSample() {
  const t = useTheme();
  const [side, setSide] = useState<BodySide>('front');
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const active = useScreenActive();
  const height = t.layout.heroMin;
  return (
    <GestureHandlerRootView>
      <View style={{ height }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width === 0 ? null : (
          <BodyMap
            sex="male"
            side={side}
            onSideChange={setSide}
            levels={SAMPLE}
            selected={null}
            onSelect={() => {}}
            width={width}
            height={height}
            reduceMotion={reduceMotion}
            lite={false}
            active={active}
          />
        )}
      </View>
      <AppText variant="caption" tone="muted">
        Drag sideways to turn. Made-up muscles, to show every color on both sides.
      </AppText>
    </GestureHandlerRootView>
  );
}
