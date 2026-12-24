import { useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SegmentedControl } from '../../components/SegmentedControl';
import type { MuscleKey } from '../../db/types';
import type { MuscleLevels } from '../../library/labels';
import { useTheme } from '../../theme';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useScreenActive } from '../useFrameLoop';
import type { BodySex } from './artwork';
import { bestSide } from './bestSide';
import { BodyMap } from './BodyMap';

export type LevelMapProps = {
  sex: BodySex;
  lite: boolean;
  levels: MuscleLevels;
  /** Leave out for a map that only shows the muscles. It still turns. */
  onPick?: (muscle: MuscleKey) => void;
  height: number;
};

const SIDES = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
] as const;

/**
 * An exercise's muscles on the body, with the Front / Back control. Import it only through
 * `SkiaPart`: on web, nothing may import Skia before Skia is ready.
 */
export default function LevelMap({ sex, lite, levels, onPick, height }: LevelMapProps) {
  const t = useTheme();
  // Chosen once, so picking muscles never turns the figure.
  const [side, setSide] = useState(() => bestSide(sex, levels));
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const active = useScreenActive();
  // A style here also replaces the gesture root's own, which would fill the parent's height.
  return (
    <GestureHandlerRootView style={{ gap: t.space.sm }}>
      <View style={{ height }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width === 0 ? null : (
          <BodyMap
            sex={sex}
            side={side}
            onSideChange={setSide}
            levels={levels}
            onSelect={onPick && ((muscle) => muscle !== null && onPick(muscle))}
            width={width}
            height={height}
            reduceMotion={reduceMotion}
            lite={lite}
            active={active}
          />
        )}
      </View>
      <SegmentedControl
        segments={SIDES}
        value={side}
        onChange={setSide}
        accessibilityLabel="Side of the body"
      />
    </GestureHandlerRootView>
  );
}
