import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MUSCLE_KEYS, type MuscleKey } from '../db/types';
import {
  MUSCLE_LEVEL_NAMES,
  MUSCLE_LEVELS,
  MUSCLE_NAMES,
  type MuscleLevel,
  type MuscleLevels,
} from '../library/labels';
import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { Chip } from './Chip';
import { lightHaptic } from './haptics';
import { InlineMessage } from './InlineMessage';
import { LevelDot } from './LevelDot';
import { MuscleGroups } from './MuscleGroups';
import { MuscleMap } from './MuscleMap';
import { SegmentedControl } from './SegmentedControl';

export type MusclePickerProps = {
  levels: MuscleLevels;
  /** A muscle was tapped while `level` was picked. See `toggleMuscle`. */
  onToggle: (muscle: MuscleKey, level: MuscleLevel) => void;
  onRemove: (muscle: MuscleKey) => void;
  error?: string;
};

const HINTS: Record<MuscleLevel, string> = {
  primary: 'The main target. Usually one or two muscles.',
  1: "Works hard, but isn't the target.",
  2: 'Does less work, but enough to matter.',
};

const LEVEL_SEGMENTS = MUSCLE_LEVELS.map((level) => ({
  value: String(level),
  label: MUSCLE_LEVEL_NAMES[level],
  mark: <LevelDot level={level} />,
}));

/** Pick a level, then tap muscles on the body map, or in a list. */
export function MusclePicker({ levels, onToggle, onRemove, error }: MusclePickerProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [level, setLevel] = useState<MuscleLevel>('primary');
  const [useList, setUseList] = useState(false);

  const list = (
    <View style={styles.chips} role="group" accessibilityLabel="Muscle list">
      {MUSCLE_KEYS.map((m) => {
        const has = levels[m];
        const other = has !== undefined && has !== level ? MUSCLE_LEVEL_NAMES[has] : null;
        return (
          <Chip
            key={m}
            label={other ? `${MUSCLE_NAMES[m]} · ${other}` : MUSCLE_NAMES[m]}
            accessibilityLabel={
              has === undefined ? MUSCLE_NAMES[m] : `${MUSCLE_NAMES[m]}, ${MUSCLE_LEVEL_NAMES[has]}`
            }
            selected={has === level}
            onPress={() => {
              lightHaptic();
              onToggle(m, level);
            }}
          />
        );
      })}
    </View>
  );

  return (
    <View style={styles.picker} role="group" accessibilityLabel="Muscles">
      <View style={styles.heading}>
        <AppText variant="bodyStrong" style={styles.flex}>
          Muscles
        </AppText>
        <Chip
          label={useList ? 'Use body map' : 'Use list instead'}
          onPress={() => setUseList((on) => !on)}
        />
      </View>
      <SegmentedControl
        segments={LEVEL_SEGMENTS}
        value={String(level)}
        onChange={(value) =>
          setLevel(MUSCLE_LEVELS.find((candidate) => String(candidate) === value) ?? 'primary')
        }
        accessibilityLabel="Level to give"
      />
      <AppText variant="caption" tone="muted">
        {HINTS[level]} Both secondary levels count as half a set.
      </AppText>

      {useList ? (
        list
      ) : (
        <MuscleMap
          levels={levels}
          onPick={(muscle) => onToggle(muscle, level)}
          height={t.layout.muscleMapPicker}
          fallback={
            <>
              <InlineMessage tone="warning">
                {"The body map can't load here. Pick from the list."}
              </InlineMessage>
              {list}
            </>
          }
        />
      )}

      {Object.keys(levels).length === 0 ? (
        <AppText tone="muted">No muscles chosen yet.</AppText>
      ) : (
        <MuscleGroups levels={levels}>
          {(muscles, group) => (
            <View style={styles.chips}>
              {muscles.map((m) => (
                <Chip
                  key={m}
                  label={`${MUSCLE_NAMES[m]}  ×`}
                  accessibilityLabel={`Remove ${MUSCLE_NAMES[m]} from ${MUSCLE_LEVEL_NAMES[group]}`}
                  onPress={() => onRemove(m)}
                />
              ))}
            </View>
          )}
        </MuscleGroups>
      )}
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    picker: { gap: t.space.md },
    heading: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    flex: { flex: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  });
