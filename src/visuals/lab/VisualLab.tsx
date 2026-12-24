import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { InlineMessage } from '../../components/InlineMessage';
import { Screen } from '../../components/Screen';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TextField } from '../../components/TextField';
import { MUSCLE_KEYS, type MuscleKey } from '../../db/types';
import { MUSCLE_NAMES } from '../../library/labels';
import { useTheme, type Theme } from '../../theme';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { BurningAnvil } from '../anvil/BurningAnvil';
import type { BodySex, BodySide } from '../body/artwork';
import { BodyMap, type MuscleHeat } from '../body/BodyMap';
import {
  ANVIL_LOOK_DEFAULT,
  BODY_LOOK_DEFAULT,
  formatPreset,
  LOOK_RANGES,
  type Look,
} from '../presets';
import { useScreenActive, type FrameStats } from '../useFrameLoop';
import { FrameReadout } from './FrameReadout';
import { LabSlider } from './LabSlider';

type Visual = 'body' | 'anvil';

/** Made-up heats, so several levels can be seen at once. */
const SAMPLE_HEAT: MuscleHeat = {
  chest: 1,
  front_delts: 0.75,
  side_delts: 0.4,
  rear_delts: 0.3,
  triceps: 0.65,
  biceps: 0.45,
  lats: 0.85,
  upper_back: 0.6,
  traps: 0.2,
  abs: 0.15,
  lower_back: 0.35,
  glutes: 0.5,
  quads: 0.95,
  hamstrings: 0.7,
  calves: 0.25,
};

const PLAY_SECONDS = 9;
const percent = (x: number) => `${Math.round(x * 100)}%`;

function allMuscles(heat: number): MuscleHeat {
  return Object.fromEntries(MUSCLE_KEYS.map((key) => [key, heat]));
}

