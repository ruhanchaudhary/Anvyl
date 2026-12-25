import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionDialog } from '../../../src/components/ActionDialog';
import { AppText } from '../../../src/components/AppText';
import { BackButton } from '../../../src/components/BackButton';
import { BackCloses } from '../../../src/components/BackCloses';
import { Button } from '../../../src/components/Button';
import { Chip } from '../../../src/components/Chip';
import { EditableRow } from '../../../src/components/EditableRow';
import { ExerciseList } from '../../../src/components/ExerciseList';
import { IconButton } from '../../../src/components/IconButton';
import { InlineMessage } from '../../../src/components/InlineMessage';
import { LoadStatus } from '../../../src/components/LoadStatus';
import { NameField } from '../../../src/components/NameField';
import { PickedStrip } from '../../../src/components/PickedStrip';
import { Screen } from '../../../src/components/Screen';
import {
  addDayExercises,
  getSplit,
  removeDayExercise,
  renameSplitDay,
  reorderRoutineExercises,
  separateDay,
  type Db,
} from '../../../src/db';
import { useLoad } from '../../../src/db/useLoad';
import { EQUIPMENT_NAMES, muscleList, primaryMuscles } from '../../../src/library/labels';
import { useExercises } from '../../../src/library/useExercises';
import { stackFallback } from '../../../src/navigation/routes';
import { DAY_MUSCLES, KIND_NAMES } from '../../../src/splits/pattern';
import { suggestedIds } from '../../../src/splits/presets';
import { useTheme, type Theme } from '../../../src/theme';
import { countText, moved } from '../../../src/workout/logging';
import { useSave } from '../../../src/workout/useSave';

/**
 * `change` shows `next` now and saves in order. `ahead` is what to show until everything is saved
 * and read again, then null.
 */
function useAhead(reload: (() => Promise<void>) | null) {
  const { queue, error } = useSave();
  const [ahead, setAhead] = useState<string[] | null>(null);
  const saving = useRef(0);
  const change = (work: () => Promise<unknown>, next?: string[]) => {
    if (next) setAhead(next);
    saving.current += 1;
    void queue(work).then(async () => {
      saving.current -= 1;
      if (saving.current > 0) return;
      await reload?.();
      if (saving.current === 0) setAhead(null);
    });
  };
  return { ahead, change, error };
}

/**
 * Picks the exercises of a day. Every tap saves itself, for all days that share the list. The list
 * stays where it is, and shows each tap at once, before it is saved.
 */
