import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { InlineMessage } from './InlineMessage';

export type TextFieldProps = Pick<
  TextInputProps,
  | 'placeholder'
  | 'maxLength'
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'onBlur'
  | 'multiline'
> & {
  /** Shown above the field, and read by screen readers. */
  label: string;
  /** Hides the visible label when the placeholder already says it, as in a search field. */
  hideLabel?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  /** Small text under the field. */
  hint?: string;
  error?: string;
};

/** A text input with its label, hint and error. One line, unless `multiline`. */
export function TextField({
  label,
  hideLabel = false,
  value,
  onChangeText,
  hint,
  error,
  onBlur,
  ...input
}: TextFieldProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {hideLabel ? null : <AppText variant="bodyStrong">{label}</AppText>}
      <TextInput
        {...input}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={t.colors.textMuted}
        selectionColor={t.colors.primary}
        keyboardAppearance={t.scheme}
        style={[styles.input, input.multiline && styles.lines, focused && styles.focused]}
      />
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    field: { gap: t.space.sm },
    input: {
      // The type scale's line height would clip typed text on iOS, so only size and weight.
      fontSize: t.type.body.fontSize,
      fontWeight: t.type.body.fontWeight,
      color: t.colors.text,
      minHeight: t.layout.minTouchTarget,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.sm,
      borderRadius: t.radius.md,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      backgroundColor: t.colors.surface,
      // The border shows focus; this only removes the browser's extra outline.
      outlineWidth: 0,
    },
    lines: { minHeight: t.layout.minTouchTarget * 2, textAlignVertical: 'top' },
    focused: { borderColor: t.colors.text },
  });
