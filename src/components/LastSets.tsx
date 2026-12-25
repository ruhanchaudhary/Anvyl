import { useCallback, useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { LastSession } from '../db';
import type { Exercise } from '../db/types';
import { useTheme, type Theme } from '../theme';
import { setText } from '../workout/format';
import { dateText } from '../workout/lastSets';
import { AppText } from './AppText';

export type LastSetsProps = {
  exercise: Exercise;
  /** Null if this exercise was never logged before, undefined while that is being read. */
  last: LastSession | null | undefined;
  /** The set that matches the one being entered, if any. */
  match: number | null;
  now: Date;
};

/**
 * What was done the last time, on one line that scrolls sideways, so many sets never push "Log set"
 * down. The matching set is outlined, has an arrow, and is scrolled into view.
 */
export function LastSets({ exercise, last, match, now }: LastSetsProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const places = useRef(new Map<number, number>());
  const show = useCallback((i: number | null) => {
    const x = i === null ? undefined : places.current.get(i);
    if (x !== undefined) scroller.current?.scrollTo({ x, animated: false });
  }, []);
  useEffect(() => show(match), [show, match]);

  if (last === undefined) return <View style={styles.line} />;
  if (last === null) {
    return (
      <View style={styles.line}>
        <AppText variant="label" tone="muted">
          First time logging this
        </AppText>
      </View>
    );
  }
  const date = dateText(last.localDate, now);
  const spoken = last.sets.map(
    (s, i) => `Set ${i + 1}${i === match ? ', the one you are on' : ''}: ${setText(s, exercise)}`,
  );
  return (
    <View
      style={styles.line}
      accessible
      accessibilityLabel={`Last time, ${date}. ${spoken.join('. ')}`}
    >
      <AppText variant="label" tone="muted">
        {date}
      </AppText>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.fill}
        contentContainerStyle={styles.sets}
      >
        {last.sets.map((set, i) => (
          <View
            key={set.id}
            onLayout={(e) => {
              places.current.set(i, e.nativeEvent.layout.x);
              if (i === match) show(i);
            }}
            style={[styles.set, i === match && styles.match]}
          >
            <AppText
              variant={i === match ? 'labelStrong' : 'label'}
              tone={i === match ? 'default' : 'muted'}
            >
              {`${i === match ? '▸ ' : ''}${setText(set, exercise)}`}
            </AppText>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: t.layout.lastSets,
    },
    fill: { flex: 1 },
    sets: { gap: t.space.xs, alignItems: 'center' },
    set: {
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.pill,
      borderWidth: t.layout.hairline,
      borderColor: 'transparent',
    },
    match: { borderColor: t.colors.borderStrong },
  });
