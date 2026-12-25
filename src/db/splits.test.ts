/** @jest-environment node */
import { newToDay, patternText } from '../splits/pattern';
import { findPreset, PRESET_EXERCISES, PRESETS, suggestedIds } from '../splits/presets';
import { nextDayIndex } from '../splits/plan';
import { InvalidOperationError, NotFoundError, UnfinishedWorkoutError } from './errors';
import { deleteExercise, listExercises } from './exercises';
import { getWorkoutDetail } from './history';
import { finishLoggedWorkout, logSet } from './logging';
import { runMigrations } from './migrate';
import { MIGRATIONS } from './migrations';
import {
  addDayExercises,
  addExerciseToWorkout,
  addSplitDay,
  choosePreset,
  createSplit,
  deleteSplit,
  getActiveSplit,
  getSplit,
  getWorkoutDay,
  listSplits,
  removeDayExercise,
  removeSplitDay,
  renameSplit,
  renameSplitDay,
  reorderSplitDays,
  resetSplit,
  separateDay,
  setActiveSplit,
  setSplitPattern,
  startSplitDay,
  type SplitDetail,
} from './splits';
import { bench, finishedWorkout } from './testing/fixtures';
import { openNodeDriver } from './testing/nodeDriver';
import { insertWorkout, readRows } from './testing/raw';
import { counterIds, createTestDb, type TestDb } from './testing/testDb';
import type { DayKind } from './types';
import { deleteWorkout, getUnfinishedWorkout } from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

const day = (detail: SplitDetail, i: number) => {
  const found = detail.days[i];
  if (found === undefined) throw new Error(`No day ${i}`);
  return found;
};
const dayNames = (detail: SplitDetail | null) => detail?.days.map((d) => d.name);
const next = async (id: string) => {
  const detail = await getSplit(db, id);
  return detail && nextDayIndex(detail.days, detail.lastDayId);
};
const set = { weight: 100, weightUnit: 'lb', reps: 8, rir: 2, setType: 'working' } as const;

/** Starts a day, logs one set and finishes. */
async function train(dayId: string, exerciseId: string = PRESET_EXERCISES['Leg press']) {
  const workout = await startSplitDay(db, dayId);
  const item = await addExerciseToWorkout(db, workout.id, exerciseId);
  await logSet(db, item.id, set);
  db.advance(3600_000);
  await finishLoggedWorkout(db, workout.id, db.now());
  return workout.id;
}

