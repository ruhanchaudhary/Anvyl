import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TodayButton } from '../../src/components/TodayButton';
import { useTheme, type Theme } from '../../src/theme';

/**
 * Today: only the Anvyl mark, which starts a workout. No cards or stats. It always shows
 * "Start" for now; "Resume" comes with real workouts (step 6) and is in the gallery.
 */
export default function TodayScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.center}>
        <TodayButton state="start" onPress={() => router.push('/workout')} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.space.md },
  });
