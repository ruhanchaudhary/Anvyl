import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';

export type PagerHandle = {
  /** Turns one page, as a swipe would. */
  turn: (by: -1 | 1) => void;
};

export type PagerProps = {
  /** The page shown. Changing it from outside swaps the page at once, without a slide. */
  index: number;
  min: number;
  max: number;
  width: number;
  /** Called as soon as a swipe is let go, not when it has settled. */
  onTurn: (index: number) => void;
  render: (index: number) => ReactNode;
  ref?: Ref<PagerHandle>;
};

/** A swipe this fast, in points a second, turns the page however short it was. */
const FLICK = 400;

/**
 * Swipes sideways through numbered pages, with only the ones beside the shown page drawn. `slot` is
 * where the shown page lies on the strip. A swipe moves on by a slot, and a change from outside
 * keeps it, so neither ever has to move the strip back, which could flicker.
 */
export function Pager({ index, min, max, width, onTurn, render, ref }: PagerProps) {
  const t = useTheme();
  const reduceMotion = useReducedMotion();
  const [page, setPage] = useState({ index, slot: 0 });
  if (page.index !== index) setPage({ index, slot: page.slot });

  const slot = useSharedValue(0);
  const x = useSharedValue(0);
  const from = useSharedValue(0);
  useEffect(() => x.set(-slot.get() * width), [width, slot, x]);

  const latest = useRef({ index, onTurn });
  useEffect(() => {
    latest.current = { index, onTurn };
  });
  const turned = useCallback((by: number) => {
    const next = latest.current.index + by;
    latest.current.index = next;
    setPage((p) => ({ index: next, slot: p.slot + by }));
    latest.current.onTurn(next);
  }, []);

  const [first, last] = [index <= min, index >= max];
  const duration = t.motion.durationBase;
  const settle = (by: number) => {
    'worklet';
    slot.set(slot.get() + by);
    const to = -slot.get() * width;
    x.set(reduceMotion ? to : withTiming(to, { duration, easing: Easing.out(Easing.cubic) }));
  };
  useImperativeHandle(ref, () => ({
    turn: (by) => {
      if (by < 0 ? first : last) return;
      settle(by);
      turned(by);
    },
  }));

  const pan = usePanGesture({
    // Sideways only, so the list still scrolls from here.
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      from.set(x.get());
    },
    onUpdate: (e) => {
      'worklet';
      const moved = Math.min(width, Math.max(-width, e.translationX));
      // Past the first or last page it follows less, which says there is nothing there.
      const held = moved > 0 ? first : last;
      x.set(from.get() + (held ? moved * 0.2 : moved));
    },
    onDeactivate: (e) => {
      'worklet';
      const far = Math.abs(e.translationX) > width * 0.35;
      const quick = Math.abs(e.velocityX) > FLICK && e.velocityX * e.translationX > 0;
      const by = e.canceled || !(far || quick) ? 0 : e.translationX > 0 ? -1 : 1;
      const stays = by === 0 || (by < 0 ? first : last);
      settle(stays ? 0 : by);
      if (!stays) scheduleOnRN(turned, by);
    },
  });
  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const pages = [page.index - 1, page.index, page.index + 1].filter((i) => i >= min && i <= max);
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      {/* Stays put, so the whole page can always be touched however far the strip has moved. */}
      <View style={styles.fill} collapsable={false}>
        <Animated.View style={[styles.fill, strip]}>
          {pages.map((i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                top: 0,
                width,
                left: (i - page.index + page.slot) * width,
              }}
              aria-hidden={i !== page.index}
              importantForAccessibility={i === page.index ? 'auto' : 'no-hide-descendants'}
            >
              {render(i)}
            </View>
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
