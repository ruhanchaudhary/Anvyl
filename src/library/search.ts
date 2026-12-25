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

type SearchText = {
  /** The name, then the nicknames, each normalized. */
  plain: string[];
  /** The words of each, in the same order. */
  words: string[][];
};

/**
 * Normalizing is most of the work of a search, so it is done once per exercise and not on every
 * key press. Entries go away with the exercises, which are replaced, never changed, on a reload.
 */
const searchTexts = new WeakMap<Exercise, SearchText>();

function searchText(exercise: Exercise): SearchText {
  const known = searchTexts.get(exercise);
  if (known !== undefined) return known;
  const parts = [exercise.name, ...exercise.nicknames].map(words);
  const text = { plain: parts.map((p) => p.join('')), words: parts };
  searchTexts.set(exercise, text);
  return text;
}

/**
 * How well a query matches, lower is better, or null for no match. "pullup" finds "Pull-up", and
 * the start of each word is enough in any order, so "bench db" finds "DB bench".
 */
function rank(exercise: Exercise, typed: readonly string[]): number | null {
  const q = typed.join('');
  if (q === '') return 0;
  const { plain, words: texts } = searchText(exercise);
  if (plain.includes(q)) return 0;
  if (plain[0]?.startsWith(q)) return 1;
  if (plain[0]?.includes(q)) return 2;
  if (plain.some((p) => p.includes(q))) return 3;
  const everyWord = texts.some((parts) => typed.every((w) => parts.some((p) => p.startsWith(w))));
  return everyWord ? 4 : null;
}

/**
 * The exercises that match, best name match first and otherwise in the order given. With `first`,
 * the exercises it gives a place come before all others.
 */
export function filterExercises(
  exercises: readonly Exercise[],
  filter: ExerciseFilter,
  first?: ReadonlyMap<string, number>,
): Exercise[] {
  const typed = words(filter.query);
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
    const r = rank(exercise, typed);
    if (r !== null) matches.push({ exercise, rank: r });
  }
  const place = (m: { exercise: Exercise }) => first?.get(m.exercise.id);
  const group = (m: { exercise: Exercise }) => (place(m) === undefined ? 1 : 0);
  // Array sort is stable, so equal ones keep their order.
  return matches
    .sort((a, b) => group(a) - group(b) || a.rank - b.rank || (place(a) ?? 0) - (place(b) ?? 0))
    .map((m) => m.exercise);
}

export type MuscleGroup = { muscle: MuscleKey; exercises: Exercise[] };

const hasPrimary = (exercise: Exercise, muscles: readonly MuscleKey[]) =>
  primaryMuscles(exercise).some((m) => muscles.includes(m));

/** The exercises whose target is one of these muscles. */
export const onlyMuscles = (exercises: readonly Exercise[], muscles: readonly MuscleKey[]) =>
  exercises.filter((e) => hasPrimary(e, muscles));

/**
 * The exercises under one heading per muscle, in the order of `muscles`. One with two targets goes
 * under the first of them, so each is listed once.
 */
export function groupByMuscle(
  exercises: readonly Exercise[],
  muscles: readonly MuscleKey[],
): MuscleGroup[] {
  const groups = muscles.map((muscle): MuscleGroup => ({ muscle, exercises: [] }));
  for (const exercise of exercises) {
    groups.find((g) => hasPrimary(exercise, [g.muscle]))?.exercises.push(exercise);
  }
  return groups.filter((g) => g.exercises.length > 0);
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
