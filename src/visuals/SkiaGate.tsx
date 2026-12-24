import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { InlineMessage } from '../components/InlineMessage';
import { Screen } from '../components/Screen';
import { loadSkia } from './loadSkia';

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
  const [Loaded, setLoaded] = useState<ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadSkia()
      .then(load)
      .then((module) => {
        if (current) setLoaded(() => module.default);
      })
      .catch((e: unknown) => {
        if (current) setError(messageOf(e));
      });
    return () => {
      current = false;
    };
    // `load` is a new function each render; only a retry should load again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  if (error !== null) {
    return (
      <Screen title={title} leading={<BackButton fallback="/dev/gallery" />} bottomInset>
        <InlineMessage tone="error">{`These visuals can't run here. ${error}`}</InlineMessage>
        <AppText tone="muted">The rest of the app still works. They are made for phones.</AppText>
        <Button label="Try again" variant="secondary" onPress={retry} />
      </Screen>
    );
  }
  if (Loaded === null) {
    return (
      <Screen title={title} leading={<BackButton fallback="/dev/gallery" />} bottomInset>
        <AppText tone="muted" style={styles.center}>
          Loading…
        </AppText>
      </Screen>
    );
  }
  return (
    <DrawingBoundary key={attempt} onError={setError}>
      <Loaded />
    </DrawingBoundary>
  );
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Catches an error while drawing, such as a shader the phone can't compile. */
class DrawingBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(messageOf(error));
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
