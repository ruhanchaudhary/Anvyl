import { useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { useTheme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';

/**
 * A quick shrink while a control is held. The press handler runs straight away; the
 * animation only decorates it. With reduce motion on, there is no scaling at all.
 */
export function usePressScale() {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) scale.setValue(1);
  }, [reduceMotion, scale]);

  const animateTo = (toValue: number) => {
    if (reduceMotion) return;
    Animated.timing(scale, {
      toValue,
      duration: t.motion.durationFast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  return {
    scaleStyle: { transform: [{ scale }] },
    pressIn: () => animateTo(t.motion.pressedScale),
    pressOut: () => animateTo(1),
  };
}
