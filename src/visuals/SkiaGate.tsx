import type { ComponentType } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { InlineMessage } from '../components/InlineMessage';
import { Screen } from '../components/Screen';
import { SkiaPart } from './SkiaPart';

export type SkiaGateProps = {
  /** Shown while loading and if it fails. */
  title: string;
  /** Imports the screen. Its default export is shown once Skia is ready. */
  load: () => Promise<{ default: ComponentType }>;
};

/**
 * Loads Skia, then a screen that uses it. If Skia can't load or draw, this says so on this
 * screen only, and the rest of the app keeps working.
 */
export function SkiaGate({ title, load }: SkiaGateProps) {
  const back = <BackButton fallback="/dev/gallery" />;
  return (
    <SkiaPart
      load={load}
      props={{}}
      loading={
        <Screen title={title} leading={back} bottomInset>
          <AppText tone="muted" style={styles.center}>
            Loading…
          </AppText>
        </Screen>
      }
      failed={(error, retry) => (
        <Screen title={title} leading={back} bottomInset>
          <InlineMessage tone="error">{`These visuals can't run here. ${error}`}</InlineMessage>
          <AppText tone="muted">The rest of the app still works. They are made for phones.</AppText>
          <Button label="Try again" variant="secondary" onPress={retry} />
        </Screen>
      )}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
