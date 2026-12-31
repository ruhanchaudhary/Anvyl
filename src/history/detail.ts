import type { PastExercise, PastWorkout } from '../db/pastWorkout';
import type { DoneSet } from '../db/record';
import type { LocalDate, MuscleKey, SetRecord } from '../db/types';
import {
  countHardSets,
  rankMuscles,
  workoutMuscleHeat,
  type HardSets,
  type MuscleSet,
} from '../science/hardSets';
import { countSets, type SetCounts } from '../science/setCounts';
import { finalHeat } from '../science/workoutHeat';
import { countText, minutesBetween } from '../workout/logging';
import { heatOf, type Heat } from './record';

// Turns one saved workout into what its page shows. Pure: no React and no clock.

export type WorkoutPage = {
  title: string;
  localDate: LocalDate;
  startedAt: Date;
  endedAt: Date;
  notes: string | null;
  minutes: number;
  /** From 0 to 1, for the live anvil. */
  heatValue: number;
  heat: Heat;
  counts: SetCounts;
  warmups: number;
  hard: HardSets;
  /** Most trained first. */
  muscles: { muscle: MuscleKey; sets: number }[];
  mapHeat: Partial<Record<MuscleKey, number>>;
  exercises: PageExercise[];
};

export type PageExercise = PastExercise & {
  /** The hard sets this exercise gave each muscle. */
  byMuscle: HardSets['byMuscle'];
};

const muscleSets = ({ exercise, sets }: PastExercise): MuscleSet[] =>
  sets.map((s) => ({ ...s, muscles: exercise.muscles }));

export function workoutPage({ workout, exercises }: PastWorkout): WorkoutPage {
  const sets = exercises.flatMap((item) =>
    item.sets.flatMap((s): DoneSet[] =>
      s.completedAt === null
        ? []
        : [{ ...s, exerciseId: item.exercise.id, completedAt: s.completedAt }],
    ),
  );
  const [startedAt, endedAt] = [new Date(workout.startedAt), new Date(workout.endedAt)];
  const hard = countHardSets(exercises.flatMap(muscleSets));
  return {
    title: workout.title,
    localDate: workout.localDate,
    startedAt,
    endedAt,
    notes: workout.notes,
    minutes: minutesBetween(startedAt, endedAt),
    heatValue: finalHeat(workout, sets),
    heat: heatOf({ ...workout, sets }),
    counts: countSets(sets),
    warmups: sets.filter((s) => s.setType === 'warmup').length,
    hard,
    muscles: rankMuscles(hard.byMuscle),
    mapHeat: workoutMuscleHeat(hard.byMuscle),
    exercises: exercises.map((item) => ({
      ...item,
      byMuscle: countHardSets(muscleSets(item)).byMuscle,
    })),
  };
}

const list = (parts: readonly string[]): string =>
  parts.length < 2
    ? parts.join('')
    : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

/** One line on the sets that gave no muscle anything, or null if there were none. */
export function uncountedText({
  noReps,
  blankRir,
  drop,
}: Pick<HardSets, 'noReps' | 'blankRir' | 'drop'>) {
  const parts = [
    ...(noReps > 0 ? [`${countText(noReps, 'set')} with no reps`] : []),
    ...(blankRir > 0 ? [`${countText(blankRir, 'set')} with blank RIR`] : []),
    ...(drop > 0 ? [countText(drop, 'drop set')] : []),
  ];
  return parts.length === 0 ? null : `Not counted: ${list(parts)}.`;
}

/** Everything a delete would take, such as "14 working sets, 1 drop set and 2 warmups". */
export function contentsText({ counts, warmups }: Pick<WorkoutPage, 'counts' | 'warmups'>): string {
  return list([
    ...(counts.working > 0 ? [countText(counts.working, 'working set')] : []),
    ...(counts.drop > 0 ? [countText(counts.drop, 'drop set')] : []),
    ...(warmups > 0 ? [countText(warmups, 'warmup')] : []),
  ]);
}

/** The exercises that gave this muscle a hard set, once each. */
export function trainedBy(exercises: readonly PageExercise[], muscle: MuscleKey): string[] {
  const names = exercises.filter((e) => (e.byMuscle[muscle] ?? 0) > 0).map((e) => e.exercise.name);
  return [...new Set(names)];
}

export const clockTime = (time: Date) =>
  time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** "6:02 PM – 7:10 PM", saying so if it ended on another day. */
export function timesText(startedAt: Date, endedAt: Date): string {
  const nextDay = startedAt.toDateString() !== endedAt.toDateString();
  return `${clockTime(startedAt)} – ${clockTime(endedAt)}${nextDay ? ' the next day' : ''}`;
}

/** The number each set goes by: working sets count up, and warmups and drop sets have none. */
export function setNumbers(sets: readonly Pick<SetRecord, 'setType'>[]): (number | null)[] {
  let n = 0;
  return sets.map((s) => (s.setType === 'working' ? (n += 1) : null));
}
