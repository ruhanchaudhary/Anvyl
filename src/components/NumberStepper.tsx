import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { useTheme, type Theme } from '../theme';
import { AppText } from './AppText';
import { stepHaptic } from './haptics';
import { InlineMessage } from './InlineMessage';
import {
  formatStepperValue,
  holdRepeatDelay,
  parseStepperInput,
  stepperErrorMessage,
  stepValue,
  type StepperConfig,
} from './stepperValue';
import { usePressScale } from './usePressScale';

export type NumberStepperProps = {
  /** Shown above the control and read by screen readers, e.g. "Weight". */
  label: string;
  /** Shown after the label, such as "target 6–12". */
  note?: string;
  /** At the end of the label's row. It must be no higher than the label. */
  aside?: ReactNode;
  /** Current value, or null when empty. */
  value: number | null;
  onChange: (value: number | null) => void;
  step: number;
  min: number;
  max: number;
  /** e.g. "kg", "lb", "reps". */
  unit: string;
  /** Whole numbers only (reps). */
  integer?: boolean;
  disabled?: boolean;
  /**
   * Called while typing: whether what is typed so far can be used. After a bad number it stays
   * false when the field closes, so a button can tell that the number shown isn't the one typed.
   */
  onTyping?: (valid: boolean) => void;
};

type Direction = 1 | -1;

/**
 * Weight or reps input. Tap - or + to step, hold to repeat faster, or tap the number to
 * type one. Buttons are 56 px for sweaty, one-handed use. All value math lives in
 * stepperValue.ts.
 */