export default function VisualLab() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const active = useScreenActive();
  const systemReduceMotion = useReducedMotion();
  const window = useWindowDimensions();

  const [visual, setVisual] = useState<Visual>('body');
  const [sex, setSex] = useState<BodySex>('male');
  const [side, setSide] = useState<BodySide>('front');
  const [selected, setSelected] = useState<MuscleKey | null>(null);
  const [muscleHeat, setMuscleHeat] = useState<MuscleHeat>(SAMPLE_HEAT);
  const [anvilHeat, setAnvilHeat] = useState(0.6);
  const [looks, setLooks] = useState<Record<Visual, Look>>({
    body: BODY_LOOK_DEFAULT,
    anvil: ANVIL_LOOK_DEFAULT,
  });
  // Follows the phone's setting until the switch is used.
  const [reduceChoice, setReduceChoice] = useState<boolean | null>(null);
  const reduceMotion = reduceChoice ?? systemReduceMotion;
  const [lite, setLite] = useState(false);
  const [stats, setStats] = useState<SharedValue<FrameStats> | null>(null);
  const keepStats = useCallback((next: SharedValue<FrameStats>) => setStats(() => next), []);
  const [stageWidth, setStageWidth] = useState(0);

  const look = looks[visual];
  const stageHeight = Math.round(Math.max(t.layout.heroMin * 0.75, window.height * 0.5));
  // A new glow size re-blurs the body's light, so wait for the slider to pause.
  const bodyLook = useSettled(looks.body, 150);

  const setHeat = useCallback(
    (heat: number) => {
      if (visual === 'anvil') setAnvilHeat(heat);
      else if (selected) setMuscleHeat((all) => ({ ...all, [selected]: heat }));
      else setMuscleHeat(allMuscles(heat));
    },
    [visual, selected],
  );
  const player = usePlayer((heat) => {
    if (visual === 'anvil') setAnvilHeat(heat);
    else setMuscleHeat(allMuscles(heat));
  });

  const heats = Object.values(muscleHeat);
  const evenHeat = heats.every((h) => h === heats[0]) && heats.length === MUSCLE_KEYS.length;
  const averageHeat = heats.reduce((sum, h) => sum + h, 0) / MUSCLE_KEYS.length;
  const heat =
    visual === 'anvil' ? anvilHeat : selected ? (muscleHeat[selected] ?? 0) : averageHeat;
  const heatLabel =
    visual === 'anvil' ? 'Heat' : `Heat: ${selected ? MUSCLE_NAMES[selected] : 'all muscles'}`;
  const heatDisplay = visual === 'body' && !selected && !evenHeat ? 'Mixed' : percent(heat);

  const setLook = (change: Partial<Look>) =>
    setLooks((all) => ({ ...all, [visual]: { ...all[visual], ...change } }));

  return (
    <GestureHandlerRootView style={styles.root}>
      <Screen
        title="Visual lab"
        layout="fixed"
        leading={<BackButton fallback="/dev/gallery" />}
        bottomInset
      >
        <SegmentedControl
          accessibilityLabel="Visual"
          segments={[
            { value: 'body', label: 'Body map' },
            { value: 'anvil', label: 'Burning anvil' },
          ]}
          value={visual}
          onChange={(next) => {
            player.stop();
            setVisual(next);
          }}
        />
        <View
          style={{ height: stageHeight }}
          onLayout={(e: LayoutChangeEvent) => setStageWidth(Math.round(e.nativeEvent.layout.width))}
        >
          {stageWidth === 0 ? null : visual === 'body' ? (
            <BodyMap
              sex={sex}
              side={side}
              onSideChange={setSide}
              heat={muscleHeat}
              selected={selected}
              onSelect={setSelected}
              look={bodyLook}
              width={stageWidth}
              height={stageHeight}
              reduceMotion={reduceMotion}
              lite={lite}
              active={active}
              onStats={keepStats}
            />
          ) : (
            <BurningAnvil
              heat={anvilHeat}
              look={looks.anvil}
              width={stageWidth}
              height={stageHeight}
              reduceMotion={reduceMotion}
              lite={lite}
              active={active}
              onStats={keepStats}
            />
          )}
        </View>
        <View style={styles.status}>
          <AppText variant="bodyStrong" style={styles.flex} accessibilityLiveRegion="polite">
            {visual === 'anvil'
              ? `Heat ${percent(anvilHeat)}`
              : selected
                ? `${MUSCLE_NAMES[selected]} · ${percent(muscleHeat[selected] ?? 0)}`
                : 'Tap a muscle'}
          </AppText>
          <FrameReadout stats={stats} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.controls}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets
        >
          <LabSlider
            label={heatLabel}
            display={heatDisplay}
            value={heat}
            min={0}
            max={1}
            step={0.01}
            onChange={(next) => {
              player.stop();
              setHeat(next);
            }}
          />
          <View style={styles.wrap}>
            <Chip
              label={player.playing ? 'Stop' : 'Play cold to hottest'}
              onPress={player.playing ? player.stop : player.play}
            />
            {visual === 'body' ? (
              <Chip
                label="Sample heats"
                onPress={() => {
                  player.stop();
                  setMuscleHeat(SAMPLE_HEAT);
                }}
              />
            ) : null}
            <Chip
              label="All cold"
              onPress={() => {
                player.stop();
                setMuscleHeat(allMuscles(0));
                setAnvilHeat(0);
              }}
            />
          </View>

          {visual === 'body' ? (
            <>
              <SegmentedControl
                accessibilityLabel="Side"
                segments={[
                  { value: 'front', label: 'Front' },
                  { value: 'back', label: 'Back' },
                ]}
                value={side}
                onChange={setSide}
              />
              <SegmentedControl
                accessibilityLabel="Body"
                segments={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
                value={sex}
                onChange={setSex}
              />
            </>
          ) : null}

          <LabSlider
            label="Pulse speed"
            display={`${look.pulseSpeed} a minute`}
            value={look.pulseSpeed}
            {...LOOK_RANGES.pulseSpeed}
            onChange={(pulseSpeed) => setLook({ pulseSpeed })}
          />
          <LabSlider
            label="Glow size"
            display={percent(look.glowSize)}
            value={look.glowSize}
            {...LOOK_RANGES.glowSize}
            onChange={(glowSize) => setLook({ glowSize })}
          />
          {visual === 'anvil' ? (
            <LabSlider
              label="Mist (only near 100% heat)"
              display={percent(look.mist)}
              value={look.mist}
              {...LOOK_RANGES.mist}
              onChange={(mist) => setLook({ mist })}
            />
          ) : null}

          <Toggle
            label="Reduce motion"
            note="Steady glow. Front and back fade instead of turning."
            value={reduceMotion}
            onChange={setReduceChoice}
            styles={styles}
          />
          <Toggle
            label="Lite mode"
            note="No mist and a cheaper glow, for slower phones."
            value={lite}
            onChange={setLite}
            styles={styles}
          />

          {visual === 'body' ? (
            <View style={styles.group}>
              <AppText variant="bodyStrong">Muscle</AppText>
              <View style={styles.wrap}>
                {MUSCLE_KEYS.map((key) => (
                  <Chip
                    key={key}
                    label={MUSCLE_NAMES[key]}
                    selected={selected === key}
                    onPress={() => setSelected(selected === key ? null : key)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <SaveLook key={visual} visual={visual} look={look} styles={styles} />
        </ScrollView>
      </Screen>
    </GestureHandlerRootView>
  );
}

type Styles = ReturnType<typeof makeStyles>;

function Toggle(props: {
  label: string;
  note: string;
  value: boolean;
  onChange: (value: boolean) => void;
  styles: Styles;
}) {
  const t = useTheme();
  return (
    <View style={props.styles.toggle}>
      <View style={props.styles.flex}>
        <AppText variant="bodyStrong">{props.label}</AppText>
        <AppText variant="caption" tone="muted">
          {props.note}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={props.label}
        value={props.value}
        onValueChange={props.onChange}
        trackColor={{ false: t.colors.surfacePressed, true: t.colors.primaryPressed }}
        thumbColor={t.colors.text}
      />
    </View>
  );
}

/** Turns the current values into a named constant to paste into presets.ts. */
function SaveLook({ visual, look, styles }: { visual: Visual; look: Look; styles: Styles }) {
  const [name, setName] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const [shareFailed, setShareFailed] = useState(false);
  const save = () => {
    const line = formatPreset(visual, name, look);
    // Shows up in the terminal running `npx expo start`, ready to copy.
    console.log(`\n${line}\n`);
    setSaved((lines) => [...lines.filter((l) => l !== line), line]);
  };
  return (
    <View style={styles.group}>
      <TextField
        label="Save these values"
        placeholder="Name, such as Slow burn"
        value={name}
        onChangeText={setName}
        maxLength={30}
      />
      <Button label="Save values" variant="secondary" onPress={save} />
      {saved.length > 0 ? (
        <>
          <AppText variant="caption" tone="muted">
            Also printed in the terminal. Paste into src/visuals/presets.ts to keep them; this list
            clears when the lab closes.
          </AppText>
          {saved.map((line) => (
            <AppText key={line} variant="caption" selectable>
              {line}
            </AppText>
          ))}
          <Button
            label="Share saved values"
            variant="secondary"
            onPress={() => {
              Share.share({ message: saved.join('\n') }).then(
                () => setShareFailed(false),
                () => setShareFailed(true),
              );
            }}
          />
          {shareFailed ? (
            <InlineMessage tone="warning">
              Sharing didn&apos;t work here. Copy the text above or from the terminal.
            </InlineMessage>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** The value once it has stopped changing for a moment. */
function useSettled<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Steps the heat from 0 to 1. The visuals smooth between steps on the animation thread. */
function usePlayer(onHeat: (heat: number) => void) {
  const [playing, setPlaying] = useState(false);
  const report = useRef(onHeat);
  useEffect(() => {
    report.current = onHeat;
  });
  useEffect(() => {
    if (!playing) return;
    const start = Date.now();
    report.current(0);
    const timer = setInterval(() => {
      // A moment of cold first, so the start can be seen.
      const at = Math.min(1, Math.max(0, (Date.now() - start) / 1000 - 1) / PLAY_SECONDS);
      report.current(at);
      if (at === 1) setPlaying(false);
    }, 100);
    return () => clearInterval(timer);
  }, [playing]);
  return { playing, play: () => setPlaying(true), stop: () => setPlaying(false) };
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    status: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    controls: { gap: t.space.md, paddingBottom: t.space.xxl },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    group: { gap: t.space.sm },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.layout.minTouchTarget,
    },
  });
