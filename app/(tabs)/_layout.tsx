import { Tabs } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TABS } from '../../src/navigation/tabs';
import { useTheme, type Theme } from '../../src/theme';

export default function TabLayout() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.colors.bg },
        tabBarStyle: styles.bar,
        tabBarActiveTintColor: t.colors.text,
        tabBarInactiveTintColor: t.colors.textMuted,
        // No icons yet; the label carries the tab. Hide the empty icon slot.
        tabBarIconStyle: styles.noIcon,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            // The current tab gets a bar and bold text, not just a lighter color.
            tabBarLabel: ({ focused, color }) => (
              <View style={styles.label}>
                <View style={[styles.indicator, focused && styles.indicatorOn]} />
                <Text
                  style={[t.type.tab, { color }, focused && styles.focusedText]}
                  numberOfLines={1}
                >
                  {tab.title}
                </Text>
              </View>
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
    },
    noIcon: { display: 'none' },
    label: { alignItems: 'center', gap: t.space.xs },
    indicator: {
      width: t.space.lg,
      height: t.layout.indicator,
      borderRadius: t.radius.pill,
      backgroundColor: 'transparent',
    },
    indicatorOn: { backgroundColor: t.colors.primary },
    focusedText: { fontWeight: t.type.labelStrong.fontWeight },
  });
