import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { ActionDialog, type ActionDialogProps } from '../../src/components/ActionDialog';
import { AppText } from '../../src/components/AppText';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { EditableRow } from '../../src/components/EditableRow';
import { InlineMessage } from '../../src/components/InlineMessage';
import { LoadStatus } from '../../src/components/LoadStatus';
import { NameField } from '../../src/components/NameField';
import { Screen } from '../../src/components/Screen';
import {
  addSplitDay,
  deleteSplit,
  getSplit,
  removeSplitDay,
  renameSplit,
  reorderSplitDays,
  resetSplit,
  type Db,
} from '../../src/db';
import { useLoad } from '../../src/db/useLoad';
import { stackFallback } from '../../src/navigation/routes';
import { dayTitle, MAX_DAYS } from '../../src/splits/plan';
import { findPreset } from '../../src/splits/presets';
import { countText, moved } from '../../src/workout/logging';
import { useSave } from '../../src/workout/useSave';

type Question = Omit<ActionDialogProps, 'onCancel' | 'actions'> & {
  label: string;
  run: () => Promise<unknown>;
};

/** Edits a split: its name, and its days and their order. Every change saves right away. */
export default function EditSplitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useLoad(useCallback((db: Db) => getSplit(db, id), [id]));
  const { save, error } = useSave();
  const names = useSave();
  const [question, setQuestion] = useState<Question | null>(null);
  /** Changes when the saved name is replaced, so the field shows the new one. */
  const [resets, setResets] = useState(0);

  const body = () => {
    if (state.status !== 'ready') return <LoadStatus state={state} />;
    const { db, data, reload } = state;
    if (data === null) return <AppText tone="muted">This split isn&apos;t here anymore.</AppText>;
    const { split, days } = data;
    const change = (work: () => Promise<unknown>) =>
      void save(async () => {
        await work();
        await reload();
      });
    const ids = days.map((d) => d.id);
    const preset = findPreset(split.presetKey);
    return (
      <>
        <NameField
          key={resets}
          label="Split name"
          initial={split.name}
          onSave={(name) => names.queue(() => renameSplit(db, split.id, name))}
        />
        {days.map((day, i) => {
          const title = dayTitle(i, day.name);
          const order = (by: -1 | 1) => () =>
            change(() => reorderSplitDays(db, split.id, moved(ids, day.id, by)));
          const remove = () => removeSplitDay(db, day.id);
          return (
            <EditableRow
              key={day.id}
              title={title}
              detail={
                day.exercises.length === 0
                  ? 'No exercises yet · tap to add'
                  : countText(day.exercises.length, 'exercise')
              }
              onPress={() =>
                router.push({
                  pathname: '/split/day/[id]',
                  params: { id: day.id, split: split.id },
                })
              }
              onUp={i > 0 ? order(-1) : undefined}
              onDown={i < days.length - 1 ? order(1) : undefined}
              onRemove={
                days.length === 1
                  ? undefined
                  : day.exercises.length === 0
                    ? () => change(remove)
                    : () =>
                        setQuestion({
                          title: `Remove ${title}?`,
                          lines: [
                            `Its ${countText(day.exercises.length, 'exercise')} go with it. Past workouts are kept.`,
                          ],
                          label: 'Remove day',
                          run: remove,
                        })
              }
            />
          );
        })}
        {days.length < MAX_DAYS ? (
          <Button
            label="Add day"
            variant="secondary"
            onPress={() => change(() => addSplitDay(db, split.id))}
          />
        ) : (
          <AppText tone="muted">A split has at most {MAX_DAYS} days.</AppText>
        )}
        {error || names.error ? (
          <InlineMessage tone="error">{error ?? names.error ?? ''}</InlineMessage>
        ) : null}
        <Button label="Done" onPress={() => router.dismissTo('/workout')} />
        {preset ? (
          <Button
            label={`Reset to the original ${preset.name}`}
            variant="secondary"
            onPress={() =>
              setQuestion({
                title: `Reset ${split.name}?`,
                lines: [
                  'Your changes to its name, days and exercises are lost, and it starts again from day 1.',
                  'Past workouts are kept.',
                ],
                label: 'Reset split',
                run: async () => {
                  await resetSplit(db, split.id);
                  await reload();
                  setResets((n) => n + 1);
                },
              })
            }
          />
        ) : null}
        <Button
          label="Delete split"
          variant="secondary"
          onPress={() =>
            setQuestion({
              title: `Delete ${split.name}?`,
              lines: ['Its days are deleted. Past workouts are kept.'],
              label: 'Delete split',
              run: async () => {
                await deleteSplit(db, split.id);
                router.dismissTo('/workout');
              },
            })
          }
        />
      </>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Edit split"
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
