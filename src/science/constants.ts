/**
 * Every cutoff and factor in the training math, with its reason and its source. "needs source" means
 * it is our product choice: never show it to users as science. docs/SCIENCE.md says more.
 * The anvil's and body map's heat has its own numbers, in workoutHeat.ts and hardSets.ts.
 */

/**
 * Epley: each rep to failure after the first adds 1/30 of the weight.
 * Source for the formula: Reynolds, Gordon and Robergs 2006, table 5, which gives it as 0.033 and
 * credits Epley 1985. https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf
 */
export const EPLEY_REPS = 30;

/**
 * The most reps + RIR an estimated 1RM is worked out from. Estimates get worse with more reps.
 * needs source: 12 is a product choice. The paper above advises no more than 10 for linear formulas
 * like this one, so sets of 11 and 12 go past what it supports.
 */
export const E1RM_MAX_REPS_TO_FAILURE = 12;

/** This RIR means "5 or more", so the real number is unknown. It follows from how RIR is entered. */
export const RIR_OPEN_ENDED = 5;

/**
 * A hard (effective) set is a working set at this RIR or less.
 * needs source: a product choice. None of the sources we read tests this cutoff.
 */
export const HARD_SET_MAX_RIR = 4;

/**
 * What one hard set gives each muscle of its exercise. A secondary muscle's level changes nothing.
 * Source for the half: Pelland et al. 2026 (abstract), where counting indirect sets as 0.5 had the
 * strongest evidence of 1, 0.5 and 0. https://doi.org/10.1007/s40279-025-02344-w
 * needs source: which muscles are secondary in an exercise, and ignoring the level, are our judgment.
 */
export const SET_CREDIT = { primary: 1, secondary: 0.5 } as const;

/** Hands in a pair: a weight per hand is lifted twice. It follows from how weight is entered. */
export const HANDS = 2;

/**
 * Exactly, by definition.
 * Source: https://www.nist.gov/pml/special-publication-811/nist-guide-si-footnotes (footnote 22)
 */
export const KG_PER_LB = 0.45359237;

/**
 * After a gap this long, the e1RM trend moves halfway to the new value. Long enough that one good or
 * bad day doesn't swing it, short enough to follow a month of training.
 * needs source: a product choice.
 */
export const TREND_HALF_LIFE_DAYS = 14;

/** Fewer training days than this are not called a trend. needs source: a product choice. */
export const TREND_MIN_DAYS = 3;

// The progression engine (progression.ts). Every number below is a product choice: needs source.

/** After more days than this without a comparable session, the next one eases back. needs source. */
export const EASE_BACK_AFTER_DAYS = 28;

/** This many missed sessions in a row at one weight bring it down. One can be a bad day. needs source. */
export const MISSES_TO_REDUCE = 2;

/** A session misses if more than this share of its judged sets do. needs source. */
export const MISSED_SET_SHARE = 0.5;

/** About how much weight comes off then, in whole increments and at least one. needs source. */
export const REDUCE_SHARE = 0.05;

/**
 * How far below the target RIR a set may end and still count as on target. The presets save
 * "RIR 1 to 2" as 2, so an RIR of 1 must pass. needs source.
 */
export const RIR_SLACK = 1;

/** An increment over this share of the weight is a big jump, such as 10 to 15 lb. needs source. */
export const BIG_JUMP_SHARE = 0.1;

/** Before a big jump, reps go this far past the top of the range. needs source. */
export const BIG_JUMP_EXTRA_REPS = 5;

/**
 * After dropping back from a big jump, or on an assisted lift, every set must beat its reps from
 * before that jump by this many before the next try. needs source.
 */
export const RETRY_EXTRA_REPS = 2;

/**
 * Saved with every suggestion, so results from different rules are never added together. Raise it
 * whenever anything above or in progression.ts changes what is suggested. `rulesVersion.test.ts` fails
 * if that is forgotten.
 */
export const PROGRESSION_RULES_VERSION = 1;

/** How far from the target RIR a set may end and still count as near it, when measuring. A product choice. */
export const RIR_NEAR = 1;
