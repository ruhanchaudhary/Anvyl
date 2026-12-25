import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { EQUIPMENT, MUSCLE_KEYS, type Exercise } from '../db/types';
import { EQUIPMENT_NAMES, MUSCLE_NAMES, muscleList, primaryMuscles } from '../library/labels';
import {
  filterExercises,
  isFiltering,
  NO_FILTER,
  toggle,
  type ExerciseFilter,
} from '../library/search';
import type { SplitPlace } from '../splits/plan';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon } from './icons/Icon';
import { keyboardDismissMode } from './keyboard';
import { TextField } from './TextField';

export type ExerciseListProps = {
  /** Everything to choose from. Include hidden exercises only if they should be reachable. */
  exercises: readonly Exercise[];
  onSelect: (exercise: Exercise) => void;
  /** Listed before all others, such as the user's split. */
  first?: ReadonlyMap<string, SplitPlace>;
  /** Exercises shown with a star, a red outline and `markText`. */
  marked?: { has: (id: string) => boolean };
  markText?: string;
  /** Called with the search text, which may be empty, to start a new exercise. */
  onCreate: (name: string) => void;
};

type Panel = 'muscles' | 'equipment';

/**
 * A searchable, filterable list of exercises. The library opens an exercise's page with it, and
 * a workout can use it to pick one. It fills its parent and scrolls itself, so put it in a
 * `Screen` with `layout="fixed"`.
 */
