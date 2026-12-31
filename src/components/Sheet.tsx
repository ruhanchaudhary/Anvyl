import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { BackCloses } from './BackCloses';

export type SheetProps = {
  /** What a screen reader calls it. */
  label: string;
  children: ReactNode;
  /** A tap beside the sheet, or Android's back button. */
  onClose: () => void;
  /** Something was changed, so a stray tap beside the sheet must not lose it. */
  dirty?: boolean;
};

/** A panel that rises from the bottom, over what it is about. It stays above the keyboard. */
export function Sheet({ label, children, onClose, dirty = false }: SheetProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(0);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (height === 0) return;
    const duration = reduceMotion ? 0 : t.motion.durationBase;
    shown.set(withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [height, reduceMotion, shown, t]);
  const scrim = useAnimatedStyle(() => ({ opacity: shown.get() * t.layout.scrimOpacity }));
  const rise = useAnimatedStyle(() => ({
    opacity: height === 0 ? 0 : 1,
    transform: [{ translateY: interpolate(shown.get(), [0, 1], [height, 0]) }],
  }));
  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      exiting={FadeOut.duration(t.motion.durationFast)}
      accessibilityViewIsModal
      role="dialog"
      aria-label={label}
    >
      <BackCloses onBack={onClose} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]} />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable
          style={styles.fill}
          onPress={dirty ? undefined : onClose}
          accessible={!dirty}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          style={[styles.panel, { maxHeight: window.height - insets.top - t.space.lg }, rise]}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        >
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + t.space.md }]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    scrim: { backgroundColor: t.colors.bg },
    panel: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.card,
      borderTopRightRadius: t.radius.card,
      borderWidth: t.layout.hairline,
      borderBottomWidth: 0,
      borderColor: t.colors.border,
    },
    content: { gap: t.space.md, padding: t.space.md, paddingTop: t.space.lg },
  });
