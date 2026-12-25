/** @jest-environment node */
import { findPreset, PRESET_EXERCISES, PRESETS } from '../splits/presets';
import { nextDayIndex } from '../splits/plan';
import { InvalidOperationError, NotFoundError, UnfinishedWorkoutError } from './errors';
import { deleteExercise, listExercises } from './exercises';
import { getWorkoutDetail } from './history';
import { finishLoggedWorkout, logSet } from './logging';
import { runMigrations } from './migrate';
import { MIGRATIONS } from './migrations';
import { removeRoutineExercise, updateRoutine } from './routines';
import {
  addDayExercise,
  addSplitDay,
  choosePreset,
  createSplit,
  deleteSplit,
  getActiveSplit,
  getSplit,
  getWorkoutSplit,
  listSplits,
  removeSplitDay,
  renameSplit,
  reorderSplitDays,
  resetSplit,
  setActiveSplit,
  startSplitDay,
  type SplitDetail,
} from './splits';
import { bench, finishedWorkout } from './testing/fixtures';
import { openNodeDriver } from './testing/nodeDriver';
import { counterIds, createTestDb, type TestDb } from './testing/testDb';
import { addWorkoutExercise, deleteWorkout, getUnfinishedWorkout } from './workouts';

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
  return detail && nextDayIndex(detail.days, detail.lastRoutineId);
};
const set = { weight: 100, weightUnit: 'lb', reps: 8, rir: 2, setType: 'working' } as const;

/** Starts a day, logs one set of its first exercise and finishes. */
async function train(dayId: string, exerciseId?: string) {
  const workout = await startSplitDay(db, dayId);
  let item = (await getWorkoutDetail(db, workout.id))?.exercises[0];
  if (exerciseId !== undefined) {
    await addWorkoutExercise(db, workout.id, exerciseId);
    item = (await getWorkoutDetail(db, workout.id))?.exercises[0];
  }
  await logSet(db, item?.id ?? '', set);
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
    expect(PRESETS.map((p) => [p.name, p.days.map((d) => d.name[0]).join('')])).toEqual([
      ['Upper/Lower', 'ULUL'],
      ['Push/Pull/Legs', 'PPLPPL'],
      ['Upper/Lower/Push/Pull/Legs', 'ULPPL'],
    ]);
    for (const { exercises } of PRESETS.flatMap((p) => p.days)) {
      expect(new Set(exercises).size).toBe(exercises.length);
    }
    expect(PRESETS[2]?.days.map((d) => d.exercises.length)).toEqual([8, 7, 7, 7, 7]);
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
    await updateRoutine(db, day(mine, 0).routineId, { name: 'Chest' });
    await removeRoutineExercise(db, day(mine, 0).exercises[0]?.id ?? '');

    const reset = await resetSplit(db, mine.split.id);
    expect(reset.split).toMatchObject({ id: mine.split.id, name: 'Push/Pull/Legs' });
    expect(dayNames(reset)).toEqual(['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs']);
    expect(reset.days.map((d) => d.exercises.length)).toEqual([7, 7, 7, 7, 7, 7]);
    expect(reset.lastRoutineId).toBeNull();
    expect(await getWorkoutDetail(db, workoutId)).toEqual(before);
    expect(await getSplit(db, other.split.id)).toEqual(other);
  });
});

