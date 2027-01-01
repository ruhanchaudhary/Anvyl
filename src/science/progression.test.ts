import type { Rir, SetType, Targets, WeightUnit } from '../db/types';
import {
  resolveTargets,
  suggestNext,
  type ProgressionExercise,
  type ProgressionSession,
  type ProgressionSet,
} from './progression';
import { addDays } from './week';

// Every expected number here was worked out by hand from the rules in docs/SCIENCE.md.

const TODAY = '2026-12-31';
const NONE: Targets = { sets: null, repMin: null, repMax: null, rir: null };
const COMPOUND: Targets = { sets: 2, repMin: 6, repMax: 12, rir: 2 };
const ISOLATION: Targets = { sets: 2, repMin: 10, repMax: 15, rir: 2 };

const LIFT: ProgressionExercise = {
  loadType: 'external',
  weightEntry: 'total',
  movement: 'compound',
  loadIncrement: 5,
  loadIncrementUnit: 'lb',
};
const KG: ProgressionExercise = { ...LIFT, loadIncrement: 2.5, loadIncrementUnit: 'kg' };
const DUMBBELLS: ProgressionExercise = { ...LIFT, weightEntry: 'per_hand', movement: 'isolation' };
const ASSISTED: ProgressionExercise = { ...LIFT, loadType: 'assisted', loadIncrement: 10 };
const PULL_UP: ProgressionExercise = { ...LIFT, loadType: 'bodyweight' };
const PUSH_UP: ProgressionExercise = { ...PULL_UP, loadIncrement: null, loadIncrementUnit: null };

/** [weight, reps, RIR], and optionally a unit and a type. */
type Row = [number | null, number | null, Rir | null, WeightUnit?, SetType?];

let ids = 0;
beforeEach(() => {
  ids = 0;
});

const setOf = (
  [weight, reps, rir, unit = 'lb', setType = 'working']: Row,
  targets: Targets,
): ProgressionSet => ({
  id: `s${(ids += 1)}`,
  weight,
  weightUnit: weight === null ? null : unit,
  reps,
  rir,
  setType,
  completedAt: '2026-12-01T10:00:00.000Z',
  targets,
});

function session(rows: Row[], daysAgo = 3, targets: Targets = COMPOUND): ProgressionSession {
  const localDate = addDays(TODAY, -daysAgo);
  return {
    workoutId: `w${daysAgo}`,
    localDate,
    workoutStartedAt: `${localDate}T10:00:00.000Z`,
    sets: rows.map((row) => setOf(row, targets)),
  };
}

const next = (
  exercise: ProgressionExercise,
  sessions: ProgressionSession[],
  targets: Targets = COMPOUND,
) => suggestNext({ today: TODAY, exercise, targets, sessions });

/** The same sets in the last two sessions. */
const twice = (rows: Row[], targets: Targets = COMPOUND) => [
  session(rows, 3, targets),
  session(rows, 7, targets),
];
const reps = (s: ReturnType<typeof next>) => s.sets.map((x) => x.reps);

const kg = (rows: [number, number, Rir][]): Row[] => rows.map(([w, r, rir]) => [w, r, rir, 'kg']);

