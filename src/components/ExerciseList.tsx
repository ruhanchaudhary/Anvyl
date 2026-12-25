import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { EQUIPMENT, MUSCLE_KEYS, type Exercise, type MuscleKey } from '../db/types';
import { EQUIPMENT_NAMES, MUSCLE_NAMES, muscleList, primaryMuscles } from '../library/labels';
import {
  filterExercises,
  groupByMuscle,
  isFiltering,
  NO_FILTER,
  onlyMuscles,
  toggle,
  type ExerciseFilter,
} from '../library/search';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { Icon } from './icons/Icon';
import { keyboardDismissMode } from './keyboard';
import { TextField } from './TextField';
import { TickBox } from './TickBox';

export type ExerciseListProps = {
  /** Everything to choose from. Include hidden exercises only if they should be reachable. */
  exercises: readonly Exercise[];
  onSelect: (exercise: Exercise) => void;
  /** Listed before all others, such as today's day of the split. */
  first?: ReadonlyMap<string, number>;
  /** Exercises shown with a star, a red outline and "In your split". */
  marked?: { has: (id: string) => boolean };
  /** Makes it a list to tick: these are ticked, `onSelect` changes one, and muscles get headings. */
  picked?: ReadonlySet<string>;
  /** Shows only these muscles at first, with a way to show all. `name` says whose they are. */
  limit?: { name: string; muscles: readonly MuscleKey[] };
  /** Stays in view between the search field and the list. */
  pinned?: ReactNode;
  /** Above the filters. It scrolls with the list. */
  header?: ReactNode;
  /** Called with the search text, which may be empty, to start a new exercise. */
  onCreate: (name: string) => void;
};

type Row = { key: string; exercise: Exercise } | { key: string; heading: string };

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
  picked,
  limit,
  pinned,
  header: extra,
}: ExerciseListProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [filter, setFilter] = useState<ExerciseFilter>(NO_FILTER);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [showAll, setShowAll] = useState(false);
  const change = (part: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...part }));

  const hiddenCount = exercises.filter((e) => e.isArchived).length;
  // Once the last hidden exercise is shown again, go back to the normal list.
  const active = useMemo(
    () => ({ ...filter, hidden: filter.hidden && hiddenCount > 0 }),
    [filter, hiddenCount],
  );
  // The search box and chips update at once; the list follows when there is time to draw it.
  const shown = useDeferredValue(active);
  // Choosing a muscle says exactly what to show, so the limit gives way to it.
  const muscles = limit && !showAll && shown.muscles.length === 0 ? limit.muscles : null;
  const results = useMemo(() => {
    const from = muscles ? onlyMuscles(exercises, muscles) : exercises;
    return filterExercises(from, shown, first);
  }, [exercises, muscles, shown, first]);
  /** Matches the limit leaves out. Only looked for when it leaves nothing. */
  const elsewhere = useMemo(
    () => (muscles && results.length === 0 ? filterExercises(exercises, shown).length : 0),
    [muscles, results, exercises, shown],
  );
  // A search puts the best match first instead of grouping.
  const grouped = picked !== undefined && shown.query.trim() === '';
  const rows = useMemo((): Row[] => {
    if (!grouped) return results.map((exercise) => ({ key: exercise.id, exercise }));
    return groupByMuscle(results, muscles ?? MUSCLE_KEYS).flatMap((g): Row[] => [
      { key: g.muscle, heading: MUSCLE_NAMES[g.muscle] },
      ...g.exercises.map((exercise) => ({ key: exercise.id, exercise })),
    ]);
  }, [grouped, results, muscles]);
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
    ({ item }: { item: Row }) =>
      'heading' in item ? (
        <AppText variant="labelStrong" accessibilityRole="header" style={styles.group}>
          {item.heading}
        </AppText>
      ) : (
        <ExerciseRow
          exercise={item.exercise}
          mark={marked?.has(item.exercise.id) === true ? 'In your split' : null}
          picked={picked ? picked.has(item.exercise.id) : null}
          styles={styles}
          onSelect={selectLatest}
        />
      ),
    [styles, selectLatest, marked, picked],
  );

  const togglePanel = (p: Panel) => setPanel((open) => (open === p ? null : p));
  const muscleChips = panel === 'muscles' ? MUSCLE_KEYS : active.muscles;
  const equipmentChips = panel === 'equipment' ? EQUIPMENT : active.equipment;

  const header = (
    <View style={styles.header}>
      {extra}
      <View style={styles.chips}>
        {limit ? (
          <Chip
            label={showAll ? `Only ${limit.name} muscles` : 'Show all'}
            accessibilityLabel={showAll ? `Show only ${limit.name} muscles` : 'Show all muscles'}
            onPress={() => setShowAll((on) => !on)}
          />
        ) : null}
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
          {muscles && limit ? ` for ${limit.name}` : ''}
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
      {pinned}
      <FlatList
        style={styles.fill}
        contentContainerStyle={styles.listContent}
        data={rows}
        keyExtractor={(row) => row.key}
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
            elsewhere={elsewhere}
            onShowAll={() => setShowAll(true)}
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
  picked,
  styles,
  onSelect,
}: {
  exercise: Exercise;
  /** Says why the row is outlined, or null if it isn't. */
  mark: string | null;
  /** Whether it is ticked, or null in a list that has no ticks. */
  picked: boolean | null;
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
      accessibilityRole={picked === null ? 'button' : 'checkbox'}
      aria-checked={picked ?? undefined}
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
      {picked === null ? (
        <Icon name="chevronRight" color={t.colors.textMuted} />
      ) : (
        <TickBox on={picked} />
      )}
    </Pressable>
  );
});

function NoMatches({
  query,
  hiddenMatches,
  elsewhere,
  onShowAll,
  onShowHidden,
  onCreate,
}: {
  query: string;
  hiddenMatches: number;
  /** Matches among the muscles not shown. */
  elsewhere: number;
  onShowAll: () => void;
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
      {elsewhere > 0 ? (
        <Button
          label={`Show ${elsewhere} for other muscles`}
          variant="secondary"
          onPress={onShowAll}
        />
      ) : null}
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
    group: { paddingTop: t.space.md, paddingBottom: t.space.xs },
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
