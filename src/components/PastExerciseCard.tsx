import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { MuscleKey, SetRecord } from '../db/types';
import { setNumbers, type PageExercise } from '../history/detail';
import { MUSCLE_NAMES } from '../library/labels';
import { useTheme, type Theme } from '../theme';
import { setText } from '../workout/format';
import { countText } from '../workout/logging';
import { AppText } from './AppText';
import { Icon } from './icons/Icon';

export type PastExerciseCardProps = {
  item: PageExercise;
  /** The muscle picked above, if any. The card says what it did for it. */
  muscle: MuscleKey | null;
  /** The page has opened. From then on, a set that changes fades to its new values. */
  settled: boolean;
  onSet: (set: SetRecord, title: string) => void;
  onAdd: () => void;
};

/** One exercise of a finished workout. It only reads, until a set is tapped. */
export function PastExerciseCard({ item, muscle, settled, onSet, onAdd }: PastExerciseCardProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { exercise, sets, byMuscle } = item;
  const numbers = setNumbers(sets);
  const trained = muscle === null ? 0 : (byMuscle[muscle] ?? 0);
  return (
    <View style={[styles.card, trained > 0 && styles.trained]}>
      <View style={styles.heading}>
        <AppText variant="bodyStrong" accessibilityRole="header" style={styles.fill}>
          {exercise.name}
        </AppText>
        {muscle !== null && trained > 0 ? (
          <AppText
            variant="labelStrong"
            accessibilityLabel={`${countText(trained, 'hard set')} for ${MUSCLE_NAMES[muscle]}`}
            style={styles.digits}
          >
            {`${MUSCLE_NAMES[muscle]} ${trained}`}
          </AppText>
        ) : null}
      </View>
      {sets.map((set, i) => {
        const number = numbers[i] ?? null;
        const warmup = set.setType === 'warmup';
        const title = number !== null ? `Set ${number}` : warmup ? 'Warmup' : 'Drop set';
        const text = setText(set, exercise);
        const [load, ...rest] = text.split(' · ');
        return (
          <Pressable
            key={set.id}
            onPress={() => onSet(set, title)}
            accessibilityRole="button"
            accessibilityLabel={`${title}: ${text}`}
            accessibilityHint="Changes or deletes this set"
            style={({ pressed }) => [styles.set, pressed && styles.pressed]}
          >
            <AppText variant="label" tone="muted" style={styles.number}>
              {number ?? ''}
            </AppText>
            {/* New text fades in where the old text was. */}
            <Animated.View
              key={text}
              entering={settled ? FadeIn.duration(t.motion.durationBase) : undefined}
              style={styles.fill}
            >
              <AppText
                variant={warmup ? 'label' : 'body'}
                tone={warmup ? 'muted' : 'default'}
                style={styles.digits}
              >
                {load}
                <AppText variant={warmup ? 'label' : 'body'} tone="muted" style={styles.digits}>
                  {rest.map((part) => ` · ${part}`).join('')}
                </AppText>
              </AppText>
            </Animated.View>
          </Pressable>
        );
      })}
      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel={`Add a missed set of ${exercise.name}`}
        style={({ pressed }) => [styles.set, pressed && styles.pressed]}
      >
        <View style={styles.plus}>
          <Icon name="plus" size={t.space.md} color={t.colors.textMuted} />
        </View>
        <AppText variant="label" tone="muted">
          Add a missed set
        </AppText>
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.surface,
      paddingHorizontal: t.space.sm,
      paddingTop: t.space.md,
      paddingBottom: t.space.xs,
    },
    trained: { borderColor: t.colors.primary },
    heading: {
      flexDirection: 'row',
      gap: t.space.sm,
      paddingHorizontal: t.space.sm,
      paddingBottom: t.space.xs,
    },
    fill: { flex: 1 },
    set: {
      minHeight: t.layout.minTouchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.md,
    },
    number: { width: t.space.md, fontVariant: ['tabular-nums'] },
    plus: { width: t.space.md },
    digits: { fontVariant: ['tabular-nums'] },
    pressed: { backgroundColor: t.colors.surfaceRaised },
  });
