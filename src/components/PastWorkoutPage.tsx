import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  addPastSet,
  deletePastSet,
  deletePastWorkout,
  getPastWorkout,
  restoreRemoved,
  updatePastSet,
  updatePastWorkout,
  type Db,
  type MuscleKey,
  type Removed,
  type SetRecord,
} from '../db';
import { localDateOf } from '../db/context';
import { useLoad } from '../db/useLoad';
import { useSettings } from '../db/useSettings';
import { contentsText, timesText, workoutPage, type PageExercise } from '../history/detail';
import { findRow, noteChange, openedFrom, setDeleted, setLifted } from '../history/open';
import { spokenDay } from '../history/record';
import { stackFallback } from '../navigation/routes';
import { useTheme, type Theme } from '../theme';
import { useReducedMotion } from '../theme/useReducedMotion';
import { ANVIL_MARK_SHARE } from '../visuals/presets';
import { draftOf, durationText, nextDraft, valuesOf } from '../workout/logging';
import type { AnvilPlace } from '../workout/session';
import { useSave } from '../workout/useSave';
import { ActionDialog } from './ActionDialog';
import { Anvil } from './Anvil';
import { AppText } from './AppText';
import { Button } from './Button';
import { lightHaptic } from './haptics';
import { HeatAnvil } from './HeatAnvil';
import { IconButton } from './IconButton';
import { InlineMessage } from './InlineMessage';
import { LoadStatus } from './LoadStatus';
import { MusclesWorked } from './MusclesWorked';
import { PastExerciseCard } from './PastExerciseCard';
import { SetSheet } from './SetSheet';
import { UndoBar } from './UndoBar';
import { useLate } from './useLate';
import { MenuSheet, TimesSheet, WordsSheet } from './WorkoutSheets';

/** The anvil in the header. */
const HERO = 104;
/** How far the details rise as they come in. */
const RISE = 28;

type Panel =
  | { kind: 'menu' }
  | { kind: 'words' }
  | { kind: 'delete' }
  | { kind: 'times'; now: Date }
  | { kind: 'set'; item: PageExercise; set: SetRecord; title: string }
  | { kind: 'add'; item: PageExercise };

type Undo = { key: number; text: string; removed: Removed };

/**
 * One finished workout. Its anvil flies up from the row that was tapped while the details rise, and
 * back when it closes. Nothing here can be changed until something is tapped.
 */
