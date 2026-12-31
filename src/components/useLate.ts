import { useEffect, useState } from 'react';

/** Loading that is over sooner than this shows nothing, so the screen doesn't flicker. */
const LATE_MS = 200;

/** True once `waiting` has been true for a moment. */
export function useLate(waiting: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLate(true), LATE_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [waiting]);
  return waiting && late;
}
