/** @jest-environment node */
import { localDateOf } from './context';
import { getSettings, updateSettings } from './settings';
import { createTestDb } from './testing/testDb';

it('starts at lb and 3, and changes one value at a time', async () => {
  const db = await createTestDb();
  expect(await getSettings(db)).toMatchObject({ weightUnit: 'lb', weeklySessionGoal: 3 });
  expect(await updateSettings(db, { weightUnit: 'kg' })).toMatchObject({
    weightUnit: 'kg',
    weeklySessionGoal: 3,
  });
  expect(await updateSettings(db, { weeklySessionGoal: 4 })).toMatchObject({
    weightUnit: 'kg',
    weeklySessionGoal: 4,
  });
  await expect(updateSettings(db, { weeklySessionGoal: 0 })).rejects.toThrow(/constraint/i);
  db.close();
});

it('saves the body shown and lite mode, on and off again', async () => {
  const db = await createTestDb();
  expect(await getSettings(db)).toMatchObject({ bodyShown: 'male', liteMode: false });
  await updateSettings(db, { bodyShown: 'female' });
  await updateSettings(db, { liteMode: true });
  expect(await getSettings(db)).toMatchObject({
    bodyShown: 'female',
    liteMode: true,
    weightUnit: 'lb',
  });
  expect(await updateSettings(db, { liteMode: false })).toMatchObject({
    bodyShown: 'female',
    liteMode: false,
  });
  db.close();
});

it('keeps both of two changes made at the same moment', async () => {
  const db = await createTestDb();
  await Promise.all([
    updateSettings(db, { bodyShown: 'female' }),
    updateSettings(db, { liteMode: true }),
  ]);
  expect(await getSettings(db)).toMatchObject({ bodyShown: 'female', liteMode: true });
  db.close();
});

describe('localDateOf', () => {
  it('formats the local calendar date with zero padding', () => {
    expect(localDateOf(new Date(2027, 0, 3, 23, 59))).toBe('2027-01-03');
    expect(localDateOf(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });
});

it('remembers that RIR was explained', async () => {
  const db = await createTestDb();
  expect((await getSettings(db)).rirExplained).toBe(false);
  await updateSettings(db, { rirExplained: true });
  expect((await updateSettings(db, { liteMode: true })).rirExplained).toBe(true);
  db.close();
});
