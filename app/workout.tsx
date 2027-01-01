import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionDialog } from '../src/components/ActionDialog';
import type { Flare } from '../src/components/Anvil';
import { AppText } from '../src/components/AppText';
import { BackCloses } from '../src/components/BackCloses';
import { Button } from '../src/components/Button';
import { ExerciseList } from '../src/components/ExerciseList';
import { burstHaptic, setHaptic, successHaptic } from '../src/components/haptics';
import { IconButton } from '../src/components/IconButton';
import { InlineMessage } from '../src/components/InlineMessage';
import { keyboardDismissMode } from '../src/components/keyboard';
import { LastSets } from '../src/components/LastSets';
import { LoadStatus } from '../src/components/LoadStatus';
import { RestBar } from '../src/components/RestBar';
import { SaveToDay } from '../src/components/SaveToDay';
import { Screen } from '../src/components/Screen';
import { SetLogger } from '../src/components/SetLogger';
import { SplitStart } from '../src/components/SplitStart';
import { SuggestionNote } from '../src/components/SuggestionNote';
import { SuggestionWhy } from '../src/components/SuggestionWhy';
import { UndoBar } from '../src/components/UndoBar';
import { WorkoutExerciseCard } from '../src/components/WorkoutExerciseCard';
import { WorkoutStage, type Burst, type WorkoutStageHandle } from '../src/components/WorkoutStage';
import { WorkoutSummary } from '../src/components/WorkoutSummary';
import type { RestAlert, WeightUnit } from '../src/db';
import { useScrollTop } from '../src/components/useScrollTop';
import { useSettings } from '../src/db/useSettings';
import { useExercises } from '../src/library/useExercises';
import { nextSuggested } from '../src/science/suggestion';
import { heatLevel, nextPlace, setFlare, workoutHeat } from '../src/science/workoutHeat';
import { newToDay } from '../src/splits/pattern';
import { planOrder } from '../src/splits/plan';
import { useTheme, type Theme } from '../src/theme';
import { useReducedMotion } from '../src/theme/useReducedMotion';
import { burstPlan } from '../src/visuals/anvil/burst';
import { timeText } from '../src/workout/format';
import {
  checkFinish,
  countText,
  doneSets,
  draftOf,
  durationText,
  heatSets,
  moved,
  sameDraft,
  sameNumbers,
  setTitle,
  startingDraft,
  suggestedDraft,
  summarize,
  toggleWarmup,
  undoneSet,
  type FinishCheck,
  type SetDraft,
} from '../src/workout/logging';
import { noteHeat, noteLoggedSet } from '../src/workout/session';
import { useCalm } from '../src/workout/useCalm';
import { useDemo } from '../src/workout/useDemo';
import { matchingSet } from '../src/workout/lastSets';
import { refreshRest } from '../src/workout/rest';
import { alertPermission, requestAlerts } from '../src/workout/restAlert';
import { REST_DEFAULTS, restAfter, shouldAsk } from '../src/workout/restRules';
import { useLastSession } from '../src/workout/useLastSession';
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
  const { state, saveDraft, suggest } = useWorkout(finishedId ?? null);
  const library = useExercises();
  const settings = useSettings();
  const { calm, wake } = useCalm();
  const stage = useRef<WorkoutStageHandle>(null);
  const [scroll, toTop] = useScrollTop();

  const [flare, setFlareState] = useState<Flare | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const reduceMotion = useReducedMotion();
  /**
   * The anvil and the phone answer at once, before the save finishes. `level` is the level this set
   * reached for the first time, if any. A strength of 0 gives a light tap and nothing to see.
   */
  const react = useCallback(
    (setStrength: number, level: number | null) => {
      wake();
      // `setHaptic` is at its lightest here.
      if (setStrength === 0) return setHaptic(0);
      if (level === null) {
        setHaptic(setStrength);
      } else {
        burstHaptic(level, reduceMotion);
        setBurst((last) => ({ id: (last?.id ?? 0) + 1, level }));
      }
      const strength = level === null ? setStrength : burstPlan(level, false).flare;
      setFlareState((last) => ({ id: (last?.id ?? 0) + 1, strength }));
    },
    [wake, reduceMotion],
  );
  const demo = useDemo(react);
  const workout = state.status === 'ready' ? state.workout : null;
  const progress = useProgress(workout);
  const finished = workout !== null && workout.workout.endedAt !== null;

  const liveId = workout !== null && !finished ? workout.workout.id : null;
  // Whatever raised the heat (time, an edit, undo, opening the workout), its level is now taken.
  useEffect(() => {
    if (liveId !== null) noteHeat(liveId, progress.heat);
  }, [liveId, progress.heat]);

  /** Choosing an exercise: to do next, or only to add for later. */
  const [picking, setPicking] = useState<'next' | 'later' | null>(null);
  /** Null means the last exercise. */
  const [activeId, setActiveId] = useState<string | null>(null);
  /** Sets being entered, by exercise. Without one, the next set copies the last. */
  const [drafts, setDrafts] = useState<Record<string, SetDraft>>({});
  /** The exercise whose suggestion shows why, instead of last session's sets. */
  const [whyId, setWhyId] = useState<string | null>(null);
  /** Goes up when suggested numbers replace, or leave, the ones shown. */
  const [replaced, setReplaced] = useState(0);
  /** A logged set being changed. It takes the place of the set being entered. */
  const [edit, setEdit] = useState<{ setId: string; draft: SetDraft } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [finishing, setFinishing] = useState<{ check: FinishCheck; now: Date } | null>(null);
  const [explaining, setExplaining] = useState(false);
  const { save, error } = useSave();
  const restSave = useSave();
  /** Explaining rest alerts, before the phone asks to allow them. */
  const [askingAlerts, setAskingAlerts] = useState(false);

  const exercises = library.status === 'ready' ? library.exercises : [];
  const items = (workout?.exercises ?? []).flatMap((item) => {
    const exercise = exercises.find((e) => e.id === item.exerciseId);
    return exercise === undefined ? [] : [{ ...item, exercise, done: doneSets(item.sets) }];
  });
  const active = items.find((i) => i.id === activeId) ?? items[items.length - 1];
  const openId = active?.id ?? null;
  useEffect(() => {
    if (liveId !== null && openId !== null) suggest(liveId, openId);
  }, [liveId, openId, suggest]);
  const day = state.status === 'ready' ? state.day : null;
  const places = useMemo(
    () => (day === null ? undefined : planOrder(day.exercises.map((e) => e.exerciseId))),
    [day],
  );
  /** What happened to the offer to save new exercises to the day. */
  const [offer, setOffer] = useState<'open' | 'saved' | 'skipped'>('open');
  const newIds =
    finished && day
      ? newToDay(
          items.filter((i) => i.done.length > 0).map((i) => i.exerciseId),
          day.exercises.map((e) => e.exerciseId),
        )
      : [];
  const last = useLastSession(active?.exerciseId ?? null);
  const following = active && items[items.indexOf(active) + 1];
  const goTo = (id: string) => {
    setActiveId(id);
    setWhyId(null);
    setEdit(null);
    toTop();
  };
  /** "Next exercise" moves to the exercise picked. Planning ahead stays on the current one. */
  const picked = () => {
    setActiveId(picking === 'later' && active ? active.id : null);
    if (picking === 'next') {
      setEdit(null);
      toTop();
    }
    setPicking(null);
  };
  const unit: WeightUnit = settings.status === 'ready' ? settings.settings.weightUnit : 'lb';

  const explainedBefore = settings.status !== 'ready' || settings.settings.rirExplained;
  const showRir = !finished && active !== undefined && (explaining || !explainedBefore);
  const rememberRir = () => {
    if (settings.status !== 'ready' || explainedBefore) return;
    // If this fails, the sentence just shows again next time.
    settings.update({ rirExplained: true }).catch(() => undefined);
  };

  const setAlerts = async (restAlert: RestAlert) => {
    if (settings.status !== 'ready') return;
    // If this fails, it is asked again after a later set.
    await settings.update({ restAlert }).catch(() => undefined);
    refreshRest();
  };
  /** With the first rest ever, settles whether there may be a notification when one ends. */
  const settleAlerts = async () => {
    if (settings.status !== 'ready' || settings.settings.restAlert !== 'ask') return;
    const permission = await alertPermission();
    if (shouldAsk('ask', permission)) setAskingAlerts(true);
    else if (permission !== 'unavailable') await setAlerts(permission === 'granted' ? 'on' : 'off');
  };

  const declineAlerts = () => {
    setAskingAlerts(false);
    void setAlerts('off');
  };

  const logger = () => {
    if (state.status !== 'ready' || active === undefined) return null;
    const { actions } = state;
    const editing = active.done.find((s) => s.id === edit?.setId);
    const saved = undoneSet(active.sets);
    const suggestion = state.suggestions.get(active.id);
    const next = suggestion ? nextSuggested(suggestion, active.done, active.exercise) : null;
    const starting = startingDraft(active.done, unit, next);
    const entered = drafts[active.id] ?? (saved ? draftOf(saved, next?.unit ?? unit) : starting);
    const draft = editing && edit ? edit.draft : entered;
    const change = (changed: SetDraft) => {
      setDrafts((all) => ({ ...all, [active.id]: changed }));
      saveDraft(active.id, sameDraft(changed, starting) ? null : changed);
    };
    /** For numbers that weren't entered with the controls. */
    const replace = (changed: SetDraft) => {
      if (!sameNumbers(changed, draft)) setReplaced((n) => n + 1);
      change(changed);
    };
    /** What the suggestion has to say about this set, if anything. */
    const shown = !editing && suggestion && next && draft.setType === 'working' ? suggestion : null;
    const asSuggested = shown && next ? suggestedDraft(active.done, unit, next) : draft;
    const why = shown !== null && whyId === active.id;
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
        const now = new Date();
        const heatWith = (sets: Parameters<typeof workoutHeat>[0]['sets']) =>
          workoutHeat({ startedAt: new Date(state.workout.workout.startedAt), now, sets });
        const sets = heatSets(state.workout);
        const { exerciseId } = active;
        const after = heatWith([...sets, { ...draft, exerciseId, completedAt: now.toISOString() }]);
        const strength = setFlare(draft, nextPlace(sets, exerciseId));
        react(strength, noteLoggedSet(state.workout.workout.id, heatWith(sets), after));
        rememberRir();
        setExplaining(false);
        setWhyId(null);
        const lengths = settings.status === 'ready' ? settings.settings : REST_DEFAULTS;
        const seconds = restAfter(draft.setType, active.exercise.movement, lengths);
        await actions.logSet(active.id, draft, seconds);
        setDrafts(({ [active.id]: _, ...rest }) => rest);
        if (seconds !== null) settleAlerts().catch(() => undefined);
      });
    return (
      <SetLogger
        key={`${active.id} ${editing?.id ?? ''}`}
        exercise={active.exercise}
        title={
          editing
            ? `Editing set ${place + 1}`
            : setTitle(active.done, draft.setType, active.targets.sets)
        }
        targets={active.targets}
        draft={draft}
        onChange={(changed) =>
          editing ? setEdit({ setId: editing.id, draft: changed }) : change(changed)
        }
        onWarmup={editing ? undefined : () => replace(toggleWarmup(draft, active.done, unit, next))}
        numbersKey={replaced}
        weightAside={
          shown?.display.note ? (
            <SuggestionNote
              note={shown.display.note}
              open={why}
              onPress={() => setWhyId(why ? null : active.id)}
            />
          ) : undefined
        }
        repsNote={shown?.orMore ? `${shown.sets[0]?.reps}+` : undefined}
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
            move: {
              up: place > 0 ? order(-1) : undefined,
              down: place < doneIds.length - 1 ? order(1) : undefined,
            },
          }
        }
        last={
          why ? (
            <SuggestionWhy
              display={shown.display}
              onUse={
                sameNumbers(draft, asSuggested)
                  ? undefined
                  : () =>
                      replace({
                        ...draft,
                        weight: asSuggested.weight,
                        weightUnit: asSuggested.weightUnit,
                        reps: asSuggested.reps,
                      })
              }
            />
          ) : (
            <LastSets
              exercise={active.exercise}
              last={last}
              match={
                last
                  ? matchingSet(
                      last.sets,
                      editing ? active.done.slice(0, place) : active.done,
                      draft.setType,
                    )
                  : null
              }
              now={new Date()}
            />
          )
        }
        rest={
          <RestBar
            onAdjust={(seconds) => void restSave.queue(() => actions.adjustRest(seconds))}
            onSkip={() => void restSave.queue(actions.skipRest)}
          />
        }
        next={
          editing || active.done.length === 0
            ? undefined
            : following
              ? {
                  label: `Next: ${following.exercise.name}`,
                  onPress: () => goTo(following.id),
                }
              : { label: 'Next exercise', onPress: () => setPicking('next') }
        }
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
    : state.status === 'choosing'
      ? 'Not started'
      : `Heat: ${heatLevel(heat).name}${demo.heat === null && workout ? ` · ${durationText(progress.minutes)}` : ''}`;

  return (
    <View style={styles.fill}>
      <WorkoutStage
        ref={stage}
        heat={heat}
        status={status}
        flare={flare}
        burst={burst}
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
          {state.status === 'choosing' ? (
            <>
              <SplitStart
                split={state.split}
                onStart={(dayId) =>
                  void save(async () => {
                    await state.start(dayId);
                    toTop();
                  })
                }
              />
              {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            </>
          ) : state.status !== 'ready' ? (
            <LoadStatus state={state} />
          ) : finished ? (
            <WorkoutSummary
              summary={summarize(state.workout)}
              onDone={() => stage.current?.close()}
            >
              {day && offer === 'open' && newIds.length > 0 ? (
                <SaveToDay
                  dayName={day.name}
                  empty={day.exercises.length === 0}
                  exercises={exercises.filter((e) => newIds.includes(e.id))}
                  onSkip={() => setOffer('skipped')}
                  onSave={(ids) =>
                    void save(async () => {
                      await state.actions.saveToDay(ids);
                      setOffer('saved');
                    })
                  }
                />
              ) : null}
              {day && offer === 'saved' ? (
                <AppText accessibilityLiveRegion="polite" style={styles.saved}>
                  {`Saved to ${day.name}.`}
                </AppText>
              ) : null}
              {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            </WorkoutSummary>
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
              {(error ?? restSave.error) ? (
                <InlineMessage tone="error">{error ?? restSave.error ?? ''}</InlineMessage>
              ) : null}

              {items.map((item, i) => {
                const ids = items.map((other) => other.id);
                const order = (by: -1 | 1) => () =>
                  void save(() => state.actions.orderExercises(moved(ids, item.id, by)));
                return (
                  <WorkoutExerciseCard
                    key={item.id}
                    exercise={item.exercise}
                    sets={item.done}
                    targetSets={item.targets.sets}
                    current={item.id === active?.id}
                    editingId={edit?.setId ?? null}
                    onSelect={() => goTo(item.id)}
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
                onPress={() => setPicking('later')}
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
                  onBurst={(level) => react(1, level)}
                  onRest={() => void restSave.queue(() => state.actions.testRest(10))}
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

      {askingAlerts ? (
        <ActionDialog
          title="Get told when rest ends?"
          lines={[
            'With your phone locked or another app open, Anvyl can send a notification when your rest is over. It sends nothing else.',
            'Without it, the timer still works while Anvyl is open. You can change this in Settings.',
          ]}
          actions={[
            {
              label: 'Allow alerts',
              onPress: () => {
                setAskingAlerts(false);
                requestAlerts().then(
                  (p) => setAlerts(p === 'granted' ? 'on' : 'off'),
                  () => undefined,
                );
              },
            },
            { label: 'Not now', onPress: () => declineAlerts() },
          ]}
          onCancel={() => declineAlerts()}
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

      {picking !== null && state.status === 'ready' && library.status === 'ready' ? (
        <View style={StyleSheet.absoluteFill}>
          <BackCloses onBack={() => setPicking(null)} />
          <Screen
            title={picking === 'next' ? 'Next exercise' : 'Add exercise'}
            layout="fixed"
            bottomInset
            leading={
              <IconButton
                icon="close"
                accessibilityLabel="Close exercise list"
                onPress={() => setPicking(null)}
              />
            }
          >
            <ExerciseList
              exercises={exercises.filter((e) => !e.isArchived)}
              first={places}
              marked={places}
              onSelect={(e) => {
                picked();
                void save(() => state.actions.addExercise(e.id));
              }}
              onCreate={(name) => {
                picked();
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
  const { done, undone, unused, lastSetAt } = check;
  const keep = { label: 'Keep going', onPress: onCancel };
  const left =
    undone.length === 0
      ? []
      : [
          `Not marked done, so left out: ${countText(undone.length, 'set')} (${undone.join(', ')}).`,
        ];
  if (done > 0 && unused > 0) {
    left.push(`Left out, because nothing was logged: ${countText(unused, 'exercise')}.`);
  }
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
    saved: { textAlign: 'center' },
    empty: { textAlign: 'center', paddingTop: t.space.lg },
  });
