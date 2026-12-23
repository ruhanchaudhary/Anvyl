import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function SettingsScreen() {
  return (
    <Screen title="Settings">
      <Card>
        <AppText tone="muted">{'There are no settings yet.'}</AppText>
      </Card>
    </Screen>
  );
}
