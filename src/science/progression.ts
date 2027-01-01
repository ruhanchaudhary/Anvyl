import type {
  Exercise,
  LoadType,
  LocalDate,
  ProgressionAction,
  Rir,
  Targets,
  WeightUnit,
} from '../db/types';
import { presetTargets } from '../splits/presets';
import { weightStep } from '../workout/format';
import {
  BIG_JUMP_EXTRA_REPS,
  BIG_JUMP_SHARE,
  EASE_BACK_AFTER_DAYS,
  MISSED_SET_SHARE,
  MISSES_TO_REDUCE,
  REDUCE_SHARE,
  RETRY_EXTRA_REPS,
  RIR_OPEN_ENDED,
  RIR_SLACK,
} from './constants';
import type { LiftSet } from './e1rm';
import { displayText, type DisplayText } from './progressionText';
import { dayDistance } from './week';
import { convertWeight, isPositive } from './weight';

// What to do next time on one exercise. docs/SCIENCE.md has the rules, with examples.

export type ProgressionExercise = Pick<
  Exercise,
  'loadType' | 'weightEntry' | 'movement' | 'loadIncrement' | 'loadIncrementUnit'
>;

/** A done set with the targets saved beside it. `getExerciseSessions` returns these. */
export type ProgressionSet = Omit<LiftSet, 'loadType' | 'weightEntry'> & { targets: Targets };

/** One finished workout's sets of the exercise, in order, also if it was listed twice. */
export type ProgressionSession = {
  workoutId: string;
  localDate: LocalDate;
  workoutStartedAt: string;
  sets: readonly ProgressionSet[];
};

export type ProgressionInput = {
  /** Today's local date. */
  today: LocalDate;
  exercise: ProgressionExercise;
  /** Today's targets. Anything missing falls back, see `resolveTargets`. */
  targets: Targets;
  /** Every finished session, in any order. With only the latest, a failed jump can be forgotten. */
  sessions: readonly ProgressionSession[];
  /** The unit from Settings. Used only if no set in the history has a unit. */
  settingsUnit?: WeightUnit;
};

export type ProgressionReason =
  /** Rule 1. */
  | 'no history'
  /** Rule 2. */
  | 'long gap'
  /** Rule 3. */
  | 'missed in a row'
  /** Rule 3, at the lightest weight there is: fewer reps instead. */
  | 'missed at the lightest'
  /** Rule 4. */
  | 'top of the range'
  /** Rule 5, by what stood out most. */
  | 'sets missing'
  /** At the usual top, but not yet far enough past the reps before a jump that didn't last. */
  | 'dropped back before'
  | 'room for reps'
  | 'at the top but too hard'
  | 'harder than the target';

export type Suggestion = {
  action: ProgressionAction;
  /** Null for no weight: a first session, bodyweight alone, or an assisted lift without help. */
  weight: number | null;
  unit: WeightUnit | null;
  /** What to aim for in each set at this weight. Heavier top sets, if any, are not in it. */
  sets: { reps: number; rir: Rir }[];
  /** How many heavier sets the last session had. They aren't in `sets`, but may be done first. */
  topSets: number;
  /** The reps are a minimum ("6+"), not an exact number. */
  orMore: boolean;
  display: DisplayText;
  reason: ProgressionReason;
  /** The sets it was worked out from. */
  setIds: string[];
  /** Every one of those sets has an RIR. */
  rirLogged: boolean;
};

export type ResolvedTargets = { sets: number; repMin: number; repMax: number; rir: Rir };

/** A weight with its unit. For bodyweight and assisted lifts, 0 means nothing added and no help. */
export type Load = { amount: number; unit: WeightUnit };

/** Below any real difference between two weights, so 0.1 + 0.2 still equals 0.3. */
const TINY = 1e-6;
/** Takes off what adding decimals leaves behind, such as 0.30000000000000004. */
const clean = (n: number) => Number(n.toFixed(6));

const hasRange = ({ repMin, repMax }: Targets) => repMin !== null && repMax !== null;

/**
 * Today's targets with nothing missing. A split someone made has none, so the presets' stand in. If
 * only the number of sets is missing, it is what was done last session.
 */
export function resolveTargets(
  targets: Targets,
  movement: Exercise['movement'],
  lastSetCount: number | null,
): ResolvedTargets {
  const preset = presetTargets(movement);
  const range = hasRange(targets) ? targets : preset;
  const onlySetsMissing = hasRange(targets) && targets.rir !== null;
  return {
    sets: targets.sets ?? (onlySetsMissing ? lastSetCount : null) ?? preset.sets ?? 1,
    repMin: range.repMin ?? 1,
    repMax: range.repMax ?? 1,
    rir: targets.rir ?? preset.rir ?? 0,
  };
}

