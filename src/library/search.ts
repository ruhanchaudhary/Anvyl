import type { Equipment, Exercise, MuscleKey } from '../db/types';
import { primaryMuscles } from './labels';

export type ExerciseFilter = {
  query: string;
  /** Primary muscles. Any of these may match; empty means all. */
  muscles: readonly MuscleKey[];
  /** Any of these may match; empty means all. */
  equipment: readonly Equipment[];
  /** Show hidden exercises instead of visible ones. */
  hidden: boolean;
};

export const NO_FILTER: ExerciseFilter = { query: '', muscles: [], equipment: [], hidden: false };

/** Lower case, with accents, spaces, hyphens and other punctuation removed. */
export function normalize(text: string): string {
  return words(text).join('');
}

function words(text: string): string[] {
  const parts = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u);
  return parts.filter((w) => w !== '');
}

/**
 * How well a query matches, lower is better, or null for no match. "pullup" finds "Pull-up", and
 * the start of each word is enough in any order, so "bench db" finds "DB bench".
 */
function rank(exercise: Exercise, query: string): number | null {
  const q = normalize(query);
  if (q === '') return 0;
  const texts = [exercise.name, ...exercise.nicknames];
  const plain = texts.map(normalize);
  if (plain.includes(q)) return 0;
  if (plain[0]?.startsWith(q)) return 1;
  if (plain[0]?.includes(q)) return 2;
  if (plain.some((p) => p.includes(q))) return 3;
  const typed = words(query);
  const everyWord = texts.some((text) => {
    const parts = words(text);
    return typed.every((w) => parts.some((p) => p.startsWith(w)));
  });
  return everyWord ? 4 : null;
}

/** The exercises that match, best name match first and otherwise in the order given. */
export function filterExercises(
  exercises: readonly Exercise[],
  filter: ExerciseFilter,
): Exercise[] {
  const matches: { exercise: Exercise; rank: number }[] = [];
  for (const exercise of exercises) {
    if (exercise.isArchived !== filter.hidden) continue;
    if (filter.equipment.length > 0 && !filter.equipment.includes(exercise.equipment)) continue;
    if (
      filter.muscles.length > 0 &&
      !primaryMuscles(exercise).some((m) => filter.muscles.includes(m))
    ) {
      continue;
    }
    const r = rank(exercise, filter.query);
    if (r !== null) matches.push({ exercise, rank: r });
  }
  // Array sort is stable, so equal ranks keep their order.
  return matches.sort((a, b) => a.rank - b.rank).map((m) => m.exercise);
}

export function isFiltering(filter: ExerciseFilter): boolean {
  return (
    filter.query.trim() !== '' ||
    filter.muscles.length > 0 ||
    filter.equipment.length > 0 ||
    filter.hidden
  );
}

/** Adds the value, or removes it if it's there. */
export function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Another exercise, hidden ones included, that already has this name or nickname. */
export function findDuplicateName(
  exercises: readonly Exercise[],
  name: string,
  ignoreId?: string,
): Exercise | null {
  const n = normalize(name);
  if (n === '') return null;
  const others = exercises.filter((e) => e.id !== ignoreId);
  return (
    others.find((e) => normalize(e.name) === n) ??
    others.find((e) => e.nicknames.some((k) => normalize(k) === n)) ??
    null
  );
}