describe('the cases from the brief', () => {
  it.each<[string, ProgressionExercise, Targets, () => ProgressionSession[], object, string]>([
    [
      'goes up when all sets reach the top',
      LIFT,
      COMPOUND,
      () => [
        session([
          [100, 12, 2],
          [100, 12, 1],
        ]),
      ],
      { action: 'add weight', weight: 105, unit: 'lb', orMore: true, reason: 'top of the range' },
      '105 × 6+ | Up 5 lb | 12 and 12 at 100 lb, 2 and 1 left.',
    ],
    [
      'adds a rep, but not past the top',
      LIFT,
      COMPOUND,
      () => [
        session([
          [100, 12, 2],
          [100, 10, 1],
        ]),
      ],
      { action: 'add reps', weight: 100, orMore: false, reason: 'room for reps' },
      '100 × 12, 11 | One more rep | 12 and 10 at 100 lb, 2 and 1 left.',
    ],
    [
      'repeats reps that were too hard',
      LIFT,
      COMPOUND,
      () => [
        session([
          [100, 8, 0],
          [100, 7, 0],
        ]),
      ],
      {
        action: 'hold',
        weight: 100,
        sets: [
          { reps: 8, rir: 2 },
          { reps: 7, rir: 2 },
        ],
      },
      '100 × 8, 7 | Same weight | 8 and 7 at 100 lb, 0 left.',
    ],
    [
      'holds after one miss',
      LIFT,
      COMPOUND,
      () => [
        session([
          [100, 5, 0],
          [100, 5, 0],
        ]),
      ],
      { action: 'hold', weight: 100 },
      '100 × 5, 5 | Same weight | 5 and 5 at 100 lb, 0 left.',
    ],
    [
      'goes down after two misses',
      LIFT,
      COMPOUND,
      () =>
        twice([
          [100, 5, 0],
          [100, 5, 0],
        ]),
      { action: 'reduce', weight: 95, unit: 'lb', orMore: true, reason: 'missed in a row' },
      '95 × 6+ | Down 5 lb | 5 and 5, then 5 and 5 at 100 lb.',
    ],
    [
      // 5% of 225 is 11.25, which is nearest to two steps of 5.
      'goes down by about 5% in whole steps',
      LIFT,
      COMPOUND,
      () =>
        twice([
          [225, 5, 0],
          [225, 4, 0],
        ]),
      { action: 'reduce', weight: 215 },
      '215 × 6+ | Down 10 lb | 5 and 4, then 5 and 4 at 225 lb.',
    ],
    [
      // 5 reps with 4 left is 7 reps with 2 left, inside the range.
      'does not count easy sets under the range as a miss',
      LIFT,
      COMPOUND,
      () =>
        twice([
          [100, 5, 4],
          [100, 5, 4],
        ]),
      { action: 'add reps', weight: 100 },
      '100 × 6, 6 | One more rep | 5 and 5 at 100 lb, 4 left.',
    ],
    [
      'goes up in kg',
      KG,
      COMPOUND,
      () => [
        session(
          kg([
            [60, 12, 2],
            [60, 12, 2],
          ]),
        ),
      ],
      { action: 'add weight', weight: 62.5, unit: 'kg' },
      '62.5 × 6+ | Up 2.5 kg | 12 and 12 at 60 kg, 2 left.',
    ],
    [
      'goes down in kg',
      KG,
      COMPOUND,
      () =>
        twice(
          kg([
            [60, 5, 0],
            [60, 5, 0],
          ]),
        ),
      { action: 'reduce', weight: 57.5, unit: 'kg' },
      '57.5 × 6+ | Down 2.5 kg | 5 and 5, then 5 and 5 at 60 kg.',
    ],
    [
      'adds reps past the top before a big jump',
      DUMBBELLS,
      ISOLATION,
      () => [
        session(
          [
            [10, 15, 2],
            [10, 15, 2],
          ],
          3,
          ISOLATION,
        ),
      ],
      { action: 'add reps', weight: 10 },
      '10 × 16, 16 | One more rep | 15 and 15 at 10 lb per hand, 2 left.',
    ],
    [
      'makes a big jump 5 reps past the top',
      DUMBBELLS,
      ISOLATION,
      () => [
        session(
          [
            [10, 20, 2],
            [10, 20, 2],
          ],
          3,
          ISOLATION,
        ),
      ],
      { action: 'add weight', weight: 15 },
      '15 × 10+ | Up 5 lb | 20 and 20 at 10 lb per hand, 2 left.',
    ],
    [
      'takes help away on an assisted lift',
      ASSISTED,
      COMPOUND,
      () => [
        session([
          [40, 12, 2],
          [40, 12, 2],
        ]),
      ],
      { action: 'add weight', weight: 30 },
      '30 help × 6+ | 10 lb less help | 12 and 12 with 40 lb of help, 2 left.',
    ],
  ])('%s', (_, exercise, targets, sessions, expected, text) => {
    const s = next(exercise, sessions(), targets);
    expect(s).toMatchObject(expected);
    expect(`${s.display.target} | ${s.display.note} | ${s.display.why}`).toBe(text);
  });
});

