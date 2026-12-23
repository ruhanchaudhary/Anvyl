import { View } from 'react-native';

import { AppText } from './AppText';

export type InlineMessageProps = {
  tone: 'warning' | 'error';
  children: string;
};

/**
 * A short warning or error. It always starts with the word "Warning" or "Error", so the
 * meaning never depends on color alone.
 */
export function InlineMessage({ tone, children }: InlineMessageProps) {
  const word = tone === 'error' ? 'Error' : 'Warning';
  const color = tone === 'error' ? 'danger' : 'warning';
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite">
      <AppText variant="label" tone={color}>
        <AppText variant="labelStrong" tone={color}>
          {word}:{' '}
        </AppText>
        {children}
      </AppText>
    </View>
  );
}
