import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { LocalDate } from '../db/types';
import { clockTime, timesText } from '../history/detail';
import { shortDay } from '../history/record';
import { dayDistance, monthIndex } from '../science/week';
import { badTimes, movedDate, moveDays, stepTime, type Times } from '../science/workoutTimes';
import { useTheme, type Theme } from '../theme';
import { durationText, minutesBetween } from '../workout/logging';
import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { DayPicker } from './DayPicker';
import { InlineMessage } from './InlineMessage';
import { Sheet } from './Sheet';
import { TextField } from './TextField';

// The sheets behind "..." on a finished workout's page.

export type MenuItem = { label: string; danger?: boolean; onPress: () => void };

/** A few plain choices. */
export function MenuSheet({
  label,
  items,
  onClose,
}: {
  label: string;
  items: readonly MenuItem[];
  onClose: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <Sheet label={label} onClose={onClose}>
      <View>
        {items.map((item) => (
          <Pressable
            key={item.label}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <AppText variant="bodyStrong" tone={item.danger ? 'danger' : 'default'}>
              {item.label}
            </AppText>
          </Pressable>
        ))}
      </View>
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Sheet>
  );
}

function SaveRow({
  disabled = false,
  onSave,
  onClose,
  error,
}: {
  disabled?: boolean;
  onSave: () => void;
  onClose: () => void;
  error: string | null;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  return (
    <>
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
      <View style={styles.row}>
        <View>
          <Chip label="Cancel" onPress={onClose} />
        </View>
        <View style={styles.fill}>
          <Button label="Save" disabled={disabled} onPress={onSave} />
        </View>
      </View>
    </>
  );
}

export function WordsSheet({
  title: oldTitle,
  notes: oldNotes,
  onSave,
  onClose,
  error,
}: {
  title: string;
  notes: string | null;
  onSave: (changes: { title: string; notes: string }) => void;
  onClose: () => void;
  error: string | null;
}) {
  const [title, setTitle] = useState(oldTitle);
  const [notes, setNotes] = useState(oldNotes ?? '');
  const blank = title.trim() === '';
  return (
    <Sheet
      label="Title and notes"
      onClose={onClose}
      dirty={title !== oldTitle || notes !== (oldNotes ?? '')}
    >
      <TextField
        label="Title"
        value={title}
        maxLength={60}
        returnKeyType="done"
        onChangeText={setTitle}
        error={blank ? 'Enter a title.' : undefined}
      />
      <TextField label="Notes" value={notes} maxLength={2000} multiline onChangeText={setNotes} />
      <SaveRow
        disabled={blank}
        onSave={() => onSave({ title, notes })}
        onClose={onClose}
        error={error}
      />
    </Sheet>
  );
}

const HOUR_MS = 3_600_000;

/** Changes when a workout was. A day moves all of it; each time can be corrected on its own. */
export function TimesSheet({
  localDate,
  startedAt,
  endedAt,
  now,
  today,
  onSave,
  onClose,
  error,
}: Times & {
  localDate: LocalDate;
  now: Date;
  today: LocalDate;
  onSave: (times: Times & { movedDays: number }) => void;
  onClose: () => void;
  error: string | null;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const [times, setTimes] = useState<Times>({ startedAt, endedAt });
  const [movedDays, setMovedDays] = useState(0);
  const [picking, setPicking] = useState(false);
  const date = movedDate(localDate, startedAt, times.startedAt);
  const changed =
    times.startedAt.getTime() !== startedAt.getTime() ||
    times.endedAt.getTime() !== endedAt.getTime();

  const pickDay = (day: LocalDate) => {
    const days = dayDistance(date, day);
    setTimes({
      startedAt: moveDays(times.startedAt, days),
      endedAt: moveDays(times.endedAt, days),
    });
    setMovedDays(movedDays + days);
    setPicking(false);
  };

  const stepper = (key: keyof Times, label: string) => {
    const at = times[key];
    const step = (text: string, spoken: string, to: Date) => {
      const next = { ...times, [key]: to };
      // Only a step that adds to the problem is refused, so a time that is already wrong can be fixed.
      const ahead = to.getTime() > now.getTime() && to.getTime() > at.getTime();
      return (
        <Chip
          key={text}
          label={text}
          accessibilityLabel={`${label} ${spoken}`}
          disabled={badTimes(next) !== null || ahead}
          onPress={() => setTimes(next)}
        />
      );
    };
    return (
      <View style={styles.time}>
        <View style={styles.between}>
          <AppText variant="bodyStrong">{label}</AppText>
          <AppText
            variant="numberSmall"
            maxFontSizeMultiplier={t.maxNumberScale}
            accessibilityLiveRegion="polite"
          >
            {clockTime(at)}
          </AppText>
        </View>
        <View style={styles.steps}>
          {step('−1 h', '1 hour earlier', new Date(at.getTime() - HOUR_MS))}
          {step('−5 min', '5 minutes earlier', stepTime(at, -1))}
          {step('+5 min', '5 minutes later', stepTime(at, 1))}
          {step('+1 h', '1 hour later', new Date(at.getTime() + HOUR_MS))}
        </View>
      </View>
    );
  };

  return (
    <Sheet label="Date and times" onClose={onClose} dirty={changed}>
      <View style={styles.between}>
        <AppText variant="bodyStrong">Date</AppText>
        <Chip
          label={shortDay(date, today)}
          accessibilityLabel={`Date, ${shortDay(date, today)}`}
          expanded={picking}
          onPress={() => setPicking(!picking)}
        />
      </View>
      {picking ? (
        <DayPicker key={monthIndex(date)} value={date} last={today} onPick={pickDay} />
      ) : (
        <>
          {stepper('startedAt', 'Start')}
          {stepper('endedAt', 'End')}
          <AppText variant="label" tone="muted" style={styles.digits}>
            {`${timesText(times.startedAt, times.endedAt)} · ${durationText(minutesBetween(times.startedAt, times.endedAt))}`}
          </AppText>
          <SaveRow
            disabled={!changed}
            onSave={() => onSave({ ...times, movedDays })}
            onClose={onClose}
            error={error}
          />
        </>
      )}
    </Sheet>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    item: {
      minHeight: t.layout.buttonHeight,
      justifyContent: 'center',
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.md,
    },
    pressed: { backgroundColor: t.colors.surfaceRaised },
    fill: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    between: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: t.space.sm,
    },
    time: { gap: t.space.xs },
    steps: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    digits: { fontVariant: ['tabular-nums'] },
  });
