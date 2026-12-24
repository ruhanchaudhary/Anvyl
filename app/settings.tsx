import { useState } from 'react';

import { AppText } from '../src/components/AppText';
import { BackButton } from '../src/components/BackButton';
import { Card } from '../src/components/Card';
import { InlineMessage } from '../src/components/InlineMessage';
import { LoadStatus } from '../src/components/LoadStatus';
import { Screen } from '../src/components/Screen';
import { SegmentedControl } from '../src/components/SegmentedControl';
import { Toggle } from '../src/components/Toggle';
import { errorText, type Settings, type SettingsChanges } from '../src/db';
import { useSettings } from '../src/db/useSettings';
import { stackFallback } from '../src/navigation/routes';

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
        <BodyMapSettings settings={state.settings} update={state.update} />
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

function BodyMapSettings({
  settings,
  update,
}: {
  settings: Settings;
  update: (changes: SettingsChanges) => Promise<void>;
}) {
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
