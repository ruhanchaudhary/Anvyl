import type { Rir } from '../db/types';
import type {
  Load,
  ProgressionAction,
  ProgressionExercise,
  ProgressionReason,
  ResolvedTargets,
} from './progression';
import { RIR_OPEN_ENDED } from './constants';
import { convertWeight } from './weight';

// The words of a suggestion. Facts only: no instructions, tips, praise, blame or research, nothing
// about what RIR is, and never "stalled".

export type DisplayText = {
  /** Such as "105 × 6+" or "100 × 12, 11". */
  target: string;
  /** Four words or fewer, or null. */
  note: string | null;
  /** One short sentence of facts, shown only if the user taps. */
  why: string;
};

type UsedSession = { load: Load; sets: readonly { reps: number; rir: Rir | null }[] };

export type TextInput = {
  action: ProgressionAction;
  reason: ProgressionReason;
  exercise: ProgressionExercise;
  target: ResolvedTargets;
  /** The suggested weight, or null for a first session. */
  load: Load | null;
  reps: readonly number[];
  orMore: boolean;
  /** The sessions it was worked out from, oldest first. */
  used: readonly UsedSession[];
  daysAgo: number;
  /** The weight that was dropped back from, if that decided it. */
  jump: Load | null;
  /** The newest session was for another rep range. */
  otherRange: boolean;
  /** Some session, for any rep range, was not long ago. */
  trainedLately: boolean;
};

/** "12", "12 and 11" or "12, 11 and 10". */
function list(items: readonly (string | number)[]): string {
  const head = items.slice(0, -1);
  const tail = items[items.length - 1] ?? '';
  return head.length === 0 ? `${tail}` : `${head.join(', ')} and ${tail}`;
}

function targetWeight({ amount }: Load, { loadType }: ProgressionExercise): string {
  if (loadType === 'bodyweight') return amount === 0 ? 'Bodyweight' : `+${amount}`;
  if (loadType === 'assisted') return amount === 0 ? 'Unassisted' : `${amount} help`;
  return `${amount}`;
}

function targetText({ action, exercise, target, load, reps, orMore }: TextInput): string {
  const { repMin, repMax } = target;
  if (action === 'start' || load === null) {
    return repMin === repMax ? `${repMin}` : `${repMin}–${repMax}`;
  }
  return `${targetWeight(load, exercise)} × ${orMore ? `${repMin}+` : reps.join(', ')}`;
}

/** "Up 5 lb", or for an assisted lift "10 lb less help". */
function changeText(to: Load, from: Load, { loadType }: ProgressionExercise): string {
  const change = to.amount - convertWeight(from.amount, from.unit, to.unit);
  const amount = `${Number(Math.abs(change).toFixed(3))} ${to.unit}`;
  if (loadType === 'assisted') return `${amount} ${change < 0 ? 'less' : 'more'} help`;
  return `${change < 0 ? 'Down' : 'Up'} ${amount}`;
}

function noteText(input: TextInput): string | null {
  const { action, reason, exercise, load, reps, used, trainedLately } = input;
  const last = used[used.length - 1];
  if (action === 'start' || load === null || last === undefined) return null;
  if (action === 'ease back') return trainedLately ? 'Same weight' : 'Been a while';
  if (reason === 'missed at the lightest') return 'One less rep';
  if (action === 'add weight' || action === 'reduce') return changeText(load, last.load, exercise);
  if (reason === 'sets missing') {
    const more = reps.length - last.sets.length;
    return more === 1 ? 'One more set' : `${more} more sets`;
  }
  return action === 'add reps' ? 'One more rep' : 'Same weight';
}

function whereText({ amount, unit }: Load, { loadType, weightEntry }: ProgressionExercise): string {
  if (loadType === 'bodyweight') return amount === 0 ? 'at bodyweight' : `at +${amount} ${unit}`;
  if (loadType === 'assisted') {
    return amount === 0 ? 'unassisted' : `with ${amount} ${unit} of help`;
  }
  return `at ${amount} ${unit}${weightEntry === 'per_hand' ? ' per hand' : ''}`;
}

const repsText = ({ sets }: UsedSession) => list(sets.map((s) => s.reps));

/** ", 2 left", ", 2 and 1 left", or nothing if any set's RIR is blank. */
function leftText({ sets }: UsedSession): string {
  const left = sets.map(({ rir }) => (rir === RIR_OPEN_ENDED ? `${rir}+` : rir));
  if (left.some((rir) => rir === null)) return '';
  const same = left.every((rir) => rir === left[0]);
  return `, ${same ? left[0] : list(left.map(String))} left`;
}

function whyText(input: TextInput): string {
  const { action, exercise, target, used, daysAgo, jump, otherRange } = input;
  const range =
    target.repMin === target.repMax
      ? `${target.repMin} reps`
      : `${target.repMin} to ${target.repMax} reps`;
  const last = used[used.length - 1];
  if (last === undefined) {
    return otherRange ? `No recent sessions at ${range}.` : 'No sessions yet.';
  }
  const where = whereText(last.load, exercise);
  if (action === 'ease back') {
    return `Last done ${daysAgo} days ago ${where}${otherRange ? ` for ${range}` : ''}.`;
  }
  const before = used.length > 1 ? used[0] : undefined;
  if (before === undefined) return `${repsText(last)} ${where}${leftText(last)}.`;
  if (jump !== null) {
    const heavier = jump.amount === 0 ? 'unassisted' : `${jump.amount} ${jump.unit}`;
    return `${repsText(last)} ${where}, ${repsText(before)} before ${heavier}.`;
  }
  const whereBefore = whereText(before.load, exercise);
  return whereBefore === where
    ? `${repsText(before)}, then ${repsText(last)} ${where}.`
    : `${repsText(before)} ${whereBefore}, then ${repsText(last)} ${where}.`;
}

export const displayText = (input: TextInput): DisplayText => ({
  target: targetText(input),
  note: noteText(input),
  why: whyText(input),
});
