import type { DayKind, Movement, Targets } from '../db/types';

// The splits a user can start from. Which exercises, how many sets, and the rep and RIR targets are
// all product defaults: `needs source`. Never call one of them optimal, or show them as science.

/** Built-in exercises, by the fixed IDs the migrations give them. A test checks the names. */
export const PRESET_EXERCISES = {
  'Machine chest press': 'f51de62f-c619-461b-80b0-b600b75cc4c9',
  'Lat pulldown': '0498ee5f-cb50-4006-a198-a2efc742836e',
  'Incline dumbbell bench press': 'f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb',
  'Seated cable row': '40f6379e-8267-4e9a-8984-d8daf28e942d',
  'Cable lateral raise': '0824880e-7195-4281-a8c2-03e0f4cb1821',
  'Reverse pec deck': 'ac888249-bdf9-46e7-b6a7-5b32c8f79cae',
  'Overhead cable triceps extension': '23023368-4b68-4b59-bafd-2908e28fde65',
  'Incline dumbbell curl': '606ed9c7-b4f0-4f27-98fc-7de94efc956a',
  'Leg press': 'cb185897-5518-4788-b866-e79788625b72',
  'Romanian deadlift': 'a449940b-2aeb-4a35-92c0-8ef5395cb9e5',
  'Leg extension': '8c35c1e2-1a40-46ba-b24f-bd2a3a528296',
  'Seated leg curl': '74b36027-b632-4e41-a324-4eb6a50e2e5b',
  'Hip adduction machine': '7c0331cd-bda2-4268-b594-f3718427a949',
  'Standing calf raise': '9d2adbda-0912-4adb-841b-73a8ed3676cb',
  'Cable crunch': '501b4a15-f0b8-4af9-baf3-b40ee4acacdd',
  'Seated cable fly': 'cfc164f4-b295-5593-b5b3-3b20d99987aa',
  'Machine shoulder press': '8b047714-04a0-426e-94ba-7e6cbf4aa8fa',
  'Triceps pushdown': 'c3c88f73-4da6-468a-b316-32f3fb766d26',
  'Chest-supported T-bar row': '3562c016-c690-5aaf-9a2c-450cea1341ff',
  'Single-arm lat pulldown': '5245b1e1-c2cd-50c2-b576-bfe4eb37366a',
  'Hammer curl': '9f69c4e0-1384-4de4-ad71-2d1074c228d9',
  'Dumbbell shrug': 'dc329d20-9df0-4379-9b75-6441c1b31822',
} as const;

type PresetExercise = keyof typeof PRESET_EXERCISES;

const UPPER: PresetExercise[] = [
  'Machine chest press',
  'Lat pulldown',
  'Incline dumbbell bench press',
  'Seated cable row',
  'Cable lateral raise',
  'Reverse pec deck',
  'Overhead cable triceps extension',
  'Incline dumbbell curl',
];
const LOWER: PresetExercise[] = [
  'Leg press',
  'Romanian deadlift',
  'Leg extension',
  'Seated leg curl',
  'Hip adduction machine',
  'Standing calf raise',
  'Cable crunch',
];
const PUSH: PresetExercise[] = [
  'Machine chest press',
  'Incline dumbbell bench press',
  'Seated cable fly',
  'Machine shoulder press',
  'Cable lateral raise',
  'Overhead cable triceps extension',
  'Triceps pushdown',
];
const PULL: PresetExercise[] = [
  'Lat pulldown',
  'Chest-supported T-bar row',
  'Single-arm lat pulldown',
  'Reverse pec deck',
  'Incline dumbbell curl',
  'Hammer curl',
  'Dumbbell shrug',
];

/** The exercises "Use suggestions" picks, and what a preset's days start with. */
export const SUGGESTIONS: Partial<Record<DayKind, readonly PresetExercise[]>> = {
  upper: UPPER,
  lower: LOWER,
  legs: LOWER,
  push: PUSH,
  pull: PULL,
};

export const suggestedIds = (kind: DayKind): string[] =>
  (SUGGESTIONS[kind] ?? []).map((name) => PRESET_EXERCISES[name]);

export type Preset = {
  /** Saved with a user's copy. Never change one. */
  key: string;
  name: string;
  kinds: readonly DayKind[];
};

export const PRESETS: readonly Preset[] = [
  { key: 'upper_lower', name: 'Upper/Lower', kinds: ['upper', 'lower', 'upper', 'lower'] },
  {
    key: 'push_pull_legs',
    name: 'Push/Pull/Legs',
    kinds: ['push', 'pull', 'legs', 'push', 'pull', 'legs'],
  },
  {
    key: 'upper_lower_push_pull_legs',
    name: 'Upper/Lower/Push/Pull/Legs',
    kinds: ['upper', 'lower', 'push', 'pull', 'legs'],
  },
];

export const findPreset = (key: string | null): Preset | undefined =>
  PRESETS.find((p) => p.key === key);

/** What a preset asks for. RIR 2 stands for "1 to 2": one number is saved. `needs source` */
export function presetTargets(movement: Movement): Targets {
  return movement === 'compound'
    ? { sets: 2, repMin: 6, repMax: 12, rir: 2 }
    : { sets: 2, repMin: 10, repMax: 15, rir: 2 };
}
