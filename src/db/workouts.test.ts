/** @jest-environment node */
import { localDateOf } from './context';
import { InvalidOperationError, NotFoundError, UnfinishedWorkoutError } from './errors';
import { getSetsForExercise, getWorkoutDetail, listFinishedWorkouts } from './history';
import { getLiveWorkout } from './live';
import { getSetsBetween } from './progress';
import { addSet } from './sets';
import { bench, squat, workingSet } from './testing/fixtures';
import { createTestDb, type TestDb } from './testing/testDb';
import {
  addWorkoutExercise,
  createWorkout,
  deleteWorkout,
  finishWorkout,
  getUnfinishedWorkout,
  openWorkout,
  removeWorkoutExercise,
  reorderWorkoutExercises,
  updateWorkout,
} from './workouts';

let db: TestDb;
beforeEach(async () => {
  db = await createTestDb('2026-12-21T10:00:00.000Z');
});
afterEach(() => db.close());

describe('workouts', () => {
  it('starts with no unfinished workout', async () => {
    expect(await getUnfinishedWorkout(db)).toBeNull();
    expect(await getLiveWorkout(db)).toBeNull();
  });

  it('creates an unfinished workout with defaults, in UTC with a local date', async () => {
    const w = await createWorkout(db, { localDate: '2026-12-21' });
    expect(w).toMatchObject({
      title: 'Workout',
      startedAt: '2026-12-21T10:00:00.000Z',
      endedAt: null,
      localDate: '2026-12-21',
      audience: 'only_me',
      routineId: null,
      notes: null,
    });
    expect(await getUnfinishedWorkout(db)).toEqual(w);
  });

  it('takes the local date from the device time zone by default', async () => {
    const w = await createWorkout(db);
    expect(w.localDate).toBe(localDateOf(new Date('2026-12-21T10:00:00.000Z')));
  });

  it('opens a new workout, then the same one again until it ends', async () => {
    const first = await openWorkout(db);
    db.advance(60_000);
    expect(await openWorkout(db)).toEqual(first);
    // Two presses at once still make only one workout.
    const both = await Promise.all([openWorkout(db), openWorkout(db)]);
    expect(both.map((w) => w.id)).toEqual([first.id, first.id]);
    await finishWorkout(db, first.id);
    expect((await openWorkout(db)).id).not.toBe(first.id);
  });

  it('allows only one unfinished workout', async () => {
    const first = await createWorkout(db);
    const second = createWorkout(db);
    await expect(second).rejects.toBeInstanceOf(UnfinishedWorkoutError);
    await expect(second).rejects.toMatchObject({ workoutId: first.id });
    await finishWorkout(db, first.id);
    await createWorkout(db); // fine once the first is finished
  });

  it('lets a new workout start once the open one is deleted', async () => {
    const first = await createWorkout(db);
    await deleteWorkout(db, first.id);
    expect(await getUnfinishedWorkout(db)).toBeNull();
    await createWorkout(db);
  });

  it('finishes a workout once, never before it started', async () => {
    const w = await createWorkout(db);
    await expect(
      finishWorkout(db, w.id, new Date('2026-12-21T09:00:00.000Z')),
    ).rejects.toBeInstanceOf(InvalidOperationError);
    db.advance(3600_000);
    const done = await finishWorkout(db, w.id);
    expect(done.endedAt).toBe('2026-12-21T11:00:00.000Z');
    expect(done.updatedAt).toBe('2026-12-21T11:00:00.000Z');
    expect(await getUnfinishedWorkout(db)).toBeNull();
    await expect(finishWorkout(db, w.id)).rejects.toThrow('already finished');
  });

  it('updates title, notes and audience', async () => {
    const w = await createWorkout(db, { title: 'Push' });
    const changed = await updateWorkout(db, w.id, { audience: 'friends', notes: 'Felt good' });
    expect(changed).toMatchObject({ title: 'Push', audience: 'friends', notes: 'Felt good' });
  });

  it('throws NotFoundError for unknown or deleted workouts', async () => {
    await expect(finishWorkout(db, 'missing')).rejects.toBeInstanceOf(NotFoundError);
    const w = await createWorkout(db);
    await deleteWorkout(db, w.id);
    await expect(deleteWorkout(db, w.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('workout exercises', () => {
  it('adds exercises in order and reorders them in one transaction', async () => {
    const w = await createWorkout(db);
    const [b, s] = [await bench(db), await squat(db)];
    const first = await addWorkoutExercise(db, w.id, b.id);
    const second = await addWorkoutExercise(db, w.id, s.id);
    const third = await addWorkoutExercise(db, w.id, b.id);
    expect([first.position, second.position, third.position]).toEqual([0, 1, 2]);

    // A full reversal swaps positions that the unique index would clash on mid-way.
    await reorderWorkoutExercises(db, w.id, [third.id, second.id, first.id]);
    const detail = await getWorkoutDetail(db, w.id);
    expect(detail?.exercises.map((e) => [e.id, e.position])).toEqual([
      [third.id, 0],
      [second.id, 1],
      [first.id, 2],
    ]);
  });

  it('rejects a reorder that misses or repeats an item, and changes nothing', async () => {
    const w = await createWorkout(db);
    const b = await bench(db);
    const a = await addWorkoutExercise(db, w.id, b.id);
    const c = await addWorkoutExercise(db, w.id, b.id);
    for (const bad of [[a.id], [a.id, a.id], [a.id, c.id, 'other']]) {
      await expect(reorderWorkoutExercises(db, w.id, bad)).rejects.toBeInstanceOf(
        InvalidOperationError,
      );
    }
    const detail = await getWorkoutDetail(db, w.id);
    expect(detail?.exercises.map((e) => e.id)).toEqual([a.id, c.id]);
  });

  it('ignores removed exercises when numbering and reordering', async () => {
    const w = await createWorkout(db);
    const b = await bench(db);
    const a = await addWorkoutExercise(db, w.id, b.id);
    const gone = await addWorkoutExercise(db, w.id, b.id);
    await addSet(db, gone.id, workingSet());
    await removeWorkoutExercise(db, gone.id);
    const c = await addWorkoutExercise(db, w.id, b.id);
    expect(c.position).toBe(1); // reuses the removed exercise's position
    await reorderWorkoutExercises(db, w.id, [c.id, a.id]);
    const detail = await getWorkoutDetail(db, w.id);
    expect(detail?.exercises.map((e) => e.id)).toEqual([c.id, a.id]);
    await expect(addSet(db, gone.id, workingSet())).rejects.toBeInstanceOf(NotFoundError);
  });

  it('cannot add a deleted exercise or add to a deleted workout', async () => {
    const w = await createWorkout(db);
    await expect(addWorkoutExercise(db, w.id, 'missing')).rejects.toBeInstanceOf(NotFoundError);
    const b = await bench(db);
    await deleteWorkout(db, w.id);
    await expect(addWorkoutExercise(db, w.id, b.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('soft-deleting a workout', () => {
  it('hides it with its exercises and sets from history, progress, per-exercise and live', async () => {
    const b = await bench(db);
    const w = await createWorkout(db, { localDate: '2026-12-21' });
    const item = await addWorkoutExercise(db, w.id, b.id);
    const set = await addSet(db, item.id, workingSet());
    await finishWorkout(db, w.id, new Date('2026-12-21T11:00:00.000Z'));

    expect((await listFinishedWorkouts(db)).workouts).toHaveLength(1);
    expect(await getSetsBetween(db, '2026-12-21', '2026-12-21')).toHaveLength(1);
    expect(await getSetsForExercise(db, b.id)).toHaveLength(1);

    db.advance(60_000);
    await deleteWorkout(db, w.id);

    expect((await listFinishedWorkouts(db)).workouts).toEqual([]);
    expect(await getWorkoutDetail(db, w.id)).toBeNull();
    expect(await getSetsBetween(db, '2026-12-01', '2026-12-31')).toEqual([]);
    expect(await getSetsForExercise(db, b.id, { includeUnfinished: true })).toEqual([]);

    // The rows are still there, marked deleted at the same time, ready for sync.
    const rows = await db.driver.all<{ deleted_at: string | null }>(
      `SELECT deleted_at FROM workouts WHERE id = ?1
       UNION ALL SELECT deleted_at FROM workout_exercises WHERE id = ?2
       UNION ALL SELECT deleted_at FROM sets WHERE id = ?3`,
      [w.id, item.id, set.id],
    );
    expect(rows.map((r) => r.deleted_at)).toEqual(Array(3).fill('2026-12-21T10:01:00.000Z'));
  });

  it('hides a deleted unfinished workout from the live query', async () => {
    const b = await bench(db);
    const w = await createWorkout(db);
    const item = await addWorkoutExercise(db, w.id, b.id);
    await addSet(db, item.id, workingSet());
    expect(await getLiveWorkout(db)).not.toBeNull();
    await deleteWorkout(db, w.id);
    expect(await getLiveWorkout(db)).toBeNull();
  });
});
