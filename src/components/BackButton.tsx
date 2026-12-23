import { router, type Href } from 'expo-router';

import { IconButton } from './IconButton';

export type BackButtonProps = {
  /**
   * Where to go when there is nothing to go back to, such as after a browser refresh or
   * when the screen was opened from a link.
   */
  fallback: Href;
  icon?: 'back' | 'close';
  accessibilityLabel?: string;
};

/** Goes back one screen, or to `fallback` if this screen was opened directly. */
export function BackButton({
  fallback,
  icon = 'back',
  accessibilityLabel = 'Back',
}: BackButtonProps) {
  return (
    <IconButton
      icon={icon}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace(fallback);
      }}
    />
  );
}
