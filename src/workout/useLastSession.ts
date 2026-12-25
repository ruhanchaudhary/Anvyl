import { useEffect, useState } from 'react';

import { getLastSession, type LastSession } from '../db';
import { useDatabase } from '../db/useDatabase';

/** The last finished session of an exercise: null if there is none, undefined while reading. */
export function useLastSession(exerciseId: string | null): LastSession | null | undefined {
  const database = useDatabase();
  const db = database.status === 'ready' ? database.db : null;
  const [found, setFound] = useState<{ exerciseId: string; last: LastSession | null } | null>(null);
  useEffect(() => {
    if (db === null || exerciseId === null) return;
    let current = true;
    getLastSession(db, exerciseId).then(
      (last) => {
        if (current) setFound({ exerciseId, last });
      },
      // Not worth an error over the logging: the line just stays empty.
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [db, exerciseId]);
  return found !== null && found.exerciseId === exerciseId ? found.last : undefined;
}
