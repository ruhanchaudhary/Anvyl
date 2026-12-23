import { Text, type TextProps } from 'react-native';

import { useTheme, type Theme } from '../theme';

export type TextVariant = keyof Theme['type'];
export type TextTone = 'default' | 'muted' | 'disabled' | 'warning' | 'danger' | 'onPrimary';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
};

/** Text styled from the theme's type scale. Use this instead of a bare <Text>. */
export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  const t = useTheme();
  const color: Record<TextTone, string> = {
    default: t.colors.text,
    muted: t.colors.textMuted,
    disabled: t.colors.textDisabled,
    warning: t.colors.warning,
    danger: t.colors.danger,
    onPrimary: t.colors.onPrimary,
  };
  return <Text {...rest} style={[t.type[variant], { color: color[tone] }, style]} />;
}
