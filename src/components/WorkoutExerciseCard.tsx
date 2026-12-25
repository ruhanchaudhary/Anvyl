import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Exercise, SetRecord } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { setText } from '../workout/format';
import { countText } from '../workout/logging';
import { AppText } from './AppText';
import { Card } from './Card';
import { Chip } from './Chip';
import { IconButton } from './IconButton';

export type WorkoutExerciseCardProps = {
  exercise: Exercise;
  /** The sets that are done, in order. */
  sets: readonly SetRecord[];
  /** How many sets today's plan asks for, if any. */
  targetSets: number | null;
  current: boolean;
  /** The set being changed, if it is one of these. */
  editingId: string | null;
  onSelect: () => void;
  onEdit: (set: SetRecord) => void;
  /** Left out for the first or last exercise. */
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
};

/** One exercise of the workout in progress, with its done sets. */
export function WorkoutExerciseCard({
  exercise,
  sets,
  targetSets,
  current,
  editingId,
  onSelect,
  onEdit,
  onUp,
  onDown,
  onRemove,
}: WorkoutExerciseCardProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <View style={styles.row}>
        <Pressable
          onPress={onSelect}
          accessibilityRole="button"
          accessibilityLabel={`${exercise.name}, ${countText(sets.length, 'set')} done`}
          accessibilityHint="Logs the next set of this exercise"
          accessibilityState={{ selected: current }}
          style={({ pressed }) => [styles.name, pressed && styles.pressed]}
        >
          <AppText variant="bodyStrong">{exercise.name}</AppText>
          {current ? (
            <AppText variant="labelStrong" tone="muted">
              Current exercise
            </AppText>
          ) : null}
        </Pressable>
        <IconButton
          icon="more"
          accessibilityLabel={`Options for ${exercise.name}`}
          onPress={() => setOpen((on) => !on)}
        />
      </View>
      {open ? (
        <View style={styles.chips}>
          <Chip label="Move up" disabled={onUp === undefined} onPress={() => onUp?.()} />
          <Chip label="Move down" disabled={onDown === undefined} onPress={() => onDown?.()} />
          <Chip label="Remove" accessibilityLabel={`Remove ${exercise.name}`} onPress={onRemove} />
        </View>
      ) : null}
      {sets.length === 0 ? (
        <AppText tone="muted">
          {targetSets === null ? 'No sets yet.' : `0 of ${countText(targetSets, 'set')} done.`}
        </AppText>
      ) : null}
      {sets.map((set, i) => (
        <Pressable
          key={set.id}
          onPress={() => onEdit(set)}
          accessibilityRole="button"
          accessibilityLabel={`Set ${i + 1}: ${setText(set, exercise)}`}
          accessibilityHint="Edits, moves or deletes this set"
          accessibilityState={{ selected: set.id === editingId }}
          style={({ pressed }) => [
            styles.set,
            set.id === editingId && styles.editing,
            pressed && styles.pressed,
          ]}
        >
          <AppText style={styles.setText}>{`${i + 1}.  ${setText(set, exercise)}`}</AppText>
          <AppText variant="label" tone="muted">
            {set.id === editingId ? 'Editing' : 'Edit'}
          </AppText>
        </Pressable>
      ))}
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    name: {
      flex: 1,
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      borderRadius: t.radius.sm,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    set: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: t.layout.minTouchTarget,
      borderTopWidth: t.layout.hairline,
      borderTopColor: t.colors.border,
    },
    setText: { flex: 1, fontVariant: ['tabular-nums'] },
    editing: { backgroundColor: t.colors.surfaceRaised },
    pressed: { backgroundColor: t.colors.surfacePressed },
  });
