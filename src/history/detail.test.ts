import type { PastWorkout } from '../db/pastWorkout';
import type { Exercise, SetRecord } from '../db/types';
import {
  contentsText,
  setNumbers,
  timesText,
  trainedBy,
  uncountedText,
  workoutPage,
} from './detail';
import { recordRow } from './record';

const stamps = { createdAt: '', updatedAt: '' };
const exercise = (name: string, over: Partial<Exercise> = {}): Exercise => ({
  ...stamps,
  id: name,
  name,
  nicknames: [],
  equipment: 'barbell',
  loadType: 'external',
  movement: 'compound',
  weightEntry: 'total',
  loadIncrement: null,
  loadIncrementUnit: null,
  isCustom: false,
  isArchived: false,
  muscles: [{ muscle: 'chest', role: 'primary' }],
  ...over,
});
const set = (id: number, over: Partial<SetRecord> = {}): SetRecord => ({
  ...stamps,
  id: String(id),
  workoutExerciseId: '',
  position: id,
  weight: 100,
  weightUnit: 'lb',
  reps: 8,
  rir: 1,
  setType: 'working',
  completedAt: `2026-12-21T10:${String(id).padStart(2, '0')}:00.000Z`,
  ...over,
});
const past = (exercises: PastWorkout['exercises']): PastWorkout => ({
  workout: {
    ...stamps,
    id: 'w',
    title: 'Upper',
    startedAt: '2026-12-21T10:00:00.000Z',
    endedAt: '2026-12-21T11:08:00.000Z',
    localDate: '2026-12-21',
    notes: null,
    audience: 'only_me',
    routineId: null,
    splitDayId: null,
  },
  exercises,
});

const DIP = exercise('Dip', {
  loadType: 'bodyweight',
  muscles: [
    { muscle: 'triceps', role: 'primary' },
    { muscle: 'chest', role: 'secondary', level: 1 },
  ],
});
const page = workoutPage(
  past([
    { id: 'a', exercise: exercise('Bench'), sets: [set(1, { setType: 'warmup' }), set(2), set(3)] },
    {
      id: 'b',
      exercise: DIP,
      sets: [set(4, { weight: null, weightUnit: null }), set(5, { rir: null })],
    },
    { id: 'c', exercise: exercise('Fly'), sets: [set(6, { setType: 'drop' })] },
  ]),
);

it('agrees with its row in the list', () => {
  const row = recordRow({
    id: 'w',
    title: 'Upper',
    startedAt: '2026-12-21T10:00:00.000Z',
    endedAt: '2026-12-21T11:08:00.000Z',
    localDate: '2026-12-21',
    exercises: ['Bench', 'Dip', 'Fly'],
    sets: page.exercises.flatMap((e) =>
      e.sets.map((s) => ({ ...s, exerciseId: e.exercise.id, completedAt: s.completedAt ?? '' })),
    ),
  });
  const { heat, minutes, counts } = page;
  expect({ heat, minutes, counts }).toEqual({
    heat: row.heat,
    minutes: row.minutes,
    counts: row.counts,
  });
  expect(counts).toEqual({ working: 4, drop: 1 });
});

it('counts bodyweight sets, and says what was left out', () => {
  expect(page.muscles).toEqual([
    { muscle: 'chest', sets: 2.5 },
    { muscle: 'triceps', sets: 1 },
  ]);
  expect(uncountedText(page.hard)).toBe('Not counted: 1 set with blank RIR and 1 drop set.');
  expect(uncountedText({ noReps: 0, blankRir: 0, drop: 0 })).toBeNull();
  expect(uncountedText({ noReps: 0, blankRir: 2, drop: 0 })).toBe(
    'Not counted: 2 sets with blank RIR.',
  );
  expect(uncountedText({ noReps: 1, blankRir: 2, drop: 0 })).toBe(
    'Not counted: 1 set with no reps and 2 sets with blank RIR.',
  );
});

it('finds the exercises that trained a muscle, only by their hard sets', () => {
  expect(trainedBy(page.exercises, 'chest')).toEqual(['Bench', 'Dip']);
  expect(trainedBy(page.exercises, 'triceps')).toEqual(['Dip']);
  expect(trainedBy(page.exercises, 'calves')).toEqual([]);
});

it('has a cold map and no muscles with warmups only', () => {
  const warm = workoutPage(
    past([
      { id: 'a', exercise: exercise('Bench'), sets: [set(1, { setType: 'warmup', rir: null })] },
    ]),
  );
  expect(warm).toMatchObject({ muscles: [], mapHeat: {}, warmups: 1 });
  expect(uncountedText(warm.hard)).toBeNull();
  expect(contentsText(warm)).toBe('1 warmup');
});

it('lists everything a delete takes', () => {
  expect(contentsText(page)).toBe('4 working sets, 1 drop set and 1 warmup');
});

it('says when a workout ended the next day', () => {
  const [start, end] = [new Date(2026, 11, 31, 23, 40), new Date(2027, 0, 1, 0, 50)];
  expect(timesText(start, end)).toMatch(/ the next day$/);
  expect(timesText(start, new Date(2026, 11, 31, 23, 55))).not.toMatch(/next day/);
});

it('numbers working sets only', () => {
  const types = ['warmup', 'working', 'drop', 'working'] as const;
  expect(setNumbers(types.map((setType) => ({ setType })))).toEqual([null, 1, null, 2]);
});