type DoneSet = ProgressionSet & { reps: number };

/** Working sets that say something: done, with reps, and for an external lift with a weight. */
const isUsable =
  (loadType: LoadType) =>
  (set: ProgressionSet): set is DoneSet =>
    set.completedAt !== null &&
    set.setType === 'working' &&
    isPositive(set.reps) &&
    (loadType !== 'external' || (isPositive(set.weight) && set.weightUnit !== null));

/** The sets done for today's rep range. A set with no saved range takes its session's, if any. */
function comparableSets(
  session: ProgressionSession,
  exercise: ProgressionExercise,
  today: Pick<ResolvedTargets, 'repMin' | 'repMax'>,
): DoneSet[] {
  const saved = session.sets.find((s) => hasRange(s.targets))?.targets;
  return session.sets.filter(isUsable(exercise.loadType)).filter((s) => {
    const own = hasRange(s.targets) ? s.targets : (saved ?? s.targets);
    const { repMin, repMax } = resolveTargets(own, exercise.movement, null);
    return repMin === today.repMin && repMax === today.repMax;
  });
}

/** Whichever is more work: more weight, or on an assisted lift less help. */
export function isHarder(a: Load, b: Load, loadType: LoadType): boolean {
  const difference = convertWeight(a.amount, a.unit, b.unit) - b.amount;
  return loadType === 'assisted' ? difference < -TINY : difference > TINY;
}

/**
 * Exactly equal, or in different units closer than half an increment: 60 kg and 132.5 lb are the
 * same choice of weight, because an exact conversion can't be loaded.
 */
export function isSameLoad(
  a: Load,
  b: Load,
  exercise: Pick<Exercise, 'loadIncrement' | 'loadIncrementUnit'>,
): boolean {
  const difference = Math.abs(a.amount - convertWeight(b.amount, b.unit, a.unit));
  if (a.unit === b.unit || a.amount === 0 || b.amount === 0) return difference < TINY;
  return difference < weightStep(exercise, a.unit) / 2;
}

type Judged = {
  load: Load;
  sets: DoneSet[];
  /** How many sets were heavier. They count as done, but aren't judged. */
  heavier: number;
};

/** The weight used for the most sets, the harder one if tied, and its first `count` sets. */
function judge(
  sets: readonly DoneSet[],
  exercise: ProgressionExercise,
  unit: WeightUnit,
  count: number,
): Judged | null {
  const loadOf = (s: DoneSet): Load => ({ amount: s.weight ?? 0, unit: s.weightUnit ?? unit });
  let best: Omit<Judged, 'heavier'> | null = null;
  for (const set of sets) {
    const load = loadOf(set);
    const same = sets.filter((s) => isSameLoad(load, loadOf(s), exercise));
    const wins =
      best === null ||
      same.length > best.sets.length ||
      (same.length === best.sets.length &&
        // The same weight in two units keeps the unit used last.
        (isSameLoad(load, best.load, exercise) || isHarder(load, best.load, exercise.loadType)));
    if (wins) best = { load, sets: same };
  }
  if (best === null) return null;
  const { load, sets: same } = best;
  const heavier = sets
    .map(loadOf)
    .filter((l) => !isSameLoad(l, load, exercise) && isHarder(l, load, exercise.loadType)).length;
  return { load, sets: same.slice(0, count), heavier };
}

/** Under the range, and still under it if the set had stopped at the target RIR. */
function missed({ reps, rir }: DoneSet, target: ResolvedTargets): boolean {
  if (reps >= target.repMin) return false;
  if (rir === null) return true;
  // "5 or more" left: it could have been any number, so it is no proof of a miss.
  if (rir >= RIR_OPEN_ENDED) return false;
  return reps + rir - target.rir < target.repMin;
}

const sessionMissed = ({ sets }: Judged, target: ResolvedTargets): boolean =>
  sets.filter((s) => missed(s, target)).length > sets.length * MISSED_SET_SHARE;

/** Harder than the target allows. A blank RIR is unknown, so it never is. */
const isTooHard = ({ rir }: DoneSet, target: ResolvedTargets): boolean =>
  rir !== null && rir < target.rir - RIR_SLACK;

/** One increment, or null for a bodyweight lift that has none. */
const stepOf = (exercise: ProgressionExercise, unit: WeightUnit): number | null =>
  exercise.loadType === 'bodyweight' && exercise.loadIncrement === null
    ? null
    : weightStep(exercise, unit);

