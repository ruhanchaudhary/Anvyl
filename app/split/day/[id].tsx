import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../../src/components/AppText';
import { BackButton } from '../../../src/components/BackButton';
import { BackCloses } from '../../../src/components/BackCloses';
import { Button } from '../../../src/components/Button';
import { EditableRow } from '../../../src/components/EditableRow';
import { ExerciseList } from '../../../src/components/ExerciseList';
import { IconButton } from '../../../src/components/IconButton';
import { InlineMessage } from '../../../src/components/InlineMessage';
import { LoadStatus } from '../../../src/components/LoadStatus';
import { NameField } from '../../../src/components/NameField';
import { Screen } from '../../../src/components/Screen';
import {
  addDayExercise,
  getSplit,
  removeRoutineExercise,
  reorderRoutineExercises,
  updateRoutine,
  type Db,
} from '../../../src/db';
import { useLoad } from '../../../src/db/useLoad';
import { EQUIPMENT_NAMES, muscleList, primaryMuscles } from '../../../src/library/labels';
import { useExercises } from '../../../src/library/useExercises';
import { stackFallback } from '../../../src/navigation/routes';
import { dayTitle } from '../../../src/splits/plan';
import { countText, moved } from '../../../src/workout/logging';
import { useSave } from '../../../src/workout/useSave';

/** Edits one day of a split: its name, and its exercises and their order. Saves right away. */
export default function EditDayScreen() {
  const { id, split: splitId } = useLocalSearchParams<{ id: string; split: string }>();
  const state = useLoad(useCallback((db: Db) => getSplit(db, splitId), [splitId]));
  const library = useExercises();
  const { save, error } = useSave();
  const names = useSave();
  const [picking, setPicking] = useState(false);

  const days = state.status === 'ready' ? (state.data?.days ?? []) : [];
  const index = days.findIndex((d) => d.id === id);
  const day = days[index];
  const chosen = useMemo(() => new Set(day?.exercises.map((e) => e.exerciseId)), [day]);
  const exercises = library.status === 'ready' ? library.exercises : [];

  const body = () => {
    if (state.status !== 'ready') return <LoadStatus state={state} />;
    if (library.status !== 'ready') return <LoadStatus state={library} />;
    if (day === undefined) return <AppText tone="muted">This day isn&apos;t here anymore.</AppText>;
    const { db, reload } = state;
    const change = (work: () => Promise<unknown>) =>
      void save(async () => {
        await work();
        await reload();
      });
    const ids = day.exercises.map((e) => e.id);
    return (
      <>
        <NameField
          label="Day name"
          initial={day.name}
          onSave={(name) => names.queue(() => updateRoutine(db, day.routineId, { name }))}
        />
        {day.exercises.length === 0 ? <AppText tone="muted">No exercises yet.</AppText> : null}
        {day.exercises.map((item, i) => {
          const exercise = exercises.find((e) => e.id === item.exerciseId);
          if (exercise === undefined) return null;
          const { sets, repMin, repMax } = item.targets;
          const order = (by: -1 | 1) => () =>
            change(() => reorderRoutineExercises(db, day.routineId, moved(ids, item.id, by)));
          return (
            <EditableRow
              key={item.id}
              title={exercise.name}
              detail={
                sets !== null && repMin !== null && repMax !== null
                  ? `${countText(sets, 'set')} of ${repMin}–${repMax} reps`
                  : `${EQUIPMENT_NAMES[exercise.equipment]} · ${muscleList(primaryMuscles(exercise))}`
              }
              onUp={i > 0 ? order(-1) : undefined}
              onDown={i < ids.length - 1 ? order(1) : undefined}
              onRemove={() => change(() => removeRoutineExercise(db, item.id))}
            />
          );
        })}
        <Button label="Add exercises" variant="secondary" onPress={() => setPicking(true)} />
        {error || names.error ? (
          <InlineMessage tone="error">{error ?? names.error ?? ''}</InlineMessage>
        ) : null}
        <Button
          label="Done"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/split/[id]', params: { id: splitId } });
          }}
        />
      </>
    );
  };

  return (
    <View style={styles.fill}>
      <Screen
        title={day === undefined ? 'Edit day' : dayTitle(index, day.name)}
        bottomInset
        leading={<BackButton fallback={stackFallback('split')} />}
      >
        {body()}
      </Screen>
      {picking && state.status === 'ready' && day !== undefined ? (
        <View style={StyleSheet.absoluteFill}>
          <BackCloses onBack={() => setPicking(false)} />
          <Screen
            title={`Add exercises (${day.exercises.length})`}
            layout="fixed"
            bottomInset
            leading={
              <IconButton
                icon="close"
                accessibilityLabel="Close exercise list"
                onPress={() => setPicking(false)}
              />
            }
          >
            {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            <ExerciseList
              exercises={exercises.filter((e) => !e.isArchived || chosen.has(e.id))}
              marked={chosen}
              markText="In this day"
              // Stays open, so a day is quick to fill. Tapping one again takes it out.
              onSelect={(e) =>
                void save(async () => {
                  const there = day.exercises.find((item) => item.exerciseId === e.id);
                  if (there) await removeRoutineExercise(state.db, there.id);
                  else await addDayExercise(state.db, day.id, e.id);
                  await state.reload();
                })
              }
              onCreate={(name) => {
                setPicking(false);
                router.push({
                  pathname: '/library/new',
                  params: { name, for: 'day', day: day.id },
                });
              }}
            />
            <Button label="Done" onPress={() => setPicking(false)} />
          </Screen>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
