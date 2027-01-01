import { localDateOf, type Db } from './context';
import type { SqlExecutor, SqlValue } from './driver';
import type { Rir, SetType, WeightUnit } from './types';

// A year of varied workouts, for trying out screens with a lot of history. Development only.

/**
 * How every sample ID starts. The app's own IDs are random UUIDs of version 4, which have a 4 where
 * this has its last 0, so no real workout can ever match, whatever is done to it.
 */
const PREFIX = '5a3b1e00-0000-0000-0000-';
export const IS_SAMPLE = `GLOB '${PREFIX}*'`;

type Lift = { id: string; from: number; unit: WeightUnit | null };
const lift = (id: string, from: number, unit: WeightUnit | null = 'lb'): Lift => ({
  id,
  from,
  unit,
});

const DAYS: { title: string; lifts: Lift[] }[] = [
  {
    title: 'Upper',
    lifts: [
      lift('9733e470-ffe4-4507-a04a-caeae0faf00e', 155), // Barbell bench press
      lift('0498ee5f-cb50-4006-a198-a2efc742836e', 120), // Lat pulldown
      lift('4540a6c3-6a3a-48df-8dbf-3eb773fdb871', 45), // Dumbbell shoulder press
      lift('40f6379e-8267-4e9a-8984-d8daf28e942d', 120), // Seated cable row
      lift('0824880e-7195-4281-a8c2-03e0f4cb1821', 15), // Cable lateral raise
      lift('c3c88f73-4da6-468a-b316-32f3fb766d26', 45), // Triceps pushdown
      lift('606ed9c7-b4f0-4f27-98fc-7de94efc956a', 25), // Incline dumbbell curl
    ],
  },
  {
    title: 'Lower',
    lifts: [
      lift('06e46587-1035-4e0f-85d1-3ca08984176f', 90, 'kg'), // Barbell back squat
      lift('a449940b-2aeb-4a35-92c0-8ef5395cb9e5', 80, 'kg'), // Romanian deadlift
      lift('cb185897-5518-4788-b866-e79788625b72', 270), // Leg press
      lift('74b36027-b632-4e41-a324-4eb6a50e2e5b', 90), // Seated leg curl
      lift('9d2adbda-0912-4adb-841b-73a8ed3676cb', 140), // Standing calf raise
      lift('501b4a15-f0b8-4af9-baf3-b40ee4acacdd', 60), // Cable crunch
    ],
  },
  {
    title: 'Pull',
    lifts: [
      lift('c59cfbe7-1bfd-4773-b4bf-b3e070f0540c', 0, null), // Pull-up
      lift('e879fa84-9cfc-4854-9259-e08f25993e9a', 135), // Barbell row
      lift('8cccffcc-c9e6-4a4a-863b-6445501e042c', 40), // Face pull
      lift('9f69c4e0-1384-4de4-ad71-2d1074c228d9', 30), // Hammer curl
    ],
  },
  {
    title: 'Push day with the long name I gave it',
    lifts: [
      lift('f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb', 55), // Incline dumbbell bench press
      lift('8b047714-04a0-426e-94ba-7e6cbf4aa8fa', 90), // Machine shoulder press
      lift('9de6ea86-a6e1-463d-bd9d-cea06bb157c4', 25), // Dip
      lift('6e204d9f-f419-4014-9941-8b9db2d3db5b', 50), // Dumbbell overhead triceps extension
      lift('c4e934ff-565d-4917-9a0b-73ec629d4588', 20), // Dumbbell lateral raise
    ],
  },
];

/** The same numbers every time, so screenshots and measurements can be compared. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

/** Rows per statement, well under SQLite's limit on values. */
const CHUNK = 60;

