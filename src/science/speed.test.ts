import type { ExerciseMuscle, Rir } from '../db/types';
import { bestE1rm, e1rmTrend } from './e1rm';
import { hardSetsInWeek } from './hardSets';
import { volumeLoad } from './volume';
import { addDays, weekIndex } from './week';

const MUSCLES: ExerciseMuscle[] = [
  { muscle: 'chest', role: 'primary' },
  { muscle: 'triceps', role: 'secondary', level: 1 },
  { muscle: 'front_delts', role: 'secondary', level: 2 },
];

/** 200 workouts of 5 exercises with 4 sets each, from 20 exercises. */
const YEAR = Array.from({ length: 4000 }, (_, i) => {
  const workout = Math.floor(i / 20);
  return {
    id: `s${i}`,
    workoutId: `w${workout}`,
    exerciseId: `e${(workout % 4) * 5 + Math.floor((i % 20) / 4)}`,
    localDate: addDays('2026-01-01', Math.floor(workout * 1.8)),
    weight: 100 + (i % 37),
    weightUnit: i % 3 === 0 ? ('kg' as const) : ('lb' as const),
    reps: 4 + (i % 7),
    rir: (i % 5) as Rir,
    setType: 'working' as const,
    completedAt: '2026-01-01T10:00:00.000Z',
    loadType: 'external' as const,
    weightEntry: i % 2 === 0 ? ('total' as const) : ('per_hand' as const),
    muscles: MUSCLES,
  };
});

/** Every number a year can show: each exercise's trend, each week's sets, and each workout's volume. */
function everything() {
  const exercises = [...new Set(YEAR.map((s) => s.exerciseId))];
  const first = weekIndex('2026-01-01');
  const byWorkout = new Map<string, typeof YEAR>();
  for (const s of YEAR) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  return {
    trends: exercises.map((id) => e1rmTrend(YEAR, id, 'lb')),
    weeks: Array.from({ length: 53 }, (_, i) => hardSetsInWeek(YEAR, first + i)),
    volumes: [...byWorkout.values()].map((sets) => volumeLoad(sets, 'lb')),
    best: bestE1rm(YEAR, 'lb'),
  };
}

it('works out a year of 4,000 sets in under 50 ms', () => {
  const { trends, weeks, volumes } = everything();
  expect(trends).toHaveLength(20);
  expect(volumes).toHaveLength(200);
  expect(weeks.reduce((sum, w) => sum + w.muscles.chest.total, 0)).toBe(4000);
  // The best of a few runs, so another busy program on the computer doesn't fail it.
  const times = Array.from({ length: 5 }, () => {
    const start = performance.now();
    everything();
    return performance.now() - start;
  });
  expect(Math.min(...times)).toBeLessThan(50);
  if (process.env.SHOW_SPEED) process.stdout.write(`ms: ${times.map((t) => t.toFixed(1))}\n`);
});
