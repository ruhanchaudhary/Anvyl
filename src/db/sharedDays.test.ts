/** @jest-environment node */
import { PRESET_EXERCISES } from '../splits/presets';
import { listExercises } from './exercises';
import { getWorkoutDetail } from './history';
import { runMigrations } from './migrate';
import { MIGRATIONS } from './migrations';
import { getActiveSplit, getSplit, getWorkoutDay } from './splits';
import { openNodeDriver } from './testing/nodeDriver';
import { insertRow, insertWorkout, readRows } from './testing/raw';
import { counterIds } from './testing/testDb';
import { getUnfinishedWorkout } from './workouts';

const AT = '2026-12-24T12:00:00.000Z';
const now = () => new Date(AT);
const id = (n: number) => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
const [PRESS, ROW, LEG] = [
  PRESET_EXERCISES['Machine chest press'],
  PRESET_EXERCISES['Seated cable row'],
  PRESET_EXERCISES['Leg press'],
];

/**
 * Stage 2's database: each day has its own routine. Two Uppers are the same, a third isn't, and
 * there is a hand-made "Rest" day and a deleted Lower.
 */
async function version6() {
  const { driver, close } = openNodeDriver();
  await runMigrations(driver, now, MIGRATIONS.slice(0, 6));
  await insertRow(driver, 'splits', { id: id(1), name: 'Mine' }, AT);
  await driver.run("UPDATE settings SET active_split_id = ?, weight_unit = 'kg'", [id(1)]);
  const days: [name: string, exercises: string[], deleted?: boolean][] = [
    ['Upper', [PRESS, ROW]],
    ['Lower', [LEG]],
    [' upper ', [PRESS, ROW]],
    ['Upper', [ROW, PRESS]],
    ['Rest', []],
    ['Lower', [LEG], true],
  ];
  let n = 1000;
  for (const [i, [name, exercises, deleted]] of days.entries()) {
    await insertRow(driver, 'routines', { id: id(100 + i), name }, AT);
    const day = { split_id: id(1), routine_id: id(100 + i), position: i };
    const gone = { deleted_at: deleted ? AT : null };
    await insertRow(driver, 'split_days', { id: id(200 + i), ...day, ...gone }, AT);
    for (const [position, exercise_id] of exercises.entries()) {
      const item = { id: id(n++), routine_id: id(100 + i), exercise_id, position, target_sets: 2 };
      await insertRow(driver, 'routine_exercises', item, AT);
    }
  }
  return { driver, close, db: { driver, newId: counterIds(), now } };
}

describe('upgrading a version 6 database to shared days', () => {
  it('keeps every day and its exercises, and only joins lists that are the same', async () => {
    const { driver, close, db } = await version6();
    expect(await runMigrations(driver, now)).toEqual([7, 8, 9]);
    const split = await getActiveSplit(db);
    expect(split?.split).toMatchObject({ id: id(1), name: 'Mine', autoName: false });
    expect(split?.days.map((d) => [d.id, d.kind, d.routineId, d.exercises.length])).toEqual([
      [id(200), 'upper', id(100), 2],
      [id(201), 'lower', id(101), 1],
      [id(202), 'upper', id(100), 2],
      [id(203), 'upper', id(103), 2],
      // It had a list that could be used, so it stays a day of its own.
      [id(204), 'custom', id(104), 0],
    ]);
    expect(split?.days[3]?.exercises.map((e) => e.exerciseId)).toEqual([ROW, PRESS]);
    // The list nobody uses is deleted, so its exercises don't count as planned.
    expect(
      await driver.all('SELECT id FROM routines WHERE deleted_at IS NOT NULL ORDER BY id'),
    ).toEqual([{ id: id(102) }]);
    expect(
      await driver.first(
        `SELECT COUNT(*) AS n FROM routine_exercises
         WHERE routine_id = ? AND deleted_at IS NULL`,
        [id(102)],
      ),
    ).toEqual({ n: 0 });
    expect(await driver.first('SELECT weight_unit FROM settings')).toEqual({ weight_unit: 'kg' });
    expect(await driver.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(await driver.first('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
    expect(await driver.first("SELECT 1 FROM sqlite_master WHERE name = 'day_lists'")).toBeNull();
    close();
  });

  it('keeps workouts, and which of two days that now share a list each was from', async () => {
    const { driver, close, db } = await version6();
    const from = (day: number) => ({ routine_id: id(100 + day) });
    await insertWorkout(driver, [id(10), id(11), id(12)], PRESS, AT, from(2));
    await insertWorkout(driver, [id(20), id(21), id(22)], LEG, AT, from(5));
    await insertWorkout(driver, [id(30), id(31), id(32)], LEG, AT);
    await insertWorkout(driver, [id(40), id(41), id(42)], ROW, AT, { ...from(3), ended_at: null });
    const before = await readRows(driver);
    await runMigrations(driver, now);
    const dayOf = async (w: string) => (await getWorkoutDetail(db, w))?.workout.splitDayId;
    const after = await readRows(driver);
    for (const [table, rows] of Object.entries(before)) expect(after[table]).toMatchObject(rows);

    expect(await dayOf(id(10))).toBe(id(202));
    expect(await dayOf(id(20))).toBe(id(205));
    expect(await dayOf(id(30))).toBeNull();
    // The open workout still knows its day. A deleted day is not offered.
    expect(await getUnfinishedWorkout(db)).toMatchObject({ id: id(40), splitDayId: id(203) });
    expect((await getWorkoutDay(db, id(203)))?.exercises).toHaveLength(2);
    expect(await getWorkoutDay(db, id(205))).toBeNull();
    expect((await getSplit(db, id(1)))?.lastDayId).toBe(id(202));
    expect(await listExercises(db)).toHaveLength(248);
    close();
  });

  it('changes nothing if the update fails partway', async () => {
    const { driver, close } = await version6();
    const tables = ['splits', 'split_days', 'routines', 'routine_exercises'];
    const before = await readRows(driver, tables);
    const broken = MIGRATIONS.map((m) => (m.id === 7 ? { ...m, sql: `${m.sql} NOT SQL;` } : m));
    await expect(runMigrations(driver, now, broken)).rejects.toThrow(/rolled back/);
    expect(await readRows(driver, tables)).toEqual(before);
    expect(await runMigrations(driver, now)).toEqual([7, 8, 9]);
    close();
  });
});
