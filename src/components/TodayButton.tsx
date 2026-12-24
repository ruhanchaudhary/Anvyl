import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { heavyHaptic } from './haptics';
import { AnvylLogo } from './logo/AnvylLogo';

export type TodayButtonState = 'start' | 'resume';

export type TodayButtonProps = {
  state: TodayButtonState;
  /** `place` is where the mark is in the window right now, or null if it can't be measured. */
  onPress: (place: MarkPlace | null) => void;
  ref?: Ref<TodayButtonHandle>;
  /** Drawn instead of the plain mark, centered on the same spot. It may be larger. */
  children?: ReactNode;
};

export type TodayButtonHandle = {
  /** Gives the mark's place at rest, however far it is pressed in right now. */
  measure: (use: (place: MarkPlace) => void) => void;
};

export type MarkPlace = { centerX: number; centerY: number; size: number };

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
export function TodayButton({ state, onPress, children, ref }: TodayButtonProps) {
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

  const mark = useRef<ComponentRef<typeof View>>(null);
  const press = () => {
    if (mark.current === null) return onPress(null);
    mark.current.measureInWindow((x, y, width, height) =>
      onPress(width > 0 ? { centerX: x + width / 2, centerY: y + height / 2, size: width } : null),
    );
  };

  useImperativeHandle(
    ref,
    () => ({
      measure: (use) =>
        mark.current?.measureInWindow((x, y, width, height) => {
          if (width > 0) {
            use({ centerX: x + width / 2, centerY: y + height / 2, size: t.layout.logoHero });
          }
        }),
    }),
    [t],
  );

  const label = LABELS[state];
  return (
    <Pressable
      onPress={press}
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
              <View ref={mark} collapsable={false} style={styles.mark}>
                {children ?? (
                  <AnvylLogo
                    size={t.layout.logoHero}
                    color={pressed ? t.colors.primaryPressed : t.colors.text}
                  />
                )}
              </View>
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
    mark: {
      width: t.layout.logoHero,
      height: t.layout.logoHero,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringOn: { borderColor: t.colors.primary },
  });
