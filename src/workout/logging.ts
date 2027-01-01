import type { WorkoutDetail } from '../db/history';
import type { NextSuggested } from '../science/suggestion';
import type { HeatSet } from '../science/workoutHeat';
import type { LoadType, Rir, SetRecord, SetType, WeightUnit } from '../db/types';

/** The set being entered or edited. A weight always has a unit here, even while it is empty. */
export type SetDraft = {
  weight: number | null;
  weightUnit: WeightUnit;
  reps: number | null;
  rir: Rir | null;
  setType: SetType;
};

/** Every set with its exercise, for `workoutHeat`. */
export const heatSets = (workout: WorkoutDetail): HeatSet[] =>
  workout.exercises.flatMap(({ exerciseId, sets }) => sets.map((s) => ({ ...s, exerciseId })));

type SetLike = Pick<SetRecord, 'weight' | 'weightUnit' | 'reps' | 'rir' | 'setType'>;

export function draftOf(set: SetLike, unit: WeightUnit): SetDraft {
  const { weight, weightUnit, reps, rir, setType } = set;
  return { weight, weightUnit: weightUnit ?? unit, reps, rir, setType };
}

/** What to save. Without a weight there is no unit either. */
export const valuesOf = (d: SetDraft) => ({
  ...d,
  weightUnit: d.weight === null ? null : d.weightUnit,
});

/** The next set copies the last one done, so a matching set takes one tap. */
export function nextDraft(done: readonly SetLike[], unit: WeightUnit): SetDraft {
  const last = done[done.length - 1];
  if (last === undefined) {
    return { weight: null, weightUnit: unit, reps: null, rir: null, setType: 'working' };
  }
  const draft = draftOf(last, unit);
  return { ...draft, setType: draft.setType === 'warmup' ? 'warmup' : 'working' };
}

/**
 * The next working set as suggested, which is what "Use 105 × 6+" puts back. RIR never comes from the
 * suggestion: it is copied from the last working set, and blank on the first.
 */
export function suggestedDraft(
  done: readonly SetLike[],
  unit: WeightUnit,
  next: NextSuggested,
): SetDraft {
  const copy = nextDraft(
    done.filter((s) => s.setType !== 'warmup'),
    unit,
  );
  return {
    weight: next.weight,
    weightUnit: next.unit ?? copy.weightUnit,
    reps: next.reps ?? copy.reps,
    rir: copy.rir,
    setType: 'working',
  };
}

/** The next set before anything is entered. After a warmup that is another one, as without a suggestion. */
export function startingDraft(
  done: readonly SetLike[],
  unit: WeightUnit,
  next: NextSuggested | null,
): SetDraft {
  const copy = nextDraft(done, unit);
  return next === null || copy.setType === 'warmup' ? copy : suggestedDraft(done, unit, next);
}

/**
 * Turns Warmup on or off. Suggested numbers that weren't changed go away with it on and return with it
 * off. Numbers that were typed always stay.
 */
export function toggleWarmup(
  draft: SetDraft,
  done: readonly SetLike[],
  unit: WeightUnit,
  next: NextSuggested | null,
): SetDraft {
  const setType = draft.setType === 'warmup' ? 'working' : 'warmup';
  if (next === null) return { ...draft, setType };
  const suggested = suggestedDraft(done, unit, next);
  const copy = nextDraft(done, unit);
  /** The last warmup, which the next one copies. */
  const warmup = copy.setType === 'warmup' ? copy : null;
  if (setType === 'warmup') {
    const weight = sameWeight(draft, suggested);
    return {
      weight: weight ? (warmup?.weight ?? null) : draft.weight,
      weightUnit: weight && warmup !== null ? warmup.weightUnit : draft.weightUnit,
      reps: draft.reps === suggested.reps ? (warmup?.reps ?? null) : draft.reps,
      rir: draft.rir,
      setType,
    };
  }
  const weight = draft.weight === null || (warmup !== null && sameWeight(draft, warmup));
  const reps = draft.reps === null || draft.reps === warmup?.reps;
  return {
    weight: weight ? suggested.weight : draft.weight,
    weightUnit: weight ? suggested.weightUnit : draft.weightUnit,
    reps: reps ? suggested.reps : draft.reps,
    // A warmup's RIR says nothing about the first working set.
    rir: warmup !== null && draft.rir === warmup.rir ? suggested.rir : draft.rir,
    setType,
  };
}