describe('presets', () => {
  it('use built-in exercises by the right ID', async () => {
    const list = await listExercises(db);
    for (const [name, id] of Object.entries(PRESET_EXERCISES)) {
      expect([name, list.find((e) => e.id === id)?.name]).toEqual([name, name]);
    }
  });

  it('have the days that were asked for', () => {
    expect(PRESETS.map((p) => [p.name, patternText(p.kinds)])).toEqual([
      ['Upper/Lower', 'Upper, Lower, Upper, Lower'],
      ['Push/Pull/Legs', 'Push, Pull, Legs, Push, Pull, Legs'],
      ['Upper/Lower/Push/Pull/Legs', 'Upper, Lower, Push, Pull, Legs'],
    ]);
    const lists = PRESETS[2]?.kinds.map(suggestedIds) ?? [];
    for (const list of lists) expect(new Set(list).size).toBe(list.length);
    expect(lists.map((l) => l.length)).toEqual([8, 7, 7, 7, 7]);
  });

  it('are copied with targets by movement, and start being used', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    expect(dayNames(mine)).toEqual(['Upper', 'Lower', 'Upper', 'Lower']);
    const list = await listExercises(db);
    const upper = day(mine, 0).exercises;
    expect(upper).toHaveLength(8);
    for (const { exerciseId, targets } of mine.days.flatMap((d) => d.exercises)) {
      const compound = list.find((e) => e.id === exerciseId)?.movement === 'compound';
      expect(targets).toEqual({
        sets: 2,
        repMin: compound ? 6 : 10,
        repMax: compound ? 12 : 15,
        rir: 2,
      });
    }
    expect((await getActiveSplit(db))?.split).toEqual(mine.split);
  });

  it('go back to the same edited copy when chosen again', async () => {
    const mine = await choosePreset(db, 'push_pull_legs');
    await renameSplit(db, mine.split.id, ' My PPL ');
    await choosePreset(db, 'upper_lower');
    const again = await choosePreset(db, 'push_pull_legs');
    expect(again.split).toMatchObject({ id: mine.split.id, name: 'My PPL' });
    expect(await listSplits(db)).toHaveLength(2);
    expect((await getActiveSplit(db))?.split.id).toBe(mine.split.id);
    await expect(choosePreset(db, 'nope')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('reset to the original, without touching past workouts or other splits', async () => {
    const other = await choosePreset(db, 'upper_lower');
    const mine = await choosePreset(db, 'push_pull_legs');
    const workoutId = await train(day(mine, 0).id);
    const before = await getWorkoutDetail(db, workoutId);
    await renameSplit(db, mine.split.id, 'Changed');
    await removeSplitDay(db, day(mine, 5).id);
    await renameSplitDay(db, day(mine, 0).id, 'Chest');
    await removeDayExercise(db, day(mine, 0).id, PRESET_EXERCISES['Triceps pushdown']);

    const reset = await resetSplit(db, mine.split.id);
    expect(reset.split).toMatchObject({ id: mine.split.id, name: 'Push/Pull/Legs' });
    expect(dayNames(reset)).toEqual(['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs']);
    expect(reset.days.map((d) => d.exercises.length)).toEqual([7, 7, 7, 7, 7, 7]);
    expect(reset.lastDayId).toBeNull();
    expect(await getWorkoutDetail(db, workoutId)).toEqual(before);
    expect(await getSplit(db, other.split.id)).toEqual(other);
  });
});

const lists = (detail: SplitDetail | null) =>
  detail?.days.map((d) => d.exercises.map((e) => e.exerciseId));
const PRESS = PRESET_EXERCISES['Machine chest press'];
const LEG = PRESET_EXERCISES['Leg press'];
const make = (...kinds: DayKind[]) => createSplit(db, { kinds });

describe('splits made by hand', () => {
  it('save with no exercises, name themselves and are used at once', async () => {
    const made = await make('upper', 'lower', 'upper', 'lower', 'upper', 'lower', 'rest');
    expect(made.split).toMatchObject({ name: 'Upper/Lower', autoName: true, presetKey: null });
    expect(dayNames(made)?.join()).toBe('Upper,Lower,Upper,Lower,Upper,Lower,Rest');
    expect(lists(made)).toEqual([[], [], [], [], [], [], []]);
    expect(await getActiveSplit(db)).toEqual(made);
  });

  it('follow their days with the name until it is changed, and again once it is cleared', async () => {
    const { split } = await make('upper');
    expect((await addSplitDay(db, split.id, 'lower')).split.name).toBe('Upper/Lower');
    await renameSplit(db, split.id, ' Mine ');
    const own = await addSplitDay(db, split.id, 'push');
    expect(own.split).toMatchObject({ name: 'Mine', autoName: false });
    await renameSplit(db, split.id, '  ');
    expect((await getSplit(db, split.id))?.split).toMatchObject({
      name: 'Upper/Lower/Push',
      autoName: true,
    });
    const typed = await createSplit(db, { name: ' Typed ', kinds: ['legs'] });
    expect(typed.split).toMatchObject({ name: 'Typed', autoName: false });
  });

  it('have 1 to 7 days, with one to train on, in an order that can change', async () => {
    const made = await make('push', 'custom', 'custom', 'rest');
    expect(dayNames(made)).toEqual(['Push', 'Custom', 'Custom 2', 'Rest']);
    const ids = made.days.map((d) => d.id).reverse();
    expect(dayNames(await reorderSplitDays(db, made.split.id, ids))).toEqual([
      'Rest',
      'Custom 2',
      'Custom',
      'Push',
    ]);
    for (let i = 0; i < 3; i++) await addSplitDay(db, made.split.id, 'rest');
    await expect(addSplitDay(db, made.split.id, 'rest')).rejects.toThrow(/at most 7/);
    await removeSplitDay(db, day(made, 1).id);
    await removeSplitDay(db, day(made, 2).id);
    await expect(removeSplitDay(db, day(made, 0).id)).rejects.toThrow(/isn't rest/);
    expect((await getSplit(db, made.split.id))?.days).toHaveLength(5);
    await expect(make()).rejects.toBeInstanceOf(InvalidOperationError);
    await expect(make('rest')).rejects.toBeInstanceOf(InvalidOperationError);
    await expect(make(...Array<DayKind>(8).fill('upper'))).rejects.toThrow(/at most 7/);
    expect(await listSplits(db)).toHaveLength(1);
  });

  it('hold each exercise once per list, with targets only in a copy of a preset', async () => {
    const b = await bench(db);
    const made = await make('push');
    await addDayExercises(db, day(made, 0).id, [b.id, PRESS, b.id]);
    await addDayExercises(db, day(made, 0).id, [b.id]);
    const mine = (await getSplit(db, made.split.id)) ?? made;
    expect(lists(mine)).toEqual([[b.id, PRESS]]);
    expect(day(mine, 0).exercises[0]?.targets.sets).toBeNull();
    await expect(deleteExercise(db, b.id)).rejects.toBeInstanceOf(InvalidOperationError);
    // Taking out one that isn't there is fine: a double tap must not fail.
    await removeDayExercise(db, day(made, 0).id, b.id);
    await removeDayExercise(db, day(made, 0).id, b.id);
    expect(lists(await getSplit(db, made.split.id))).toEqual([[PRESS]]);

    const preset = await choosePreset(db, 'upper_lower');
    await addDayExercises(db, day(preset, 0).id, [b.id]);
    const added = (await getSplit(db, preset.split.id))?.days[0]?.exercises.at(-1);
    expect(added).toMatchObject({ exerciseId: b.id, targets: { sets: 2, repMin: 6, rir: 2 } });
  });

  it('can be switched and deleted, keeping workouts', async () => {
    const one = await createSplit(db, { name: 'One', kinds: ['upper'] });
    const two = await createSplit(db, { name: 'Two', kinds: ['upper'] });
    await setActiveSplit(db, one.split.id);
    expect((await getActiveSplit(db))?.split.name).toBe('One');
    const workoutId = await train(day(one, 0).id, (await bench(db)).id);
    await deleteSplit(db, one.split.id);
    expect(await getActiveSplit(db)).toBeNull();
    expect((await listSplits(db)).map((s) => s.split.id)).toEqual([two.split.id]);
    expect((await getWorkoutDetail(db, workoutId))?.exercises).toHaveLength(1);
    await expect(setActiveSplit(db, one.split.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('days that share a list', () => {
  it('change together when they are the same type, but custom days never do', async () => {
    const made = await make('upper', 'custom', 'upper', 'custom');
    await addDayExercises(db, day(made, 2).id, [PRESS]);
    await addDayExercises(db, day(made, 1).id, [LEG]);
    expect(lists(await getSplit(db, made.split.id))).toEqual([[PRESS], [LEG], [PRESS], []]);
    // A day added later joins its type.
    expect(lists(await addSplitDay(db, made.split.id, 'upper'))?.at(-1)).toEqual([PRESS]);
    await renameSplitDay(db, day(made, 0).id, 'Top');
    expect(dayNames(await getSplit(db, made.split.id))).toEqual([
      'Top',
      'Custom',
      'Top',
      'Custom 2',
      'Top',
    ]);
  });

  it('can part: one gets a copy with its own name, and the rest still share', async () => {
    const made = await make('upper', 'lower', 'upper', 'upper');
    await addDayExercises(db, day(made, 0).id, [PRESS]);
    const parted = await separateDay(db, day(made, 2).id);
    expect(dayNames(parted)).toEqual(['Upper', 'Lower', 'Upper B', 'Upper']);
    expect(parted.split.name).toBe('Upper/Lower');
    await addDayExercises(db, day(made, 2).id, [LEG]);
    await removeDayExercise(db, day(made, 0).id, PRESS);
    expect(lists(await getSplit(db, made.split.id))).toEqual([[], [], [PRESS, LEG], []]);
    // Again on a day that has its own does nothing. The next one is "Upper C".
    expect(dayNames(await separateDay(db, day(made, 2).id))).toEqual(dayNames(parted));
    expect(dayNames(await separateDay(db, day(made, 3).id))?.at(-1)).toBe('Upper C');
  });

  it('keep the list while any of them is left', async () => {
    const made = await make('upper', 'lower', 'upper');
    await addDayExercises(db, day(made, 0).id, [(await bench(db)).id]);
    const less = await removeSplitDay(db, day(made, 0).id);
    expect(lists(less)?.at(-1)).toHaveLength(1);
    await removeSplitDay(db, day(made, 2).id);
    const left = await db.driver.all('SELECT name FROM routines WHERE deleted_at IS NULL');
    expect(left).toEqual([{ name: 'Lower' }]);
  });

  it('keep their lists when the pattern changes, if their type stays', async () => {
    const made = await make('upper', 'custom', 'lower');
    await addDayExercises(db, day(made, 0).id, [PRESS]);
    await addDayExercises(db, day(made, 1).id, [LEG]);
    const kinds: DayKind[] = ['push', 'upper', 'rest', 'push', 'custom', 'upper'];
    const changed = await setSplitPattern(db, made.split.id, kinds);
    expect(changed.days.map((d) => d.kind)).toEqual(kinds);
    expect(lists(changed)).toEqual([[], [PRESS], [], [], [], [PRESS]]);
    expect(changed.split.name).toBe('Push/Upper/Custom');
    expect(day(changed, 0).routineId).toBe(day(changed, 3).routineId);
    // A pattern that can't be saved changes nothing.
    await expect(setSplitPattern(db, made.split.id, ['rest'])).rejects.toThrow(/isn't rest/);
    await expect(
      setSplitPattern(db, made.split.id, Array<DayKind>(8).fill('upper')),
    ).rejects.toThrow(/at most 7/);
    expect(await getSplit(db, made.split.id)).toEqual(changed);
  });
});

describe('rest days', () => {
  it('have no list, cannot be started and are never next', async () => {
    const made = await make('rest', 'upper', 'rest', 'lower');
    const rest = day(made, 0);
    expect(rest).toMatchObject({ name: 'Rest', routineId: null, exercises: [] });
    await expect(addDayExercises(db, rest.id, [PRESS])).rejects.toThrow(/rest day/);
    await expect(startSplitDay(db, rest.id)).rejects.toThrow(/rest day/);
    expect(await getUnfinishedWorkout(db)).toBeNull();
    expect(await next(made.split.id)).toBe(1);
    await train(day(made, 1).id);
    expect(await next(made.split.id)).toBe(3);
    await train(day(made, 3).id);
    expect(await next(made.split.id)).toBe(1);
  });
});

describe('saving from a workout', () => {
  it('sets up an empty day for next time, on every day that shares it', async () => {
    const made = await make('upper', 'lower', 'upper');
    const workoutId = await train(day(made, 0).id, PRESS);
    const detail = await getWorkoutDetail(db, workoutId);
    const from = await getWorkoutDay(db, detail?.workout.splitDayId ?? null);
    const done = detail?.exercises.map((e) => e.exerciseId) ?? [];
    const fresh = newToDay(done, from?.exercises.map((e) => e.exerciseId) ?? []);
    expect(fresh).toEqual([PRESS]);
    await addDayExercises(db, from?.id ?? '', fresh);
    expect(lists(await getSplit(db, made.split.id))).toEqual([[PRESS], [], [PRESS]]);
  });

  it('never takes out what was skipped', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    await train(day(mine, 0).id, LEG);
    await addDayExercises(db, day(mine, 0).id, [LEG]);
    const after = lists(await getSplit(db, mine.split.id));
    expect(after?.[0]).toEqual([...(lists(mine)?.[0] ?? []), LEG]);
  });
});

describe('starting a day', () => {
  it('is always empty, and an exercise of that day brings its targets when added', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    const workout = await startSplitDay(db, day(mine, 0).id);
    expect(workout).toMatchObject({
      title: 'Upper',
      routineId: day(mine, 0).routineId,
      splitDayId: day(mine, 0).id,
    });
    expect((await getWorkoutDetail(db, workout.id))?.exercises).toEqual([]);
    const planned = await addExerciseToWorkout(db, workout.id, PRESET_EXERCISES['Lat pulldown']);
    expect(planned.targets).toEqual({ sets: 2, repMin: 6, repMax: 12, rir: 2 });
    // Leg press belongs to Lower, not to today.
    const other = await addExerciseToWorkout(db, workout.id, PRESET_EXERCISES['Leg press']);
    expect(other.targets.sets).toBeNull();
  });

  it('makes nothing until a day is picked, and never a second workout', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    await getActiveSplit(db);
    expect(await getUnfinishedWorkout(db)).toBeNull();
    const workout = await startSplitDay(db, day(mine, 0).id);
    await expect(startSplitDay(db, day(mine, 1).id)).rejects.toBeInstanceOf(UnfinishedWorkoutError);
    expect((await getUnfinishedWorkout(db))?.id).toBe(workout.id);
  });
});

describe('the next day', () => {
  it('follows the last finished day, whichever was picked, and tells the two Uppers apart', async () => {
    const { split, ...mine } = await choosePreset(db, 'upper_lower');
    const at = (i: number) => mine.days[i]?.id ?? '';
    expect(await next(split.id)).toBe(0);
    await train(at(0));
    expect(await next(split.id)).toBe(1);
    await train(at(2));
    expect(await next(split.id)).toBe(3);
    const last = await train(at(3));
    expect(await next(split.id)).toBe(0);
    // Deleting that workout goes back to the one before.
    await deleteWorkout(db, last);
    expect(await next(split.id)).toBe(3);
  });

  it('ignores unfinished and discarded workouts, and ones outside the split', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    const workout = await startSplitDay(db, day(mine, 0).id);
    expect(await next(mine.split.id)).toBe(0);
    await deleteWorkout(db, workout.id);
    await finishedWorkout(db, await bench(db), '2026-12-22');
    expect(await next(mine.split.id)).toBe(0);
  });
});

it("finds a workout's own day only", async () => {
  const one = await choosePreset(db, 'upper_lower');
  expect((await getWorkoutDay(db, day(one, 1).id))?.id).toBe(day(one, 1).id);
  expect(await getWorkoutDay(db, null)).toBeNull();
  await removeSplitDay(db, day(one, 1).id);
  expect(await getWorkoutDay(db, day(one, 1).id)).toBeNull();
});

it('adds splits to a version 5 database, keeping settings and workouts', async () => {
  const { driver, close } = openNodeDriver();
  const now = () => new Date('2026-12-24T12:00:00.000Z');
  await runMigrations(driver, now, MIGRATIONS.slice(0, 5));
  await driver.run("UPDATE settings SET weight_unit = 'kg', lite_mode = 1");
  const old = { driver, newId: counterIds(), now };
  const at = '2026-12-20T10:00:00.000Z';
  await insertWorkout(driver, [old.newId(), old.newId(), old.newId()], (await bench(old)).id, at);
  const before = await readRows(driver);
  expect(await runMigrations(driver, now, MIGRATIONS.slice(0, 6))).toEqual([6]);
  expect(
    await driver.first('SELECT weight_unit, lite_mode, active_split_id FROM settings'),
  ).toEqual({ weight_unit: 'kg', lite_mode: 1, active_split_id: null });
  expect(await readRows(driver)).toEqual(before);
  expect(await driver.all('PRAGMA foreign_key_check')).toEqual([]);
  close();
});

it('knows each preset by its saved key', () => {
  expect(findPreset(null)).toBeUndefined();
  expect(findPreset('upper_lower')?.name).toBe('Upper/Lower');
});
