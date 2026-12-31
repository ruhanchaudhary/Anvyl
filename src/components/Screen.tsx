import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { keyboardDismissMode } from './keyboard';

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
  /** Above the title, on the left: a back or close button. */
  leading?: ReactNode;
  /** On the title's row, at the right: icon buttons such as Settings or Messages. */
  trailing?: ReactNode;
  /**
   * `scroll` (default) scrolls everything. `fixed` is for a screen whose content is a long list
   * that scrolls itself: a small one-row header leaves the list room above the keyboard.
   */
  layout?: 'scroll' | 'fixed';
};

/** The standard large title, with what sits around it. */
export function ScreenHeader({
  title,
  eyebrow,
  leading,
  trailing,
}: Pick<ScreenProps, 'title' | 'eyebrow' | 'leading' | 'trailing'>) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.header}>
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      {eyebrow ? (
        <AppText variant="label" tone="muted">
          {eyebrow}
        </AppText>
      ) : null}
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
    </View>
  );
}

/**
 * Every screen's frame: safe areas, scrolling, the standard header, and a readable
 * maximum width on web and tablets.
 */
export function Screen({
  title,
  eyebrow,
  children,
  bottomInset = false,
  leading,
  trailing,
  layout = 'scroll',
}: ScreenProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const edges: Edge[] = bottomInset ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right'];
  if (layout === 'fixed') {
    return (
      <SafeAreaView style={styles.safe} edges={edges}>
        <View style={[styles.content, styles.fixedContent]}>
          <View style={styles.titleRow}>
            {leading ? <View style={styles.leading}>{leading}</View> : null}
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
            {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
          </View>
          {children}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={keyboardDismissMode}
        automaticallyAdjustKeyboardInsets
      >
        <ScreenHeader title={title} eyebrow={eyebrow} leading={leading} trailing={trailing} />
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
    fixedContent: { flex: 1, paddingTop: t.space.sm, paddingBottom: 0, gap: t.space.sm },
    header: { gap: t.space.xs },
    // Pull the 44 px button left so its icon lines up with the content edge.
    leading: { marginLeft: -t.space.sm, alignSelf: 'flex-start' },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    title: { flex: 1 },
    trailing: { flexDirection: 'row', marginRight: -t.space.sm },
  });
