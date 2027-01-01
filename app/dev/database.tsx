import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { InlineMessage } from '../../src/components/InlineMessage';
import { Screen } from '../../src/components/Screen';
import {
  createSampleWorkout,
  deleteSampleWorkout,
  errorText,
  getAppliedMigrations,
  getSampleWorkout,
  getSuggestionResults,
  type AppliedMigration,
  type Db,
  type SetRecord,
  type Targets,
  type WorkoutDetail,
} from '../../src/db';
import { DATABASE_NAME } from '../../src/db/database';
import { useDatabase } from '../../src/db/useDatabase';
import { suggestionTotals, type SuggestionTotals } from '../../src/science/suggestion';
import { useTheme, type Theme } from '../../src/theme';

/**
 * Development-only database check: create a sample workout, see it after a reload, and delete
 * only that sample. Open it at /dev/database. In a production build it redirects to the app.
 */
export default function DatabaseRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <DatabaseScreen />;
}

function DatabaseScreen() {
  const database = useDatabase();
  return (
    <Screen
      title="Database"
      eyebrow="Development only"
      bottomInset
      leading={<BackButton fallback="/dev/gallery" />}
    >
      {database.status === 'loading' ? (
        <Card>
          <AppText tone="muted">Opening the database…</AppText>
        </Card>
      ) : null}
      {database.status === 'error' ? (
        <>
          <InlineMessage tone="error">{database.message}</InlineMessage>
          <Button label="Try again" variant="secondary" onPress={database.retry} />
        </>
      ) : null}
      {database.status === 'ready' ? (
        <>
          <SuggestionCard db={database.db} />
          <SampleTools db={database.db} />
        </>
      ) : null}
    </Screen>
  );
}

/** How the coach's suggestions turned out. Only here, and only on this phone. */
function SuggestionCard({ db }: { db: Db }) {
  const [totals, setTotals] = useState<SuggestionTotals[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    getSuggestionResults(db).then(
      (results) => {
        if (active) setTotals(suggestionTotals(results));
      },
      (e: unknown) => {
        if (active) setError(errorText(e));
      },
    );
    return () => {
      active = false;
    };
  }, [db]);
  if (error !== null) return <InlineMessage tone="error">{error}</InlineMessage>;
  if (totals === null) return null;
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Suggestions
      </AppText>
      <AppText variant="caption" tone="muted">
        From finished workouts, without samples. Following one doesn&apos;t prove it was good. RIR
        is near within 1 of the target.
      </AppText>
      {totals.length === 0 ? <AppText tone="muted">None yet.</AppText> : null}
      {totals.map((t) => (
        <View key={`${t.rulesVersion} ${t.action}`}>
          <AppText variant="bodyStrong">{`${t.action} · rules ${t.rulesVersion}`}</AppText>
          <AppText>
            {`Followed ${t.followed} · heavier ${t.heavier} · lighter ${t.lighter} · not done ${t.notDone}`}
          </AppText>
          <AppText tone="muted">
            {`Of the followed: reps reached ${t.reachedReps} · RIR near ${t.rirNear}, off ${t.rirOff}, blank ${t.rirBlank}`}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

function SampleTools({ db }: { db: Db }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [sample, setSample] = useState<WorkoutDetail | null | undefined>(undefined);
  const [migrations, setMigrations] = useState<AppliedMigration[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getAppliedMigrations(db.driver), getSampleWorkout(db)]).then(
      ([applied, found]) => {
        if (!active) return;
        setMigrations(applied);
        setSample(found);
      },
      (e: unknown) => {
        if (active) setError(errorText(e));
      },
    );
    return () => {
      active = false;
    };
  }, [db, version]);

  async function act(work: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      setNote(await work());
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card>
        <AppText variant="label" tone="muted">
          Storage
        </AppText>
        <AppText>Saved on this device in {DATABASE_NAME}.</AppText>
        <AppText tone="muted">
          Updates applied:{' '}
          {migrations.length === 0
            ? 'none'
            : migrations.map((m) => `${m.id} (${m.name})`).join(', ')}
        </AppText>
      </Card>

      {error !== null ? <InlineMessage tone="error">{error}</InlineMessage> : null}

      {sample === undefined ? null : sample === null ? (
        <Card>
          <AppText tone="muted">No sample workout.</AppText>
          {note !== null ? <AppText tone="muted">{note}</AppText> : null}
          <Button
            label="Create sample workout"
            loading={busy}
            disabled={busy}
            onPress={() =>
              void act(async () => {
                await createSampleWorkout(db);
                return null;
              })
            }
          />
        </Card>
      ) : (
        <>
          <SampleCard sample={sample} styles={styles} />
          <AppText variant="caption" tone="muted">
            Reload the page or restart the app: the sample stays until you delete it.
          </AppText>
          <Button
            label="Delete sample"
            variant="secondary"
            loading={busy}
            disabled={busy}
            onPress={() =>
              void act(async () => {
                const n = await deleteSampleWorkout(db);
                return `Deleted ${plural(n.workouts, 'workout')} and ${plural(n.exercises, 'exercise')}. Nothing else was changed.`;
              })
            }
          />
        </>
      )}
    </>
  );
}

function SampleCard({ sample, styles }: { sample: WorkoutDetail; styles: Styles }) {
  const { workout } = sample;
  return (
    <Card>
      <AppText variant="label" tone="muted">
        Sample data
      </AppText>
      <AppText variant="heading">{workout.title}</AppText>
      <AppText tone="muted">
        {workout.localDate} · {clock(workout.startedAt)}
        {workout.endedAt !== null
          ? `–${clock(workout.endedAt)} · ${minutesBetween(workout.startedAt, workout.endedAt)} min`
          : ' · in progress'}{' '}
        · {workout.audience}
      </AppText>
      {sample.exercises.map((item) => (
        <View key={item.id} style={styles.exercise}>
          <AppText variant="bodyStrong">{item.exercise.name}</AppText>
          <AppText variant="caption" tone="muted">
            {targetText(item.targets)}
          </AppText>
          {item.sets.map((set, i) => (
            <AppText key={set.id} variant="body" style={styles.set}>
              {setText(set, i)}
            </AppText>
          ))}
        </View>
      ))}
    </Card>
  );
}

const TYPE_LABEL: Record<SetRecord['setType'], string> = {
  warmup: 'Warm-up',
  working: 'Working',
  drop: 'Drop',
};

function setText(set: SetRecord, index: number): string {
  const weight = set.weight === null ? 'no weight' : `${set.weight} ${set.weightUnit ?? ''}`;
  const rir = set.rir === null ? 'RIR blank' : set.rir === 5 ? 'RIR 5+' : `RIR ${set.rir}`;
  return `${index + 1}. ${TYPE_LABEL[set.setType]} · ${weight} × ${set.reps ?? '–'} · ${rir}`;
}

function targetText(t: Targets): string {
  if (t.sets === null && t.repMin === null && t.repMax === null && t.rir === null) {
    return 'No targets';
  }
  const reps =
    t.repMin === t.repMax ? `${t.repMin ?? '?'}` : `${t.repMin ?? '?'}–${t.repMax ?? '?'}`;
  return `Target ${t.sets ?? '?'} sets × ${reps} reps${t.rir === null ? '' : ` @ RIR ${t.rir}`}`;
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function minutesBetween(startIso: string, endIso: string): number {
  return Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

type Styles = ReturnType<typeof makeStyles>;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    exercise: { gap: t.space.xs, paddingTop: t.space.sm },
    set: { paddingVertical: t.space.xs / 2 },
  });