describe('history', () => {
  it('starts with only the range', () => {
    expect(next(LIFT, [])).toEqual({
      action: 'start',
      weight: null,
      unit: null,
      sets: [
        { reps: 6, rir: 2 },
        { reps: 6, rir: 2 },
      ],
      topSets: 0,
      orMore: true,
      display: { target: '6–12', note: null, why: 'No sessions yet.' },
      reason: 'no history',
      setIds: [],
      rirLogged: false,
    });
  });

  it('eases back after 29 days, not 28', () => {
    const rows: Row[] = [
      [100, 12, 2],
      [100, 12, 2],
    ];
    expect(next(LIFT, [session(rows, 28)])).toMatchObject({ action: 'add weight', weight: 105 });
    expect(next(LIFT, [session(rows, 29)])).toMatchObject({
      action: 'ease back',
      weight: 100,
      orMore: true,
      display: {
        target: '100 × 6+',
        note: 'Been a while',
        why: 'Last done 29 days ago at 100 lb.',
      },
    });
  });

  it('eases back rather than reducing after a long gap', () => {
    const miss: Row[] = [
      [100, 5, 0],
      [100, 5, 0],
    ];
    expect(next(LIFT, [session(miss, 30), session(miss, 33)])).toMatchObject({
      action: 'ease back',
      weight: 100,
    });
  });

  it('takes sessions in any order', () => {
    const old = session(
      [
        [90, 12, 2],
        [90, 12, 2],
      ],
      10,
    );
    const last = session(
      [
        [100, 9, 2],
        [100, 8, 2],
      ],
      3,
    );
    const older = session(
      [
        [80, 12, 2],
        [80, 12, 2],
      ],
      17,
    );
    for (const order of [
      [old, last, older],
      [last, old, older],
      [older, old, last],
    ]) {
      expect(next(LIFT, order).display.target).toBe('100 × 10, 9');
    }
  });

  it('skips sessions done for another range', () => {
    const heavy: Targets = { sets: 2, repMin: 3, repMax: 5, rir: 2 };
    const other = session(
      [
        [140, 5, 2],
        [140, 5, 2],
      ],
      3,
      heavy,
    );
    expect(next(LIFT, [other])).toMatchObject({
      action: 'start',
      weight: null,
      display: { note: null, why: 'No recent sessions at 6 to 12 reps.' },
    });
    // Two misses at 6 to 12 are still in a row with the heavy day between them.
    const miss: Row[] = [
      [100, 5, 0],
      [100, 5, 0],
    ];
    expect(next(LIFT, [other, session(miss, 5), session(miss, 9)])).toMatchObject({ weight: 95 });
    // The lift itself hasn't "been a while".
    expect(next(LIFT, [other, session(miss, 40)]).display).toEqual({
      target: '100 × 6+',
      note: 'Same weight',
      why: 'Last done 40 days ago at 100 lb for 6 to 12 reps.',
    });
  });

  it('forgets a miss after a good session', () => {
    const miss: Row[] = [
      [100, 5, 0],
      [100, 5, 0],
    ];
    const good = session(
      [
        [100, 7, 2],
        [100, 6, 2],
      ],
      3,
    );
    expect(next(LIFT, [good, session(miss, 7), session(miss, 10)])).toMatchObject({
      action: 'add reps',
      weight: 100,
    });
    expect(next(LIFT, [session(miss, 3), { ...good, ...session([[100, 7, 2]], 7) }])).toMatchObject(
      {
        action: 'hold',
      },
    );
  });

  it('counts misses only at the same weight', () => {
    const sessions = [
      session(
        [
          [95, 5, 0],
          [95, 5, 0],
        ],
        3,
      ),
      session(
        [
          [100, 5, 0],
          [100, 5, 0],
        ],
        7,
      ),
    ];
    expect(next(LIFT, sessions)).toMatchObject({ action: 'hold', weight: 95 });
  });

  it('misses only if more than half the judged sets do', () => {
    expect(
      next(
        LIFT,
        twice([
          [100, 6, 0],
          [100, 5, 0],
        ]),
      ),
    ).toMatchObject({ action: 'hold' });
    const three = { ...COMPOUND, sets: 3 };
    const rows: Row[] = [
      [100, 6, 0],
      [100, 5, 0],
      [100, 4, 0],
    ];
    expect(next(LIFT, twice(rows, three), three)).toMatchObject({ action: 'reduce', weight: 95 });
  });
});

