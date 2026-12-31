import { useState } from 'react';

import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { InlineMessage } from '../src/components/InlineMessage';
import { LoadStatus } from '../src/components/LoadStatus';
import { Screen } from '../src/components/Screen';
import { SegmentedControl } from '../src/components/SegmentedControl';
import { TimeStepper } from '../src/components/TimeStepper';
import { Toggle } from '../src/components/Toggle';
import { errorText, type Settings, type SettingsChanges } from '../src/db';
import { useSettings } from '../src/db/useSettings';
import { stackFallback } from '../src/navigation/routes';
import { refreshRest } from '../src/workout/rest';
import { ALERTS_AVAILABLE, requestAlerts } from '../src/workout/restAlert';
import { useSave } from '../src/workout/useSave';

// Required only in development, so the buttons stay out of production bundles.
type SampleTools = typeof import('../src/components/SampleYearTools');
const SampleYearTools = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../src/components/SampleYearTools') as SampleTools).SampleYearTools
  : null;

/** Opens from the gear on Profile. */
export default function SettingsScreen() {
  const state = useSettings();
  return (
    <Screen
      title="Settings"
      bottomInset
      leading={<BackButton fallback={stackFallback('settings')} />}
    >
      {state.status === 'ready' ? (
        <>
          <RestSettings settings={state.settings} update={state.update} />
          <BodyMapSettings settings={state.settings} update={state.update} />
          {SampleYearTools ? <SampleYearTools /> : null}
        </>
      ) : (
        <LoadStatus state={state} />
      )}
    </Screen>
  );
}

const BODIES = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const;

type CardProps = {
  settings: Settings;
  update: (changes: SettingsChanges) => Promise<void>;
};

function RestSettings({ settings, update }: CardProps) {
  const { queue, error } = useSave();
  const [blocked, setBlocked] = useState(false);
  const setAlert = (on: boolean) => {
    setBlocked(false);
    void queue(async () => {
      const allowed = on && (await requestAlerts()) === 'granted';
      setBlocked(on && !allowed);
      await update({ restAlert: allowed ? 'on' : 'off' });
      refreshRest();
    });
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Rest timer
      </AppText>
      <AppText variant="caption" tone="muted">
        Starts when you log a working or drop set.
      </AppText>
      <TimeStepper
        label="After compound exercises"
        seconds={settings.restCompoundSeconds}
        onChange={(restCompoundSeconds) => void queue(() => update({ restCompoundSeconds }))}
      />
      <TimeStepper
        label="After isolation exercises"
        seconds={settings.restIsolationSeconds}
        onChange={(restIsolationSeconds) => void queue(() => update({ restIsolationSeconds }))}
      />
      {ALERTS_AVAILABLE ? (
        <Toggle
          label="Alert when rest ends"
          note="A notification if your phone is locked or another app is open."
          value={settings.restAlert === 'on'}
          onChange={setAlert}
        />
      ) : null}
      {blocked ? (
        <InlineMessage tone="warning">
          Notifications are off for this app. Turn them on in your phone’s settings, then try again.
        </InlineMessage>
      ) : null}
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </Card>
  );
}

function BodyMapSettings({ settings, update }: CardProps) {
  const [error, setError] = useState<string | null>(null);
  const save = (changes: SettingsChanges) => {
    setError(null);
    update(changes).catch((e: unknown) => setError(errorText(e)));
  };
  return (
    <Card>
      <AppText variant="heading" accessibilityRole="header">
        Body map
      </AppText>
      <AppText variant="bodyStrong">Body shown</AppText>
      <SegmentedControl
        segments={BODIES}
        value={settings.bodyShown}
        onChange={(bodyShown) => save({ bodyShown })}
        accessibilityLabel="Body shown"
      />
      <AppText variant="caption" tone="muted">
        Only changes the drawing, never your numbers.
      </AppText>
      <Toggle
        label="Lite mode"
        note="A simpler glow, if the body map feels slow on your phone."
        value={settings.liteMode}
        onChange={(liteMode) => save({ liteMode })}
      />
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </Card>
  );
}
