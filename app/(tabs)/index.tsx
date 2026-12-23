import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function TodayScreen() {
  return (
    <Screen title="Today">
      <Card>
        <AppText tone="muted">{"No workout today. Workout logging isn't built yet."}</AppText>
      </Card>
    </Screen>
  );
}