async function insertAll(
  tx: SqlExecutor,
  table: string,
  columns: readonly string[],
  rows: readonly SqlValue[][],
): Promise<void> {
  const row = `(${columns.map(() => '?').join(', ')})`;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    await tx.run(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${part.map(() => row).join(', ')}`,
      part.flat(),
    );
  }
}

/** Replaces any sample year with a new one that ends yesterday. Returns how many workouts it has. */
export async function createSampleYear(db: Db): Promise<number> {
  const today = db.now();
  const saved = today.toISOString();
  const random = randomFrom(8);
  let made = 0;
  const id = () => PREFIX + String((made += 1)).padStart(12, '0');
  const workouts: SqlValue[][] = [];
  const items: SqlValue[][] = [];
  const sets: SqlValue[][] = [];

  /** `effort` 0 is an easy day and 1 an all-out one. */
  const add = (daysAgo: number, hour: number, minutes: number, effort: number, day: number) => {
    const plan = DAYS[day % DAYS.length];
    if (plan === undefined) return;
    const start = new Date(today);
    start.setDate(start.getDate() - daysAgo);
    start.setHours(hour, Math.floor(random() * 60), 0, 0);
    const end = new Date(start.getTime() + minutes * 60_000);
    const workoutId = id();
    const lifts = plan.lifts.slice(0, Math.max(2, Math.round(plan.lifts.length * (minutes / 60))));
    const rows: SqlValue[][] = [];
    for (const [position, { id: exerciseId, from, unit }] of lifts.entries()) {
      const itemId = id();
      items.push([itemId, workoutId, exerciseId, position, saved, saved]);
      const types: SetType[] = position === 0 ? ['warmup', 'working', 'working'] : ['working'];
      if (random() < 0.35 + effort * 0.6) types.push('working');
      if (random() < 0.12) types.push('drop');
      for (const [place, type] of types.entries()) {
        const blank = type === 'warmup' || random() < 0.05;
        const rir = Math.min(5, Math.max(0, Math.round((1 - effort) * 4 + random() * 2 - 1)));
        const share = type === 'warmup' ? 0.5 : type === 'drop' ? 0.7 : 1;
        // A little stronger over the year, in steps of 5.
        const weight = Math.round((from * share * (1.15 - daysAgo / 2500)) / 5) * 5;
        rows.push([
          id(),
          itemId,
          place,
          unit === null ? null : weight,
          unit,
          6 + Math.floor(random() * 7),
          blank ? null : (rir as Rir),
          type,
        ]);
      }
    }
    for (const [i, row] of rows.entries()) {
      const done = new Date(start.getTime() + ((i + 1) / (rows.length + 1)) * minutes * 60_000);
      sets.push([...row, done.toISOString(), saved, saved]);
    }
    workouts.push([
      workoutId,
      plan.title,
      start.toISOString(),
      end.toISOString(),
      localDateOf(start),
      saved,
      saved,
    ]);
  };

  let day = 0;
  for (let daysAgo = 364; daysAgo >= 1; daysAgo--) {
    // Two weeks off in summer, and about four or five days a week otherwise.
    if (daysAgo > 170 && daysAgo < 184) continue;
    if (random() > 0.62) continue;
    const effort = random();
    const late = random() < 0.03;
    add(
      daysAgo,
      late ? 23 : 7 + Math.floor(random() * 13),
      30 + Math.floor(random() * 50),
      effort,
      day++,
    );
    // Now and then a short second session.
    if (!late && random() < 0.05) add(daysAgo, 21, 25, 0.2, day + 2);
  }

  await db.driver.transaction(async (tx) => {
    await removeTx(tx);
    const times = ['created_at', 'updated_at'];
    await insertAll(
      tx,
      'workouts',
      ['id', 'title', 'started_at', 'ended_at', 'local_date', ...times],
      workouts,
    );
    await insertAll(
      tx,
      'workout_exercises',
      ['id', 'workout_id', 'exercise_id', 'position', ...times],
      items,
    );
    await insertAll(
      tx,
      'sets',
      [
        'id',
        'workout_exercise_id',
        'position',
        'weight',
        'weight_unit',
        'reps',
        'rir',
        'set_type',
        'completed_at',
        ...times,
      ],
      sets,
    );
  });
  return workouts.length;
}

/**
 * Really deletes the sample workouts and everything in them, unlike the app's own deletes, so trying
 * it often doesn't fill the phone. Only rows of a sample workout go.
 */
export function removeSampleYear(db: Db): Promise<number> {
  return db.driver.transaction(removeTx);
}

async function removeTx(tx: SqlExecutor): Promise<number> {
  await tx.run(
    `DELETE FROM sets WHERE workout_exercise_id IN
       (SELECT id FROM workout_exercises WHERE workout_id ${IS_SAMPLE})`,
  );
  await tx.run(`DELETE FROM workout_exercises WHERE workout_id ${IS_SAMPLE}`);
  return (await tx.run(`DELETE FROM workouts WHERE id ${IS_SAMPLE}`)).changes;
}
