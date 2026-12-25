import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { HEAT_LEVELS } from '../science/workoutHeat';
import { DEMO_KINDS, type DemoKind } from '../workout/demo';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { SegmentedControl } from './SegmentedControl';

export type WorkoutDevToolsProps = {
  /** What the demo is doing, or null when it isn't playing. */
  demoText: string | null;
  onPlay: (kind: DemoKind) => void;
  onStop: () => void;
  /** Plays a level's burst again, 1 (Warm) to 4 (White-hot). */
  onBurst: (level: number) => void;
  /** Starts a short rest, to try its end. */
  onRest: () => void;
  onDiscard: () => void;
};

const NAMES: Record<DemoKind, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const SEGMENTS = DEMO_KINDS.map((kind) => ({ value: kind, label: NAMES[kind] }));

/** Development only: watch the anvil through a whole workout, and start over. */
export function WorkoutDevTools({
  demoText,
  onPlay,
  onStop,
  onBurst,
  onRest,
  onDiscard,
}: WorkoutDevToolsProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [kind, setKind] = useState<DemoKind>('hard');
  return (
    <View style={styles.wrap}>
      <AppText variant="labelStrong" tone="muted">
        Development only
      </AppText>
      <SegmentedControl
        segments={SEGMENTS}
        value={kind}
        onChange={setKind}
        accessibilityLabel="Demo workout"
      />
      {demoText === null ? null : <AppText variant="label">{demoText}</AppText>}
      <Button label="Play demo workout" variant="secondary" onPress={() => onPlay(kind)} />
      {demoText === null ? null : (
        <Button label="Close demo" variant="secondary" onPress={onStop} />
      )}
      <AppText variant="label" tone="muted">
        Replay a level-up burst
      </AppText>
      <View style={styles.chips}>
        {HEAT_LEVELS.map(({ name }, level) =>
          level === 0 ? null : (
            <Chip
              key={name}
              label={name}
              accessibilityLabel={`Replay the ${name} burst`}
              onPress={() => onBurst(level)}
            />
          ),
        )}
      </View>
      <Button label="Rest for 10 seconds" variant="secondary" onPress={onRest} />
      <Button label="Discard this workout" variant="secondary" onPress={onDiscard} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    wrap: {
      gap: t.space.sm,
      paddingTop: t.space.lg,
      borderTopWidth: t.layout.hairline,
      borderTopColor: t.colors.border,
    },
  });
