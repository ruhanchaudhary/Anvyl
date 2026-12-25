import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ActionDialog } from '../../src/components/ActionDialog';
import { AppText } from '../../src/components/AppText';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { Chip } from '../../src/components/Chip';
import { InlineMessage } from '../../src/components/InlineMessage';
import { keyboardDismissMode } from '../../src/components/keyboard';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import { SplitDayRow } from '../../src/components/SplitDayRow';
import { TextField } from '../../src/components/TextField';
import { TextLink } from '../../src/components/TextLink';
import {
  addSplitDay,
  createSplit,
  DAY_KINDS,
  deleteSplit,
  getSplit,
  removeSplitDay,
  renameSplit,
  reorderSplitDays,
  resetSplit,
  setSplitPattern,
  type DayKind,
  type Db,
} from '../../src/db';
import { useLoad } from '../../src/db/useLoad';
import { stackFallback } from '../../src/navigation/routes';
import {
  isTraining,
  KIND_NAMES,
  lostLists,
  MAX_DAYS,
  nameDays,
  patternText,
  QUICK_PATTERNS,
  splitName,
} from '../../src/splits/pattern';
import { findPreset } from '../../src/splits/presets';
import { useTheme, type Theme } from '../../src/theme';
import { countText, moved } from '../../src/workout/logging';
import { useSave } from '../../src/workout/useSave';

type Question = { title: string; lines: string[]; label: string; run: () => Promise<unknown> };

let drafted = 0;
/** A day of a draft. It gets its real ID when the split is saved. */
const draftDay = (kind: DayKind) => ({ id: `draft ${drafted++}`, kind });

/**
 * Makes or edits a split, all on one screen. A new one is only a draft until "Save split", or until
 * a day is opened to add exercises, which saves it first. From then on, the address holds its ID and
 * every change saves itself.
 */
