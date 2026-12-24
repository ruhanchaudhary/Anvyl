import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionDialog } from '../src/components/ActionDialog';
import type { Flare } from '../src/components/Anvil';
import { AppText } from '../src/components/AppText';
import { BackCloses } from '../src/components/BackCloses';
import { Button } from '../src/components/Button';
import { ExerciseList } from '../src/components/ExerciseList';
import { setHaptic, successHaptic } from '../src/components/haptics';
import { IconButton } from '../src/components/IconButton';
import { InlineMessage } from '../src/components/InlineMessage';
import { keyboardDismissMode } from '../src/components/keyboard';
import { LoadStatus } from '../src/components/LoadStatus';
import { Screen } from '../src/components/Screen';
import { SetLogger } from '../src/components/SetLogger';
import { UndoBar } from '../src/components/UndoBar';
import { WorkoutExerciseCard } from '../src/components/WorkoutExerciseCard';
import { WorkoutStage, type WorkoutStageHandle } from '../src/components/WorkoutStage';
import { WorkoutSummary } from '../src/components/WorkoutSummary';
import type { WeightUnit } from '../src/db';
import { useScrollTop } from '../src/components/useScrollTop';
import { useSettings } from '../src/db/useSettings';
import { useExercises } from '../src/library/useExercises';
import { heatLevel, setFlare } from '../src/science/workoutHeat';
import { useTheme, type Theme } from '../src/theme';
import { timeText } from '../src/workout/format';
import {
  checkFinish,
  countText,
  doneSets,
  draftOf,
  durationText,
  moved,
  nextDraft,
  sameDraft,
  summarize,
  undoneSet,
  type FinishCheck,
  type SetDraft,
} from '../src/workout/logging';
import { useCalm } from '../src/workout/useCalm';
import { useDemo } from '../src/workout/useDemo';
import { useSave } from '../src/workout/useSave';
import { useProgress, useWorkout } from '../src/workout/useWorkout';

// Required only in development, so the panel stays out of production bundles.
type DevTools = typeof import('../src/components/WorkoutDevTools');
const WorkoutDevTools = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../src/components/WorkoutDevTools') as DevTools).WorkoutDevTools
  : null;

/** Room the RIR explanation takes, which the anvil gives up while it shows. */
const EXPLANATION_HEIGHT = 58;

type Undo = { id: string; text: string; restore: () => Promise<void> };

/**
 * The live workout, full screen above the tabs: the burning anvil, and logging below it. Once
 * finished, `done` in the address holds the workout's ID and this shows its summary.
 */