describe('targets', () => {
  it('falls back to the presets', () => {
    expect(resolveTargets(NONE, 'compound', 4)).toEqual(COMPOUND);
    expect(resolveTargets(NONE, 'isolation', null)).toEqual(ISOLATION);
    const s = next(
      LIFT,
      [
        session(
          [
            [100, 12, 2],
            [100, 12, 2],
          ],
          3,
          NONE,
        ),
      ],
      NONE,
    );
    expect(s).toMatchObject({ weight: 105, display: { target: '105 × 6+' } });
  });

  it("takes last session's number of sets if only that is missing", () => {
    const noSets = { ...COMPOUND, sets: null };
    const s = next(
      LIFT,
      [
        session([
          [100, 9, 2],
          [100, 8, 2],
          [100, 7, 2],
        ]),
      ],
      noSets,
    );
    expect(reps(s)).toEqual([10, 9, 8]);
    expect(reps(next(LIFT, [], noSets))).toEqual([6, 6]);
  });

  it('gives an entry without a range the one saved in the same session', () => {
    const custom: Targets = { sets: 2, repMin: 8, repMax: 10, rir: 2 };
    const s = session([[100, 8, 2]], 3, custom);
    const both = { ...s, sets: [...s.sets, setOf([100, 9, 2], NONE)] };
    expect(next(LIFT, [both], custom).setIds).toHaveLength(2);
  });
});

describe('which sets count', () => {
  it('leaves out warmups, drop sets, undone sets and sets without reps', () => {
    const s = session([
      [45, 12, 5, 'lb', 'warmup'],
      [100, 9, 2],
      [100, 8, 2],
      [70, 12, 0, 'lb', 'drop'],
      [70, 12, 0, 'lb', 'drop'],
      [70, 12, 0, 'lb', 'drop'],
      [100, 0, 0],
      [100, null, 0],
      [null, 12, 2],
    ]);
    const undone = { ...setOf([200, 12, 2], COMPOUND), completedAt: null };
    expect(next(LIFT, [{ ...s, sets: [undone, ...s.sets] }])).toMatchObject({
      setIds: ['s2', 's3'],
      display: { target: '100 × 10, 9' },
    });
  });

  it('ignores a session of only warmups', () => {
    expect(next(LIFT, [session([[45, 12, 5, 'lb', 'warmup']])]).action).toBe('start');
  });

  it('judges a top set and back-off sets by the back-off sets', () => {
    const s = next(LIFT, [
      session([
        [120, 6, 0],
        [100, 12, 2],
        [100, 12, 2],
      ]),
    ]);
    expect(s).toMatchObject({ action: 'add weight', weight: 105, setIds: ['s2', 's3'] });
  });

  it('takes the heavier weight if tied, and on an assisted lift the one with less help', () => {
    expect(
      next(LIFT, [
        session([
          [120, 6, 2],
          [100, 12, 2],
        ]),
      ]),
    ).toMatchObject({ weight: 120 });
    expect(
      next(ASSISTED, [
        session([
          [40, 12, 2],
          [30, 8, 2],
        ]),
      ]),
    ).toMatchObject({ weight: 30 });
  });

  it('judges no more sets than the target', () => {
    const s = next(LIFT, [
      session([
        [100, 12, 2],
        [100, 12, 2],
        [100, 8, 0],
      ]),
    ]);
    expect(s).toMatchObject({ weight: 105, setIds: ['s1', 's2'] });
  });

  it('asks for sets that were missing', () => {
    const top = next(LIFT, [session([[100, 12, 2]])]);
    expect(top).toMatchObject({ action: 'hold', weight: 100, reason: 'sets missing' });
    expect(top.display).toMatchObject({ target: '100 × 12, 12', note: 'One more set' });
    expect(next(LIFT, [session([[100, 10, 2]])]).display.target).toBe('100 × 11, 10');
    const four = { ...COMPOUND, sets: 4 };
    expect(next(LIFT, [session([[100, 10, 2]])], four).display.note).toBe('3 more sets');
  });
});

