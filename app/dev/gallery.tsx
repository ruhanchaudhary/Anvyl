import { Redirect, router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, type TextVariant } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { InlineMessage } from '../../src/components/InlineMessage';
import { IconButton } from '../../src/components/IconButton';
import { Icon, type IconName } from '../../src/components/icons/Icon';
import { AnvylLogo } from '../../src/components/logo/AnvylLogo';
import { SegmentedControl } from '../../src/components/SegmentedControl';
import { TodayButton } from '../../src/components/TodayButton';
import { WorkoutBar } from '../../src/components/WorkoutBar';
import { NumberStepper } from '../../src/components/NumberStepper';
import { Screen } from '../../src/components/Screen';
import { TextField } from '../../src/components/TextField';
import { MUSCLE_LEVELS, MUSCLE_LEVEL_NAMES } from '../../src/library/labels';
import { useTheme, type Theme } from '../../src/theme';
import { contrastRatio } from '../../src/theme/contrast';
import { SkiaPart } from '../../src/visuals/SkiaPart';

/**
 * Development-only design gallery: every token, component and state. Not a tab; open it at
 * /dev/gallery. In a production build it redirects to the app.
 */
export default function GalleryRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Gallery />;
}

function Gallery() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Screen
      title="Design gallery"
      eyebrow="Development only · all values are sample data"
      bottomInset
    >
      <Section title="Database" note="Create, view and delete a sample workout." styles={styles}>
        <Button
          label="Open database screen"
          variant="secondary"
          onPress={() => router.push('/dev/database')}
        />
      </Section>
      <Section
        title="Visual lab"
        note="The glowing body map and the burning anvil."
        styles={styles}
      >
        <Button
          label="Open visual lab"
          variant="secondary"
          onPress={() => router.push('/dev/visual-lab')}
        />
      </Section>
      <LogoSection styles={styles} />
      <TodayButtonSection styles={styles} />
      <WorkoutBarSection styles={styles} />
      <IconsSection styles={styles} />
      <SegmentedSection styles={styles} />

      <Section title="Colors" styles={styles}>
        <Card>
          {colorRows(t).map(([name, hex]) => (
            <View key={name} style={styles.swatchRow}>
              <View style={[styles.swatch, { backgroundColor: hex }]} />
              <AppText variant="label" style={styles.flex}>
                {name}
              </AppText>
              <AppText variant="label" tone="muted">
                {hex} · {contrastRatio(hex, t.colors.bg).toFixed(1)}:1 on bg
              </AppText>
            </View>
          ))}
        </Card>
      </Section>

      <LevelColorsSection styles={styles} />

      <Section
        title="Heat scale"
        note="Only for training effort and progress, always next to a number or label."
        styles={styles}
      >
        <Card>
          <View style={styles.heatRow}>
            {t.colors.heat.map((hex, i) => (
              <View key={hex} style={styles.heatStop}>
                <View style={[styles.heatBar, { backgroundColor: hex }]} />
                <AppText variant="label" tone="muted">
                  {i + 1}
                </AppText>
              </View>
            ))}
          </View>
          <AppText variant="caption" tone="muted">
            1 dull ember · 3 orange · 5 white-hot
          </AppText>
        </Card>
      </Section>

      <Section title="Type" styles={styles}>
        <Card>
          {(Object.keys(t.type) as TextVariant[]).map((v) => (
            <View key={v} style={styles.typeRow}>
              <AppText variant="label" tone="muted">
                {v} · {t.type[v].fontSize}
              </AppText>
              <AppText variant={v}>
                {v.startsWith('number') ? '102.5' : v === 'glyph' ? '+ −' : 'Bench press'}
              </AppText>
            </View>
          ))}
        </Card>
      </Section>

      <Section title="Spacing and radius" styles={styles}>
        <Card>
          {Object.entries(t.space).map(([name, px]) => (
            <View key={name} style={styles.swatchRow}>
              <AppText variant="label" tone="muted" style={styles.tokenName}>
                {name} {px}
              </AppText>
              <View style={[styles.spaceBar, { width: px }]} />
            </View>
          ))}
          <View style={styles.radiusRow}>
            {Object.entries(t.radius).map(([name, r]) => (
              <View key={name} style={styles.radiusItem}>
                <View style={[styles.radiusBox, { borderRadius: Math.min(r, t.space.xl) }]} />
                <AppText variant="label" tone="muted">
                  {name}
                </AppText>
              </View>
            ))}
          </View>
        </Card>
      </Section>

      <ButtonsSection styles={styles} />
      <CardsSection styles={styles} />
      <SteppersSection styles={styles} />
      <ChipsSection styles={styles} />
      <TextFieldSection styles={styles} />

      <Section title="Messages" styles={styles}>
        <InlineMessage tone="warning">Sample warning text.</InlineMessage>
        <InlineMessage tone="error">Sample error text.</InlineMessage>
      </Section>

      <Section
        title="Screen"
        note="This page is a Screen: safe areas, scrolling, eyebrow and title, and a 640 px maximum width on wide windows."
        styles={styles}
      />
    </Screen>
  );
}

