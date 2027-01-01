import type { Exercise, ProgressionAction, Rir, SetRecord, WeightUnit } from '../db/types';
import { RIR_NEAR, RIR_OPEN_ENDED } from './constants';
import { isHarder, isSameLoad, type Load, type Suggestion } from './progression';

// What a saved suggestion means while its exercise is being done, and how it turned out. Whether it
// was followed is never saved: it follows from the sets, so correcting one later corrects this too.

/** What is kept of a suggestion. It stays as it was, whatever happens to the history. */
export type SavedSuggestion = Omit<Suggestion, 'setIds' | 'reason'> & {
  /** The engine's reason code when it was made. Later rules may not have it anymore. */
  reason: string;
  rulesVersion: number;
};

export type SuggestionExercise = Pick<Exercise, 'loadType' | 'loadIncrement' | 'loadIncrementUnit'>;

type DoneSet = Pick<SetRecord, 'weight' | 'weightUnit' | 'reps' | 'rir' | 'setType'>;

/** With no history there is only a rep range, so nothing is filled in, shown or measured. */
export const saysSomething = ({ action }: Pick<SavedSuggestion, 'action'>) => action !== 'start';

type Course = {
  /** The working sets at the suggested weight, before any at another weight. */
  at: DoneSet[];
  /** How the first other weight differed, or null if there was none. */
  left: 'heavier' | 'lighter' | null;
};

/**
 * Follows the working sets until one leaves the suggested weight. As many heavier sets as last
 * session had may come first. Warmups and drop sets say nothing.
 */
function course(
  suggestion: SavedSuggestion,
  done: readonly DoneSet[],
  exercise: SuggestionExercise,
): Course {
  const { weight, unit, topSets } = suggestion;
  const at: DoneSet[] = [];
  let tops = 0;
  for (const set of done.filter((s) => s.setType === 'working')) {
    // No weight is a weight of 0 in any unit: bodyweight alone, or no help.
    const setUnit = set.weightUnit ?? unit ?? 'lb';
    const load: Load = { amount: set.weight ?? 0, unit: setUnit };
    const suggested: Load = { amount: weight ?? 0, unit: unit ?? setUnit };
    if (isSameLoad(load, suggested, exercise)) {
      at.push(set);
    } else {
      const heavier = isHarder(load, suggested, exercise.loadType);
      if (!heavier || at.length > 0 || tops >= topSets) {
        return { at, left: heavier ? 'heavier' : 'lighter' };
      }
      tops += 1;
    }
  }
  return { at, left: null };
}

export type NextSuggested = {
  weight: number | null;
  /** Null without a weight. */
  unit: WeightUnit | null;
  /** Null to copy the last set, which already went as suggested. */
  reps: number | null;
};

/**
 * What the suggestion asks of the next working set, or null once it has nothing more to say: there
 * was no history, a different weight was used, or every suggested set is done.
 */
export function nextSuggested(
  suggestion: SavedSuggestion,
  done: readonly DoneSet[],
  exercise: SuggestionExercise,
): NextSuggested | null {
  if (!saysSomething(suggestion)) return null;
  const { at, left } = course(suggestion, done, exercise);
  const set = suggestion.sets[at.length];
  if (left !== null || set === undefined) return null;
  const { weight, unit, orMore } = suggestion;
  return { weight, unit, reps: orMore && at.length > 0 ? null : set.reps };
}

export type Outcome =
  | { result: 'not done' | 'heavier' | 'lighter' }
  | {
      result: 'followed';
      /** Every suggested set was done, each with at least its reps. */
      reachedReps: boolean;
      /** Whether those sets all ended near the target RIR. Blank if any of them has none. */
      rir: 'near' | 'off' | 'blank';
    };

/** "5 or more" could be any number, so it is only near a target of 5. */
const isNear = (rir: Rir, target: Rir) =>
  rir === RIR_OPEN_ENDED ? target === RIR_OPEN_ENDED : Math.abs(rir - target) <= RIR_NEAR;

/** How a suggestion turned out, from the exercise's done sets. Following one doesn't prove it was good. */
export function outcomeOf(
  suggestion: SavedSuggestion,
  done: readonly DoneSet[],
  exercise: SuggestionExercise,
): Outcome {
  const { at, left } = course(suggestion, done, exercise);
  if (left !== null) return { result: left };
  // Only heavier sets first, and never the suggested weight.
  if (at.length === 0) {
    return { result: done.some((s) => s.setType === 'working') ? 'heavier' : 'not done' };
  }
  const pairs = suggestion.sets.flatMap((target, i) => {
    const set = at[i];
    return set === undefined ? [] : [{ set, target }];
  });
  return {
    result: 'followed',
    reachedReps:
      pairs.length === suggestion.sets.length &&
      pairs.every(({ set, target }) => (set.reps ?? 0) >= target.reps),
    rir: pairs.some(({ set }) => set.rir === null)
      ? 'blank'
      : pairs.every(({ set, target }) => set.rir !== null && isNear(set.rir, target.rir))
        ? 'near'
        : 'off',
  };
}

/** A saved suggestion with the sets that came of it. */
export type SuggestionResult = {
  suggestion: SavedSuggestion;
  exercise: SuggestionExercise;
  sets: readonly DoneSet[];
};

export type SuggestionTotals = {
  rulesVersion: number;
  action: ProgressionAction;
  followed: number;
  heavier: number;
  lighter: number;
  notDone: number;
  /** Of the followed ones. The last three add up to `followed`. */
  reachedReps: number;
  rirNear: number;
  rirOff: number;
  rirBlank: number;
};

/** The outcomes counted by rules version, newest first, and then by action. */
export function suggestionTotals(results: readonly SuggestionResult[]): SuggestionTotals[] {
  const totals = new Map<string, SuggestionTotals>();
  for (const { suggestion, exercise, sets } of results) {
    if (!saysSomething(suggestion)) continue;
    const { rulesVersion, action } = suggestion;
    const key = `${rulesVersion} ${action}`;
    const t = totals.get(key) ?? {
      rulesVersion,
      action,
      followed: 0,
      heavier: 0,
      lighter: 0,
      notDone: 0,
      reachedReps: 0,
      rirNear: 0,
      rirOff: 0,
      rirBlank: 0,
    };
    totals.set(key, t);
    const outcome = outcomeOf(suggestion, sets, exercise);
    if (outcome.result !== 'followed') {
      t[outcome.result === 'not done' ? 'notDone' : outcome.result] += 1;
      continue;
    }
    t.followed += 1;
    if (outcome.reachedReps) t.reachedReps += 1;
    t[outcome.rir === 'near' ? 'rirNear' : outcome.rir === 'off' ? 'rirOff' : 'rirBlank'] += 1;
  }
  return [...totals.values()].sort(
    (a, b) => b.rulesVersion - a.rulesVersion || a.action.localeCompare(b.action),
  );
}
