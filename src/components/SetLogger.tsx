import { useMemo, useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import type { Exercise, Targets } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { weightLabel, weightStep } from '../workout/format';
import { missing, type SetDraft } from '../workout/logging';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { NumberStepper } from './NumberStepper';
import { RirPicker } from './RirPicker';

export type SetLoggerProps = {
  exercise: Exercise;
  /** Such as "Set 1 of 2". See `setTitle`. */
  title: string;
  /** What today's plan asks for. Only shown: nothing is logged from it. */
  targets: Targets;
  draft: SetDraft;
  onChange: (draft: SetDraft) => void;
  /** Logs the set, or saves the changes to one already logged. */
  onSave: () => void;
  /** Given while a logged set is being changed. */
  editing?: {
    onCancel: () => void;
    onDelete: () => void;
    /** Left out at the first or last place. */
    onUp?: () => void;
    onDown?: () => void;
  };
  /** What was done last time, under the name. */
  last: ReactNode;
  /** The rest timer, right under the save button. */
  rest: ReactNode;
  /** Shown under the set controls. Left out until the first set is logged. */
  next?: { label: string; onPress: () => void };
  rirExplained: boolean;
  onExplainRir: () => void;
};

const MAX_WEIGHT = 9999;
const MAX_REPS = 999;

/** The active set: large controls for weight, reps and RIR, and the button that saves it. */
export function SetLogger({
  exercise,
  title,
  targets,
  draft,
  onChange,
  onSave,
  editing,
  last,
  rest,
  next,
  rirExplained,
  onExplainRir,
}: SetLoggerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [typing, setTyping] = useState({ weight: true, reps: true });
  const needs = missing(exercise.loadType, draft);
  const warmup = draft.setType === 'warmup';

  const save = () => {
    // Closes the keyboard so the anvil can be seen, and shows what is wrong with a bad number.
    Keyboard.dismiss();
    // A bad number was just put back to the old one. Don't log that one unseen: ask for a second tap.
    if (typing.weight && typing.reps) onSave();
    else setTyping({ weight: true, reps: true });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <AppText variant="heading" numberOfLines={2} style={styles.fill}>
          {exercise.name}
        </AppText>
        <AppText variant="label" tone="muted">
          {title}
        </AppText>
      </View>
      {last}
      <NumberStepper
        label={weightLabel(exercise)}
        value={draft.weight}
        onChange={(weight) => onChange({ ...draft, weight })}
        onTyping={(valid) => setTyping((v) => ({ ...v, weight: valid }))}
        step={weightStep(exercise, draft.weightUnit)}
        min={0}
        max={MAX_WEIGHT}
        unit={draft.weightUnit}
      />
      <NumberStepper
        label="Reps"
        note={
          targets.repMin !== null && targets.repMax !== null
            ? `target ${targets.repMin}–${targets.repMax}`
            : undefined
        }
        value={draft.reps}
        onChange={(reps) => onChange({ ...draft, reps })}
        onTyping={(valid) => setTyping((v) => ({ ...v, reps: valid }))}
        step={1}
        min={0}
        max={MAX_REPS}
        unit="reps"
        integer
      />
      <RirPicker
        value={draft.rir}
        target={targets.rir}
        onChange={(rir) => onChange({ ...draft, rir })}
        explained={rirExplained}
        onExplain={onExplainRir}
      />
      <View style={styles.save}>
        <Chip
          label="Warmup"
          selected={warmup}
          onPress={() => onChange({ ...draft, setType: warmup ? 'working' : 'warmup' })}
        />
        <View style={styles.fill}>
          <Button
            label={
              needs !== null
                ? `Enter ${needs}`
                : editing
                  ? 'Save changes'
                  : warmup
                    ? 'Log warmup'
                    : 'Log set'
            }
            disabled={needs !== null}
            onPress={save}
          />
        </View>
      </View>
      {rest}
      {editing ? (
        <View style={styles.chips}>
          <Chip label="Cancel" onPress={editing.onCancel} />
          <Chip label="Delete set" onPress={editing.onDelete} />
          <Chip
            label="Move up"
            disabled={editing.onUp === undefined}
            onPress={() => editing.onUp?.()}
          />
          <Chip
            label="Move down"
            disabled={editing.onDown === undefined}
            onPress={() => editing.onDown?.()}
          />
        </View>
      ) : null}
      {/* The rest timer keeps it far enough that a tired hand can't hit it for "Log set". */}
      {next ? <Button label={next.label} variant="secondary" onPress={next.onPress} /> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    heading: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    fill: { flex: 1 },
    save: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  });
