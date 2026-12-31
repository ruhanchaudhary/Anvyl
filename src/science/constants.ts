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
