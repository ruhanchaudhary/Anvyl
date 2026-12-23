import { useMemo, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { usePressScale } from './usePressScale';

type BaseProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

type StaticCardProps = BaseProps & { onPress?: undefined };

type PressableCardProps = BaseProps & {
  onPress: () => void;
  /** Required: what a screen reader says for the whole card. */
  accessibilityLabel: string;
  accessibilityHint?: string;
};

export type CardProps = StaticCardProps | PressableCardProps;

/**
 * A surface for grouped content. Depth comes from tone, not shadow.
 * Never put a Card inside another Card.
 */
export function Card(props: CardProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  if (props.onPress === undefined) {
    return <View style={[styles.card, props.style]}>{props.children}</View>;
  }
  return <PressableCard {...props} styles={styles} />;
}

function PressableCard({
  children,
  style,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  styles,
}: PressableCardProps & { styles: ReturnType<typeof makeStyles> }) {
  const { scaleStyle, pressIn, pressOut } = usePressScale();
  return (
    <Animated.View style={scaleStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={({ pressed }) => [styles.card, styles.pressable, pressed && styles.pressed, style]}
      >
        <View style={styles.body}>{children}</View>
        <AppText
          variant="glyph"
          tone="muted"
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          ›
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.md,
      gap: t.space.sm,
    },
    // A hairline and a chevron mark a card you can tap apart from one you can't.
    pressable: {
      borderWidth: t.layout.hairline,
      borderColor: t.colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
    },
    body: { flex: 1, gap: t.space.sm },
    pressed: { backgroundColor: t.colors.surfaceRaised },
  });