export function PastWorkoutPage({ id }: { id: string }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const settings = useSettings();
  const load = useLoad(useCallback((db: Db) => getPastWorkout(db, id), [id]));
  const [opened] = useState(() => openedFrom(id));
  const past = load.status === 'ready' ? load.data : null;
  const page = useMemo(() => past && workoutPage(past), [past]);
  const late = useLate(load.status === 'loading');

  /** 0 with the anvil in its row, 1 with it in the header. */
  const flight = useSharedValue(0);
  const details = useSharedValue(0);
  /** Where the anvil flies from or to, relative to its place in the header. */
  const away = useSharedValue({ x: 0, y: 0, scale: 1 });
  const hero = useRef<ComponentRef<typeof View>>(null);
  const [placed, setPlaced] = useState(false);
  /** The flight is over, so slower drawing can start without holding it up. */
  const [landed, setLanded] = useState(false);
  const flies = opened !== null && !reduceMotion;

  /** Points `away` at a row's anvil, from where the header's place is now. */
  const aim = useCallback(
    (row: AnvilPlace, done: () => void) =>
      hero.current?.measureInWindow((x, y, width, height) => {
        away.set({
          x: row.centerX - (x + width / 2),
          y: row.centerY - (y + height / 2),
          scale: row.size / HERO,
        });
        done();
      }),
    [away],
  );

  const started = useRef(false);
  const open = () => {
    if (started.current) return;
    started.current = true;
    if (opened === null || !flies) {
      flight.set(1);
      setPlaced(true);
      setLanded(true);
      return;
    }
    aim(opened.from, () => {
      setPlaced(true);
      // One frame for this anvil to be drawn over the row's before that one hides.
      requestAnimationFrame(() => {
        setLifted(id);
        const [x1, y1, x2, y2] = t.motion.openCurve;
        flight.set(
          withTiming(
            1,
            { duration: t.motion.durationOpen, easing: Easing.bezier(x1, y1, x2, y2) },
            (finished) => {
              'worklet';
              if (finished) scheduleOnRN(setLanded, true);
            },
          ),
        );
      });
    });
  };
  // However this page goes away, the row gets its anvil back.
  useEffect(() => () => setLifted(null), []);

  const shown = load.status === 'error' || (load.status === 'ready' && load.data === null);
  const ready = page !== null || shown || late;
  useEffect(() => {
    if (!ready) return;
    const duration = reduceMotion ? 0 : t.motion.durationClose;
    details.set(withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [ready, reduceMotion, details, t]);

  const closing = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => {
    setLifted(null);
    if (router.canGoBack()) router.back();
    else router.replace(stackFallback('record'));
  }, []);
  /** Goes back, with the anvil flying to its row if that is still in view. */
  const close = useCallback(
    (toRow = true) => {
      // A second press doesn't wait for the flight.
      if (closing.current) return leave();
      closing.current = true;
      if (reduceMotion || opened === null) return leave();
      setLeaving(true);
      const easing = Easing.inOut(Easing.cubic);
      const land = (visible: boolean) => {
        const duration = visible ? t.motion.durationClose : t.motion.durationBase;
        details.set(withTiming(0, { duration: duration * 0.6, easing }));
        if (!visible) setLifted(null);
        flight.set(
          withTiming(0, { duration, easing }, () => {
            'worklet';
            scheduleOnRN(leave);
          }),
        );
      };
      const stay = () => {
        away.set({ x: 0, y: 0, scale: 1 });
        land(false);
      };
      if (!toRow) return stay();
      findRow(id, (row) => {
        const inView = row !== null && row.centerY > insets.top && row.centerY < window.height;
        if (row === null || !inView) stay();
        else aim(row, () => land(true));
      });
    },
    [aim, away, details, flight, id, insets.top, leave, opened, reduceMotion, t, window.height],
  );
  const [panel, setPanel] = useState<Panel | null>(null);
  useFocusEffect(
    useCallback(() => {
      // Android's back button. An open sheet handles it first.
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrolled.set(e.contentOffset.y);
  });
  const [titleEnd, setTitleEnd] = useState(HERO * 2);
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrolled.get(), [titleEnd - 24, titleEnd], [0, 1], 'clamp'),
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(flight.get(), [0, 0.95], [0, 1], 'clamp'),
  }));
  const anvilStyle = useAnimatedStyle(() => {
    const [p, { x, y, scale }] = [flight.get(), away.get()];
    return {
      transform: [
        { translateX: x * (1 - p) },
        { translateY: y * (1 - p) },
        { scale: scale + (1 - scale) * p },
      ],
    };
  });
  const detailsStyle = useAnimatedStyle(() => ({
    opacity: details.get(),
    transform: [{ translateY: (1 - details.get()) * RISE }],
  }));

  // The buttons fade in with the details, but don't rise with them.
  const fadeStyle = useAnimatedStyle(() => ({ opacity: details.get() }));

  /** The live anvil takes over from the still one once it is drawn. */
  const live = useSharedValue(0);
  const [lit, setLit] = useState(false);
  const goLive = useCallback(() => {
    live.set(
      withTiming(1, { duration: t.motion.durationBase }, () => {
        'worklet';
        scheduleOnRN(setLit, true);
      }),
    );
  }, [live, t]);
  const liveStyle = useAnimatedStyle(() => ({ opacity: live.get() }));

  const [muscle, setMuscle] = useState<MuscleKey | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const undos = useRef(0);
  const { save, error } = useSave();
  const unit = settings.status === 'ready' ? settings.settings.weightUnit : 'lb';

  /** Saves one change, shows it here, and lets the list behind read it too. */
  const change = (work: (db: Db) => Promise<unknown>) =>
    void save(async () => {
      if (load.status !== 'ready') return;
      await work(load.db);
      noteChange();
      setPanel(null);
      await load.reload();
      lightHaptic();
    });
  const removeSet = (set: SetRecord, title: string, item: PageExercise) => {
    // An empty workout would be left, so that is offered instead.
    if (page?.exercises.every((e) => e === item) && item.sets.length === 1) {
      setPanel({ kind: 'delete' });
      return;
    }
    change(async (db) => {
      const removed = await deletePastSet(db, set.id);
      undos.current += 1;
      setUndo({
        key: undos.current,
        removed,
        text: removed.what === 'exercise' ? `${item.exercise.name} deleted` : `${title} deleted`,
      });
    });
  };
  const removeWorkout = () =>
    void save(async () => {
      if (load.status !== 'ready' || page === null) return;
      const removed = await deletePastWorkout(load.db, id);
      setDeleted({ removed, text: `${page.title} deleted`, at: Date.now() });
      noteChange();
      setPanel(null);
      setUndo(null);
      lightHaptic();
      close(false);
    });

  const day = page && spokenDay(page.localDate, localDateOf(new Date()));
  const canvas = HERO / ANVIL_MARK_SHARE;
  const barTop = insets.top;
  const heroTop = insets.top + t.space.sm;
  const level = page?.heat.level ?? opened?.row.heat.level ?? 0;

  return (
    <View style={styles.root} pointerEvents={leaving ? 'none' : 'auto'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
      {/* First, so a screen reader starts with the way back. It is drawn over the page. */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.bar, { paddingTop: barTop }, fadeStyle]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.barBack, barStyle]}
        />
        <IconButton icon="back" accessibilityLabel="Back to all workouts" onPress={() => close()} />
        <Animated.View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.fill, barStyle]}
        >
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.centered}>
            {page?.title}
          </AppText>
        </Animated.View>
        <IconButton
          icon="more"
          accessibilityLabel="Change or delete this workout"
          onPress={page ? () => setPanel({ kind: 'menu' }) : undefined}
        />
      </Animated.View>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: heroTop,
            paddingBottom: insets.bottom + t.space.xxl + (undo ? t.layout.buttonHeight : 0),
          },
        ]}
      >
        <View ref={hero} collapsable={false} onLayout={open} style={styles.hero}>
          <Animated.View style={[styles.anvil, anvilStyle, !placed && styles.hidden]}>
            <View style={(lit && !leaving) || (page === null && !opened) ? styles.hidden : null}>
              <HeatAnvil size={HERO} level={level} />
            </View>
            {landed && page && !leaving ? (
              <Animated.View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                aria-hidden
                style={[
                  { position: 'absolute', left: (HERO - canvas) / 2, top: (HERO - canvas) / 2 },
                  liveStyle,
                ]}
              >
                <Anvil size={canvas} heat={page.heatValue} onReady={goLive} />
              </Animated.View>
            ) : null}
          </Animated.View>
        </View>
        <Animated.View style={[styles.details, detailsStyle]}>
          {load.status === 'error' ? (
            <LoadStatus state={load} />
          ) : load.status === 'ready' && page === null ? (
            <>
              <AppText style={styles.centered}>{"This workout isn't here anymore."}</AppText>
              <Button label="Back to Profile" variant="secondary" onPress={() => close(false)} />
            </>
          ) : page === null ? (
            late && <PageSkeleton />
          ) : (
            <>
              <View
                style={styles.header}
                onLayout={(e) => setTitleEnd(e.nativeEvent.layout.y + HERO + t.space.xl)}
              >
                <AppText variant="labelStrong" tone="muted">
                  {page.heat.name}
                </AppText>
                <AppText variant="title" accessibilityRole="header" style={styles.centered}>
                  {page.title}
                </AppText>
                <AppText tone="muted" style={styles.centered}>
                  {day}
                </AppText>
                <AppText tone="muted" style={[styles.centered, styles.digits]}>
                  {timesText(page.startedAt, page.endedAt)}
                </AppText>
              </View>
              <View style={styles.stats}>
                <Stat
                  value={String(page.counts.working)}
                  label={
                    (page.counts.working === 1 ? 'working set' : 'working sets') +
                    (page.counts.drop > 0 ? ` + ${page.counts.drop} drop` : '')
                  }
                />
                <Stat value={durationText(page.minutes)} label="duration" />
              </View>
              <MusclesWorked
                page={page}
                sex={settings.status === 'ready' ? settings.settings.bodyShown : 'male'}
                lite={settings.status === 'ready' && settings.settings.liteMode}
                ready={landed && settings.status !== 'loading'}
                selected={muscle}
                onSelect={setMuscle}
              />
              <View style={styles.exercises}>
                <AppText variant="heading" accessibilityRole="header">
                  Exercises
                </AppText>
                {page.exercises.map((item) => (
                  <PastExerciseCard
                    key={item.id}
                    item={item}
                    muscle={muscle}
                    settled={landed}
                    onSet={(set, title) => setPanel({ kind: 'set', item, set, title })}
                    onAdd={() => setPanel({ kind: 'add', item })}
                  />
                ))}
              </View>
              {page.notes ? (
                <View style={styles.notes}>
                  <AppText variant="heading" accessibilityRole="header">
                    Notes
                  </AppText>
                  <AppText>{page.notes}</AppText>
                </View>
              ) : null}
              {error && panel === null ? <InlineMessage tone="error">{error}</InlineMessage> : null}
            </>
          )}
        </Animated.View>
      </Animated.ScrollView>

      {undo ? (
        <UndoBar
          key={undo.key}
          text={undo.text}
          onExpire={() => setUndo(null)}
          onUndo={() =>
            change(async (db) => {
              await restoreRemoved(db, undo.removed);
              setUndo(null);
            })
          }
        />
      ) : null}

      {page === null || panel === null ? null : panel.kind === 'menu' ? (
        <MenuSheet
          label={page.title}
          onClose={() => setPanel(null)}
          items={[
            { label: 'Edit title and notes', onPress: () => setPanel({ kind: 'words' }) },
            {
              label: 'Change date and times',
              onPress: () => setPanel({ kind: 'times', now: new Date() }),
            },
            {
              label: 'Delete workout',
              danger: true,
              onPress: () => setPanel({ kind: 'delete' }),
            },
          ]}
        />
      ) : panel.kind === 'words' ? (
        <WordsSheet
          title={page.title}
          notes={page.notes}
          error={error}
          onClose={() => setPanel(null)}
          onSave={(words) => change((db) => updatePastWorkout(db, id, words))}
        />
      ) : panel.kind === 'times' ? (
        <TimesSheet
          localDate={page.localDate}
          startedAt={page.startedAt}
          endedAt={page.endedAt}
          now={panel.now}
          today={localDateOf(panel.now)}
          error={error}
          onClose={() => setPanel(null)}
          onSave={(times) => change((db) => updatePastWorkout(db, id, { times }))}
        />
      ) : panel.kind === 'delete' ? (
        <ActionDialog
          title={`Delete ${page.title}?`}
          lines={[`${day}, with ${contentsText(page)}.`, ...(error ? [error] : [])]}
          actions={[
            { label: 'Delete workout', onPress: removeWorkout },
            { label: 'Keep it', onPress: () => setPanel(null) },
          ]}
          onCancel={() => setPanel(null)}
        />
      ) : panel.kind === 'set' ? (
        <SetSheet
          exercise={panel.item.exercise}
          title={panel.title}
          initial={draftOf(panel.set, unit)}
          error={error}
          onClose={() => setPanel(null)}
          onSave={(draft) => change((db) => updatePastSet(db, panel.set.id, valuesOf(draft)))}
          onDelete={() => removeSet(panel.set, panel.title, panel.item)}
        />
      ) : (
        <SetSheet
          exercise={panel.item.exercise}
          title="Missed set"
          initial={nextDraft(panel.item.sets, unit)}
          error={error}
          onClose={() => setPanel(null)}
          onSave={(draft) => change((db) => addPastSet(db, panel.item.id, valuesOf(draft)))}
        />
      )}
    </View>
  );
}

