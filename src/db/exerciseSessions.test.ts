import { suggestNext } from '../science/progression';
import { addDays } from '../science/week';
import { getExerciseSessions } from './exerciseSessions';
import { addSet } from './sets';
import { bench, finishedWorkout, squat, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import type { Targets } from './types';
import { addWorkoutExercise, createWorkout, deleteWorkout, finishWorkout } from './workouts';

const TARGETS: Targets = { sets: 2, repMin: 6, repMax: 12, rir: 2 };

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(() => db.close());

it('returns finished sessions, newest first, with their sets and targets', async () => {
  const b = await bench(db);
  const other = await squat(db);
  const startedAt = new Date('2026-12-14T10:00:00.000Z');
  // The exercise is listed twice, with another one between.
  const w = await createWorkout(db, { startedAt, localDate: '2026-12-14' });
  const first = await addWorkoutExercise(db, w.id, b.id, { targets: TARGETS });
  await addSet(db, first.id, workingSet({ weight: 45, setType: 'warmup' }));
  await addSet(db, first.id, workingSet({ reps: 12 }));
  const between = await addWorkoutExercise(db, w.id, other.id);
  await addSet(db, between.id, workingSet({ reps: 3 }));
  const second = await addWorkoutExercise(db, w.id, b.id);
  await addSet(db, second.id, workingSet({ reps: 12, rir: 1 }));
  await addSet(db, second.id, workingSet({ completedAt: null }));
  await finishWorkout(db, w.id, new Date('2026-12-14T11:00:00.000Z'));
  await finishedWorkout(db, b, '2026-12-10', [workingSet({ reps: 9 })]);

  const sessions = await getExerciseSessions(db, b.id);
  expect(sessions.map((s) => s.localDate)).toEqual(['2026-12-14', '2026-12-10']);
  expect(sessions[0]?.workoutId).toBe(w.id);
  expect(sessions[0]?.sets.map((s) => [s.setType, s.reps, s.targets.repMax])).toEqual([
    ['warmup', 8, 12],
    ['working', 12, 12],
    ['working', 12, null],
  ]);

  const next = suggestNext({ today: '2026-12-17', exercise: b, targets: TARGETS, sessions });
  expect(next).toMatchObject({ weight: 105, unit: 'lb', display: { target: '105 × 6+' } });
  expect(next.setIds).toEqual(sessions[0]?.sets.slice(1).map((s) => s.id));
});

it('leaves out deleted, unfinished and warmup-only workouts', async () => {
  const b = await bench(db);
  await finishedWorkout(db, b, '2026-12-01');
  const deleted = await finishedWorkout(db, b, '2026-12-05');
  await deleteWorkout(db, deleted.workout.id);
  await finishedWorkout(db, b, '2026-12-08', [workingSet({ setType: 'warmup' })]);
  const open = await createWorkout(db, {
    startedAt: new Date('2026-12-20T10:00:00.000Z'),
    localDate: '2026-12-20',
  });
  const item = await addWorkoutExercise(db, open.id, b.id);
  await addSet(db, item.id, workingSet());
  const sessions = await getExerciseSessions(db, b.id);
  expect(sessions.map((s) => s.localDate)).toEqual(['2026-12-01']);
});

it('returns every session, however many there are', async () => {
  const b = await bench(db);
  for (let i = 0; i < 40; i += 1) {
    await finishedWorkout(db, b, addDays('2026-01-01', i), [workingSet(), workingSet()]);
  }
  const sessions = await getExerciseSessions(db, b.id);
  expect(sessions).toHaveLength(40);
  expect(sessions[39]).toMatchObject({ localDate: '2026-01-01', sets: [{ reps: 8 }, { reps: 8 }] });
  expect(await getExerciseSessions(db, 'none')).toEqual([]);
});
