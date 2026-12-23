import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function HistoryScreen() {
  return (
    <Screen title="History">
      <Card>
        <AppText tone="muted">{'No workouts yet. Finished sessions will be listed here.'}</AppText>
      </Card>
    </Screen>
  );
}
