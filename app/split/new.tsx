import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { InlineMessage } from '../../src/components/InlineMessage';
import { LoadStatus } from '../../src/components/LoadStatus';
import { NumberStepper } from '../../src/components/NumberStepper';
import { Screen } from '../../src/components/Screen';
import { TextField } from '../../src/components/TextField';
import { createSplit } from '../../src/db';
import { useDatabase } from '../../src/db/useDatabase';
import { stackFallback } from '../../src/navigation/routes';
import { MAX_DAYS } from '../../src/splits/plan';
import { useSave } from '../../src/workout/useSave';

const START_DAYS = 3;

/** Names a new split and its days. Its exercises are added on the next screen. */
export default function NewSplitScreen() {
  const database = useDatabase();
  const [name, setName] = useState('');
  const [count, setCount] = useState(START_DAYS);
  /** Kept past `count`, so fewer days and then more brings the names back. */
  const [days, setDays] = useState<string[]>(() => Array<string>(MAX_DAYS).fill(''));
  const [asked, setAsked] = useState(false);
  const [typing, setTyping] = useState(true);
  const { save, error } = useSave();
  const unnamed = name.trim() === '';
  const changeCount = useCallback((n: number | null) => {
    if (n !== null) setCount(n);
  }, []);

  return (
    <Screen
      title="Make your own"
      bottomInset
      leading={<BackButton fallback={stackFallback('split')} />}
    >
      {database.status !== 'ready' ? (
        <LoadStatus state={database} />
      ) : (
        <>
          <TextField
            label="Split name"
            placeholder="Such as Full body"
            value={name}
            maxLength={60}
            onChangeText={setName}
            error={asked && unnamed ? 'Enter a name for your split.' : undefined}
          />
          <NumberStepper
            label="Days"
            value={count}
            onChange={changeCount}
            onTyping={setTyping}
            step={1}
            min={1}
            max={MAX_DAYS}
            unit={count === 1 ? 'day' : 'days'}
            integer
          />
          {days.slice(0, count).map((day, i) => (
            <TextField
              key={i}
              label={`Day ${i + 1}`}
              placeholder="Name it, such as Push"
              value={day}
              maxLength={60}
              onChangeText={(text) => setDays((all) => all.map((d, k) => (k === i ? text : d)))}
            />
          ))}
          {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
          <Button
            label="Next: add exercises"
            onPress={() => {
              setAsked(true);
              if (unnamed || !typing) return;
              void save(async () => {
                const { split } = await createSplit(database.db, {
                  name,
                  days: days.slice(0, count),
                });
                // Replaces this form, so Back doesn't make a second split.
                router.replace({ pathname: '/split/[id]', params: { id: split.id } });
              });
            }}
          />
        </>
      )}
    </Screen>
  );
}
