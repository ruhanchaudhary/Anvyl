import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Anvil } from '../../src/components/Anvil';
import {
  TodayButton,
  type MarkPlace,
  type TodayButtonHandle,
} from '../../src/components/TodayButton';
import { useTheme, type Theme } from '../../src/theme';
import { ANVIL_MARK_SHARE } from '../../src/visuals/presets';
import { updateSession, useSession } from '../../src/workout/session';
import { useCalm } from '../../src/workout/useCalm';

/** Today: only the anvil, which opens the workout. No cards or stats. */
export default function TodayScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const { open, heat, lifted } = useSession();
  const { calm, wake } = useCalm();
  useFocusEffect(wake);

  const start = useCallback((place: MarkPlace | null) => {
    updateSession({ origin: place && { from: 'today', place } });
    router.push('/workout');
  }, []);
  const button = useRef<TodayButtonHandle>(null);
  // The anvil moves when the space it is centered in changes, such as when the bar appears.
  const moved = () => button.current?.measure((today) => updateSession({ today }));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']} onTouchStart={wake}>
      <View style={styles.center} onLayout={moved}>
        <TodayButton state={open ? 'resume' : 'start'} onPress={start} ref={button}>
          {/* The workout draws the anvil while it is open, so there is never a second one. */}
          <View pointerEvents="none" style={lifted && styles.hidden}>
            <Anvil size={t.layout.logoHero / ANVIL_MARK_SHARE} heat={heat} calm={calm} />
          </View>
        </TodayButton>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.space.md },
    hidden: { opacity: 0 },
  });
