import { Redirect, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  formatStepperValue,
  stepValue,
  type StepperConfig,
} from '../../src/components/stepperValue';
import { darkColors as c } from '../../src/theme/colors';
import { DIRECTIONS, type Direction } from '../../src/theme/directions';

/**
 * Development-only design gallery. Not a tab; open it at /dev/gallery.
 * In a production build it redirects to the app.
 */
export default function GalleryScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false, title: 'Design gallery' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <Text style={styles.introTitle} accessibilityRole="header">
            Design gallery (development only)
          </Text>
          <Text style={styles.introBody}>
            Two directions for type, spacing and shape. Colors are shared. All numbers below are
            sample data.
          </Text>
        </View>
        <View style={styles.columns}>
          {DIRECTIONS.map((d) => (
            <DirectionPreview key={d.id} d={d} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function label(d: Direction, text: string) {
  return d.type.labelUppercase ? text.toUpperCase() : text;
}

function DirectionPreview({ d }: { d: Direction }) {
  const t = d.type;
  return (
    <View style={[styles.column, { gap: d.space.lg }]}>
      <View style={styles.directionTag}>
        <Text style={styles.directionName}>{d.name}</Text>
        <Text style={styles.directionSummary}>{d.summary}</Text>
      </View>

      {/* Header */}
      <View
        style={{
          paddingBottom: d.space.md,
          borderBottomWidth: d.headerRule ? 1 : 0,
          borderBottomColor: c.border,
          gap: d.space.xs,
        }}
      >
        <Text
          style={{
            color: c.textMuted,
            fontSize: t.labelSize,
            letterSpacing: t.labelLetterSpacing,
            fontWeight: '500',
          }}
        >
          {label(d, 'Sample · Tuesday')}
        </Text>
        <Text
          accessibilityRole="header"
          style={{ color: c.text, fontSize: t.titleSize, fontWeight: t.titleWeight }}
        >
          Today
        </Text>
      </View>

      {/* Card */}
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: d.radius.card,
          borderWidth: d.borderWidth,
          borderColor: c.border,
          padding: d.space.lg,
          gap: d.space.md,
        }}
      >
        <View style={styles.rowBetween}>
          <Text style={{ color: c.text, fontSize: t.bodySize, fontWeight: '600' }}>
            Bench press (sample)
          </Text>
          <Text
            style={{
              color: c.textMuted,
              fontSize: t.labelSize,
              letterSpacing: t.labelLetterSpacing,
            }}
          >
            {label(d, 'Set 3')}
          </Text>
        </View>
        <View style={[styles.rowBaseline, { gap: d.space.lg }]}>
          <BigNumber d={d} value="82.5" unit="kg" />
          <BigNumber d={d} value="8" unit="reps" />
        </View>
        <View style={[styles.rowCenter, { gap: d.space.sm }]}>
          <View style={[styles.heatDot, { backgroundColor: c.heat.orange }]} />
          <Text style={{ color: c.text, fontSize: t.bodySize - 1 }}>
            RIR 1 <Text style={{ color: c.textMuted }}>· hard set</Text>
          </Text>
        </View>
      </View>

      {/* NumberStepper */}
      <View style={{ gap: d.space.sm }}>
        <Text
          style={{
            color: c.textMuted,
            fontSize: t.labelSize,
            letterSpacing: t.labelLetterSpacing,
            fontWeight: '500',
          }}
        >
          {label(d, 'Weight')}
        </Text>
        <DraftStepper d={d} config={{ step: 2.5, min: 0, max: 500 }} initial={82.5} unit="kg" />
        <Text
          style={{
            color: c.textMuted,
            fontSize: t.labelSize,
            letterSpacing: t.labelLetterSpacing,
            fontWeight: '500',
            marginTop: d.space.sm,
          }}
        >
          {label(d, 'Reps')}
        </Text>
        <DraftStepper d={d} config={{ step: 1, min: 0, max: 100, integer: true }} initial={8} />
      </View>
    </View>
  );
}

function BigNumber({ d, value, unit }: { d: Direction; value: string; unit: string }) {
  const t = d.type;
  return (
    <Text>
      <Text
        style={{
          color: c.text,
          fontFamily: t.numberFamily,
          fontWeight: t.numberWeight,
          fontSize: t.numberSize,
          letterSpacing: t.numberLetterSpacing,
          fontVariant: ['tabular-nums'],
        }}
      >
        {value}
      </Text>
      <Text style={{ color: c.textMuted, fontSize: t.labelSize + 2 }}> {unit}</Text>
    </Text>
  );
}

/** Rough stepper for comparing looks only. The real one (hold, typing, haptics) is stage 2. */
function DraftStepper({
  d,
  config,
  initial,
  unit,
}: {
  d: Direction;
  config: StepperConfig;
  initial: number;
  unit?: string;
}) {
  const [value, setValue] = useState<number | null>(initial);
  const size = 56;
  const buttonStyle = {
    width: size,
    height: size,
    borderRadius: d.stepperShape === 'round' ? size / 2 : d.radius.control,
    backgroundColor: c.surfaceRaised,
    borderWidth: d.borderWidth,
    borderColor: c.borderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  const unitText = unit ?? 'reps';
  return (
    <View
      style={[
        styles.rowCenter,
        {
          backgroundColor: c.surface,
          borderRadius: d.radius.card,
          borderWidth: d.borderWidth,
          borderColor: c.border,
          padding: d.space.sm,
          gap: d.space.sm,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${unitText}`}
        onPress={() => setValue((v) => stepValue(v, -1, config))}
        style={({ pressed }) => [buttonStyle, pressed && styles.pressed]}
      >
        <Text style={{ color: c.text, fontSize: 28, fontWeight: '400' }}>−</Text>
      </Pressable>
      <View style={styles.stepperValue}>
        <BigNumber d={d} value={formatStepperValue(value)} unit={unitText} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${unitText}`}
        onPress={() => setValue((v) => stepValue(v, 1, config))}
        style={({ pressed }) => [buttonStyle, pressed && styles.pressed]}
      >
        <Text style={{ color: c.text, fontSize: 28, fontWeight: '400' }}>+</Text>
      </Pressable>
    </View>
  );
}

// Gallery-only layout values. Stage 2 moves the chosen direction into src/theme tokens.
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  scroll: { padding: 16, gap: 24, width: '100%', maxWidth: 1040, alignSelf: 'center' },
  intro: { gap: 6 },
  introTitle: { color: c.text, fontSize: 18, fontWeight: '600' },
  introBody: { color: c.textMuted, fontSize: 14, lineHeight: 20 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: 32 },
  column: { flexGrow: 1, flexBasis: 320, maxWidth: 480 },
  directionTag: {
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderLeftWidth: 2,
    borderLeftColor: c.borderStrong,
  },
  directionName: { color: c.text, fontSize: 15, fontWeight: '700' },
  directionSummary: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowBaseline: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  heatDot: { width: 10, height: 10, borderRadius: 5 },
  stepperValue: { flex: 1, alignItems: 'center' },
  pressed: { opacity: 0.7 },
});
