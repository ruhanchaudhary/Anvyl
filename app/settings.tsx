import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { stackFallback } from '../src/navigation/routes';

/** Opens from the gear on Profile. */
export default function SettingsScreen() {
  return (
    <Screen
      title="Settings"
      bottomInset
      leading={<BackButton fallback={stackFallback('settings')} />}
    >
      <Card>
        <AppText tone="muted">{'There are no settings yet.'}</AppText>
      </Card>
    </Screen>
  );
}
