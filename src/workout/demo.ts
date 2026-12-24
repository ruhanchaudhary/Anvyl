import type { Rir } from '../db/types';
import type { HeatSet } from '../science/workoutHeat';

/**
 * Made-up workouts for the development demo. They only produce input for the real heat function
 * and never touch the database.
 */
export const DEMO_KINDS = ['easy', 'normal', 'hard'] as const;
export type DemoKind = (typeof DEMO_KINDS)[number];

/** How long a demo plays, whatever the workout's length. */
export const DEMO_SECONDS = 30;

type DemoSet = { minute: number; setType: 'warmup' | 'working'; rir: Rir | null };
export type DemoPlan = { minutes: number; sets: DemoSet[] };

function plan(minutes: number, warmups: number, rirs: readonly (Rir | null)[]): DemoPlan {
  const count = warmups + rirs.length;
  // Sets are spread evenly, with the last one at the very end.
  const at = (i: number) => ((i + 1) * minutes) / count;
  return {
    minutes,
    sets: [
      ...Array.from({ length: warmups }, (_, i): DemoSet => {
        return { minute: at(i), setType: 'warmup', rir: null };
      }),
      ...rirs.map((rir, i): DemoSet => ({ minute: at(warmups + i), setType: 'working', rir })),
    ],
  };
}

export const DEMO_PLANS: Record<DemoKind, DemoPlan> = {
  easy: plan(40, 2, [5, 5, 4, 5, null, 5, 4, 5, 5, 4, null, 5]),
  normal: plan(50, 3, [4, 3, 3, 2, 3, 3, 2, 2, 3, 3, 2, 3, 2, 2, 1]),
  // 8 or 9 exercises with 1 or 2 sets each, all close to failure.
  hard: plan(60, 2, [1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
};

export type DemoMoment = { startedAt: Date; now: Date; sets: HeatSet[] };

/** The made-up workout `seconds` into the demo, as input for `workoutHeat`. */
export function demoMoment(kind: DemoKind, seconds: number): DemoMoment {
  const { minutes, sets } = DEMO_PLANS[kind];
  const minute = Math.min(Math.max(seconds / DEMO_SECONDS, 0), 1) * minutes;
  const time = (m: number) => new Date(m * 60_000);
  return {
    startedAt: time(0),
    now: time(minute),
    sets: sets
      .filter((s) => s.minute <= minute)
      .map((s) => ({
        setType: s.setType,
        rir: s.rir,
        completedAt: time(s.minute).toISOString(),
      })),
  };
}
