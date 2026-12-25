import type { DayKind, MuscleKey } from '../db/types';

export const MAX_DAYS = 7;

export const KIND_NAMES: Record<DayKind, string> = {
  upper: 'Upper',
  lower: 'Lower',
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  full_body: 'Full body',
  rest: 'Rest',
  custom: 'Custom',
};

export const patternText = (kinds: readonly DayKind[]) =>
  kinds.map((k) => KIND_NAMES[k]).join(', ');

export type QuickPattern = { label: string; kinds: readonly DayKind[] };

const [U, L, P, Q, G, R] = ['upper', 'lower', 'push', 'pull', 'legs', 'rest'] as const;

/** Patterns that fill a split in one tap. Product choices, not advice. */
export const QUICK_PATTERNS: readonly QuickPattern[] = [
  { label: 'U L U L', kinds: [U, L, U, L] },
  { label: 'U L U L U L Rest', kinds: [U, L, U, L, U, L, R] },
  { label: 'P P L P P L', kinds: [P, Q, G, P, Q, G] },
  { label: 'U L P P L', kinds: [U, L, P, Q, G] },
];

type NamedDay = { kind: DayKind; name: string };

export const isTraining = (day: { kind: DayKind }) => day.kind !== 'rest';

/** What a split calls itself: its kinds of day, each once, such as "Upper/Lower". */
export function splitName(days: readonly NamedDay[]): string {
  const names = days
    .filter(isTraining)
    .map((d) => (d.kind === 'custom' ? d.name : KIND_NAMES[d.kind]));
  return [...new Set(names)].join('/') || 'My split';
}

/** The name of a new list: "Upper", and if that is taken "Upper B", or "Custom 2" for custom. */
export function newListName(kind: DayKind, base: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const name = kind === 'custom' ? `${base} ${i}` : `${base} ${String.fromCharCode(64 + i)}`;
    if (!used.has(name.toLowerCase())) return name;
  }
}

/** Names for days that have no list yet: the same type has the same name, but not custom days. */
export function nameDays(kinds: readonly DayKind[]): NamedDay[] {
  const days: NamedDay[] = [];
  for (const kind of kinds) {
    const base = KIND_NAMES[kind];
    const taken = days.map((d) => d.name);
    days.push({ kind, name: kind === 'custom' ? newListName(kind, base, taken) : base });
  }
  return days;
}

type ListDay = NamedDay & { routineId: string | null; exercises: readonly unknown[] };

/**
 * Lists with exercises that a new pattern would delete. A type that stays keeps its first list;
 * custom days and second lists ("Upper B") don't fit any pattern.
 */
export function lostLists(days: readonly ListDay[], kinds: readonly DayKind[]): string[] {
  const kept = new Set<string>();
  for (const kind of kinds) {
    const first = days.find((d) => d.kind === kind && kind !== 'custom');
    if (first?.routineId != null) kept.add(first.routineId);
  }
  const lost = new Map<string, string>();
  for (const d of days) {
    if (d.routineId !== null && d.exercises.length > 0 && !kept.has(d.routineId)) {
      lost.set(d.routineId, d.name);
    }
  }
  return [...lost.values()];
}

const LEGS: readonly MuscleKey[] = [
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'adductors',
  'lower_back',
  'abs',
  'obliques',
];

/**
 * The muscles a day's exercise list opens on, in the order shown. Only a filter to start from, by
 * our own judgment. Null shows every exercise.
 */
export const DAY_MUSCLES: Record<DayKind, readonly MuscleKey[] | null> = {
  upper: [
    'chest',
    'lats',
    'upper_back',
    'front_delts',
    'side_delts',
    'rear_delts',
    'traps',
    'biceps',
    'triceps',
    'forearms',
  ],
  lower: LEGS,
  legs: LEGS,
  push: ['chest', 'front_delts', 'side_delts', 'triceps'],
  pull: ['lats', 'upper_back', 'rear_delts', 'traps', 'biceps', 'forearms'],
  full_body: null,
  rest: null,
  custom: null,
};

/** Exercises done in a workout that its day doesn't list, each once, in the order done. */
export function newToDay(done: readonly string[], listed: readonly string[]): string[] {
  return [...new Set(done)].filter((id) => !listed.includes(id));
}