export default function EditDayScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { id, split: splitId } = useLocalSearchParams<{ id: string; split: string }>();
  const state = useLoad(useCallback((db: Db) => getSplit(db, splitId), [splitId]));
  const library = useExercises();
  const [copying, setCopying] = useState(false);
  const [arranging, setArranging] = useState(false);

  const days = state.status === 'ready' ? (state.data?.days ?? []) : [];
  const day = days.find((d) => d.id === id);
  const saved = useMemo(() => day?.exercises.map((e) => e.exerciseId) ?? [], [day]);
  const { ahead, change, error } = useAhead(state.status === 'ready' ? state.reload : null);
  const picked = ahead ?? saved;
  const chosen = useMemo(() => new Set(picked), [picked]);

  const exercises = useMemo(
    () =>
      library.status === 'ready'
        ? library.exercises.filter((e) => !e.isArchived || saved.includes(e.id))
        : [],
    [library, saved],
  );
  const limit = useMemo(() => {
    const muscles = day ? DAY_MUSCLES[day.kind] : null;
    return day && muscles ? { name: KIND_NAMES[day.kind], muscles } : undefined;
  }, [day]);

  const body = () => {
    if (state.status !== 'ready') return <LoadStatus state={state} />;
    if (library.status !== 'ready') return <LoadStatus state={library} />;
    if (day === undefined) return <AppText tone="muted">This day isn&apos;t here anymore.</AppText>;
    const { db } = state;
    const add = (ids: readonly string[]) =>
      change(() => addDayExercises(db, id, ids), [...new Set([...picked, ...ids])]);
    const toggle = (exerciseId: string) =>
      chosen.has(exerciseId)
        ? change(
            () => removeDayExercise(db, id, exerciseId),
            picked.filter((p) => p !== exerciseId),
          )
        : add([exerciseId]);
    const suggested = suggestedIds(day.kind);
    const others = [
      ...new Map(
        days
          .filter((d) => d.routineId !== day.routineId && d.exercises.length > 0)
          .map((d) => [d.routineId, d]),
      ).values(),
    ];
    const sharing = days.flatMap((d, i) => (d.routineId === day.routineId ? [i + 1] : []));
    const strip = picked.flatMap((p) => exercises.filter((e) => e.id === p));
    return (
      <>
        {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
        <ExerciseList
          exercises={exercises}
          picked={chosen}
          limit={limit}
          pinned={<PickedStrip exercises={strip} onRemove={toggle} />}
          header={
            <View style={styles.header}>
              {sharing.length > 1 ? (
                <AppText variant="caption" tone="muted">
                  {`Days ${sharing.slice(0, -1).join(', ')} and ${sharing.at(-1)} share this list.`}
                </AppText>
              ) : null}
              <View style={styles.chips}>
                {suggested.length > 0 ? (
                  <Chip
                    label="Use suggestions"
                    disabled={suggested.every((s) => chosen.has(s))}
                    onPress={() => add(suggested)}
                  />
                ) : null}
                {others.length > 0 ? (
                  <Chip label="Copy from another day" onPress={() => setCopying(true)} />
                ) : null}
                {sharing.length > 1 ? (
                  <Chip
                    label="Make this day different"
                    onPress={() => change(() => separateDay(db, id))}
                  />
                ) : null}
                <Chip label="Name and order" onPress={() => setArranging(true)} />
              </View>
            </View>
          }
          onSelect={(e) => toggle(e.id)}
          onCreate={(name) =>
            router.push({ pathname: '/library/new', params: { name, for: 'day', day: id } })
          }
        />
        <View style={styles.footer}>
          <Button
            label={picked.length === 0 ? 'Done' : `Done · ${countText(picked.length, 'exercise')}`}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace({ pathname: '/split/edit', params: { id: splitId } });
            }}
          />
        </View>
        {copying ? (
          <ActionDialog
            title={`Copy into ${day.name}`}
            lines={['Adds that day’s exercises to the ones already picked.']}
            actions={[
              ...others.map((d) => ({
                label: `${d.name} · ${countText(d.exercises.length, 'exercise')}`,
                onPress: () => {
                  setCopying(false);
                  add(d.exercises.map((e) => e.exerciseId));
                },
              })),
              { label: 'Cancel', onPress: () => setCopying(false) },
            ]}
            onCancel={() => setCopying(false)}
          />
        ) : null}
      </>
    );
  };

  const arrange = () => {
    if (state.status !== 'ready' || day === undefined) return null;
    const { routineId } = day;
    const { db } = state;
    const ids = day.exercises.map((e) => e.id);
    return (
      <View style={StyleSheet.absoluteFill}>
        <BackCloses onBack={() => setArranging(false)} />
        <Screen
          title="Name and order"
          bottomInset
          leading={
            <IconButton
              icon="close"
              accessibilityLabel="Back to the exercise list"
              onPress={() => setArranging(false)}
            />
          }
        >
          <NameField
            label="Day name"
            initial={day.name}
            onSave={(name) => change(() => renameSplitDay(db, id, name))}
          />
          {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
          {day.exercises.map((item, i) => {
            const exercise = exercises.find((e) => e.id === item.exerciseId);
            if (exercise === undefined || routineId === null) return null;
            const order = (by: -1 | 1) => () =>
              change(() => reorderRoutineExercises(db, routineId, moved(ids, item.id, by)));
            return (
              <EditableRow
                key={item.id}
                title={exercise.name}
                detail={`${EQUIPMENT_NAMES[exercise.equipment]} · ${muscleList(primaryMuscles(exercise))}`}
                onUp={i > 0 ? order(-1) : undefined}
                onDown={i < ids.length - 1 ? order(1) : undefined}
                onRemove={() => change(() => removeDayExercise(db, id, item.exerciseId))}
              />
            );
          })}
          <Button label="Done" onPress={() => setArranging(false)} />
        </Screen>
      </View>
    );
  };

  return (
    <View style={styles.fill}>
      <Screen
        title={day?.name ?? 'Exercises'}
        layout="fixed"
        bottomInset
        leading={<BackButton fallback={stackFallback('split')} />}
      >
        {body()}
      </Screen>
      {arranging ? arrange() : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    header: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    footer: { paddingBottom: t.space.sm },
  });
