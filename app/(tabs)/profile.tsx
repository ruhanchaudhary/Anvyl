import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Icon } from '../../src/components/icons/Icon';
import { IconButton } from '../../src/components/IconButton';
import { Screen } from '../../src/components/Screen';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { useTheme, type Theme } from '../../src/theme';

type ProfileView = 'sessions' | 'lifts';

const VIEWS = [
  { value: 'sessions', label: 'Sessions' },
  { value: 'lifts', label: 'Lifts' },
] as const;

/**
 * Profile: name, photo and streak, then Sessions (past workouts) or Lifts (best and recent
 * numbers per exercise). The view is kept in the URL (?view=lifts) so a browser refresh
 * and the library's back button return to it.
 */
export default function ProfileScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const params = useLocalSearchParams<{ view?: string }>();
  const view: ProfileView = params.view === 'lifts' ? 'lifts' : 'sessions';

  return (
    <Screen
      title="Profile"
      trailing={
        <IconButton
          icon="settings"
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
        />
      }
    >
      <View style={styles.identity}>
        <View style={styles.avatar} accessible accessibilityLabel="No profile photo">
          <Icon name="profile" color={t.colors.textMuted} />
        </View>
        <View style={styles.identityText}>
          <AppText variant="heading">No name yet</AppText>
          <AppText variant="label" tone="muted">
            No streak yet
          </AppText>
        </View>
      </View>

      <SegmentedControl
        segments={VIEWS}
        value={view}
        onChange={(next) => router.setParams({ view: next })}
        accessibilityLabel="Profile view"
      />

      {view === 'sessions' ? (
        <Card>
          <AppText tone="muted">
            {'No sessions yet. Finished workouts will be listed here.'}
          </AppText>
        </Card>
      ) : (
        <>
          <Card>
            <AppText tone="muted">
              {'No lifts yet. Your best and most recent numbers for each exercise show here.'}
            </AppText>
          </Card>
          <Card
            onPress={() => router.push('/library')}
            accessibilityLabel="Exercise library"
            accessibilityHint="Opens the list of exercises"
          >
            <AppText variant="bodyStrong">Exercise library</AppText>
            <AppText tone="muted">Every exercise you can log.</AppText>
          </Card>
        </>
      )}
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    identity: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    avatar: {
      width: t.layout.avatar,
      height: t.layout.avatar,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceRaised,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    identityText: { flex: 1, gap: t.space.xs },
  });