export default function EditSplitScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useLoad(
    useCallback(
      async (db: Db) => ({ id, split: id === undefined ? null : await getSplit(db, id) }),
      [id],
    ),
  );
  const { save, error } = useSave();
  const names = useSave();
  /** The days of a split that isn't saved yet. */
  const [draft, setDraft] = useState<{ id: string; kind: DayKind }[]>([]);
  /** What was typed as the name, or null while the split names itself. */
  const [typed, setTyped] = useState<string | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);

  const body = () => {
    if (state.status !== 'ready') return <LoadStatus state={state} />;
    // Just saved for the first time: what is loaded is still the draft.
    if (state.data.id !== id) return <LoadStatus state={{ status: 'loading' }} />;
    const { db, reload } = state;
    const data = state.data.split;
    if (id !== undefined && data === null) {
      return <AppText tone="muted">This split isn&apos;t here anymore.</AppText>;
    }
    const named = nameDays(draft.map((d) => d.kind));
    const days = data
      ? data.days
      : draft.map((d, i) => ({
          ...d,
          name: named[i]?.name ?? '',
          routineId: null,
          exercises: [],
        }));
    const ids = days.map((d) => d.id);
    const autoName = splitName(days);
    const name = typed ?? (data === null ? autoName : data.split.name);
    const full = days.length >= MAX_DAYS;
    const trains = days.some(isTraining);
    /** Saves a change to a saved split, or makes it to the draft. */
    const change = (work: () => Promise<unknown>, toDraft: () => void) => {
      if (data === null) return toDraft();
      void save(async () => {
        await work();
        await reload();
      });
    };
    const splitId = data?.split.id ?? '';
    const create = () => createSplit(db, { name: typed ?? '', kinds: draft.map((d) => d.kind) });

    const pattern = (kinds: readonly DayKind[]) => {
      if (days.map((d) => d.kind).join() === kinds.join()) return;
      const run = () => setSplitPattern(db, splitId, kinds);
      const lost = lostLists(days, kinds);
      if (lost.length === 0) return change(run, () => setDraft(kinds.map(draftDay)));
      setQuestion({
        title: 'Change the pattern?',
        lines: [`The exercises you picked for ${lost.join(', ')} would be deleted.`],
        label: 'Change pattern',
        run,
      });
    };
    const remove = (i: number) => {
      const day = days[i];
      if (day === undefined) return;
      const run = () => removeSplitDay(db, day.id);
      const shared = days.filter((d) => d.routineId === day.routineId).length > 1;
      if (day.exercises.length === 0 || shared) {
        return change(run, () => setDraft((all) => all.filter((d) => d.id !== day.id)));
      }
      setQuestion({
        title: `Remove ${day.name}?`,
        lines: [
          `Its ${countText(day.exercises.length, 'exercise')} go with it. Past workouts are kept.`,
        ],
        label: 'Remove day',
        run,
      });
    };
    const move = (dayId: string, by: -1 | 1) => () => {
      const order = moved(ids, dayId, by);
      change(
        () => reorderSplitDays(db, splitId, order),
        () => setDraft((all) => order.flatMap((o) => all.filter((d) => d.id === o))),
      );
    };
    const open = (i: number) =>
      void save(async () => {
        const saved = data ?? (await create());
        const day = saved.days[i];
        if (day === undefined) return;
        if (data === null) router.setParams({ id: saved.split.id });
        router.push({
          pathname: '/split/day/[id]',
          params: { id: day.id, split: saved.split.id },
        });
      });
    const trainingDays = days.filter(isTraining).length;
    const preset = findPreset(data?.split.presetKey ?? null);

    return (
      <>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={keyboardDismissMode}
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.section}>
            <AppText variant="label" tone="muted" accessibilityRole="header">
              Quick patterns
            </AppText>
            <View style={styles.chips}>
              {QUICK_PATTERNS.map((q) => (
                <Chip
                  key={q.label}
                  label={q.label}
                  accessibilityLabel={patternText(q.kinds)}
                  onPress={() => pattern(q.kinds)}
                />
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <AppText
              variant="label"
              tone="muted"
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
            >
              {full
                ? `${MAX_DAYS} of ${MAX_DAYS} days · remove one to add another`
                : `Add days in order · ${days.length} of ${MAX_DAYS}`}
            </AppText>
            <View style={styles.chips}>
              {DAY_KINDS.map((kind) => (
                <Chip
                  key={kind}
                  label={KIND_NAMES[kind]}
                  accessibilityLabel={`Add ${KIND_NAMES[kind]}`}
                  disabled={full}
                  onPress={() =>
                    change(
                      () => addSplitDay(db, splitId, kind),
                      () =>
                        setDraft((all) => (all.length < MAX_DAYS ? [...all, draftDay(kind)] : all)),
                    )
                  }
                />
              ))}
            </View>
          </View>
          {days.length > 0 ? (
            <View style={styles.section}>
              {days.map((day, i) => (
                <SplitDayRow
                  key={day.id}
                  index={i}
                  name={day.name}
                  detail={
                    !isTraining(day)
                      ? 'No workout'
                      : day.exercises.length === 0
                        ? 'Tap to pick exercises'
                        : countText(day.exercises.length, 'exercise')
                  }
                  onPress={isTraining(day) ? () => open(i) : undefined}
                  onUp={i > 0 ? move(day.id, -1) : undefined}
                  onDown={i < days.length - 1 ? move(day.id, 1) : undefined}
                  // A saved split always has a day to train on. A draft is checked on saving.
                  onRemove={
                    data !== null && isTraining(day) && trainingDays === 1
                      ? undefined
                      : () => remove(i)
                  }
                />
              ))}
              <TextField
                label="Name"
                value={name}
                maxLength={60}
                returnKeyType="done"
                hint="Named after its days. You can type your own."
                onChangeText={(text) => {
                  setTyped(text);
                  if (data) void names.queue(() => renameSplit(db, splitId, text));
                }}
                onBlur={() => {
                  if (typed?.trim() !== '') return;
                  // Left blank: it names itself again.
                  setTyped(null);
                  void reload();
                }}
              />
            </View>
          ) : null}
          {data ? (
            <View>
              {preset ? (
                <TextLink
                  label={`Reset to the original ${preset.name}`}
                  onPress={() =>
                    setQuestion({
                      title: `Reset ${name}?`,
                      lines: [
                        'Your changes to its name, days and exercises are lost, and it starts again from day 1.',
                        'Past workouts are kept.',
                      ],
                      label: 'Reset split',
                      run: async () => {
                        await resetSplit(db, splitId);
                        setTyped(null);
                      },
                    })
                  }
                />
              ) : null}
              <TextLink
                label="Delete split"
                onPress={() =>
                  setQuestion({
                    title: `Delete ${name}?`,
                    lines: ['Its days are deleted. Past workouts are kept.'],
                    label: 'Delete split',
                    run: async () => {
                      await deleteSplit(db, splitId);
                      router.dismissTo('/workout');
                    },
                  })
                }
              />
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          {error || names.error ? (
            <InlineMessage tone="error">{error ?? names.error ?? ''}</InlineMessage>
          ) : null}
          <Button
            label={
              trains
                ? data
                  ? 'Done'
                  : 'Save split'
                : days.length === 0
                  ? 'Add a day first'
                  : 'Add a day that isn’t rest'
            }
            disabled={!trains}
            onPress={() =>
              void save(async () => {
                if (data === null) await create();
                router.dismissTo('/workout');
              })
            }
          />
        </View>
      </>
    );
  };

  return (
    <View style={styles.fill}>
      <Screen
        title={id === undefined ? 'Make your own' : 'Edit split'}
        layout="fixed"
        bottomInset
        leading={<BackButton fallback={stackFallback('split')} />}
      >
        {body()}
      </Screen>
      {question ? (
        <ActionDialog
          title={question.title}
          lines={question.lines}
          actions={[
            { label: 'Keep it', onPress: () => setQuestion(null) },
            {
              label: question.label,
              onPress: () => {
                setQuestion(null);
                void save(async () => {
                  await question.run();
                  if (state.status === 'ready') await state.reload();
                });
              },
            },
          ]}
          onCancel={() => setQuestion(null)}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, minHeight: 0 },
    content: { gap: t.space.md, paddingBottom: t.space.lg },
    section: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    footer: { gap: t.space.sm, paddingBottom: t.space.sm },
  });
