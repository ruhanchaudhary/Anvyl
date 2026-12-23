import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';

export default function LibraryScreen() {
  return (
    <Screen title="Library">
      <Card>
        <AppText tone="muted">{"The exercise list hasn't been added yet."}</AppText>
      </Card>
    </Screen>
  );
}