describe('RIR', () => {
  it('never reads blank as 0', () => {
    const top = next(LIFT, [
      session([
        [100, 12, null],
        [100, 12, null],
      ]),
    ]);
    expect(top).toMatchObject({ action: 'add weight', weight: 105, rirLogged: false });
    expect(top.display.why).toBe('12 and 12 at 100 lb.');
    const middle = next(LIFT, [
      session([
        [100, 8, null],
        [100, 8, 2],
      ]),
    ]);
    expect(middle).toMatchObject({ action: 'add reps', rirLogged: false });
    expect(
      next(
        LIFT,
        twice([
          [100, 5, null],
          [100, 5, null],
        ]),
      ),
    ).toMatchObject({ weight: 95 });
  });

  it('allows 1 below the target at the top, not 2', () => {
    expect(
      next(LIFT, [
        session([
          [100, 12, 1],
          [100, 12, 1],
        ]),
      ]),
    ).toMatchObject({ weight: 105 });
    const hard = next(LIFT, [
      session([
        [100, 12, 1],
        [100, 12, 0],
      ]),
    ]);
    expect(hard).toMatchObject({ action: 'hold', weight: 100, reason: 'at the top but too hard' });
    expect(hard.display.target).toBe('100 × 12, 12');
  });

  it('reads 5 as "5 or more"', () => {
    // 2 reps with exactly 5 left would be 5 with 2 left: a miss. With more left it would not be.
    const s = next(
      LIFT,
      twice([
        [100, 2, 5],
        [100, 2, 5],
      ]),
    );
    expect(s).toMatchObject({ action: 'add reps', weight: 100, rirLogged: true });
    expect(s.display.why).toBe('2 and 2 at 100 lb, 5+ left.');
    // 2 with 4 left is 4 with 2 left.
    expect(
      next(
        LIFT,
        twice([
          [100, 2, 4],
          [100, 2, 4],
        ]),
      ),
    ).toMatchObject({ weight: 95 });
  });
});

describe('weights that can be loaded', () => {
  it('lowers reps when the weight cannot go down', () => {
    const s = next(
      LIFT,
      twice([
        [5, 5, 0],
        [5, 5, 0],
      ]),
    );
    expect(s).toMatchObject({ action: 'reduce', weight: 5, reason: 'missed at the lightest' });
    expect(s.display).toMatchObject({ target: '5 × 4, 4', note: 'One less rep' });
  });

  it('does not lower reps again after a session that already had fewer', () => {
    const [last, before] = [
      session(
        [
          [5, 4, 2],
          [5, 4, 2],
        ],
        3,
      ),
      session(
        [
          [5, 5, 0],
          [5, 5, 0],
        ],
        7,
      ),
    ];
    expect(next(LIFT, [last, before]).display.target).toBe('5 × 5, 5');
    expect(
      next(
        LIFT,
        twice([
          [5, 1, 0],
          [5, 1, 0],
        ]),
      ).display.target,
    ).toBe('5 × 1, 1');
  });

  it('counts exactly 10% as an ordinary jump', () => {
    expect(
      next(LIFT, [
        session([
          [50, 12, 2],
          [50, 12, 2],
        ]),
      ]),
    ).toMatchObject({ weight: 55 });
    expect(
      next(LIFT, [
        session([
          [45, 12, 2],
          [45, 12, 2],
        ]),
      ]).display.target,
    ).toBe('45 × 13, 13');
  });

  it('keeps decimals clean', () => {
    const small = { ...KG, loadIncrement: 0.1 };
    const rows = kg([
      [1.1, 12, 2],
      [1.1, 12, 2],
    ]);
    expect(next(small, [session(rows)])).toMatchObject({ weight: 1.2 });
  });
});

