import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';

/** Frame timing over the last half second. `fps` is 0 while the loop is paused. */
export type FrameStats = { fps: number; slowest: number };

/** True while this screen is in front and the app is open. */
export function useScreenActive(): boolean {
  const focused = useIsFocused();
  const [open, setOpen] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setOpen(state === 'active'));
    return () => sub.remove();
  }, []);
  return focused && open;
}

/**
 * Runs `step` on the animation thread once per frame while `active`. `seconds` is the time since
 * the last frame, capped so nothing jumps after a pause. `step` must be a memoized worklet.
 */
export function useFrameLoop(
  active: boolean,
  step: (seconds: number) => void,
): SharedValue<FrameStats> {
  const stats = useSharedValue<FrameStats>({ fps: 0, slowest: 0 });
  const window = useSharedValue({ time: 0, frames: 0, slowest: 0 });
  const loop = useFrameCallback(
    useCallback(
      ({ timeSincePreviousFrame }) => {
        'worklet';
        // Empty on the first frame after starting or resuming.
        if (timeSincePreviousFrame === null) return;
        step(Math.min(timeSincePreviousFrame, 50) / 1000);
        const w = window.get();
        const time = w.time + timeSincePreviousFrame;
        const frames = w.frames + 1;
        const slowest = Math.max(w.slowest, timeSincePreviousFrame);
        if (time < 500) {
          window.set({ time, frames, slowest });
        } else {
          stats.set({ fps: (frames * 1000) / time, slowest });
          window.set({ time: 0, frames: 0, slowest: 0 });
        }
      },
      [step, stats, window],
    ),
    false,
  );
  useEffect(() => {
    loop.setActive(active);
    if (!active) stats.set({ fps: 0, slowest: 0 });
    return () => loop.setActive(false);
  }, [active, loop, stats, step]);
  return stats;
}