/** One increment more work, or null if there is no such weight. */
function harderLoad({ amount, unit }: Load, exercise: ProgressionExercise): Load | null {
  const step = stepOf(exercise, unit);
  if (step === null) return null;
  if (exercise.loadType !== 'assisted') return { amount: clean(amount + step), unit };
  return amount > 0 ? { amount: clean(Math.max(amount - step, 0)), unit } : null;
}

/** About 5% less work in whole increments, or null if there is no such weight. */
function easierLoad({ amount, unit }: Load, exercise: ProgressionExercise): Load | null {
  const step = stepOf(exercise, unit);
  if (step === null) return null;
  const change = Math.max(Math.round((amount * REDUCE_SHARE) / step), 1) * step;
  if (exercise.loadType === 'assisted') return { amount: clean(amount + change), unit };
  if (exercise.loadType === 'bodyweight') {
    return amount > 0 ? { amount: clean(Math.max(amount - change, 0)), unit } : null;
  }
  const less = clean(amount - change);
  return less > 0 ? { amount: less, unit } : null;
}

/**
 * An increment over 10% of the weight. Only for external lifts: elsewhere the body is part of the
 * load, and we don't know its weight.
 */
function isBigJump({ amount, unit }: Load, exercise: ProgressionExercise): boolean {
  const step = weightStep(exercise, unit);
  return exercise.loadType === 'external' && step > amount * BIG_JUMP_SHARE + TINY;
}

/**
 * The last session at this weight before a harder one that was dropped back from, or null. Only where
 * a jump is large or its size unknown: a big jump, or an assisted lift. `judged` is newest first.
 */
function beforeFailedJump(
  load: Load,
  judged: readonly Judged[],
  exercise: ProgressionExercise,
): { before: Judged; jump: Load } | null {
  if (exercise.loadType !== 'assisted' && !isBigJump(load, exercise)) return null;
  const same = (j: Judged) => isSameLoad(load, j.load, exercise);
  const at = judged.findIndex((j) => !same(j) && isHarder(j.load, load, exercise.loadType));
  const jump = judged[at]?.load;
  const before = at < 0 ? undefined : judged.slice(at + 1).find(same);
  return jump === undefined || before === undefined ? null : { before, jump };
}

/** The usual most reps to ask for before the weight goes up, or Infinity if it can't. */
function topReps(load: Load, exercise: ProgressionExercise, target: ResolvedTargets): number {
  if (harderLoad(load, exercise) === null) return Infinity;
  return target.repMax + (isBigJump(load, exercise) ? BIG_JUMP_EXTRA_REPS : 0);
}

const sum = (sets: readonly DoneSet[]) => sets.reduce((total, s) => total + s.reps, 0);

/** Newest first, in the same order as `getLastSession`. */
const newestFirst = (a: ProgressionSession, b: ProgressionSession): number => {
  const [x, y] = [a, b].map((s) => `${s.workoutStartedAt} ${s.workoutId}`) as [string, string];
  return x < y ? 1 : x > y ? -1 : 0;
};