/** A number and what it is. Units inside the number, as in "1 h 8 min", are smaller. */
function Stat({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <AppText variant="numberSmall" maxFontSizeMultiplier={t.maxNumberScale}>
        {value.split(' ').map((part, i) => (
          <AppText
            key={i}
            variant={/^\d/.test(part) ? 'numberSmall' : 'unit'}
            tone={/^\d/.test(part) ? 'default' : 'muted'}
            maxFontSizeMultiplier={t.maxNumberScale}
          >
            {`${i > 0 ? ' ' : ''}${part}`}
          </AppText>
        ))}
      </AppText>
      <AppText variant="label" tone="muted" style={[styles.digits, styles.centered]}>
        {label}
      </AppText>
    </View>
  );
}

/** Quiet shapes the size of the header and the map. */
function PageSkeleton() {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <View accessible accessibilityLabel="Loading the workout" style={styles.skeleton}>
      <View style={[styles.shape, { width: '46%', height: t.type.title.lineHeight }]} />
      <View style={[styles.shape, { width: '62%', height: t.type.body.lineHeight }]} />
      <View style={[styles.shape, { width: '100%', height: t.layout.buttonHeight }]} />
      <View style={[styles.shape, { width: '100%', height: t.layout.heroMin }]} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, overflow: 'hidden' },
    fill: { flex: 1 },
    backdrop: { backgroundColor: t.colors.bg },
    content: {
      width: '100%',
      maxWidth: t.layout.maxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: t.space.md,
      gap: t.space.sm,
    },
    // Over the details, which it flies past.
    hero: { width: HERO, height: HERO, alignSelf: 'center', zIndex: 1 },
    anvil: { width: HERO, height: HERO },
    hidden: { opacity: 0 },
    details: { gap: t.space.lg },
    header: { alignItems: 'center', gap: t.space.xs },
    centered: { textAlign: 'center' },
    digits: { fontVariant: ['tabular-nums'] },
    stats: {
      flexDirection: 'row',
      borderTopWidth: t.layout.hairline,
      borderBottomWidth: t.layout.hairline,
      borderColor: t.colors.border,
      paddingVertical: t.space.sm + t.space.xs,
    },
    stat: { flex: 1, alignItems: 'center' },
    exercises: { gap: t.space.md },
    notes: { gap: t.space.sm },
    bar: {
      position: 'absolute',
      zIndex: 1,
      top: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: t.space.sm,
      paddingBottom: t.space.xs,
    },
    barBack: {
      backgroundColor: t.colors.bg,
      borderBottomWidth: t.layout.hairline,
      borderBottomColor: t.colors.border,
    },
    skeleton: { alignItems: 'center', gap: t.space.md },
    shape: { backgroundColor: t.colors.surface, borderRadius: t.radius.sm },
  });