describe('units', () => {
  it('keeps the unit used last, with a step of that unit', () => {
    const s = next(LIFT, [
      session(
        kg([
          [60, 12, 2],
          [60, 12, 2],
        ]),
      ),
      session([[130, 9, 2]], 7),
    ]);
    expect(s).toMatchObject({ weight: 62.5, unit: 'kg' });
  });

  it('compares sessions in different units', () => {
    // 60 kg is 132.28 lb, less than half a step from 132.5 lb.
    const miss = (rows: Row[], daysAgo: number) => session(rows, daysAgo);
    const s = next(LIFT, [
      miss(
        kg([
          [60, 5, 0],
          [60, 5, 0],
        ]),
        3,
      ),
      miss(
        [
          [132.5, 5, 0],
          [132.5, 5, 0],
        ],
        7,
      ),
    ]);
    expect(s).toMatchObject({ action: 'reduce', weight: 57.5, unit: 'kg' });
    expect(s.display.why).toBe('5 and 5 at 132.5 lb, then 5 and 5 at 60 kg.');
    // 140 lb is 63.5 kg: another weight.
    const other = [
      miss(
        kg([
          [60, 5, 0],
          [60, 5, 0],
        ]),
        3,
      ),
      miss(
        [
          [140, 5, 0],
          [140, 5, 0],
        ],
        7,
      ),
    ];
    expect(next(LIFT, other)).toMatchObject({ action: 'hold', weight: 60 });
  });

  it('finds the heavier of two weights in different units', () => {
    expect(
      next(LIFT, [
        session([
          [100, 8, 2],
          [50, 8, 2, 'kg'],
        ]),
      ]),
    ).toMatchObject({
      weight: 50,
      unit: 'kg',
    });
  });
});

describe('bodyweight lifts', () => {
  it('adds weight', () => {
    const s = next(PULL_UP, [
      session([
        [null, 12, 2],
        [null, 12, 2],
      ]),
    ]);
    expect(s).toMatchObject({ action: 'add weight', weight: 5, unit: 'lb' });
    expect(s.display).toEqual({
      target: '+5 × 6+',
      note: 'Up 5 lb',
      why: '12 and 12 at bodyweight, 2 left.',
    });
    // No big-jump rule: the body is most of the load.
    expect(
      next(PULL_UP, [
        session([
          [10, 12, 2],
          [10, 12, 2],
        ]),
      ]),
    ).toMatchObject({ weight: 15 });
  });

  it('keeps adding reps without an increment', () => {
    const s = next(PUSH_UP, [
      session([
        [null, 12, 2],
        [null, 30, 2],
      ]),
    ]);
    expect(s).toMatchObject({ action: 'add reps', weight: null, unit: null });
    expect(s.display.target).toBe('Bodyweight × 13, 31');
  });

  it('never goes below bodyweight', () => {
    const added = next(
      PULL_UP,
      twice([
        [2.5, 5, 0],
        [2.5, 5, 0],
      ]),
    );
    expect(added).toMatchObject({ action: 'reduce', weight: null, unit: null });
    expect(added.display).toMatchObject({ target: 'Bodyweight × 6+', note: 'Down 2.5 lb' });
    // Blank and 0 both mean nothing added.
    const plain = [
      session(
        [
          [null, 5, 0],
          [null, 4, 0],
        ],
        3,
      ),
      session(
        [
          [0, 5, 0],
          [0, 4, 0],
        ],
        7,
      ),
    ];
    expect(next(PULL_UP, plain).display).toMatchObject({
      target: 'Bodyweight × 4, 3',
      note: 'One less rep',
    });
  });
});

describe('assisted lifts', () => {
  it('gives more help after two misses', () => {
    const s = next(
      ASSISTED,
      twice([
        [40, 5, 0],
        [40, 5, 0],
      ]),
    );
    expect(s).toMatchObject({ action: 'reduce', weight: 50 });
    expect(s.display.note).toBe('10 lb more help');
  });

  it('ends unassisted', () => {
    const s = next(ASSISTED, [
      session([
        [10, 12, 2],
        [10, 12, 2],
      ]),
    ]);
    expect(s).toMatchObject({ action: 'add weight', weight: null, unit: null });
    expect(s.display).toMatchObject({ target: 'Unassisted × 6+', note: '10 lb less help' });
    const done = next(ASSISTED, [
      session([
        [null, 12, 2],
        [null, 12, 2],
      ]),
    ]);
    expect(done).toMatchObject({ action: 'add reps', display: { target: 'Unassisted × 13, 13' } });
    expect(
      next(
        ASSISTED,
        twice([
          [null, 3, 0],
          [null, 3, 0],
        ]),
      ),
    ).toMatchObject({ weight: 10 });
  });
});

