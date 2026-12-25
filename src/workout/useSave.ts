import { useCallback, useRef, useState } from 'react';

import { errorText } from '../db/errors';

/**
 * Runs one save at a time, so a double tap can't do anything twice: a second one started before the
 * first ends is ignored. `work` starts at once, and `error` says if the last one failed.
 */
export function useSave() {
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const save = useCallback(async (work: () => Promise<unknown>) => {
    if (saving.current) return;
    saving.current = true;
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(`That wasn't saved. ${errorText(e)}`);
    } finally {
      saving.current = false;
    }
  }, []);
  /** For text saved as it is typed: never ignored, and saved in order, so the last one stays. */
  const queue = useCallback(async (work: () => Promise<unknown>) => {
    try {
      await work();
      setError(null);
    } catch (e) {
      setError(`That wasn't saved. ${errorText(e)}`);
    }
  }, []);
  return { save, queue, error };
}
