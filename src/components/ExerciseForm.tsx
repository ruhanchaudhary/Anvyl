import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorText } from '../db/errors';
import type { ExerciseInput } from '../db/exercises';
import {
  EQUIPMENT,
  LOAD_TYPES,
  MUSCLE_KEYS,
  SECONDARY_LEVELS,
  WEIGHT_UNITS,
  type Exercise,
  type MuscleKey,
} from '../db/types';
import {
  checkDraft,
  draftFrom,
  emptyDraft,
  MAX_NAME,
  musclesChanged,
  resolveOptions,
  togglePrimary,
  toggleSecondary,
  type ExerciseDraft,
} from '../library/draft';
import {
  EQUIPMENT_NAMES,
  LEVEL_NAMES,
  LOAD_TYPE_NAMES,
  MOVEMENT_NAMES,
  MUSCLE_NAMES,
} from '../library/labels';
import { findDuplicateName } from '../library/search';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { InlineMessage } from './InlineMessage';
import { SegmentedControl } from './SegmentedControl';
import { TextField } from './TextField';

export type ExerciseFormProps = {
  /** The exercise being edited, or leave out to create one. */
  exercise?: Exercise;
  initialName?: string;
  /** Every exercise, hidden ones included, to warn about duplicate names. */
  all: readonly Exercise[];
  /** Saves and leaves the screen. If it throws, the form shows the error and stays open. */
  onSave: (input: ExerciseInput) => Promise<void>;
};

const MOVEMENT_SEGMENTS = [
  { value: 'compound', label: MOVEMENT_NAMES.compound },
  { value: 'isolation', label: MOVEMENT_NAMES.isolation },
] as const;
const WEIGHT_ENTRY_SEGMENTS = [
  { value: 'total', label: 'Total' },
  { value: 'per_hand', label: 'Per hand' },
] as const;
const UNIT_SEGMENTS = WEIGHT_UNITS.map((u) => ({ value: u, label: u }));

