import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { AppText } from '../../components/AppText';
import { useTheme, type Theme } from '../../theme';

export type LabSliderProps = {
  label: string;
  /** The value as text, always shown. */
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

/** A plain slider for the lab. Drag it, or touch anywhere on it to jump there. */
export function LabSlider({ label, display, value, min, max, step, onChange }: LabSliderProps) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [width, setWidth] = useState(0);
  const thumb = t.space.lg;
  const travel = Math.max(1, width - thumb);

  const set = (next: number) => {
    const stepped = Math.min(max, Math.max(min, min + Math.round((next - min) / step) * step));
    if (stepped !== value) onChange(stepped);
  };
  const setAt = (x: number) => set(min + ((x - thumb / 2) / travel) * (max - min));

  const pan = usePanGesture({
    runOnJS: true,
    // Sideways only, so the controls still scroll.
    activeOffsetX: [-4, 4],
    failOffsetY: [-12, 12],
    onActivate: (e) => setAt(e.x),
    onUpdate: (e) => setAt(e.x),
  });
  const x = ((value - min) / (max - min)) * travel;

  return (
    <View style={styles.row}>
      <View style={styles.labels}>
        <AppText variant="label" tone="muted" style={styles.label}>
          {label}
        </AppText>
        <AppText variant="labelStrong">{display}</AppText>
      </View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View
          style={styles.touch}
          collapsable={false}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderRelease={(e) => setAt(e.nativeEvent.locationX)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: display }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) =>
            set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))
          }
        >
          <View style={styles.track} pointerEvents="none" />
          <View style={[styles.fill, { width: x + thumb / 2 }]} pointerEvents="none" />
          <View style={[styles.thumb, { transform: [{ translateX: x }] }]} pointerEvents="none" />
        </View>
      </GestureDetector>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { gap: 0 },
    labels: { flexDirection: 'row', gap: t.space.sm },
    label: { flex: 1 },
    touch: { height: t.layout.minTouchTarget, justifyContent: 'center' },
    track: {
      height: t.space.xs,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfacePressed,
    },
    fill: {
      position: 'absolute',
      left: 0,
      height: t.space.xs,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
    },
    thumb: {
      position: 'absolute',
      left: 0,
      width: t.space.lg,
      height: t.space.lg,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
    },
  });
