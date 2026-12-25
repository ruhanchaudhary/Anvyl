import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { SplitDetail } from '../db';
import { isTraining } from '../splits/pattern';
import { dayTitle, nextDayIndex } from '../splits/plan';
import { useTheme, type Theme } from '../theme';
import { countText } from '../workout/logging';
import { AppText } from './AppText';
import { Button } from './Button';
import { TextLink } from './TextLink';

export type SplitStartProps = {
  /** The split in use, or null before one is chosen. */
  split: SplitDetail | null;
  /** Starts a workout from a day, or an empty one. Until then nothing is saved. */
  onStart: (dayId: string | null) => void;
};

/** What the anvil opens when no workout is in progress: pick today's day. */
export function SplitStart({ split, onStart }: SplitStartProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  if (split === null) {
    return (
      <View style={styles.list}>
        <Button label="Choose a split" onPress={() => router.push('/split/choose')} />
        <Button
          label="Make your own"
          variant="secondary"
          onPress={() => router.push('/split/edit')}
        />
        <TextLink label="Start without a split" onPress={() => onStart(null)} />
      </View>
    );
  }
  const next = nextDayIndex(split.days, split.lastDayId);
  return (
    <View style={styles.list}>
      <AppText variant="heading" accessibilityRole="header" style={styles.name}>
        {split.split.name}
      </AppText>
      {split.days.map((day, i) => {
        const isNext = i === next;
        const title = dayTitle(i, day.name);
        if (!isTraining(day)) {
          return (
            <View key={day.id} style={styles.rest}>
              <AppText tone="muted">{title}</AppText>
            </View>
          );
        }
        const count = day.exercises.length;
        const detail = `${isNext ? 'Next · ' : ''}${count === 0 ? 'No exercises saved yet' : countText(count, 'exercise')}`;
        return (
          <Pressable
            key={day.id}
            onPress={() => onStart(day.id)}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${detail}`}
            accessibilityHint="Starts this workout"
            style={({ pressed }) => [
              styles.day,
              isNext && styles.next,
              pressed && (isNext ? styles.nextPressed : styles.pressed),
            ]}
          >
            <AppText variant="bodyStrong" tone={isNext ? 'onPrimary' : 'default'}>
              {title}
            </AppText>
            <AppText
              variant={isNext ? 'labelStrong' : 'label'}
              tone={isNext ? 'onPrimary' : 'muted'}
            >
              {detail}
            </AppText>
          </Pressable>
        );
      })}
      <View style={styles.links}>
        <TextLink label="Change split" onPress={() => router.push('/split/choose')} />
        <TextLink
          label="Edit split"
          onPress={() => router.push({ pathname: '/split/edit', params: { id: split.split.id } })}
        />
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    list: { gap: t.space.sm, paddingTop: t.space.sm },
    name: { textAlign: 'center' },
    day: {
      minHeight: t.layout.buttonHeight,
      justifyContent: 'center',
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.sm,
      borderRadius: t.radius.card,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      backgroundColor: t.colors.surface,
    },
    rest: {
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: t.space.md,
    },
    next: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    nextPressed: { backgroundColor: t.colors.primaryPressed },
    links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  });
