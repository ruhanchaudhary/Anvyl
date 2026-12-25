import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { Icon } from './icons/Icon';

/** Only the drawing: the row around it is the control, and says whether it is ticked. */
export function TickBox({ on }: { on: boolean }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={[styles.box, on && styles.on]}>
      {on ? <Icon name="check" color={t.colors.onPrimary} /> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      width: t.layout.tickBox,
      height: t.layout.tickBox,
      borderRadius: t.radius.sm,
      borderWidth: t.layout.iconStroke,
      borderColor: t.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    on: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  });
