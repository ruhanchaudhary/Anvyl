import { router, useFocusEffect } from 'expo-router';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import {
  BackHandler,
  PixelRatio,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { stackFallback } from '../navigation/routes';
import { heatLevel } from '../science/workoutHeat';
import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { ANVIL_MARK_SHARE } from '../visuals/presets';
import { getSession, updateSession } from '../workout/session';
import { anvilHeight } from '../workout/stage';
import { Anvil, type Flare } from './Anvil';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { useKeyboardOpen } from './useKeyboardOpen';

export type WorkoutStageHandle = { close: () => void };

export type WorkoutStageProps = {
  heat: number;
  flare: Flare | null;
  calm: boolean;
  /** Any touch, anywhere on the screen. */
  onTouch: () => void;
  /** Called as the screen starts to close. */
  onClose?: () => void;
  children: ReactNode;
  ref?: Ref<WorkoutStageHandle>;
};

/** The canvas is taller than its place, because its top and bottom quarters hold only light. */
const CANVAS_OVERLAP = 1.25;
/** The anvil's center within its place: a little low, so the mist above it isn't cut off. */
const CENTER = 0.55;

/**
 * The workout's frame: the anvil at the top with its heat in words, and the logging below. Opened
 * from Today, the anvil lifts from its place there while the logging rises; closing reverses it.
 * Everything can be touched from the first frame, and all the movement runs off the JavaScript
 * thread.
 */
export function WorkoutStage({
  heat,
  flare,
  calm,
  onTouch,
  onClose,
  children,
  ref,
}: WorkoutStageProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const reduceMotion = useReducedMotion();
  const root = useRef<ComponentRef<typeof View>>(null);
  const started = useRef(false);

  const [origin] = useState(() => getSession().origin);
  const lifts = origin !== null && !reduceMotion;
  /** 0 with the anvil on Today, 1 with the workout open. */
  const progress = useSharedValue(lifts ? 0 : 1);
  /** Where this screen starts in the window, which is what `origin` is measured from. */
  const offset = useSharedValue({ x: 0, y: 0 });
  /** The anvil starts at its pressed size but goes back to its full one. */
  const homeSize = useSharedValue(origin?.pressedSize ?? 0);

  const height = anvilHeight({
    windowHeight: window.height,
    insets: insets.top + insets.bottom,
    fontScale: PixelRatio.getFontScale(),
    keyboardOpen,
  });
  const shownHeight = useSharedValue(height);
  useEffect(() => {
    shownHeight.set(withTiming(height, { duration: t.motion.durationBase }));
  }, [height, shownHeight, t]);

  // Whichever way this screen goes away, Today gets its anvil back.
  useEffect(() => () => updateSession({ lifted: false, origin: null }), []);

  const open = () => {
    if (started.current) return;
    started.current = true;
    root.current?.measureInWindow((x, y) => {
      offset.set({ x, y });
      // One frame for this anvil to be drawn over Today's before that one hides.
      requestAnimationFrame(() => {
        updateSession({ lifted: true });
        const [x1, y1, x2, y2] = t.motion.liftCurve;
        if (lifts) {
          progress.set(
            withTiming(1, {
              duration: t.motion.durationLift,
              easing: Easing.bezier(x1, y1, x2, y2),
            }),
          );
        }
      });
    });
  };

  const leave = useCallback(() => {
    updateSession({ lifted: false });
    if (router.canGoBack()) router.back();
    else router.replace(stackFallback('workout'));
  }, []);

  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    onClose?.();
    if (!lifts) return leave();
    homeSize.set(origin.size);
    progress.set(
      withTiming(
        0,
        { duration: t.motion.durationSettle, easing: Easing.inOut(Easing.cubic) },
        () => {
          'worklet';
          scheduleOnRN(leave);
        },
      ),
    );
  }, [homeSize, leave, lifts, onClose, origin, progress, t]);
  useImperativeHandle(ref, () => ({ close }), [close]);

  // Android's back button closes the same way as the close button.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const canvas = t.layout.anvilMax * CANVAS_OVERLAP;
  const { width: windowWidth, height: windowHeight } = window;
  const top = insets.top;
  const anvilStyle = useAnimatedStyle((): ViewStyle => {
    const p = progress.get();
    const h = shownHeight.get();
    const endScale = (h * CANVAS_OVERLAP) / canvas;
    const endX = windowWidth / 2;
    const endY = top + h * CENTER;
    const from =
      origin === null
        ? { x: endX, y: endY, scale: endScale }
        : {
            x: origin.centerX - offset.get().x,
            y: origin.centerY - offset.get().y,
            scale: homeSize.get() / (canvas * ANVIL_MARK_SHARE),
          };
    return {
      transform: [
        { translateX: interpolate(p, [0, 1], [from.x, endX]) - canvas / 2 },
        { translateY: interpolate(p, [0, 1], [from.y, endY]) - canvas / 2 },
        { scale: interpolate(p, [0, 1], [from.scale, endScale]) },
      ],
    };
  });
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [0, 1], 'clamp'),
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.1, 0.7], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - progress.get()) * windowHeight * 0.5 }],
  }));
  const spaceStyle = useAnimatedStyle(() => ({ height: shownHeight.get() }));

  const level = heatLevel(heat).name;
  return (
    <View
      ref={root}
      collapsable={false}
      style={styles.root}
      onLayout={open}
      onStartShouldSetResponderCapture={() => {
        onTouch();
        return false;
      }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
      <Animated.View pointerEvents="none" style={[styles.anvil, anvilStyle]}>
        <Anvil size={canvas} heat={heat} flare={flare} calm={calm} />
      </Animated.View>
      <Animated.View
        style={[
          styles.content,
          { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
          contentStyle,
        ]}
      >
        <Animated.View style={spaceStyle}>
          <View style={styles.close}>
            <IconButton icon="close" accessibilityLabel="Close workout" onPress={close} />
          </View>
        </Animated.View>
        <AppText
          variant="labelStrong"
          tone="muted"
          accessibilityLiveRegion="polite"
          style={styles.level}
        >
          {`Heat: ${level}`}
        </AppText>
        {children}
      </Animated.View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, overflow: 'hidden' },
    backdrop: { backgroundColor: t.colors.bg },
    anvil: { position: 'absolute', top: 0, left: 0 },
    content: { flex: 1 },
    close: { position: 'absolute', top: t.space.xs, left: t.space.sm },
    level: { textAlign: 'center' },
  });