export default function WorkoutScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { done: finishedId } = useLocalSearchParams<{ done?: string }>();
  const { state, saveDraft } = useWorkout(finishedId ?? null);
  const library = useExercises();
  const settings = useSettings();
  const { calm, wake } = useCalm();
  const stage = useRef<WorkoutStageHandle>(null);
  const [scroll, toTop] = useScrollTop();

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
  const workout = state.status === 'ready' ? state.workout : null;
  const progress = useProgress(workout);
  const finished = workout !== null && workout.workout.endedAt !== null;

  const [picking, setPicking] = useState(false);
  /** Null means the last exercise. */
  const [activeId, setActiveId] = useState<string | null>(null);
  /** Sets being entered, by exercise. Without one, the next set copies the last. */
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({});
  /** A logged set being changed. It takes the place of the set being entered. */
  const [edit, setEdit] = useState<{ setId: string; draft: SetDraft } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [finishing, setFinishing] = useState<{ check: FinishCheck; now: Date } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const { save, error } = useSave();

  const exercises = library.status === 'ready' ? library.exercises : [];
  const items = (workout?.exercises ?? []).flatMap((item) => {
    const exercise = exercises.find((e) => e.id === item.exerciseId);
    return exercise === undefined ? [] : [{ ...item, exercise, done: doneSets(item.sets) }];
  });
  const active = items.find((i) => i.id === activeId) ?? items[items.length - 1];
  const unit: WeightUnit = settings.status === 'ready' ? settings.settings.weightUnit : 'lb';

  const explainedBefore = settings.status !== 'ready' || settings.settings.rirExplained;
  const showRir = !finished && active !== undefined && (explaining || !explainedBefore);
  const rememberRir = () => {
    if (settings.status !== 'ready' || explainedBefore) return;
    // If this fails, the sentence just shows again next time.
    settings.update({ rirExplained: true }).catch(() => undefined);
  };

  const logger = () => {
    if (state.status !== 'ready' || active === undefined) return null;
    const { actions } = state;
    const editing = active.done.find((s) => s.id === edit?.setId);
    const saved = undoneSet(active.sets);
    const copy = nextDraft(active.done, unit);
    const entered = drafts[active.id] ?? (saved ? draftOf(saved, unit) : copy);
    const draft = editing && edit ? edit.draft : entered;
    const doneIds = active.done.map((s) => s.id);
    const order = (by: -1 | 1) => () => {
      if (!editing) return;
      const undone = saved ? [saved.id] : [];
      void save(() => actions.orderSets(active.id, [...moved(doneIds, editing.id, by), ...undone]));
    };
    const place = editing ? doneIds.indexOf(editing.id) : -1;

    const log = () =>
      void save(async () => {
        demo.stop();
        react(setFlare(draft));
        rememberRir();
        setExplaining(false);
        await actions.logSet(active.id, draft);
        setDrafts(({ [active.id]: _, ...rest }) => rest);
      });
    return (
      <SetLogger
        key={`${active.id} ${editing?.id ?? ''}`}
        exercise={active.exercise}
        setNumber={(editing ? place : active.done.length) + 1}
        draft={draft}
        onChange={(next) => {
          if (editing) return setEdit({ setId: editing.id, draft: next });
          setDrafts((all) => ({ ...all, [active.id]: next }));
          saveDraft(active.id, sameDraft(next, copy) ? null : next);
        }}
        onSave={
          editing
            ? () =>
                void save(async () => {
                  await actions.updateSet(editing.id, draft);
                  setEdit(null);
                })
            : log
        }
        editing={
          editing && {
            onCancel: () => setEdit(null),
            onDelete: () =>
              void save(async () => {
                await actions.deleteSet(editing.id);
                setEdit(null);
                setUndo({
                  id: editing.id,
                  text: `Set ${place + 1} deleted`,
                  restore: () => actions.restoreSet(editing.id),
                });
              }),
            onUp: place > 0 ? order(-1) : undefined,
            onDown: place < doneIds.length - 1 ? order(1) : undefined,
          }
        }
        onAddExercise={() => setPicking(true)}
        rirExplained={showRir}
        onExplainRir={() => {
          setExplaining(!showRir);
          rememberRir();
        }}
      />
    );
  };

  const finish = (endedAt: Date) => {
    if (state.status !== 'ready') return;
    setFinishing(null);
    void save(async () => {
      await state.actions.finish(endedAt);
      setUndo(null);
      setEdit(null);
      successHaptic();
      wake();
      // Kept in the address, so a refresh shows the summary instead of starting a new workout.
      router.setParams({ done: state.workout.workout.id });
    });
  };
  const discard = () => {
    if (state.status !== 'ready') return;
    setFinishing(null);
    void save(async () => {
      await state.actions.discard();
      stage.current?.close();
    });
  };

  const heat = demo.heat ?? progress.heat;
  const status = finished
    ? 'Heat: cooling down'
    : `Heat: ${heatLevel(heat).name}${demo.heat === null && workout ? ` · ${durationText(progress.minutes)}` : ''}`;

  return (
    <View style={styles.fill}>
      <WorkoutStage
        ref={stage}
        heat={heat}
        status={status}
        flare={flare}
        calm={calm}
        cooling={finished}
        extra={showRir ? EXPLANATION_HEIGHT : 0}
        onTouch={wake}
        onClose={demo.stop}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: insets.bottom + t.space.xxl + (undo ? t.layout.buttonHeight : 0) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={keyboardDismissMode}
          automaticallyAdjustKeyboardInsets
        >
          {state.status !== 'ready' ? (
            <LoadStatus state={state} />
          ) : finished ? (
            <WorkoutSummary
              summary={summarize(state.workout)}
              onDone={() => stage.current?.close()}
            />
          ) : library.status !== 'ready' ? (
            <LoadStatus state={library} />
          ) : (
            <>
              {active ? (
                logger()
              ) : (
                <AppText tone="muted" style={styles.empty}>
                  No exercises yet.
                </AppText>
              )}
              {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}

              {items.map((item, i) => {
                const ids = items.map((other) => other.id);
                const order = (by: -1 | 1) => () =>
                  void save(() => state.actions.orderExercises(moved(ids, item.id, by)));
                return (
                  <WorkoutExerciseCard
                    key={item.id}
                    exercise={item.exercise}
                    sets={item.done}
                    current={item.id === active?.id}
                    editingId={edit?.setId ?? null}
                    onSelect={() => {
                      setActiveId(item.id);
                      setEdit(null);
                      toTop();
                    }}
                    onEdit={(set) => {
                      setActiveId(item.id);
                      setEdit({ setId: set.id, draft: draftOf(set, unit) });
                      toTop();
                    }}
                    onUp={i > 0 ? order(-1) : undefined}
                    onDown={i < items.length - 1 ? order(1) : undefined}
                    onRemove={() =>
                      void save(async () => {
                        await state.actions.removeExercise(item.id);
                        setUndo({
                          id: item.id,
                          text: `${item.exercise.name} removed`,
                          restore: () => state.actions.restoreExercise(item.id),
                        });
                      })
                    }
                  />
                );
              })}
              <Button
                label="Add exercise"
                variant={active ? 'secondary' : 'primary'}
                onPress={() => setPicking(true)}
              />
              <Button
                label="Finish workout"
                variant="secondary"
                onPress={() =>
                  void save(async () => {
                    const latest = await state.actions.refresh();
                    const now = new Date();
                    if (latest) setFinishing({ check: checkFinish(latest.exercises, now), now });
                  })
                }
              />
              {WorkoutDevTools === null ? null : (
                <WorkoutDevTools
                  demoText={demo.text}
                  onPlay={demo.play}
                  onStop={demo.stop}
                  onDiscard={discard}
                />
              )}
            </>
          )}
        </ScrollView>
      </WorkoutStage>

      {undo ? (
        <UndoBar
          key={undo.id}
          text={undo.text}
          onExpire={() => setUndo(null)}
          onUndo={() =>
            void save(async () => {
              await undo.restore();
              setUndo(null);
            })
          }
        />
      ) : null}

      {finishing ? (
        <FinishDialog
          {...finishing}
          minutes={progress.minutes}
          onFinish={finish}
          onDiscard={discard}
          onCancel={() => setFinishing(null)}
        />
      ) : null}

      {picking && state.status === 'ready' && library.status === 'ready' ? (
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
              exercises={exercises.filter((e) => !e.isArchived)}
              onSelect={(e) => {
                setPicking(false);
                setActiveId(null);
                setEdit(null);
                void save(() => state.actions.addExercise(e.id));
              }}
              onCreate={(name) => {
                setPicking(false);
                setActiveId(null);
                setEdit(null);
                router.push({ pathname: '/library/new', params: { name, for: 'workout' } });
              }}
            />
          </Screen>
        </View>
      ) : null}
    </View>
  );
}

