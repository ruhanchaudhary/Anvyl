import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Flare } from '../src/components/Anvil';
import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { ExerciseList } from '../src/components/ExerciseList';
import { setHaptic } from '../src/components/haptics';
import { IconButton } from '../src/components/IconButton';
import { InlineMessage } from '../src/components/InlineMessage';
import { keyboardDismissMode } from '../src/components/keyboard';
import { LoadStatus } from '../src/components/LoadStatus';
import { Screen } from '../src/components/Screen';
import { SetLogger, type SetDraft } from '../src/components/SetLogger';
import { WorkoutStage, type WorkoutStageHandle } from '../src/components/WorkoutStage';
import { errorText, type SetRecord, type WeightUnit } from '../src/db';
import { useSettings } from '../src/db/useSettings';
import { useExercises } from '../src/library/useExercises';
import { setFlare } from '../src/science/workoutHeat';
import { useTheme, type Theme } from '../src/theme';
import { setText } from '../src/workout/format';
import { updateSession } from '../src/workout/session';
import { useCalm } from '../src/workout/useCalm';
import { useDemo } from '../src/workout/useDemo';
import { useWorkout, useWorkoutHeat } from '../src/workout/useWorkout';

// Required only in development, so the panel stays out of production bundles.
type DevTools = typeof import('../src/components/WorkoutDevTools');
const WorkoutDevTools = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../src/components/WorkoutDevTools') as DevTools).WorkoutDevTools
  : null;

/** The live workout, full screen above the tabs: the burning anvil, and logging below it. */
export default function WorkoutScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const state = useWorkout();
  const library = useExercises();
  const settings = useSettings();
  const { calm, wake } = useCalm();
  const stage = useRef<WorkoutStageHandle>(null);

  const [flare, setFlareState] = useState<Flare | null>(null);
  /** The anvil and the phone answer at once, before the save finishes. */
  const react = useCallback(
    (strength: number) => {
      wake();
      setHaptic(strength);
      setFlareState((last) => ({ id: (last?.id ?? 0) + 1, strength }));
    },
    [wake],
  );
  const demo = useDemo(react);
  const realHeat = useWorkoutHeat(state.status === 'ready' ? state.workout : null);

  const [picking, setPicking] = useState(false);
  /** Null means the last exercise added. */
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({});
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);

  /** Runs one save at a time, so a double tap can't log a set twice. */
  const save = async (work: () => Promise<void>) => {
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
  };

  const ready = state.status === 'ready' && library.status === 'ready';
  const items = state.status === 'ready' ? state.workout.exercises : [];
  const active = items.find((i) => i.id === activeId) ?? items[items.length - 1];
  const exercise =
    ready && active ? library.exercises.find((e) => e.id === active.exerciseId) : undefined;
  const unit: WeightUnit = settings.status === 'ready' ? settings.settings.weightUnit : 'lb';

  return (
    <View style={styles.fill}>
      <WorkoutStage
        ref={stage}
        heat={demo.heat ?? realHeat}
        flare={flare}
        calm={calm}
        onTouch={wake}
        onClose={demo.stop}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + t.space.xl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={keyboardDismissMode}
          automaticallyAdjustKeyboardInsets
        >
          {state.status !== 'ready' ? (
            <LoadStatus state={state} />
          ) : library.status !== 'ready' ? (
            <LoadStatus state={library} />
          ) : active && exercise ? (
            <SetLogger
              key={active.id}
              exercise={exercise}
              setNumber={active.sets.length + 1}
              draft={drafts[active.id] ?? firstDraft(active.sets, unit)}
              onChange={(draft) => setDrafts((all) => ({ ...all, [active.id]: draft }))}
              onAddExercise={() => setPicking(true)}
              onLog={() => {
                const draft = drafts[active.id] ?? firstDraft(active.sets, unit);
                if (saving.current) return;
                demo.stop();
                react(setFlare({ setType: 'working', rir: draft.rir }));
                void save(() =>
                  state.logSet(active.id, {
                    ...draft,
                    weightUnit: draft.weight === null ? null : draft.weightUnit,
                  }),
                );
              }}
            />
          ) : (
            <View style={styles.empty}>
              <AppText tone="muted" style={styles.center}>
                No exercises yet.
              </AppText>
              <Button label="Add exercise" onPress={() => setPicking(true)} />
            </View>
          )}
          {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

          {items.map((item) => (
            <Card
              key={item.id}
              onPress={() => setActiveId(item.id)}
              accessibilityLabel={`${item.exercise.name}, ${item.sets.length} sets done`}
              accessibilityHint="Logs the next set of this exercise"
            >
              <AppText variant="bodyStrong">{item.exercise.name}</AppText>
              {item.id === active?.id ? (
                <AppText variant="labelStrong" tone="muted">
                  Current exercise
                </AppText>
              ) : null}
              {item.sets.length === 0 ? <AppText tone="muted">No sets yet.</AppText> : null}
              {item.sets.map((set, i) => (
                <AppText key={set.id} style={styles.set}>
                  {`${i + 1}.  ${setText(set)}`}
                </AppText>
              ))}
            </Card>
          ))}

          {WorkoutDevTools !== null && state.status === 'ready' ? (
            <WorkoutDevTools
              demoText={demo.text}
              onPlay={demo.play}
              onStop={demo.stop}
              onDiscard={() =>
                void save(async () => {
                  await state.discard();
                  updateSession({ open: false, heat: 0 });
                  stage.current?.close();
                })
              }
            />
          ) : null}
        </ScrollView>
      </WorkoutStage>

      {picking && library.status === 'ready' && state.status === 'ready' ? (
        <View style={StyleSheet.absoluteFill}>
          <BackCloses onBack={() => setPicking(false)} />
          <Screen
            title="Add exercise"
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
            <ExerciseList
              exercises={library.exercises.filter((e) => !e.isArchived)}
              onSelect={(e) => {
                setPicking(false);
                setActiveId(null);
                void save(() => state.addExercise(e.id));
              }}
              onCreate={(name) => {
                setPicking(false);
                setActiveId(null);
                router.push({ pathname: '/library/new', params: { name, for: 'workout' } });
              }}
            />
          </Screen>
        </View>
      ) : null}
    </View>
  );
}

/** Starts from the last set, so a matching one needs no typing. */
function firstDraft(sets: readonly SetRecord[], unit: WeightUnit): SetDraft {
  const last = sets[sets.length - 1];
  return {
    weight: last?.weight ?? null,
    weightUnit: last?.weightUnit ?? unit,
    reps: last?.reps ?? null,
    rir: last?.rir ?? null,
  };
}

/** While shown, Android's back button calls `onBack` instead of closing the workout. */
function BackCloses({ onBack }: { onBack: () => void }) {
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [onBack]),
  );
  return null;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    scroll: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: t.space.md,
      paddingTop: t.space.xs,
      gap: t.space.lg,
    },
    empty: { gap: t.space.md, paddingTop: t.space.lg },
    center: { textAlign: 'center' },
    set: { fontVariant: ['tabular-nums'] },
  });
