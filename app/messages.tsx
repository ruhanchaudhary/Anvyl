import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { stackFallback } from '../src/navigation/routes';
import { useTheme, type Theme } from '../src/theme';

/** Direct messages and group chats. Empty until messaging is built, after the feed. */
export default function MessagesScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Screen
      title="Messages"
      bottomInset
      leading={<BackButton fallback={stackFallback('messages')} />}
    >
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Direct
        </AppText>
        <Card>
          <AppText tone="muted">No direct messages yet.</AppText>
        </Card>
      </View>
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          Groups
        </AppText>
        <Card>
          <AppText tone="muted">No group chats yet.</AppText>
        </Card>
      </View>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({ section: { gap: t.space.sm } });