/** The same weight in the same unit. Without a weight the unit doesn't matter. */
const sameWeight = (a: SetDraft, b: SetDraft) =>
  a.weight === b.weight && (a.weight === null || a.weightUnit === b.weightUnit);

/** The weight and reps are the same, whatever the RIR. */
export const sameNumbers = (a: SetDraft, b: SetDraft) => sameWeight(a, b) && a.reps === b.reps;

export function sameDraft(a: SetDraft, b: SetDraft): boolean {
  return (
    a.weight === b.weight &&
    a.weightUnit === b.weightUnit &&
    a.reps === b.reps &&
    a.rir === b.rir &&
    a.setType === b.setType
  );
}

/**
 * What the set being entered is called. With a plan it counts toward it ("Set 1 of 2"), where
 * warmups take no place, and doing more than planned is fine ("Set 3").
 */
export function setTitle(
  done: readonly Pick<SetLike, 'setType'>[],
  setType: SetType,
  targetSets: number | null,
): string {
  if (targetSets === null) return `Set ${done.length + 1}`;
  if (setType === 'warmup') return 'Warmup';
  const n = done.filter((s) => s.setType !== 'warmup').length + 1;
  return n <= targetSets ? `Set ${n} of ${targetSets}` : `Set ${n}`;
}

/** What is missing before a set can be saved as done, or null if nothing is. */
export function missing(loadType: LoadType, draft: SetDraft): string | null {
  const weight = loadType === 'external' && !(draft.weight !== null && draft.weight > 0);
  const reps = !(draft.reps !== null && draft.reps > 0);
  if (weight && reps) return 'weight and reps';
  if (weight) return 'weight';
  return reps ? 'reps' : null;
}

/** `ids` with one of them moved up (-1) or down (1). Unchanged at either end. */
export function moved(ids: readonly string[], id: string, by: -1 | 1): string[] {
  const next = [...ids];
  const from = next.indexOf(id);
  const to = from + by;
  const other = next[to];
  if (from < 0 || other === undefined) return next;
  next[to] = id;
  next[from] = other;
  return next;
}

type Exercises = Pick<WorkoutDetail, 'exercises'>['exercises'];

export const doneSets = (sets: readonly SetRecord[]) => sets.filter((s) => s.completedAt !== null);
export const undoneSet = (sets: readonly SetRecord[]) => sets.find((s) => s.completedAt === null);

/** After this long without a set, finishing asks when the workout really ended. */
export const LONG_BREAK_MS = 3 * 60 * 60_000;

export type FinishCheck = {
  done: number;
  /** Names of exercises with a set that was entered but not marked done. */
  undone: string[];
  /** How many exercises have no set at all, such as ones a plan brought in. */
  unused: number;
  /** Set only if the last set was over 3 hours ago. */
  lastSetAt: Date | null;
};

export function checkFinish(exercises: Exercises, now: Date): FinishCheck {
  let done = 0;
  let last = -Infinity;
  const undone: string[] = [];
  let unused = 0;
  for (const item of exercises) {
    const before = done + undone.length;
    for (const set of item.sets) {
      if (set.completedAt !== null) {
        done += 1;
        last = Math.max(last, new Date(set.completedAt).getTime());
      } else if (set.reps !== null || set.weight !== null || set.rir !== null) {
        undone.push(item.exercise.name);
      }
    }
    if (done + undone.length === before) unused += 1;
  }
  const longAgo = done > 0 && now.getTime() - last > LONG_BREAK_MS;
  return { done, undone, unused, lastSetAt: longAgo ? new Date(last) : null };
}

export type Summary = { minutes: number; exercises: number; sets: number };

export function summarize({ workout, exercises }: Pick<WorkoutDetail, 'workout' | 'exercises'>) {
  const counts = exercises.map((e) => doneSets(e.sets).length).filter((n) => n > 0);
  const summary: Summary = {
    minutes: minutesBetween(new Date(workout.startedAt), new Date(workout.endedAt ?? NaN)),
    exercises: counts.length,
    sets: counts.reduce((a, b) => a + b, 0),
  };
  return summary;
}

/** Whole minutes, and 0 if the clock went back. */
export function minutesBetween(from: Date, to: Date): number {
  return Math.max(Math.floor((to.getTime() - from.getTime()) / 60_000), 0) || 0;
}

export function durationText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}

export const countText = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