export function NumberStepper({
  label,
  note,
  aside,
  value,
  onChange,
  step,
  min,
  max,
  unit,
  integer = false,
  disabled = false,
  onTyping,
}: NumberStepperProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  // Large text makes a number higher than the buttons. Empty takes that height too, so nothing below
  // moves when a number comes or goes.
  const { fontScale } = useWindowDimensions();
  const height = t.type.number.lineHeight * Math.min(fontScale, t.maxNumberScale);
  const config: StepperConfig = useMemo(
    () => ({ step, min, max, integer }),
    [step, min, max, integer],
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Hold-to-repeat fires between renders, so it reads and writes the latest value here.
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const beforeEdit = useRef(value);

  const applyStep = useCallback(
    (direction: Direction): boolean => {
      if (disabled) return false;
      const next = stepValue(valueRef.current, direction, config);
      if (next === valueRef.current) return false;
      valueRef.current = next;
      setError(null);
      // If the number is being typed, show the new one instead of putting the old one back later.
      setDraft(formatStepperValue(next));
      onTyping?.(true);
      onChange(next);
      stepHaptic();
      return true;
    },
    [config, disabled, onChange, onTyping],
  );

  const hold = useHoldRepeat(applyStep);

  const beginEdit = () => {
    if (disabled) return;
    beforeEdit.current = value;
    setDraft(formatStepperValue(value));
    setError(null);
    onTyping?.(true);
    setEditing(true);
  };

  // Each usable number is passed on while typing, so a button tapped with the keyboard still open
  // sees it. A bad one puts the old value back when the field closes.
  const type = (typed: string) => {
    setDraft(typed);
    const result = parseStepperInput(typed, config);
    onTyping?.(result.ok);
    if (result.ok && result.value !== valueRef.current) {
      valueRef.current = result.value;
      onChange(result.value);
    }
  };

  const commitEdit = () => {
    setEditing(false);
    const result = parseStepperInput(draft, config);
    if (!result.ok) {
      if (beforeEdit.current !== valueRef.current) onChange(beforeEdit.current);
      setError(stepperErrorMessage(result.reason, config, unit));
    }
  };

  const text = formatStepperValue(value);
  const atMin = value !== null && value <= min;
  const atMax = value !== null && value >= max;

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <AppText
          variant="label"
          tone="muted"
          numberOfLines={aside ? 1 : undefined}
          style={styles.label}
        >
          {note ? `${label} · ${note}` : label}
        </AppText>
        {aside}
      </View>
      <View style={styles.row}>
        <StepButton
          direction={-1}
          label={`Decrease ${label.toLowerCase()} by ${formatStepperValue(step)} ${unit}`}
          disabled={disabled || atMin}
          hold={hold}
          styles={styles}
        />
        <View style={[styles.valueArea, { minHeight: Math.max(height, t.layout.stepperTarget) }]}>
          {editing ? (
            <TextInput
              autoFocus
              value={draft}
              onChangeText={type}
              onBlur={commitEdit}
              selectTextOnFocus
              keyboardType={integer ? 'number-pad' : 'decimal-pad'}
              inputMode={integer ? 'numeric' : 'decimal'}
              returnKeyType="done"
              accessibilityLabel={`${label} in ${unit}`}
              maxFontSizeMultiplier={t.maxNumberScale}
              style={[t.type.number, styles.input]}
            />
          ) : (
            <Pressable
              onPress={beginEdit}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${text === '' ? 'empty' : `${text} ${unit}`}${note ? `, ${note}` : ''}`}
              accessibilityHint="Opens a field to type a value"
              accessibilityState={{ disabled }}
              style={[styles.valueButton, text === '' && styles.valueEmpty]}
            >
              {text === '' ? (
                // Empty: a quiet word, not a dash that reads like a minus sign.
                <AppText variant="body" tone={disabled ? 'disabled' : 'muted'}>
                  Empty
                </AppText>
              ) : (
                <>
                  <AppText
                    variant="number"
                    tone={disabled ? 'disabled' : 'default'}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    maxFontSizeMultiplier={t.maxNumberScale}
                  >
                    {text}
                  </AppText>
                  <AppText variant="unit" tone={disabled ? 'disabled' : 'muted'}>
                    {unit}
                  </AppText>
                </>
              )}
            </Pressable>
          )}
        </View>
        <StepButton
          direction={1}
          label={`Increase ${label.toLowerCase()} by ${formatStepperValue(step)} ${unit}`}
          disabled={disabled || atMax}
          hold={hold}
          styles={styles}
        />
      </View>
      {error ? <InlineMessage tone="error">{`Not changed. ${error}`}</InlineMessage> : null}
    </View>
  );
}

type Hold = ReturnType<typeof useHoldRepeat>;

function StepButton({
  direction,
  label,
  disabled,
  hold,
  styles,
}: {
  direction: Direction;
  label: string;
  disabled: boolean;
  hold: Hold;
  styles: ReturnType<typeof makeStyles>;
}) {
  const t = useTheme();
  const { scaleStyle, pressIn, pressOut } = usePressScale();
  // Reaching a limit mid-hold disables the button, which may skip onPressOut: un-shrink it.
  useEffect(() => {
    if (disabled) pressOut();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pressOut is recreated each render
  }, [disabled]);
  return (
    <Animated.View style={scaleStyle}>
      <Pressable
        disabled={disabled}
        onPressIn={() => {
          pressIn();
          hold.start(direction);
        }}
        onPressOut={() => {
          pressOut();
          hold.stop();
        }}
        onPress={() => hold.press(direction)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [styles.stepButton, pressed && styles.stepButtonPressed]}
      >
        <AppText
          variant="glyph"
          tone={disabled ? 'disabled' : 'default'}
          maxFontSizeMultiplier={t.maxNumberScale}
        >
          {direction === 1 ? '+' : '−'}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Tap steps once on release (so screen-reader activation works too). Holding past the
 * start delay repeats, faster and faster, until release or a limit.
 */
function useHoldRepeat(onStep: (direction: Direction) => boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeated = useRef(false);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(
    (direction: Direction) => {
      stop();
      repeated.current = false;
      const schedule = (index: number) => {
        timer.current = setTimeout(() => {
          repeated.current = true;
          if (onStep(direction)) schedule(index + 1);
          else timer.current = null;
        }, holdRepeatDelay(index));
      };
      schedule(0);
    },
    [onStep, stop],
  );

  const press = useCallback(
    (direction: Direction) => {
      if (!repeated.current) onStep(direction);
      repeated.current = false;
    },
    [onStep],
  );

  return { start, stop, press };
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    // Above the row below, which the aside's touch area may reach into.
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', zIndex: 1 },
    label: { flexShrink: 1 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      padding: t.space.sm,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
    },
    stepButton: {
      width: t.layout.stepperTarget,
      height: t.layout.stepperTarget,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepButtonPressed: { backgroundColor: t.colors.surfacePressed },
    valueEmpty: { alignItems: 'center' },
    valueArea: { flex: 1, justifyContent: 'center' },
    valueButton: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: t.space.xs,
      minHeight: t.layout.stepperTarget,
      paddingHorizontal: t.space.xs,
    },
    input: {
      color: t.colors.text,
      textAlign: 'center',
      minHeight: t.layout.stepperTarget,
      borderBottomWidth: t.layout.hairline,
      borderBottomColor: t.colors.borderStrong,
      padding: 0,
    },
  });