describe('after dropping back from a jump', () => {
  const DB = (rows: Row[], daysAgo: number) => session(rows, daysAgo, ISOLATION);
  const both = (weight: number, n: number, rir: Rir | null): Row[] => [
    [weight, n, rir],
    [weight, n, rir],
  ];
  /** 20 and 20 at 10 lb, then two misses at 15 lb. */
  const failed = [DB(both(15, 4, 0), 7), DB(both(15, 3, 2), 10), DB(both(10, 20, 2), 14)];

  it('asks for 2 more reps than before it, past the usual 5 extra', () => {
    expect(next(DUMBBELLS, failed, ISOLATION).display.target).toBe('10 × 10+');
    const s = next(DUMBBELLS, [DB(both(10, 20, 2), 3), ...failed], ISOLATION);
    expect(s).toMatchObject({ action: 'add reps', weight: 10, reason: 'dropped back before' });
    expect(s.setIds).toHaveLength(4);
    expect(s.display).toEqual({
      target: '10 × 21, 21',
      note: 'One more rep',
      why: '20 and 20 at 10 lb per hand, 20 and 20 before 15 lb.',
    });
    // Every set must, not only one.
    const one = [
      DB(
        [
          [10, 22, 2],
          [10, 21, 2],
        ],
        3,
      ),
      ...failed,
    ];
    expect(next(DUMBBELLS, one, ISOLATION).display.target).toBe('10 × 22, 22');
    const all = [DB(both(10, 22, 2), 3), ...failed];
    expect(next(DUMBBELLS, all, ISOLATION).display.target).toBe('15 × 10+');
  });

  it('raises the bar after each failed jump', () => {
    const again = [
      DB(both(10, 22, 2), 1),
      DB(both(15, 4, 0), 2),
      DB(both(15, 4, 0), 3),
      DB(both(10, 22, 2), 5),
      ...failed,
    ];
    expect(next(DUMBBELLS, again, ISOLATION).display.target).toBe('10 × 23, 23');
  });

  it('remembers it however long ago it was', () => {
    const since = Array.from({ length: 60 }, (_, i) => DB(both(10, 20, 0), 3 + i));
    const long = failed.map((s, i) => ({
      ...s,
      ...DB(both(i < 2 ? 15 : 10, i < 2 ? 4 : 20, 1), 70 + i),
    }));
    expect(next(DUMBBELLS, [...since, ...long], ISOLATION).reason).toBe('dropped back before');
  });

  it('follows the heavier weight if it was lifted anyway', () => {
    const s = next(
      DUMBBELLS,
      [DB(both(15, 11, 2), 3), DB(both(10, 20, 2), 5), ...failed],
      ISOLATION,
    );
    expect(s).toMatchObject({ weight: 15, reason: 'room for reps' });
    expect(s.display.target).toBe('15 × 12, 12');
  });

  it('applies to assisted lifts', () => {
    const history = [
      session(both(40, 12, 2), 3),
      session(both(30, 4, 0), 7),
      session(both(30, 4, 0), 10),
      session(both(40, 12, 2), 14),
    ];
    const s = next(ASSISTED, history);
    expect(s.display).toEqual({
      target: '40 help × 13, 13',
      note: 'One more rep',
      why: '12 and 12 with 40 lb of help, 12 and 12 before 30 lb.',
    });
    expect(next(ASSISTED, [session(both(40, 14, 2), 1), ...history])).toMatchObject({ weight: 30 });
  });

  it('leaves ordinary jumps and bodyweight lifts alone', () => {
    const history = (low: number) => [
      session(both(low, 12, 2), 3),
      session(both(low + 5, 5, 0), 7),
      session(both(low + 5, 5, 0), 10),
      session(both(low, 12, 2), 14),
    ];
    expect(next(LIFT, history(100))).toMatchObject({ action: 'add weight', weight: 105 });
    expect(next(PULL_UP, history(10))).toMatchObject({ action: 'add weight', weight: 15 });
  });
});

