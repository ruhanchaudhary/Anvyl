import { useMemo, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import type { Exercise, Rir, WeightUnit } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { weightStep } from '../workout/format';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { NumberStepper } from './NumberStepper';
import { RirPicker } from './RirPicker';

/** The set being typed in. Nothing is saved until it is logged. */
export type SetDraft = {
  weight: number | null;
  weightUnit: WeightUnit;
  reps: number | null;
  rir: Rir | null;
};

export type SetLoggerProps = {
  exercise: Exercise;
  /** 1 for the exercise's first set. */
  setNumber: number;
  draft: SetDraft;
  onChange: (draft: SetDraft) => void;
  onLog: () => void;
  onAddExercise: () => void;
};

const MAX_WEIGHT = 9999;
const MAX_REPS = 999;

/** The active set: large controls for weight, reps and RIR, and the button that saves it. */
export function SetLogger({
  exercise,
  setNumber,
  draft,
  onChange,
  onLog,
  onAddExercise,
}: SetLoggerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [typing, setTyping] = useState({ weight: true, reps: true });

  const log = () => {
    // Closes the keyboard so the anvil can be seen, and shows what is wrong with a bad number.
    Keyboard.dismiss();
    // A bad number was just put back to the old one. Don't log that one unseen: ask for a second tap.
    if (typing.weight && typing.reps) onLog();
    else setTyping({ weight: true, reps: true });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.heading}>
        <AppText variant="heading" numberOfLines={2} style={styles.name}>
          {exercise.name}
        </AppText>
        <AppText variant="label" tone="muted">
          Set {setNumber}
        </AppText>
        <IconButton icon="plus" accessibilityLabel="Add exercise" onPress={onAddExercise} />
      </View>
      <NumberStepper
        label="Weight"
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
        value={draft.reps}
        onChange={(reps) => onChange({ ...draft, reps })}
        onTyping={(valid) => setTyping((v) => ({ ...v, reps: valid }))}
        step={1}
        min={0}
        max={MAX_REPS}
        unit="reps"
        integer
      />
      <RirPicker value={draft.rir} onChange={(rir) => onChange({ ...draft, rir })} />
      <Button
        label={draft.reps === null ? 'Enter reps to log' : 'Log set'}
        disabled={draft.reps === null}
        onPress={log}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    heading: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    name: { flex: 1 },
  });
