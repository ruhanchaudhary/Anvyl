import { router, usePathname } from 'expo-router';
import { BottomTabBar, Tabs } from 'expo-router/js-tabs';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '../../src/components/icons/Icon';
import type { MarkPlace } from '../../src/components/TodayButton';
import { WorkoutBar } from '../../src/components/WorkoutBar';
import { TABS } from '../../src/navigation/tabs';
import { useTheme, type Theme } from '../../src/theme';
import { durationText } from '../../src/workout/logging';
import { getSession, updateSession, useSession } from '../../src/workout/session';
import { useLiveSession } from '../../src/workout/useWorkout';

export default function TabLayout() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const pathname = usePathname();
  const { open, minutes } = useSession();
  useLiveSession();
  const reopen = (place: MarkPlace | null) => {
    // On Today the large anvil lifts, not the small one in the bar.
    const { today } = getSession();
    const large = pathname === '/' && today !== null;
    updateSession({
      origin: large ? { from: 'today', place: today } : place && { from: 'bar', place },
    });
    router.push('/workout');
  };
  return (
    <Tabs
      tabBar={(props) => (
        <>
          {open ? <WorkoutBar elapsedLabel={durationText(minutes)} onPress={reopen} /> : null}
          <BottomTabBar {...props} />
        </>
      )}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.colors.bg },
        tabBarStyle: styles.bar,
        tabBarItemStyle: styles.item,
        tabBarActiveTintColor: t.colors.text,
        tabBarInactiveTintColor: t.colors.textMuted,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            // The current tab gets a bar and bold text, not just a lighter color.
            tabBarIcon: ({ focused, color }) => (
              <View style={styles.iconWrap}>
                <View style={[styles.indicator, focused && styles.indicatorOn]} />
                <Icon name={tab.icon} color={color} />
              </View>
            ),
            tabBarLabel: ({ focused, color }) => (
              <Text
                style={[t.type.tab, { color }, focused && styles.focusedText]}
                numberOfLines={1}
              >
                {tab.title}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      backgroundColor: t.colors.bg,
      borderTopColor: t.colors.border,
      borderTopWidth: t.layout.hairline,
      minHeight: t.layout.buttonHeight + t.space.md,
    },
    item: { paddingTop: 0, paddingBottom: t.space.xs },
    iconWrap: { alignItems: 'center', gap: t.space.xs },
    indicator: {
      width: t.space.lg,
      height: t.layout.indicator,
      borderRadius: t.radius.pill,
      backgroundColor: 'transparent',
    },
    indicatorOn: { backgroundColor: t.colors.primary },
    focusedText: { fontWeight: t.type.labelStrong.fontWeight },
  });
