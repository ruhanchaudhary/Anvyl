import type { MuscleKey } from '../../db/types';

/**
 * Which of our 18 muscles each shape in the artwork belongs to. This is the only place that
 * decides it. A key is the artwork's muscle ID, or `id/subregion` where its parts go to
 * different muscles. `null` means we don't track it, so it stays neutral. Every shape must be
 * listed: a test fails if new artwork has a shape that isn't here.
 */
export const SHAPE_TO_MUSCLE: Readonly<Record<string, MuscleKey | null>> = {
  pectoralis_major: 'chest',
  anterior_deltoid: 'front_delts',
  lateral_deltoid: 'side_delts',
  posterior_deltoid: 'rear_delts',
  latissimus_dorsi: 'lats',

  // Upper back is the rotator cuff at the back plus the middle and lower trapezius.
  posterior_rotator_cuff: 'upper_back',
  'trapezius/middle_lower': 'upper_back',
  'trapezius/upper': 'traps',
  'trapezius/upper_lateral': 'traps',

  biceps_brachii: 'biceps',
  brachialis: 'biceps',
  triceps_brachii: 'triceps',
  forearm_flexors: 'forearms',
  forearm_extensors: 'forearms',

  rectus_abdominis: 'abs',
  external_oblique: 'obliques',
  erector_spinae: 'lower_back',

  gluteus_maximus: 'glutes',
  gluteus_medius: 'glutes',
  rectus_femoris: 'quads',
  vastus_lateralis: 'quads',
  vastus_medialis: 'quads',
  biceps_femoris: 'hamstrings',
  medial_hamstrings: 'hamstrings',
  hip_adductors: 'adductors',
  gastrocnemius: 'calves',
  soleus: 'calves',

  // Not tracked.
  sternocleidomastoid: null,
  serratus_anterior: null,
  tensor_fasciae_latae: null,
  iliopsoas: null,
  sartorius: null,
  tibialis_anterior: null,
  fibularis_group: null,
  patella_region: null,
  patellar_tendon_region: null,
  iliotibial_tract: null,
  popliteal_region: null,
  achilles_tendon: null,
};

/**
 * How much of its muscle's heat a shape shows, from 0 to 1. The brachialis is its own muscle that
 * works in most curls, and the developers count it as half a set for biceps.
 */
const HEAT_SHARE: Readonly<Record<string, number>> = { brachialis: 0.5 };

export function heatShare(muscleId: string): number {
  return HEAT_SHARE[muscleId] ?? 1;
}

/** The muscle a shape belongs to, or null if we don't track it. Throws for an unknown shape. */
export function muscleForShape(muscleId: string, subregion: string | null): MuscleKey | null {
  const specific = subregion === null ? undefined : SHAPE_TO_MUSCLE[`${muscleId}/${subregion}`];
  const muscle = specific ?? SHAPE_TO_MUSCLE[muscleId];
  if (muscle === undefined) {
    throw new Error(`No muscle mapping for artwork shape ${muscleId}/${subregion ?? '-'}`);
  }
  return muscle;
}
