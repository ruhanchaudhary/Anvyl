import { useState } from 'react';

import { createSampleYear, removeSampleYear } from '../db';
import { useDatabase } from '../db/useDatabase';
import { countText } from '../workout/logging';
import { useSave } from '../workout/useSave';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { InlineMessage } from './InlineMessage';

/** Development only: fills Profile > Sessions with a year of workouts, and empties it again. */
export function SampleYearTools() {
  const database = useDatabase();
  const { save, error } = useSave();
  const [note, setNote] = useState<string | null>(null);
  if (database.status !== 'ready') return null;
  const { db } = database;
  const act = (work: () => Promise<string>) => void save(async () => setNote(await work()));
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Development only
      </AppText>
      <AppText variant="caption" tone="muted">
        A year of made-up workouts, to try out Profile. Your own are never changed.
      </AppText>
      <Button
        label="Create a sample year"
        variant="secondary"
        onPress={() =>
          act(async () => `Created ${countText(await createSampleYear(db), 'sample workout')}.`)
        }
      />
      <Button
        label="Remove the sample year"
        variant="secondary"
        onPress={() =>
          act(async () => `Removed ${countText(await removeSampleYear(db), 'sample workout')}.`)
        }
      />
      {note === null ? null : <AppText accessibilityLiveRegion="polite">{note}</AppText>}
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </Card>
  );
}