describe('splits made by hand', () => {
  it('have 1 to 7 days, in an order that can change', async () => {
    const made = await createSplit(db, { name: ' Mine ', days: ['Push', ' ', 'Legs'] });
    expect(made.split).toMatchObject({ name: 'Mine', presetKey: null });
    expect(dayNames(made)).toEqual(['Push', 'Day 2', 'Legs']);
    const ids = made.days.map((d) => d.id);
    await reorderSplitDays(db, made.split.id, [ids[2] ?? '', ids[0] ?? '', ids[1] ?? '']);
    expect(dayNames(await getSplit(db, made.split.id))).toEqual(['Legs', 'Push', 'Day 2']);

    for (let i = 0; i < 4; i++) await addSplitDay(db, made.split.id);
    await expect(addSplitDay(db, made.split.id)).rejects.toBeInstanceOf(InvalidOperationError);
    const full = await getSplit(db, made.split.id);
    expect(full?.days).toHaveLength(7);
    for (const d of full?.days.slice(1) ?? []) await removeSplitDay(db, d.id);
    await expect(removeSplitDay(db, full?.days[0]?.id ?? '')).rejects.toBeInstanceOf(
      InvalidOperationError,
    );
    await expect(createSplit(db, { name: 'None', days: [] })).rejects.toThrow();
    await expect(createSplit(db, { name: 'Many', days: Array(8).fill('x') })).rejects.toThrow();
    await expect(createSplit(db, { name: ' ', days: ['x'] })).rejects.toThrow(/constraint/i);
    expect(await listSplits(db)).toHaveLength(1);
  });

  it('hold each exercise once per day, with targets only in a copy of a preset', async () => {
    const b = await bench(db);
    const made = await createSplit(db, { name: 'Mine', days: ['Push'] });
    await addDayExercise(db, day(made, 0).id, b.id);
    await addDayExercise(db, day(made, 0).id, b.id);
    const mine = (await getSplit(db, made.split.id)) ?? made;
    expect(day(mine, 0).exercises).toMatchObject([{ exerciseId: b.id, targets: { sets: null } }]);
    await expect(deleteExercise(db, b.id)).rejects.toBeInstanceOf(InvalidOperationError);

    const preset = await choosePreset(db, 'upper_lower');
    await addDayExercise(db, day(preset, 0).id, b.id);
    const added = (await getSplit(db, preset.split.id))?.days[0]?.exercises.at(-1);
    expect(added).toMatchObject({ exerciseId: b.id, targets: { sets: 2, repMin: 6, rir: 2 } });
  });

  it('can be switched and deleted, keeping workouts', async () => {
    const one = await createSplit(db, { name: 'One', days: ['A'] });
    const two = await createSplit(db, { name: 'Two', days: ['B'] });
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

describe('starting a day', () => {
  it('loads a preset day with targets and no sets, and leaves out what was not done', async () => {
    const mine = await choosePreset(db, 'upper_lower');
    const workout = await startSplitDay(db, day(mine, 0).id);
    expect(workout).toMatchObject({ title: 'Upper', routineId: day(mine, 0).routineId });
    const open = await getWorkoutDetail(db, workout.id);
    expect(open?.exercises).toHaveLength(8);
    expect(open?.exercises.every((e) => e.sets.length === 0 && e.targets.sets === 2)).toBe(true);
    await logSet(db, open?.exercises[2]?.id ?? '', set);
    await finishLoggedWorkout(db, workout.id, db.now());
    const done = await getWorkoutDetail(db, workout.id);
    expect(done?.exercises.map((e) => e.exerciseId)).toEqual([
      PRESET_EXERCISES['Incline dumbbell bench press'],
    ]);
  });

  it('starts a day made by hand empty', async () => {
    const made = await createSplit(db, { name: 'Mine', days: ['Push'] });
    await addDayExercise(db, day(made, 0).id, (await bench(db)).id);
    const workout = await startSplitDay(db, day(made, 0).id);
    expect(workout.title).toBe('Push');
    expect((await getWorkoutDetail(db, workout.id))?.exercises).toEqual([]);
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

it("finds a workout's split: its own, or the one in use", async () => {
  expect(await getWorkoutSplit(db, null)).toBeNull();
  const one = await choosePreset(db, 'upper_lower');
  const two = await choosePreset(db, 'push_pull_legs');
  const own = await getWorkoutSplit(db, day(one, 1).routineId);
  expect([own?.detail.split.id, own?.day?.id]).toEqual([one.split.id, day(one, 1).id]);
  const other = await getWorkoutSplit(db, null);
  expect([other?.detail.split.id, other?.day]).toEqual([two.split.id, null]);
});

it('adds splits to a version 5 database, keeping settings and workouts', async () => {
  const { driver, close } = openNodeDriver();
  const now = () => new Date('2026-12-24T12:00:00.000Z');
  await runMigrations(driver, now, MIGRATIONS.slice(0, 5));
  await driver.run("UPDATE settings SET weight_unit = 'kg', lite_mode = 1");
  const old = { driver, newId: counterIds(), now };
  const { workout } = await finishedWorkout(old, await bench(old), '2026-12-20');
  const before = await getWorkoutDetail(old, workout.id);
  expect(await runMigrations(driver, now, MIGRATIONS.slice(0, 6))).toEqual([6]);
  expect(
    await driver.first('SELECT weight_unit, lite_mode, active_split_id FROM settings'),
  ).toEqual({ weight_unit: 'kg', lite_mode: 1, active_split_id: null });
  expect(await getWorkoutDetail(old, workout.id)).toEqual(before);
  expect(await driver.all('PRAGMA foreign_key_check')).toEqual([]);
  close();
});

it('knows each preset by its saved key', () => {
  expect(findPreset(null)).toBeUndefined();
  expect(findPreset('upper_lower')?.name).toBe('Upper/Lower');
});
