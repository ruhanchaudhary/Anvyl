import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// The last known answer, so a screen that opens later is right from its first frame.
let known = false;

/** True when the system "reduce motion" setting is on. Works on iOS, Android and web. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(known);
  useEffect(() => {
    let active = true;
    const update = (value: boolean) => {
      known = value;
      if (active) setReduced(value);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduced;
}
