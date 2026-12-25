import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { BackButton } from '../../src/components/BackButton';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { InlineMessage } from '../../src/components/InlineMessage';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import { TextLink } from '../../src/components/TextLink';
import {
  choosePreset,
  getActiveSplit,
  listSplits,
  openWorkout,
  setActiveSplit,
  type Db,
} from '../../src/db';
import { useLoad } from '../../src/db/useLoad';
import { stackFallback } from '../../src/navigation/routes';
import { nameDays } from '../../src/splits/pattern';
import { PRESETS } from '../../src/splits/presets';
import { useTheme, type Theme } from '../../src/theme';
import { countText } from '../../src/workout/logging';
import { useSave } from '../../src/workout/useSave';

const read = async (db: Db) => ({
  splits: await listSplits(db),
  activeId: (await getActiveSplit(db))?.split.id ?? null,
});

const daysText = (days: readonly { name: string }[]) =>
  `${countText(days.length, 'day')}: ${days.map((d) => d.name).join(', ')}`;

/** Picks the split to use: one the user has, or a preset, which makes their own copy of it. */
export default function ChooseSplitScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const state = useLoad(read);
  const { save, error } = useSave();
  /** Does it, then goes back to the workout, which shows the result. */
  const then = (work: () => Promise<unknown>) =>
    void save(async () => {
      await work();
      router.dismissTo('/workout');
    });

  const body = () => {
    if (state.status !== 'ready') return <LoadStatus state={state} />;
    const { db, data } = state;
    const presets = PRESETS.filter((p) => !data.splits.some((s) => s.split.presetKey === p.key));
    return (
      <>
        {data.splits.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              Your splits
            </AppText>
            {data.splits.map(({ split, days }) => {
              const active = split.id === data.activeId;
              return (
                <Card key={split.id}>
                  <View style={styles.row}>
                    <Pressable
                      onPress={() => then(() => setActiveSplit(db, split.id))}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${split.name}, ${daysText(days)}`}
                      accessibilityState={{ selected: active }}
                      style={({ pressed }) => [styles.text, pressed && styles.pressed]}
                    >
                      <AppText variant="bodyStrong">{split.name}</AppText>
                      <AppText variant="label" tone="muted">
                        {daysText(days)}
                      </AppText>
                      {active ? <AppText variant="labelStrong">✓ In use</AppText> : null}
                    </Pressable>
                    <Chip
                      label="Edit"
                      accessibilityLabel={`Edit ${split.name}`}
                      onPress={() =>
                        router.push({ pathname: '/split/edit', params: { id: split.id } })
                      }
                    />
                  </View>
                </Card>
              );
            })}
          </View>
        ) : null}
        {presets.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
              Ready-made
            </AppText>
            <AppText tone="muted">
              A starting point with exercises filled in. You get your own copy to change.
            </AppText>
            {presets.map((preset) => (
              <Card
                key={preset.key}
                accessibilityLabel={`Use ${preset.name}, ${daysText(nameDays(preset.kinds))}`}
                onPress={() => then(() => choosePreset(db, preset.key))}
              >
                <AppText variant="bodyStrong">{preset.name}</AppText>
                <AppText variant="label" tone="muted">
                  {daysText(nameDays(preset.kinds))}
                </AppText>
              </Card>
            ))}
          </View>
        ) : null}
        <Button
          label="Make your own"
          variant="secondary"
          onPress={() => router.push('/split/edit')}
        />
        <TextLink label="Start without a split" onPress={() => then(() => openWorkout(db))} />
        {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
      </>
    );
  };

  return (
    <Screen
      title="Choose a split"
      bottomInset
      leading={<BackButton fallback={stackFallback('split')} />}
    >
      {body()}
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: t.space.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    text: {
      flex: 1,
      minHeight: t.layout.minTouchTarget,
      justifyContent: 'center',
      gap: t.space.xs,
      borderRadius: t.radius.sm,
    },
    pressed: { backgroundColor: t.colors.surfacePressed },
  });
