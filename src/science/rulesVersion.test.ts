/** @jest-environment node */
import { createHash } from 'node:crypto';

import type { LoadType, Rir, Targets, WeightUnit } from '../db/types';
import { PROGRESSION_RULES_VERSION } from './constants';
import { suggestNext, type ProgressionExercise, type ProgressionSession } from './progression';
import { addDays } from './week';

/**
 * What the rules of this version suggest, as one hash. If this fails, the rules changed: raise
 * PROGRESSION_RULES_VERSION, then put the new version and hash here. A new wording doesn't count.
 */
const KNOWN = { version: 1, hash: '89759aa7b70dc3fe' };

const TODAY = '2026-12-31';
const REPS = [1, 4, 5, 6, 9, 12, 17, 20, 25];
const RIRS: (Rir | null)[] = [null, 0, 1, 2, 5];
const TARGETS: Targets[] = [
  { sets: 2, repMin: 6, repMax: 12, rir: 2 },
  { sets: 3, repMin: 10, repMax: 15, rir: 0 },
  { sets: null, repMin: null, repMax: null, rir: null },
];

function* suggestions() {
  for (const loadType of ['external', 'bodyweight', 'assisted'] satisfies LoadType[]) {
    for (const weight of [0, 5, 10, 40, 225]) {
      for (const unit of ['lb', 'kg'] satisfies WeightUnit[]) {
        const exercise: ProgressionExercise = {
          loadType,
          weightEntry: 'total',
          movement: weight === 10 ? 'isolation' : 'compound',
          loadIncrement: loadType === 'bodyweight' && weight === 0 ? null : 5,
          loadIncrementUnit: loadType === 'bodyweight' && weight === 0 ? null : 'lb',
        };
        for (const targets of TARGETS) {
          /** Sets by weight and reps, all at one RIR. */
          const session = (daysAgo: number, rir: Rir | null, sets: [number, number][]) => {
            const localDate = addDays(TODAY, -daysAgo);
            return {
              workoutId: `w${daysAgo}`,
              localDate,
              workoutStartedAt: `${localDate}T10:00:00.000Z`,
              sets: sets.map(([amount, reps], i) => ({
                id: `s${daysAgo}-${i}`,
                weight: amount,
                weightUnit: unit,
                reps,
                rir,
                setType: 'working' as const,
                completedAt: `${localDate}T10:00:00.000Z`,
                targets,
              })),
            } satisfies ProgressionSession;
          };
          const next = (sessions: ProgressionSession[]) => {
            const { display: _, ...rest } = suggestNext({
              today: TODAY,
              exercise,
              targets,
              sessions,
              settingsUnit: 'lb',
            });
            return rest;
          };
          yield next([]);
          for (const reps of REPS) {
            for (const rir of RIRS) {
              const now = session(3, rir, [
                [weight, reps],
                [weight, Math.max(reps - 1, 1)],
              ]);
              yield next([now]);
              yield next([{ ...now, localDate: addDays(TODAY, -28) }]);
              yield next([{ ...now, localDate: addDays(TODAY, -29) }]);
              yield next([now, { ...session(7, rir, [[weight, reps]]) }]);
              yield next([
                now,
                session(7, rir, [[weight + 5, 4]]),
                session(11, rir, [[weight, reps]]),
              ]);
              // One set of two under most ranges, twice.
              const half: [number, number][] = [
                [weight, reps],
                [weight, 3],
              ];
              yield next([session(3, rir, half), session(7, rir, half)]);
              // Up and back down, with 1 to 3 reps more than before.
              for (const more of [1, 2, 3]) {
                yield next([
                  now,
                  session(7, rir, [[loadType === 'assisted' ? weight - 5 : weight + 5, 4]]),
                  session(11, rir, [[weight, Math.max(reps - 1 - more, 1)]]),
                ]);
              }
              yield next([
                session(3, rir, [
                  [weight + 20, 5],
                  [weight, reps],
                  [weight, reps],
                ]),
              ]);
            }
          }
        }
      }
    }
  }
}

it('raises the rules version whenever the rules change', () => {
  const all = [...suggestions()].map((s) => JSON.stringify(s)).join('');
  const hash = createHash('sha256').update(all).digest('hex').slice(0, 16);
  expect({ version: PROGRESSION_RULES_VERSION, hash }).toEqual(KNOWN);
});
