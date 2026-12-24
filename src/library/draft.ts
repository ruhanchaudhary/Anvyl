import type { ExerciseInput } from '../db/exercises';
import type {
  Equipment,
  Exercise,
  ExerciseMuscle,
  LoadType,
  Movement,
  MuscleKey,
  SecondaryLevel,
  WeightEntry,
  WeightUnit,
} from '../db/types';
import { levelsOf, type MuscleLevel, type MuscleLevels } from './labels';

/**
 * What's typed into the custom exercise form. `null` means "not chosen, use the default", so
 * defaults follow the equipment and muscles until the user picks something.
 */
export type ExerciseDraft = {
  name: string;
  /** Separated by commas. */
  nicknames: string;
  equipment: Equipment | null;
  primary: MuscleKey[];
  secondary: Partial<Record<MuscleKey, SecondaryLevel>>;
  loadType: LoadType | null;
  movement: Movement | null;
  weightEntry: WeightEntry | null;
  /** As typed. Empty means none. */
  increment: string | null;
  incrementUnit: WeightUnit;
};

export const MAX_NAME = 80;
const MAX_INCREMENT = 1000;

export function emptyDraft(name = ''): ExerciseDraft {
  return {
    name: name.slice(0, MAX_NAME),
    nicknames: '',
    equipment: null,
    primary: [],
    secondary: {},
    loadType: null,
    movement: null,
    weightEntry: null,
    increment: null,
    incrementUnit: 'lb',
  };
}

export function draftFrom(e: Exercise): ExerciseDraft {
  const secondary: ExerciseDraft['secondary'] = {};
  for (const m of e.muscles) if (m.role === 'secondary') secondary[m.muscle] = m.level;
  return {
    name: e.name,
    nicknames: e.nicknames.join(', '),
    equipment: e.equipment,
    primary: e.muscles.filter((m) => m.role === 'primary').map((m) => m.muscle),
    secondary,
    loadType: e.loadType,
    movement: e.movement,
    weightEntry: e.weightEntry,
    increment: e.loadIncrement === null ? '' : String(e.loadIncrement),
    incrementUnit: e.loadIncrementUnit ?? 'lb',
  };
}

export type ResolvedOptions = {
  loadType: LoadType;
  movement: Movement;
  weightEntry: WeightEntry;
  increment: string;
};

/** The options that would be saved: what the user chose, or else the default. */
export function resolveOptions(d: ExerciseDraft): ResolvedOptions {
  const loadType = d.loadType ?? (d.equipment === 'bodyweight' ? 'bodyweight' : 'external');
  const muscleCount = d.primary.length + Object.keys(d.secondary).length;
  const heavySteps =
    loadType === 'assisted' || ['machine', 'kettlebell'].includes(d.equipment ?? '');
  return {
    loadType,
    movement: d.movement ?? (muscleCount > 1 ? 'compound' : 'isolation'),
    // Only a lifted weight can come in pairs.
    weightEntry:
      loadType !== 'external'
        ? 'total'
        : (d.weightEntry ?? (d.equipment === 'dumbbell' ? 'per_hand' : 'total')),
    increment: d.increment ?? (loadType === 'bodyweight' ? '' : heavySteps ? '10' : '5'),
  };
}

export type DraftErrors = Partial<Record<'name' | 'equipment' | 'primary' | 'increment', string>>;

/** The exercise to save, or what to fix first. */
export function checkDraft(
  d: ExerciseDraft,
): { ok: true; input: ExerciseInput } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const options = resolveOptions(d);
  if (d.name.trim() === '') errors.name = 'Enter a name.';
  if (d.equipment === null) errors.equipment = 'Choose the equipment.';
  if (d.primary.length === 0) errors.primary = 'Choose at least one primary muscle.';

  // Some keyboards type a decimal comma.
  const typed = options.increment.trim().replace(',', '.');
  const amount = typed === '' ? null : /^\d*\.?\d+$/.test(typed) ? Number(typed) : NaN;
  if (amount !== null && !(amount > 0 && amount <= MAX_INCREMENT)) {
    errors.increment = `Enter a number above 0, up to ${MAX_INCREMENT}, or leave it blank.`;
  }
  if (Object.keys(errors).length > 0 || d.equipment === null) return { ok: false, errors };

  return {
    ok: true,
    input: {
      name: d.name.trim(),
      nicknames: d.nicknames
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n !== ''),
      equipment: d.equipment,
      loadType: options.loadType,
      movement: options.movement,
      weightEntry: options.weightEntry,
      loadIncrement: amount === null ? null : { amount, unit: d.incrementUnit },
      muscles: draftMuscles(d),
    },
  };
}

function draftMuscles(d: ExerciseDraft): ExerciseMuscle[] {
  const muscles: ExerciseMuscle[] = d.primary.map((muscle) => ({ muscle, role: 'primary' }));
  for (const [key, level] of Object.entries(d.secondary)) {
    const muscle = key as MuscleKey;
    if (!d.primary.includes(muscle)) muscles.push({ muscle, role: 'secondary', level });
  }
  return muscles;
}

/** The level of every muscle chosen so far. */
export function draftLevels(d: ExerciseDraft): MuscleLevels {
  return levelsOf(draftMuscles(d));
}

/**
 * What tapping a muscle does while a level is picked: gives it that level, moves it there from
 * another level, or removes it if it already has that level.
 */
export function toggleMuscle(
  d: ExerciseDraft,
  muscle: MuscleKey,
  level: MuscleLevel,
): ExerciseDraft {
  const had = draftLevels(d)[muscle];
  const cleared = removeMuscle(d, muscle);
  if (had === level) return cleared;
  return level === 'primary'
    ? { ...cleared, primary: [...cleared.primary, muscle] }
    : { ...cleared, secondary: { ...cleared.secondary, [muscle]: level } };
}

export function removeMuscle(d: ExerciseDraft, muscle: MuscleKey): ExerciseDraft {
  const secondary = { ...d.secondary };
  delete secondary[muscle];
  return { ...d, primary: d.primary.filter((m) => m !== muscle), secondary };
}

/** True when saving would change which muscles past sets count toward. Order doesn't matter. */
export function musclesChanged(
  before: readonly ExerciseMuscle[],
  after: readonly ExerciseMuscle[],
): boolean {
  const key = (list: readonly ExerciseMuscle[]) =>
    list
      .map((m) => `${m.muscle}:${m.role === 'primary' ? 'primary' : m.level}`)
      .sort()
      .join();
  return key(before) !== key(after);
}
