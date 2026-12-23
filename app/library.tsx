import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { stackFallback } from '../src/navigation/routes';

/** The exercise library. Opens from Profile > Lifts. */
export default function LibraryScreen() {
  return (
    <Screen
      title="Exercise library"
      bottomInset
      leading={<BackButton fallback={stackFallback('library')} />}
    >
      <Card>
        <AppText tone="muted">{"The exercise list hasn't been added yet."}</AppText>
      </Card>
    </Screen>
  );
}