/** What to aim for in an exercise's next session. The first rule that fits decides. */
export function suggestNext({
  today,
  exercise,
  targets,
  sessions,
  settingsUnit,
}: ProgressionInput): Suggestion {
  const sorted = [...sessions]
    .sort(newestFirst)
    .filter((s) => s.sets.some(isUsable(exercise.loadType)));
  const range = resolveTargets(targets, exercise.movement, null);
  const comparable = sorted
    .map((session) => ({ session, sets: comparableSets(session, exercise, range) }))
    .filter(({ sets }) => sets.length > 0);
  const target = resolveTargets(targets, exercise.movement, comparable[0]?.sets.length ?? null);

  // For lifts done with no weight at all, which have no unit of their own.
  const unit =
    sorted.flatMap((s) => s.sets).find((s) => s.weightUnit !== null)?.weightUnit ??
    settingsUnit ??
    exercise.loadIncrementUnit ??
    'lb';
  const judged = comparable
    .map(({ sets }) => judge(sets, exercise, unit, target.sets))
    .filter((j) => j !== null);
  const recent = judged.slice(0, MISSES_TO_REDUCE);
  const last = judged[0];
  const lastDate = comparable[0]?.session.localDate;

  const suggest = (
    action: ProgressionAction,
    reason: ProgressionReason,
    load: Load | null,
    reps: readonly number[],
    {
      orMore = false,
      used = last === undefined ? [] : [last],
      daysAgo = 0,
      jump = null,
    }: { orMore?: boolean; used?: readonly Judged[]; daysAgo?: number; jump?: Load | null } = {},
  ): Suggestion => {
    const usedSets = used.flatMap((j) => j.sets);
    const newest = sorted[0]?.localDate;
    return {
      action,
      weight: load === null || load.amount === 0 ? null : load.amount,
      unit: load === null || load.amount === 0 ? null : load.unit,
      sets: reps.map((n) => ({ reps: n, rir: target.rir })),
      topSets: last?.heavier ?? 0,
      orMore,
      display: displayText({
        action,
        reason,
        exercise,
        target,
        load,
        reps,
        orMore,
        used,
        daysAgo,
        jump,
        otherRange: sorted[0]?.workoutId !== comparable[0]?.session.workoutId,
        trainedLately: newest !== undefined && dayDistance(newest, today) <= EASE_BACK_AFTER_DAYS,
      }),
      reason,
      setIds: usedSets.map((s) => s.id),
      rirLogged: usedSets.length > 0 && usedSets.every((s) => s.rir !== null),
    };
  };
  // Heavier sets took some of the target's places, so only the rest are asked for at this weight.
  const places = Math.max(target.sets - (last?.heavier ?? 0), last?.sets.length ?? 0);
  const bottom = Array.from({ length: places }, () => target.repMin);

  // Rule 1: nothing to go by.
  if (last === undefined || lastDate === undefined) {
    return suggest('start', 'no history', null, bottom, { orMore: true });
  }
  const { load, sets } = last;

  // Rule 2: a long time ago.
  const daysAgo = dayDistance(lastDate, today);
  if (daysAgo > EASE_BACK_AFTER_DAYS) {
    return suggest('ease back', 'long gap', load, bottom, { orMore: true, daysAgo });
  }

  const top = topReps(load, exercise, target);
  const failed = beforeFailedJump(load, judged, exercise);
  /** The top for one set: higher if it has to beat its reps from before a failed jump. */
  const topOf = (i: number): number => {
    const reps = failed?.before.sets[i]?.reps ?? failed?.before.sets.at(-1)?.reps;
    return reps === undefined ? top : Math.max(top, reps + RETRY_EXTRA_REPS);
  };
  /** One number per target set. A set that wasn't done takes the reps of the last one that was. */
  const perSet = (repsAfter: (set: DoneSet) => number): number[] => {
    const lastReps = sets[sets.length - 1]?.reps ?? target.repMin;
    return bottom.map((_, i) => {
      const set = sets[i];
      return Math.min(set === undefined ? lastReps : repsAfter(set), topOf(i));
    });
  };

  // Rule 3: missed at this weight, in a row.
  const inARow =
    recent.length === MISSES_TO_REDUCE &&
    recent.every((j) => sessionMissed(j, target) && isSameLoad(load, j.load, exercise));
  if (inARow) {
    const used = [...recent].reverse();
    const easier = easierLoad(load, exercise);
    if (easier !== null) {
      return suggest('reduce', 'missed in a row', easier, bottom, { orMore: true, used });
    }
    // No lighter weight. Reps come down once, not again after a session that already had fewer:
    // that one was probably done as suggested, and would otherwise lead down to 1 rep.
    const before = recent[1];
    const alreadyFewer = before !== undefined && sum(sets) < sum(before.sets);
    if (!alreadyFewer && sets.some((s) => s.reps > 1)) {
      const fewer = perSet((s) => s.reps - 1).map((n, i) =>
        Math.max(sets[i] === undefined ? n - 1 : n, 1),
      );
      return suggest('reduce', 'missed at the lightest', load, fewer, { used });
    }
  }

  // Rule 4: every set at the top, and none too hard.
  const allDone = sets.length >= places;
  const anyTooHard = sets.some((s) => isTooHard(s, target));
  const allAtTop = sets.every((s, i) => s.reps >= topOf(i));
  if (allDone && allAtTop && !anyTooHard) {
    const harder = harderLoad(load, exercise);
    if (harder !== null) {
      return suggest('add weight', 'top of the range', harder, bottom, { orMore: true });
    }
  }

  // Rule 5: the same weight.
  const reps = perSet((s) => (isTooHard(s, target) ? s.reps : s.reps + 1));
  const heldBack = failed !== null && sets.some((s, i) => s.reps >= top && s.reps < topOf(i));
  const more = sets.some((s, i) => (reps[i] ?? 0) > s.reps);
  return suggest(
    more ? 'add reps' : 'hold',
    !allDone
      ? 'sets missing'
      : heldBack
        ? 'dropped back before'
        : more
          ? 'room for reps'
          : allAtTop
            ? 'at the top but too hard'
            : 'harder than the target',
    load,
    reps,
    allDone && heldBack ? { used: [failed.before, last], jump: failed.jump } : {},
  );
}