type Styles = ReturnType<typeof makeStyles>;

function Section({
  title,
  note,
  children,
  styles,
}: {
  title: string;
  note?: string;
  children?: ReactNode;
  styles: Styles;
}) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {note ? (
        <AppText variant="caption" tone="muted">
          {note}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

function LevelColorsSection({ styles }: { styles: Styles }) {
  const t = useTheme();
  const reserved: [string, string][] = [
    ['Heat', t.colors.heat[2]],
    ['Warning', t.colors.warning],
    ['Error', t.colors.danger],
  ];
  return (
    <Section
      title="Muscle levels"
      note="How much an exercise uses a muscle. Not effort, so no heat colors and no pulse. Always next to the level's name."
      styles={styles}
    >
      <Card>
        {MUSCLE_LEVELS.map((level) => (
          <View key={level} style={styles.swatchRow}>
            <View style={[styles.swatch, { backgroundColor: t.colors.muscleLevel[level] }]} />
            <AppText variant="bodyStrong" style={styles.flex}>
              {MUSCLE_LEVEL_NAMES[level]}
            </AppText>
            <AppText variant="label" tone="muted">
              {t.colors.muscleLevel[level]}
            </AppText>
          </View>
        ))}
        <SkiaPart
          load={() => import('../../src/visuals/lab/LevelSample')}
          props={{}}
          loading={<AppText tone="muted">Loading the body map…</AppText>}
          failed={(error) => (
            <InlineMessage tone="error">{`The body map can't run here. ${error}`}</InlineMessage>
          )}
        />
        <AppText variant="label" tone="muted">
          To compare: colors that already mean something else
        </AppText>
        <View style={styles.logoRow}>
          {reserved.map(([name, hex]) => (
            <View key={name} style={styles.swatchRow}>
              <View style={[styles.swatch, { backgroundColor: hex }]} />
              <AppText variant="label" tone="muted">
                {name}
              </AppText>
            </View>
          ))}
        </View>
      </Card>
    </Section>
  );
}

function LogoSection({ styles }: { styles: Styles }) {
  const t = useTheme();
  const { logoHero, logoSmall } = t.layout;
  const mid = t.space.xxl;
  return (
    <Section
      title="Logo"
      note="Blocks: an anvil built from three separate blocks. One color only. Shown at 200, 48 and 24 px, reversed on a pale tile, and in the muted tone."
      styles={styles}
    >
      <Card>
        <View style={styles.logoHero}>
          <AnvylLogo size={logoHero} color={t.colors.text} accessibilityLabel="Anvyl logo" />
        </View>
        <View style={styles.logoRow}>
          <AnvylLogo size={mid} color={t.colors.text} />
          <AnvylLogo size={logoSmall} color={t.colors.text} />
          <View style={styles.logoTile}>
            <AnvylLogo size={mid} color={t.colors.onPrimary} />
          </View>
          <AnvylLogo size={logoSmall} color={t.colors.textMuted} />
        </View>
        <AppText variant="label" tone="muted">
          48 · 24 · reversed 48 · muted 24
        </AppText>
      </Card>
    </Section>
  );
}

function TodayButtonSection({ styles }: { styles: Styles }) {
  return (
    <Section
      title="Today button"
      note="The whole Today screen. Press and hold to feel the sink and spring (no motion with reduce motion on). Each opens the real workout. Today draws the burning anvil in place of the plain mark."
      styles={styles}
    >
      <Card>
        <AppText variant="label" tone="muted">
          Start
        </AppText>
        <TodayButton state="start" onPress={() => router.push('/workout')} />
      </Card>
      <Card>
        <AppText variant="label" tone="muted">
          Resume: a ring around the mark and a different label
        </AppText>
        <TodayButton state="resume" onPress={() => router.push('/workout')} />
      </Card>
    </Section>
  );
}

function WorkoutBarSection({ styles }: { styles: Styles }) {
  return (
    <Section
      title="Workout in progress bar"
      note="Sits directly above the tab bar while a workout is open. Gallery only until step 6, stage 2. The time is sample data."
      styles={styles}
    >
      <WorkoutBar elapsedLabel="Sample · 24 min" onPress={() => router.push('/workout')} />
    </Section>
  );
}

const ICONS: IconName[] = [
  'today',
  'feed',
  'progress',
  'profile',
  'messages',
  'settings',
  'back',
  'close',
  'chevronRight',
  'plus',
];

function IconsSection({ styles }: { styles: Styles }) {
  const t = useTheme();
  const [taps, setTaps] = useState(0);
  return (
    <Section
      title="Icons"
      note="Our own set, one style: 24 px grid, 2 px round strokes, no fill. The first four are the tabs. Icon buttons are 44 px and always have a screen-reader label."
      styles={styles}
    >
      <Card>
        <View style={styles.iconGrid}>
          {ICONS.map((name) => (
            <View key={name} style={styles.iconCell}>
              <Icon name={name} color={t.colors.text} />
              <AppText variant="label" tone="muted">
                {name}
              </AppText>
            </View>
          ))}
        </View>
      </Card>
      <View style={styles.logoRow}>
        <IconButton
          icon="messages"
          accessibilityLabel="Sample icon button"
          onPress={() => setTaps((n) => n + 1)}
        />
        <AppText variant="label" tone="muted">
          Icon button. Sample taps: {taps}
        </AppText>
      </View>
    </Section>
  );
}

function SegmentedSection({ styles }: { styles: Styles }) {
  const [value, setValue] = useState<'heat' | 'change'>('heat');
  return (
    <Section
      title="SegmentedControl"
      note="Switches views of one screen. The selected segment is filled and bold."
      styles={styles}
    >
      <SegmentedControl
        segments={[
          { value: 'heat', label: 'Heat' },
          { value: 'change', label: 'Change' },
        ]}
        value={value}
        onChange={setValue}
        accessibilityLabel="Sample segmented control"
      />
    </Section>
  );
}

function ButtonsSection({ styles }: { styles: Styles }) {
  const [presses, setPresses] = useState(0);
  const [loading, setLoading] = useState(false);
  const bump = () => setPresses((n) => n + 1);
  return (
    <Section
      title="Button"
      note="Press and hold any enabled button to see its pressed state."
      styles={styles}
    >
      <AppText variant="label" tone="muted">
        Sample presses: {presses}
      </AppText>
      <Button label="Primary" onPress={bump} />
      <Button label="Secondary" variant="secondary" onPress={bump} />
      <Button label="Primary disabled" onPress={bump} disabled />
      <Button label="Secondary disabled" variant="secondary" onPress={bump} disabled />
      <Button label="Primary loading" onPress={bump} loading />
      <Button label="Secondary loading" variant="secondary" onPress={bump} loading />
      <Button
        label={loading ? 'Stop loading' : 'Load "Save set"'}
        variant="secondary"
        onPress={() => setLoading((l) => !l)}
      />
      <Button label="Save set" onPress={bump} loading={loading} />
    </Section>
  );
}

function CardsSection({ styles }: { styles: Styles }) {
  const [taps, setTaps] = useState(0);
  return (
    <Section title="Card" styles={styles}>
      <Card>
        <AppText variant="bodyStrong">Default card</AppText>
        <AppText tone="muted">Grouped content on a tone-raised surface.</AppText>
      </Card>
      <Card
        onPress={() => setTaps((n) => n + 1)}
        accessibilityLabel={`Pressable card, tapped ${taps} times`}
      >
        <AppText variant="bodyStrong">Pressable card</AppText>
        <AppText tone="muted">Has a hairline border. Sample taps: {taps}</AppText>
      </Card>
    </Section>
  );
}

function SteppersSection({ styles }: { styles: Styles }) {
  const [kg, setKg] = useState<number | null>(82.5);
  const [reps, setReps] = useState<number | null>(8);
  const [lb, setLb] = useState<number | null>(135);
  const [empty, setEmpty] = useState<number | null>(null);
  const [low, setLow] = useState<number | null>(0);
  const [high, setHigh] = useState<number | null>(30);
  return (
    <Section
      title="NumberStepper"
      note="Tap − or + to step, hold to speed up, tap the number to type. Try 8.5 reps, 999 kg or letters."
      styles={styles}
    >
      <NumberStepper
        label="Weight"
        unit="kg"
        step={2.5}
        min={0}
        max={500}
        value={kg}
        onChange={setKg}
      />
      <NumberStepper
        label="Reps"
        unit="reps"
        step={1}
        min={0}
        max={100}
        integer
        value={reps}
        onChange={setReps}
      />
      <NumberStepper
        label="Weight (pounds)"
        unit="lb"
        step={5}
        min={0}
        max={1000}
        value={lb}
        onChange={setLb}
      />
      <NumberStepper
        label="Empty"
        unit="kg"
        step={2.5}
        min={0}
        max={500}
        value={empty}
        onChange={setEmpty}
      />
      <NumberStepper
        label="At minimum"
        unit="reps"
        step={1}
        min={0}
        max={30}
        integer
        value={low}
        onChange={setLow}
      />
      <NumberStepper
        label="At maximum"
        unit="reps"
        step={1}
        min={0}
        max={30}
        integer
        value={high}
        onChange={setHigh}
      />
      <NumberStepper
        label="Disabled"
        unit="kg"
        step={2.5}
        min={0}
        max={500}
        value={60}
        onChange={() => {}}
        disabled
      />
    </Section>
  );
}

function ChipsSection({ styles }: { styles: Styles }) {
  const [selected, setSelected] = useState<'chest' | 'back'>('chest');
  const [open, setOpen] = useState(false);
  return (
    <Section title="Chip" styles={styles}>
      <View style={styles.chipRow}>
        <Chip label="Chest" selected={selected === 'chest'} onPress={() => setSelected('chest')} />
        <Chip label="Back" selected={selected === 'back'} onPress={() => setSelected('back')} />
        <Chip label="Legs (disabled)" disabled onPress={() => {}} />
        <Chip label="Panel" expanded={open} onPress={() => setOpen((o) => !o)} />
      </View>
      <AppText variant="caption" tone="muted">
        Default, selected (filled with a check mark), disabled, and one that opens a panel. Sample
        labels.
      </AppText>
    </Section>
  );
}

function TextFieldSection({ styles }: { styles: Styles }) {
  const [value, setValue] = useState('');
  return (
    <Section title="TextField" styles={styles}>
      <TextField
        label="Sample field"
        value={value}
        onChangeText={setValue}
        placeholder="Type here"
        hint="A hint, when one is needed."
      />
      <TextField
        label="Sample field with an error"
        value=""
        onChangeText={() => {}}
        error="Sample error text."
      />
    </Section>
  );
}

function colorRows(t: Theme): [string, string][] {
  const { heat: _heat, muscleLevel: _level, steel, ...rest } = t.colors;
  const steelRows = Object.entries(steel).map(([k, hex]): [string, string] => [`steel.${k}`, hex]);
  return [...Object.entries(rest), ...steelRows];
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: t.space.md },
    flex: { flex: 1 },
    swatchRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, flexWrap: 'wrap' },
    swatch: {
      width: t.space.lg,
      height: t.space.lg,
      borderRadius: t.radius.sm,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
    },
    heatRow: { flexDirection: 'row', gap: t.space.xs },
    heatStop: { flex: 1, alignItems: 'center', gap: t.space.xs },
    heatBar: { alignSelf: 'stretch', height: t.space.lg, borderRadius: t.radius.sm },
    typeRow: { gap: t.space.xs, paddingVertical: t.space.xs },
    tokenName: { minWidth: t.space.xxl + t.space.md },
    spaceBar: { height: t.space.sm, backgroundColor: t.colors.primary, borderRadius: t.radius.sm },
    radiusRow: { flexDirection: 'row', gap: t.space.md, flexWrap: 'wrap', paddingTop: t.space.sm },
    radiusItem: { alignItems: 'center', gap: t.space.xs },
    radiusBox: {
      width: t.space.xxl,
      height: t.space.xxl,
      borderWidth: t.layout.hairline,
      borderColor: t.colors.borderStrong,
      backgroundColor: t.colors.surfaceRaised,
    },
    logoHero: { alignItems: 'center', paddingVertical: t.space.md },
    logoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.lg, flexWrap: 'wrap' },
    logoTile: {
      backgroundColor: t.colors.primary,
      borderRadius: t.radius.md,
      padding: t.space.sm,
    },
    iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    iconCell: { alignItems: 'center', gap: t.space.xs, minWidth: t.space.xxl + t.space.lg },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  });
