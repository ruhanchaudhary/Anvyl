import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Exercise } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { TickBox } from './TickBox';

export type SaveToDayProps = {
  dayName: string;
  /** The day has no exercises yet, so this sets it up. */
  empty: boolean;
  /** Done in this workout, but not on the day's list. */
  exercises: readonly Exercise[];
  onSave: (exerciseIds: string[]) => void;
  onSkip: () => void;
};

/** After a workout on a split day: offers to add what was new to that day. All start ticked. */
export function SaveToDay({ dayName, empty, exercises, onSave, onSkip }: SaveToDayProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const chosen = exercises.filter((e) => !left.has(e.id)).map((e) => e.id);
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        {`Save these to ${dayName}?`}
      </AppText>
      <AppText tone="muted">
        {empty
          ? `This sets up ${dayName} for next time.`
          : `They will be highlighted next time you do ${dayName}.`}
      </AppText>
      {exercises.map((e) => {
        const on = !left.has(e.id);
        return (
          <Pressable
            key={e.id}
            onPress={() =>
              setLeft((ids) => new Set(on ? [...ids, e.id] : [...ids].filter((id) => id !== e.id)))
            }
            accessibilityRole="checkbox"
            aria-checked={on}
            accessibilityLabel={e.name}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <AppText style={styles.fill}>{e.name}</AppText>
            <TickBox on={on} />
          </Pressable>
        );
      })}
      <View style={styles.buttons}>
        <View style={styles.fill}>
          <Button label="Not now" variant="secondary" onPress={onSkip} />
        </View>
        <View style={styles.fill}>
          <Button label="Save" disabled={chosen.length === 0} onPress={() => onSave(chosen)} />
        </View>
      </View>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.layout.minTouchTarget,
      borderRadius: t.radius.sm,
    },
    pressed: { backgroundColor: t.colors.surfacePressed },
    fill: { flex: 1 },
    buttons: { flexDirection: 'row', gap: t.space.sm },
  });
