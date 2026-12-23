import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { heavyHaptic } from './haptics';
import { AnvylLogo } from './logo/AnvylLogo';

export type TodayButtonState = 'start' | 'resume';

export type TodayButtonProps = {
  state: TodayButtonState;
  onPress: () => void;
};

const LABELS: Record<TodayButtonState, string> = {
  start: 'Start workout',
  resume: 'Resume workout',
};

/**
 * The Today screen's only control: the large Anvyl mark with a small label under it.
 * Pressing sinks it fast and springs it back, with a firm haptic on phones. The action
 * fires on release as usual and never waits for the animation. With reduce motion on, only
 * the tone changes. "Resume" adds a ring around the mark and changes the label, so the
 * state is never shown by color alone.
 */
export function TodayButton({ state, onPress }: TodayButtonProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const reduceMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const native = Platform.OS !== 'web';

  useEffect(() => {
    if (reduceMotion) scale.setValue(1);
  }, [reduceMotion, scale]);

  const pressIn = () => {
    heavyHaptic();
    if (reduceMotion) return;
    Animated.timing(scale, {
      toValue: t.motion.heavyPressedScale,
      duration: t.motion.durationFast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
  };
  const pressOut = () => {
    if (reduceMotion) return;
    Animated.spring(scale, {
      toValue: 1,
      speed: t.motion.springSpeed,
      bounciness: t.motion.springBounciness,
      useNativeDriver: native,
    }).start();
  };

  const label = LABELS[state];
  return (
    <Pressable
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.pressable}
    >
      {({ pressed }) => (
        <>
          <Animated.View style={{ transform: [{ scale }] }}>
            <View style={[styles.ring, state === 'resume' && styles.ringOn]}>
              <AnvylLogo
                size={t.layout.logoHero}
                color={pressed ? t.colors.primaryPressed : t.colors.text}
              />
            </View>
          </Animated.View>
          <AppText variant="labelStrong" tone="muted">
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    pressable: { alignItems: 'center', gap: t.space.md, padding: t.space.md },
    ring: {
      padding: t.space.lg,
      borderRadius: t.radius.pill,
      borderWidth: t.layout.indicator,
      borderColor: 'transparent',
    },
    ringOn: { borderColor: t.colors.primary },
  });
