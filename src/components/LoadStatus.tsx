import { AppText } from './AppText';
import { Button } from './Button';
import { InlineMessage } from './InlineMessage';

export type LoadStatusProps = {
  state: { status: 'loading' } | { status: 'error'; message: string; retry: () => void };
};

/** What a screen shows while saved data loads, or when it can't be read. */
export function LoadStatus({ state }: LoadStatusProps) {
  if (state.status === 'loading') return <AppText tone="muted">Loading…</AppText>;
  return (
    <>
      <InlineMessage tone="error">{state.message}</InlineMessage>
      <Button label="Try again" variant="secondary" onPress={state.retry} />
    </>
  );
}