/** Asks before finishing, and says what will be left out or looks wrong. */
function FinishDialog({
  check,
  now,
  minutes,
  onFinish,
  onDiscard,
  onCancel,
}: {
  check: FinishCheck;
  now: Date;
  minutes: number;
  onFinish: (endedAt: Date) => void;
  onDiscard: () => void;
  onCancel: () => void;
}) {
  const { done, undone, lastSetAt } = check;
  const keep = { label: 'Keep going', onPress: onCancel };
  const left =
    undone.length === 0
      ? []
      : [
          `Not marked done, so left out: ${countText(undone.length, 'set')} (${undone.join(', ')}).`,
        ];
  if (done === 0) {
    return (
      <ActionDialog
        title="No sets done"
        lines={[...left, 'There is nothing to save yet. Discard this workout?']}
        actions={[keep, { label: 'Discard workout', onPress: onDiscard }]}
        onCancel={onCancel}
      />
    );
  }
  if (lastSetAt !== null) {
    const time = timeText(lastSetAt, now);
    return (
      <ActionDialog
        title="When did you finish?"
        lines={[`Your last set was over 3 hours ago, at ${time}.`, ...left]}
        actions={[
          { label: `End at ${time}`, onPress: () => onFinish(lastSetAt) },
          { label: 'End now', onPress: () => onFinish(new Date()) },
          keep,
        ]}
        onCancel={onCancel}
      />
    );
  }
  return (
    <ActionDialog
      title="Finish workout?"
      lines={[`${countText(done, 'set')} done in ${durationText(minutes)}.`, ...left]}
      actions={[{ label: 'Finish', onPress: () => onFinish(new Date()) }, keep]}
      onCancel={onCancel}
    />
  );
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
    empty: { textAlign: 'center', paddingTop: t.space.lg },
  });
