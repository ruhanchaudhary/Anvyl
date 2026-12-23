import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function ProgressScreen() {
  return (
    <Screen title="Progress">
      <Card>
        <AppText tone="muted">{'No progress to show until you have logged some workouts.'}</AppText>
      </Card>
    </Screen>
  );
}