describe('heavier top sets', () => {
  const three = { ...COMPOUND, sets: 3 };
  it('count as target sets done', () => {
    const s = next(
      LIFT,
      [
        session(
          [
            [225, 6, 2],
            [205, 12, 2],
            [205, 12, 2],
          ],
          3,
          three,
        ),
      ],
      three,
    );
    expect(s).toMatchObject({ action: 'add weight', weight: 210, setIds: ['s2', 's3'] });
    expect(s.display).toMatchObject({ target: '210 × 6+', note: 'Up 5 lb' });
    expect(s.sets).toHaveLength(2);
    const less = next(
      LIFT,
      [
        session(
          [
            [225, 6, 2],
            [205, 12, 2],
            [205, 10, 2],
          ],
          3,
          three,
        ),
      ],
      three,
    );
    expect(less.display).toMatchObject({ target: '205 × 12, 11', note: 'One more rep' });
  });

  it('but lighter sets do not', () => {
    const s = next(
      LIFT,
      [
        session(
          [
            [205, 12, 2],
            [205, 12, 2],
            [185, 12, 2],
          ],
          3,
          three,
        ),
      ],
      three,
    );
    expect(s).toMatchObject({ weight: 205, reason: 'sets missing' });
    expect(s.display.target).toBe('205 × 12, 12, 12');
  });

  it('are the ones with less help on an assisted lift', () => {
    const rows: Row[] = [
      [30, 6, 2],
      [40, 12, 2],
      [40, 12, 2],
    ];
    expect(next(ASSISTED, [session(rows, 3, three)], three)).toMatchObject({ weight: 30 });
  });
});

it('uses the unit from Settings only without one in the history', () => {
  const suggest = (sessions: ProgressionSession[], settingsUnit?: WeightUnit) =>
    suggestNext({ today: TODAY, exercise: PULL_UP, targets: COMPOUND, sessions, settingsUnit });
  const plain = session([
    [null, 12, 2],
    [null, 12, 2],
  ]);
  expect(suggest([plain], 'kg')).toMatchObject({ weight: 2.5, unit: 'kg' });
  expect(suggest([plain])).toMatchObject({ weight: 5, unit: 'lb' });
  const inLb = session(
    [
      [5, 8, 2],
      [5, 8, 2],
    ],
    7,
  );
  expect(suggest([plain, inLb], 'kg')).toMatchObject({ weight: 5, unit: 'lb' });
});

it('keeps notes short and says nothing it should not', () => {
  const exercises = [LIFT, KG, DUMBBELLS, ASSISTED, PULL_UP, PUSH_UP];
  const banned =
    /stall|plateau|fail|miss|should|try|great|good|nice|keep|push|RIR|reserve|log|stud|research|science|optimal|!/i;
  let checked = 0;
  for (const exercise of exercises) {
    for (const weight of [null, 5, 10, 100, 225]) {
      for (const count of [1, 2, 3]) {
        for (const n of [1, 5, 8, 12, 20]) {
          for (const rir of [null, 0, 2, 5] as const) {
            for (const daysAgo of [3, 40]) {
              const rows: Row[] = Array.from({ length: count }, () => [weight, n, rir]);
              const s = next(exercise, [session(rows, daysAgo), session(rows, daysAgo + 4)]);
              const { target, note, why } = s.display;
              expect((note ?? '').split(' ').length).toBeLessThanOrEqual(4);
              expect(`${target} ${note} ${why}`).not.toMatch(banned);
              expect(why).toMatch(/^[^.]+(\.\d+[^.]*)*\.$/);
              expect(s.weight === null || s.weight > 0).toBe(true);
              expect((s.weight === null) === (s.unit === null)).toBe(true);
              expect(s.sets).toHaveLength(2);
              expect(s.sets.every((x) => Number.isInteger(x.reps) && x.reps > 0)).toBe(true);
              checked += 1;
            }
          }
        }
      }
    }
  }
  expect(checked).toBe(3600);
});
