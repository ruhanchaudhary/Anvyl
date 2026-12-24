import { useCallback, useEffect, useRef, useState } from 'react';

/** The anvil's animation calms after this long without a touch. */
export const CALM_AFTER_MS = 30_000;

/** `calm` turns true after 30 seconds without a `wake()`. */
export function useCalm(): { calm: boolean; wake: () => void } {
  const [calm, setCalm] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wait = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCalm(true), CALM_AFTER_MS);
  }, []);
  const wake = useCallback(() => {
    setCalm(false);
    wait();
  }, [wait]);
  useEffect(() => {
    wait();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [wait]);
  return { calm, wake };
}