/** Creates or edits a custom exercise. Only name, equipment and a primary muscle are required. */
export function ExerciseForm({ exercise, initialName, all, onSave }: ExerciseFormProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [draft, setDraft] = useState<ExerciseDraft>(() =>
    exercise === undefined ? emptyDraft(initialName) : draftFrom(exercise),
  );
  const [showMore, setShowMore] = useState(false);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const change = (part: Partial<ExerciseDraft>) => setDraft({ ...draft, ...part });

  const options = resolveOptions(draft);
  const checked = checkDraft(draft);
  const errors = tried && !checked.ok ? checked.errors : {};
  const duplicate = findDuplicateName(all, draft.name, exercise?.id);
  // Workouts don't keep a copy of the muscles, so changing them changes past weeks too.
  const changesPast =
    exercise !== undefined && checked.ok && musclesChanged(exercise.muscles, checked.input.muscles);

  const save = async (input: ExerciseInput) => {
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(input);
    } catch (e) {
      setSaveError(errorText(e));
      setSaving(false);
    }
  };

  const submit = () => {
    setTried(true);
    if (!checked.ok) {
      if (checked.errors.increment) setShowMore(true);
      return;
    }
    void save(checked.input);
  };

  return (
    <>
      <TextField
        label="Name"
        value={draft.name}
        onChangeText={(name) => change({ name })}
        maxLength={MAX_NAME}
        autoCapitalize="sentences"
        error={errors.name}
      />
      {duplicate ? (
        <InlineMessage tone="warning">
          {`You already have “${duplicate.name}”${duplicate.isArchived ? ', which is hidden' : ''}. You can still save this one.`}
        </InlineMessage>
      ) : null}

      <Field label="Equipment" error={errors.equipment} styles={styles}>
        {EQUIPMENT.map((e) => (
          <Chip
            key={e}
            label={EQUIPMENT_NAMES[e]}
            selected={draft.equipment === e}
            onPress={() => change({ equipment: e })}
          />
        ))}
      </Field>

      <Field
        label="Primary muscles"
        hint="The main target. Usually one or two."
        error={errors.primary}
        styles={styles}
      >
        <MuscleChips
          isSelected={(m) => draft.primary.includes(m)}
          onToggle={(m) => setDraft(togglePrimary(draft, m))}
        />
      </Field>

      <View style={styles.more}>
        <Chip
          label="More options"
          expanded={showMore}
          onPress={() => setShowMore((open) => !open)}
        />
        {showMore ? null : (
          <AppText variant="caption" tone="muted">
            {summary(draft)}
          </AppText>
        )}
      </View>

      {showMore ? (
        <>
          {SECONDARY_LEVELS.map((level) => (
            <Field
              key={level}
              label={`Secondary muscles: ${LEVEL_NAMES[level].toLowerCase()}`}
              hint={
                level === 1
                  ? "Works hard, but isn't the target."
                  : 'Does less work, but enough to matter. Picking a muscle here moves it from any other list.'
              }
              styles={styles}
            >
              <MuscleChips
                isSelected={(m) => draft.secondary[m] === level}
                onToggle={(m) => setDraft(toggleSecondary(draft, m, level))}
              />
            </Field>
          ))}

          <TextField
            label="Nicknames"
            value={draft.nicknames}
            onChangeText={(nicknames) => change({ nicknames })}
            hint="Other names to search by, separated by commas."
            autoCorrect={false}
          />

          <Field label="Load" styles={styles}>
            {LOAD_TYPES.map((l) => (
              <Chip
                key={l}
                label={LOAD_TYPE_NAMES[l]}
                selected={options.loadType === l}
                onPress={() => change({ loadType: l })}
              />
            ))}
          </Field>

          {options.loadType === 'external' ? (
            <View style={styles.field}>
              <AppText variant="bodyStrong">Weight is entered</AppText>
              <SegmentedControl
                segments={WEIGHT_ENTRY_SEGMENTS}
                value={options.weightEntry}
                onChange={(weightEntry) => change({ weightEntry })}
                accessibilityLabel="Weight is entered"
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <AppText variant="bodyStrong">Movement</AppText>
            <SegmentedControl
              segments={MOVEMENT_SEGMENTS}
              value={options.movement}
              onChange={(movement) => change({ movement })}
              accessibilityLabel="Movement"
            />
            <AppText variant="caption" tone="muted">
              Compound moves more than one joint. Isolation moves one.
            </AppText>
          </View>

          <TextField
            label="Usual weight jump"
            value={options.increment}
            onChangeText={(increment) => change({ increment })}
            keyboardType="decimal-pad"
            hint="The smallest step you normally add. Leave blank for none."
            error={errors.increment}
          />
          <SegmentedControl
            segments={UNIT_SEGMENTS}
            value={draft.incrementUnit}
            onChange={(incrementUnit) => change({ incrementUnit, increment: options.increment })}
            accessibilityLabel="Weight jump unit"
          />
        </>
      ) : null}

      {saveError ? <InlineMessage tone="error">{saveError}</InlineMessage> : null}
      {tried && !checked.ok ? (
        <InlineMessage tone="error">Fix the marked fields above to save.</InlineMessage>
      ) : null}

      {changesPast ? (
        <InlineMessage tone="warning">
          You changed the muscles, so past results change too. Every set you have already logged for
          this exercise will count toward the new muscles, in past weeks as well.
        </InlineMessage>
      ) : null}
      <Button
        label={
          exercise === undefined
            ? 'Create exercise'
            : changesPast
              ? 'Save and update past results'
              : 'Save changes'
        }
        loading={saving}
        onPress={submit}
      />
    </>
  );
}

/** The options that apply if "More options" is never opened. */
function summary(draft: ExerciseDraft): string {
  const o = resolveOptions(draft);
  const parts = [MOVEMENT_NAMES[o.movement], LOAD_TYPE_NAMES[o.loadType].toLowerCase()];
  if (o.loadType === 'external') {
    parts.push(o.weightEntry === 'per_hand' ? 'entered per hand' : 'entered as a total');
  }
  if (o.increment.trim() !== '') parts.push(`${o.increment} ${draft.incrementUnit} jumps`);
  const secondary = Object.keys(draft.secondary).length;
  parts.push(secondary === 0 ? 'no secondary muscles' : `${secondary} secondary`);
  return parts.join(', ');
}

function MuscleChips({
  isSelected,
  onToggle,
}: {
  isSelected: (muscle: MuscleKey) => boolean;
  onToggle: (muscle: MuscleKey) => void;
}) {
  return MUSCLE_KEYS.map((m) => (
    <Chip key={m} label={MUSCLE_NAMES[m]} selected={isSelected(m)} onPress={() => onToggle(m)} />
  ));
}

function Field({
  label,
  hint,
  error,
  children,
  styles,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.field} role="group" accessibilityLabel={label}>
      <AppText variant="bodyStrong">{label}</AppText>
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
      <View style={styles.chips}>{children}</View>
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    field: { gap: t.space.sm },
    more: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  });