export function ExerciseList({
  exercises,
  onSelect,
  onCreate,
  first,
  marked,
  markText = 'In your split',
}: ExerciseListProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [filter, setFilter] = useState<ExerciseFilter>(NO_FILTER);
  const [panel, setPanel] = useState<Panel | null>(null);
  const change = (part: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...part }));

  const hiddenCount = exercises.filter((e) => e.isArchived).length;
  // Once the last hidden exercise is shown again, go back to the normal list.
  const active = useMemo(
    () => ({ ...filter, hidden: filter.hidden && hiddenCount > 0 }),
    [filter, hiddenCount],
  );
  // The search box and chips update at once; the list follows when there is time to draw it.
  const shown = useDeferredValue(active);
  const results = useMemo(
    () => filterExercises(exercises, shown, first),
    [exercises, shown, first],
  );
  // Only looked for when nothing visible matches.
  const hiddenMatches = useMemo(
    () =>
      results.length > 0 || shown.hidden
        ? 0
        : filterExercises(exercises, { ...shown, hidden: true }).length,
    [results, exercises, shown],
  );
  const query = shown.query.trim();

  // Rows keep the same callback, so typing or a new `onSelect` doesn't redraw every one of them.
  const latestSelect = useRef(onSelect);
  useEffect(() => {
    latestSelect.current = onSelect;
  }, [onSelect]);
  const selectLatest = useCallback((e: Exercise) => latestSelect.current(e), []);
  const renderItem = useCallback(
    ({ item }: { item: Exercise }) => (
      <ExerciseRow
        exercise={item}
        mark={marked?.has(item.id) === true ? markText : null}
        styles={styles}
        onSelect={selectLatest}
      />
    ),
    [styles, selectLatest, marked, markText],
  );

  const togglePanel = (p: Panel) => setPanel((open) => (open === p ? null : p));
  const muscleChips = panel === 'muscles' ? MUSCLE_KEYS : active.muscles;
  const equipmentChips = panel === 'equipment' ? EQUIPMENT : active.equipment;

  const header = (
    <View style={styles.header}>
      <View style={styles.chips}>
        <Chip
          label="Muscle"
          accessibilityLabel="Filter by muscle"
          expanded={panel === 'muscles'}
          onPress={() => togglePanel('muscles')}
        />
        <Chip
          label="Equipment"
          accessibilityLabel="Filter by equipment"
          expanded={panel === 'equipment'}
          onPress={() => togglePanel('equipment')}
        />
        {hiddenCount > 0 ? (
          <Chip
            label={`Hidden (${hiddenCount})`}
            selected={active.hidden}
            onPress={() => change({ hidden: !active.hidden })}
          />
        ) : null}
      </View>
      {panel === 'muscles' ? (
        <AppText variant="caption" tone="muted">
          Shows exercises where this is a primary muscle.
        </AppText>
      ) : null}
      {muscleChips.length + equipmentChips.length > 0 ? (
        <View style={styles.chips}>
          {muscleChips.map((m) => (
            <Chip
              key={m}
              label={MUSCLE_NAMES[m]}
              selected={active.muscles.includes(m)}
              onPress={() => change({ muscles: toggle(active.muscles, m) })}
            />
          ))}
          {equipmentChips.map((e) => (
            <Chip
              key={e}
              label={EQUIPMENT_NAMES[e]}
              selected={active.equipment.includes(e)}
              onPress={() => change({ equipment: toggle(active.equipment, e) })}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.countRow}>
        <AppText variant="label" tone="muted" accessibilityLiveRegion="polite" style={styles.count}>
          {results.length === 1 ? '1 exercise' : `${results.length} exercises`}
        </AppText>
        {isFiltering(active) ? (
          <Chip
            label="Clear all"
            accessibilityLabel="Clear search and filters"
            onPress={() => {
              setFilter(NO_FILTER);
              setPanel(null);
            }}
          />
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.fill}>
      <TextField
        label="Search exercises"
        hideLabel
        placeholder="Search by name or nickname"
        value={filter.query}
        onChangeText={(text) => change({ query: text })}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <FlatList
        style={styles.fill}
        contentContainerStyle={styles.listContent}
        data={results}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={keyboardDismissMode}
        automaticallyAdjustKeyboardInsets
        initialNumToRender={15}
        // Three screens of rows each way. The default, ten, would keep nearly the whole list drawn.
        windowSize={7}
        ListHeaderComponent={header}
        renderItem={renderItem}
        ListEmptyComponent={
          <NoMatches
            query={query}
            hiddenMatches={hiddenMatches}
            onShowHidden={() => change({ hidden: true })}
            onCreate={() => onCreate(query)}
          />
        }
      />
    </View>
  );
}

const ExerciseRow = memo(function ExerciseRow({
  exercise,
  mark,
  styles,
  onSelect,
}: {
  exercise: Exercise;
  /** Says why the row is outlined, or null if it isn't. */
  mark: string | null;
  styles: ReturnType<typeof makeStyles>;
  onSelect: (exercise: Exercise) => void;
}) {
  const t = useTheme();
  const details = [EQUIPMENT_NAMES[exercise.equipment], muscleList(primaryMuscles(exercise))];
  if (exercise.isCustom) details.push('Custom');
  const detail = details.filter((d) => d !== '').join(' · ');
  return (
    <Pressable
      onPress={() => onSelect(exercise)}
      accessibilityRole="button"
      accessibilityLabel={`${exercise.name}, ${mark === null ? '' : `${mark}, `}${detail}`}
      style={({ pressed }) => [
        styles.row,
        mark !== null && styles.marked,
        pressed && styles.rowPressed,
      ]}
    >
      {mark === null ? null : <Icon name="star" color={t.colors.highlight} />}
      <View style={styles.rowText}>
        <AppText variant="bodyStrong">{exercise.name}</AppText>
        {mark === null ? null : <AppText variant="labelStrong">{mark}</AppText>}
        <AppText variant="label" tone="muted">
          {detail}
        </AppText>
      </View>
      <Icon name="chevronRight" color={t.colors.textMuted} />
    </Pressable>
  );
});

function NoMatches({
  query,
  hiddenMatches,
  onShowHidden,
  onCreate,
}: {
  query: string;
  hiddenMatches: number;
  onShowHidden: () => void;
  onCreate: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.empty}>
      <AppText tone="muted">
        {query === '' ? 'No exercises match these filters.' : `Nothing matches “${query}”.`}
      </AppText>
      {hiddenMatches > 0 ? (
        <Button
          label={
            hiddenMatches === 1 ? 'Show 1 hidden match' : `Show ${hiddenMatches} hidden matches`
          }
          variant="secondary"
          onPress={onShowHidden}
        />
      ) : null}
      <Button
        label={query === '' ? 'Create an exercise' : `Create “${query}”`}
        onPress={onCreate}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, minHeight: 0 },
    listContent: { paddingBottom: t.space.xxl },
    header: { gap: t.space.sm, paddingTop: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    // Tall enough for the clear button, so the list doesn't jump when it appears.
    countRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      minHeight: t.layout.minTouchTarget,
    },
    count: { flex: 1 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingVertical: t.space.sm,
      minHeight: t.layout.stepperTarget,
      borderTopWidth: t.layout.hairline,
      borderTopColor: t.colors.border,
    },
    // The whole outline in place of the line above, inset so neighbors don't touch.
    marked: {
      marginBottom: t.space.sm,
      paddingHorizontal: t.space.md,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.highlight,
      borderTopColor: t.colors.highlight,
      borderRadius: t.radius.md,
    },
    rowPressed: { backgroundColor: t.colors.surfaceRaised },
    rowText: { flex: 1, gap: t.space.xs },
    empty: { gap: t.space.md, paddingTop: t.space.md },
  });
