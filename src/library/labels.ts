import {
  MUSCLE_KEYS,
  type Equipment,
  type Exercise,
  type ExerciseMuscle,
  type LoadType,
  type Movement,
  type MuscleKey,
  type SecondaryLevel,
} from '../db/types';

// Words the screens use for stored values. A test checks the muscle names match the database's.

export const MUSCLE_NAMES: Record<MuscleKey, string> = {
  chest: 'Chest',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  lats: 'Lats',
  upper_back: 'Upper back',
  traps: 'Traps',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
  adductors: 'Adductors',
};

export const EQUIPMENT_NAMES: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  band: 'Band',
  kettlebell: 'Kettlebell',
  other: 'Other',
};

export const LOAD_TYPE_NAMES: Record<LoadType, string> = {
  external: 'Weight you lift',
  bodyweight: 'Bodyweight',
  assisted: 'Assisted',
};

export const MOVEMENT_NAMES: Record<Movement, string> = {
  compound: 'Compound',
  isolation: 'Isolation',
};

export const LEVEL_NAMES: Record<SecondaryLevel, string> = {
  1: 'Works hard',
  2: 'Works less',
};

/** Every level a muscle can have in an exercise. */
export type MuscleLevel = 'primary' | SecondaryLevel;
export const MUSCLE_LEVELS: readonly MuscleLevel[] = ['primary', 1, 2];
export const MUSCLE_LEVEL_NAMES: Record<MuscleLevel, string> = {
  primary: 'Primary',
  1: 'Secondary 1',
  2: 'Secondary 2',
};

export function primaryMuscles(exercise: Pick<Exercise, 'muscles'>): MuscleKey[] {
  return exercise.muscles.filter((m) => m.role === 'primary').map((m) => m.muscle);
}

export type MuscleLevels = Partial<Record<MuscleKey, MuscleLevel>>;

/** The level of every muscle an exercise uses. */
export function levelsOf(muscles: readonly ExerciseMuscle[]): MuscleLevels {
  return Object.fromEntries(
    muscles.map((m) => [m.muscle, m.role === 'primary' ? 'primary' : m.level]),
  );
}

/** The levels that have muscles, in order, for lists. */
export function groupByLevel(levels: MuscleLevels): { level: MuscleLevel; muscles: MuscleKey[] }[] {
  return MUSCLE_LEVELS.map((level) => ({
    level,
    muscles: MUSCLE_KEYS.filter((m) => levels[m] === level),
  })).filter((group) => group.muscles.length > 0);
}

export function muscleList(muscles: readonly MuscleKey[]): string {
  return muscles.map((m) => MUSCLE_NAMES[m]).join(', ');
}

/** What to type as the weight for a set of this exercise. */
export function weightEntryText(
  e: Pick<Exercise, 'equipment' | 'loadType' | 'weightEntry'>,
): string {
  if (e.loadType === 'bodyweight') {
    return 'Enter only the weight you add. Leave it blank if you add none.';
  }
  if (e.loadType === 'assisted') {
    return 'Enter how much the assistance takes off. Less assistance is harder.';
  }
  if (e.weightEntry === 'per_hand') {
    if (e.equipment === 'dumbbell') return 'Enter the weight of one dumbbell, not the pair.';
    if (e.equipment === 'cable') return 'Enter the weight on one side, not both added together.';
    return 'Enter the weight in one hand, not both added together.';
  }
  switch (e.equipment) {
    case 'barbell':
      return 'Enter the total weight, including the bar.';
    case 'dumbbell':
      return 'Enter the weight of the one dumbbell you use.';
    case 'kettlebell':
      return 'Enter the weight of the kettlebell.';
    case 'machine':
      return 'Enter the number on the stack, or the total of the plates you load.';
    case 'cable':
      return 'Enter the number on the stack.';
    default:
      return 'Enter the total weight.';
  }
}
