import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { BackCloses } from './BackCloses';
import { Button } from './Button';

export type ActionDialogProps = {
  title: string;
  lines: readonly string[];
  /** The first is the main one. All are in reach of a thumb at the bottom. */
  actions: readonly { label: string; onPress: () => void }[];
  /** What Android's back button does. Include it in `actions` too. */
  onCancel: () => void;
};

/** A question over the whole screen, answered with a few large buttons. */
export function ActionDialog({ title, lines, actions, onCancel }: ActionDialogProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.fill} accessibilityViewIsModal role="dialog" accessibilityLabel={title}>
      <BackCloses onBack={onCancel} />
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
      <View style={[styles.panel, { paddingBottom: insets.bottom + t.space.md }]}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {lines.map((line) => (
          <AppText key={line}>{line}</AppText>
        ))}
        {actions.map((action, i) => (
          <Button
            key={action.label}
            label={action.label}
            variant={i === 0 ? 'primary' : 'secondary'}
            onPress={action.onPress}
          />
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
    scrim: { backgroundColor: t.colors.bg, opacity: t.layout.scrimOpacity },
    panel: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      gap: t.space.md,
      padding: t.space.lg,
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.card,
      borderTopRightRadius: t.radius.card,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.border,
    },
  });
