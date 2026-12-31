import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { RestKeeper } from '../src/components/RestKeeper';
import { darkTheme } from '../src/theme';
import { useReducedMotion } from '../src/theme/useReducedMotion';

export default function RootLayout() {
  const reduceMotion = useReducedMotion();
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: darkTheme.colors.bg },
          animation: reduceMotion ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="(tabs)" />
        {/* Covers the tabs. See-through and with its own animation: the anvil lifts out of Today. */}
        <Stack.Screen
          name="workout"
          options={{
            presentation: 'transparentModal',
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
            gestureEnabled: false,
          }}
        />
        {/* The same, but its anvil flies up from a row in Profile. */}
        <Stack.Screen
          name="record/[id]"
          options={{
            presentation: 'transparentModal',
            animation: 'none',
            contentStyle: { backgroundColor: 'transparent' },
            gestureEnabled: false,
          }}
        />
        <Stack.Screen name="split/choose" />
        <Stack.Screen name="split/edit" />
        <Stack.Screen name="split/day/[id]" />
        <Stack.Screen name="messages" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="library/index" />
        <Stack.Screen name="library/new" />
        <Stack.Screen name="library/[id]" />
        <Stack.Screen name="library/edit/[id]" />
        <Stack.Screen name="dev/gallery" />
        <Stack.Screen name="dev/database" />
        <Stack.Screen name="dev/visual-lab" />
      </Stack>
      <RestKeeper />
      <StatusBar style="light" />
    </>
  );
}
