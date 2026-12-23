import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';

export type ScreenProps = {
  /** Large title at the top. Read out as the screen's heading. */
  title: string;
  /** Small line above the title, such as a date. */
  eyebrow?: string;
  children?: ReactNode;
  /**
   * Inside the tab navigator the tab bar already clears the bottom of the phone.
   * Screens outside it (like the dev gallery) pass true.
   */
  bottomInset?: boolean;
};

/**
 * Every screen's frame: safe areas, scrolling, the standard header, and a readable
 * maximum width on web and tablets.
 */
export function Screen({ title, eyebrow, children, bottomInset = false }: ScreenProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const edges: Edge[] = bottomInset ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right'];
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.header}>
          {eyebrow ? (
            <AppText variant="label" tone="muted">
              {eyebrow}
            </AppText>
          ) : null}
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    content: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: t.space.md,
      paddingTop: t.space.lg,
      paddingBottom: t.space.xxl,
      gap: t.space.lg,
    },
    header: { gap: t.space.xs },
  });
