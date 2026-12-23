import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import { stackFallback } from '../src/navigation/routes';

/** The workout, full screen above the tabs. A placeholder until set logging is built. */
export default function WorkoutScreen() {
  return (
    <Screen
      title="Workout"
      bottomInset
      leading={
        <BackButton
          icon="close"
          accessibilityLabel="Close workout"
          fallback={stackFallback('workout')}
        />
      }
    >
      <Card>
        <AppText tone="muted">
          {"Logging sets isn't built yet. Close this screen to go back to Today."}
        </AppText>
      </Card>
    </Screen>
  );
}
