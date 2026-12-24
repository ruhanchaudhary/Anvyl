import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';

import { loadSkia } from './loadSkia';

export type SkiaPartProps<P extends object> = {
  /** Imports the component. Its default export is shown once Skia is ready. */
  load: () => Promise<{ default: ComponentType<P> }>;
  props: P;
  loading: ReactNode;
  /** Shown instead if Skia can't load or draw. */
  failed: (error: string, retry: () => void) => ReactNode;
};

/** What each `load` gave, so a second use of the same function draws at once, with no flash. */
const ready = new WeakMap<() => Promise<unknown>, unknown>();

/** Loads Skia, then one component that uses it. A failure stays inside this part of the screen. */
export function SkiaPart<P extends object>({ load, props, loading, failed }: SkiaPartProps<P>) {
  const [Loaded, setLoaded] = useState(() => (ready.get(load) as ComponentType<P>) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadSkia()
      .then(load)
      .then((module) => {
        ready.set(load, module.default);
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

  if (error !== null) return failed(error, retry);
  if (Loaded === null) return loading;
  return (
    <DrawingBoundary key={attempt} onError={setError}>
      <Loaded {...props} />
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
