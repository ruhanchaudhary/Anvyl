import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { InlineMessage } from '../../src/components/InlineMessage';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import { errorText, setExerciseArchived, type Exercise } from '../../src/db';
import {
  EQUIPMENT_NAMES,
  LEVEL_NAMES,
  MOVEMENT_NAMES,
  MUSCLE_NAMES,
  muscleList,
  primaryMuscles,
  weightEntryText,
} from '../../src/library/labels';
import { useExercises } from '../../src/library/useExercises';
import { LIBRARY_FALLBACK } from '../../src/navigation/routes';
import { useTheme, type Theme } from '../../src/theme';

/** One exercise: its muscles, equipment and how to enter weight. */
export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useExercises();
  const exercise = state.status === 'ready' ? state.exercises.find((e) => e.id === id) : undefined;
  return (
    <Screen
      title={exercise?.name ?? 'Exercise'}
      eyebrow={exercise?.isCustom ? 'Custom exercise' : undefined}
      bottomInset
      leading={<BackButton fallback={LIBRARY_FALLBACK} />}
    >
      {state.status !== 'ready' ? (
        <LoadStatus state={state} />
      ) : exercise === undefined ? (
        <AppText tone="muted">{"This exercise isn't on this device."}</AppText>
      ) : (
        <Details
          exercise={exercise}
          onSetHidden={async (hidden) => {
            await setExerciseArchived(state.db, exercise.id, hidden);
            await state.reload();
          }}
        />
      )}
    </Screen>
  );
}

function Details({
  exercise,
  onSetHidden,
}: {
  exercise: Exercise;
  onSetHidden: (hidden: boolean) => Promise<void>;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primary = primaryMuscles(exercise);
  const secondary = exercise.muscles.flatMap((m) => (m.role === 'secondary' ? [m] : []));

  const toggleHidden = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSetHidden(!exercise.isArchived);
    } catch (e) {
      setError(errorText(e));
    }
    setSaving(false);
  };

  return (
    <>
      {exercise.nicknames.length > 0 ? (
        <AppText tone="muted">Also called {exercise.nicknames.join(', ')}</AppText>
      ) : null}

      <Card>
        <Section label="Primary muscles">
          <AppText variant="bodyStrong">
            {primary.length > 0 ? muscleList(primary) : 'None set'}
          </AppText>
        </Section>
        <Section label="Secondary muscles">
          {secondary.length === 0 ? <AppText>None</AppText> : null}
          {secondary.map((m) => (
            <View key={m.muscle} style={styles.muscleRow}>
              <AppText>{MUSCLE_NAMES[m.muscle]}</AppText>
              <AppText variant="label" tone="muted">
                {LEVEL_NAMES[m.level]}
              </AppText>
            </View>
          ))}
        </Section>
      </Card>

      <Card>
        <Section label="Equipment">
          <AppText>{EQUIPMENT_NAMES[exercise.equipment]}</AppText>
        </Section>
        <Section label="Movement">
          <AppText>{MOVEMENT_NAMES[exercise.movement]}</AppText>
        </Section>
        <Section label="Entering weight">
          <AppText>{weightEntryText(exercise)}</AppText>
        </Section>
        {exercise.loadIncrement !== null ? (
          <Section label="Usual weight jump">
            <AppText>
              {`${exercise.loadIncrement} ${exercise.loadIncrementUnit ?? ''}${exercise.weightEntry === 'per_hand' ? ' per hand' : ''}`}
            </AppText>
          </Section>
        ) : null}
      </Card>

      <Card>
        <Section label="History">
          <AppText tone="muted">
            {'Not available yet. Sets you log for this exercise will show here.'}
          </AppText>
        </Section>
      </Card>

      {exercise.isCustom ? (
        <Button
          label="Edit"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/library/edit/[id]', params: { id: exercise.id } })
          }
        />
      ) : null}
      <View style={styles.hide}>
        <Button
          label={exercise.isArchived ? 'Show in lists again' : 'Hide from lists'}
          variant="secondary"
          loading={saving}
          onPress={() => void toggleHidden()}
        />
        <AppText variant="caption" tone="muted">
          {exercise.isArchived
            ? 'This exercise is hidden. Past workouts still show it.'
            : 'Hiding keeps past workouts as they are. You can undo it any time.'}
        </AppText>
        {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
      </View>
    </>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.section}>
      <AppText variant="label" tone="muted" accessibilityRole="header">
        {label}
      </AppText>
      {children}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: t.space.xs },
    muscleRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      columnGap: t.space.md,
    },
    hide: { gap: t.space.sm },
  });
