import { router } from 'expo-router';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { IconButton } from '../../src/components/IconButton';
import { Screen } from '../../src/components/Screen';

export default function FeedScreen() {
  return (
    <Screen
      title="Feed"
      trailing={
        <IconButton
          icon="messages"
          accessibilityLabel="Messages"
          onPress={() => router.push('/messages')}
        />
      }
    >
      <Card>
        <AppText tone="muted">
          {'No sessions from friends yet. When friends train, their sessions show up here.'}
        </AppText>
      </Card>
    </Screen>
  );
}
