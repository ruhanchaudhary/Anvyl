# The training math

How the functions in `src/science/` work, what they leave out, and what is research and what is our choice. The cutoffs are in [constants.ts](../src/science/constants.ts). Anything marked `needs source` is a product choice: never show it to users as science. A developer must still check every source here before an evidence card uses it.

All of it follows the same rules:

- Only completed sets count, also from a workout still in progress.
- With no honest answer, a function returns `null` and a reason, never 0, `NaN` or `Infinity`.
- Stored values are never changed. Results aren't rounded; screens round what they show.
- Dates are local dates (`YYYY-MM-DD`) and never go through a time zone.

## Estimated 1RM (`e1rm.ts`)

**e1RM is an estimate for comparing a lift with itself over time. It can't compare two lifts, or two people.**

**Formula (Epley):** weight × (1 + (reps + RIR) / 30). When reps + RIR is 1, it is the weight itself, because that is already a max.

**Example:** 225 lb × 5 at RIR 2. Reps + RIR = 7, so 225 × 37/30 = **277.5 lb**.

| Set | Working | e1RM |
| --- | --- | --- |
| 185 × 8 at RIR 2 | 185 × 40/30 | 246.67 |
| 100 × 1 at RIR 0 | already a max | 100 |
| 100 × 10 at RIR 2 | 100 × 42/30 | 140 |
| 100 × 10 at RIR 3 | 13 is over 12 | none |

A lift entered per hand gives a result per hand. A session's e1RM is its best valid set of that exercise, also if the exercise was added twice. Every result names the set it came from.

**Left out:**

| Set | Why |
| --- | --- |
| Warmups | Not meant to be hard |
| Drop sets | Done tired from the set before, so they would read low (A7) |
| Blank RIR | Unknown, and never treated as 0 |
| RIR 5 | It means "5 or more", so the real number is unknown |
| Reps + RIR over 12 | The estimate gets too rough |
| No weight, or 0 reps | Nothing to work with |
| Bodyweight and assisted lifts | We don't store body weight, so the real load is unknown |

**Known weaknesses:**

- **12 is looser than the research we read.** Reynolds and others (2006) advise no more than 10 reps for linear formulas like this one, and found 5 reps to failure the most accurate of 5, 10 and 20.
- **It fits some lifts better than others.** Nuzzo and others (2024) put the average at 80% of 1RM at about 9 reps on the bench press. Epley turns that into 104% of the true max. On the leg press they found about 9 reps at 90%, which Epley turns into 117%. (The percentages are our arithmetic.)
- **People differ.** At 80% of 1RM, the same review estimates a standard deviation of 2.5 reps between people.
- **RIR is a guess.** Halperin and others (2022) found that people had, on average, about one more rep left than they predicted, with large differences between studies. One rep changes the result by 1/30 of the weight, about 3%.
- **There is a step between 1 and 2 reps to failure:** 100 × 1 gives 100, and 100 × 2 gives 106.67.
- Later sets are done tired, so they can read low. Taking the best set helps.

| Choice | From |
| --- | --- |
| The Epley formula | Published; we read it in Reynolds and others (2006), who credit Epley (1985). In their test it was among the closest for the leg press from 5 reps |
| Adding RIR to reps | Us, `needs source` |
| 1 rep is the weight itself | Us, from what 1RM means |
| The limit of 12 | Us, `needs source` |
| Leaving out RIR 5 | Us, from how RIR is entered |

## Volume load (`volume.ts`)

**Formula:** the sum of weight × reps over working and drop sets, with any RIR. Weights entered per hand count twice.

**Example:** a pair of 70 lb dumbbells × 10 is 70 × 10 × 2 = **1,400 lb**. With 60 kg × 10 added: 600 kg / 0.45359237 = 1,322.77 lb, so 2,722.77 lb in all.

The caller picks kg or lb. The result also says how many sets were left out, and why.

**Left out:**

| Set | Why |
| --- | --- |
| Warmups | Not training volume, by our definition |
| Assisted lifts | The weight is help, not load |
| Bodyweight lifts with no added weight | We don't store body weight. Only added weight counts (A5) |
| No weight, or 0 reps | Nothing to add up |

If no set counts, the total is `null`: a session of plain pull-ups wasn't "0 lb".

**Known weaknesses:**

- It rewards light sets with many reps, and says nothing about effort.
- Bodyweight and assisted work is missing or far too low.
- Lifts can't be compared: 1,000 lb of leg press isn't 1,000 lb of curls.
- For a one-sided lift, the reps are taken as entered. Whether someone enters one side or both, we can't tell.

| Choice | From |
| --- | --- |
| 1 lb = 0.45359237 kg | Exact, by definition ([NIST](https://www.nist.gov/pml/special-publication-811/nist-guide-si-footnotes), footnote 22) |
| Everything else | Us |

## Weekly effective sets (`hardSets.ts`, `week.ts`)

**Formula:** each working set of at least 1 rep at RIR 4 or less gives 1 to every primary muscle of its exercise (direct) and 0.5 to every secondary one (indirect), whatever its level. The app calls these hard sets.

**Example:** 5 sets of bench press and 3 of triceps pushdown, all at RIR 2. Triceps: 3 direct + 5 × 0.5 indirect = **5.5**. Chest: 5 direct.

All 18 muscles come back, zeros included. Weeks run Monday to Sunday by local date (A3), so December 28, 2026 to January 3, 2027 is one week.

**Left out, and counted by reason:** no reps (0 or not entered, whatever the RIR), blank RIR (unknown), RIR 5 or more (too easy), and drop sets (A7). Warmups are left out without being reported.

**Known weaknesses:**

- A set at RIR 4 counts as much as one at RIR 0.
- People misjudge RIR (see above), so sets near the cutoff can fall on the wrong side.
- Which muscles an exercise trains, and which are primary, is our judgment. Changing a custom exercise's muscles changes its past weeks too.

| Choice | From |
| --- | --- |
| Half a set for indirect work | Research. Pelland and others (2026) compared counting indirect sets as 1, 0.5 and 0. The evidence for 0.5 was strongest. Their "indirect" depends on what each study measured, so it isn't exactly our "secondary" |
| The same half for both secondary levels | Us, `needs source` |
| RIR 4 as the cutoff | Us, `needs source`. Nothing we read tests it |
| Leaving out drop sets | Us, `needs source` |
| Leaving out sets with no reps | Us: no work was finished |
| Weeks from Monday | Us |

## e1RM trend (`e1rm.ts`)

One point per training day, from that day's best e1RM, in one unit.

**Formula:** new average = value + (old average − value) × 0.5^(days since the last point / 14). The first point is its own value. After a gap of 14 days, the average has moved halfway to the new value.

**Example:** 250, 255, 245 and 262 on days 0, 7, 14 and 42.

| Day | Value | Gap | Old average keeps | Average |
| --- | --- | --- | --- | --- |
| 0 | 250 | | | 250 |
| 7 | 255 | 7 | 0.7071 | 255 − 5 × 0.7071 = 251.46 |
| 14 | 245 | 7 | 0.7071 | 245 + 6.46 × 0.7071 = 249.57 |
| 42 | 262 | 28 | 0.25 | 262 − 12.43 × 0.25 = 258.89 |

**Left out:** days with no valid set. They are never filled in, and nothing is predicted. With fewer than 3 days the points still come back, marked "not enough data".

A point uses only its own day and earlier ones, so a new session never changes the past. Adding or correcting an old workout does change the points after it.

**Known weaknesses:**

- It lags behind real change.
- The first day has a lot of weight early on, also if it was unusual.
- It carries every weakness of e1RM. A switch from low to high reps can look like a change in strength.
- It names no progress or plateau. Those are later steps.

| Choice | From |
| --- | --- |
| Weighting by time | Us |
| The half-life of 14 days | Us, `needs source` |
| At least 3 days | Us, `needs source` |

## Next session (`progression.ts`)

Suggests a weight and reps for an exercise's next session, from today's targets and its finished sessions. **All the rules and cutoffs are our choices, `needs source`.** They are never shown as science.

**Which sets count:** done working sets with reps, and for an external lift a weight. No warmups or drop sets. The session's weight is the one used for the most of them; if tied, the heavier (on an assisted lift, the one with less help). Only sets at that weight are judged, up to the target number. A heavier set counts as one of the target sets done, a lighter one doesn't: with a target of 3 sets, 225 × 6, then 205 × 12, 12 → 210 × 6+ for the other two. Sessions saved with another rep range are skipped.

**Missing targets** come from the presets for the exercise's movement. If only the number of sets is missing, it is last session's.

The first rule that fits decides:

| Rule | When | Next | Example (6–12, 2 sets, RIR 2, 5 lb steps) |
| --- | --- | --- | --- |
| 1 | No history | Only the rep range | 6–12 |
| 2 | Over 28 days ago | Same weight, bottom of the range | 100 × 12, 12 → 100 × 6+ |
| 3 | 2 sessions in a row missed at the same weight | About 5% less, in whole increments, at least one | 225 × 5, 4 at RIR 0, twice: 5% is 11.25, nearest to 2 steps → 215 × 6+ |
| 4 | All sets done at the top of the range, none more than 1 below the target RIR | One increment more | 100 × 12 at RIR 2, 12 at RIR 1 → 105 × 6+ |
| 5 | Anything else | Same weight. 1 more rep per set, up to the top; a set more than 1 below the target RIR repeats its reps | 100 × 12 at RIR 2, 10 at RIR 1 → 100 × 12, 11 |

- **A miss:** a set misses if its reps are under the range, and reps + RIR − target RIR are too. 5 reps at RIR 4 count as 7 at RIR 2, so they don't miss 6–12. A session misses if more than half its judged sets do.
- **Blank RIR** is never 0: those sets are judged on reps alone. **RIR 5** means "5 or more", so a set at RIR 5 never misses.
- **Missing sets** are asked for with the reps of the last set done.
- **Big jumps:** if one increment is over 10% of the weight, reps first go to 5 past the top. With 10–15 and 5 lb steps, 10 × 15, 15 → 10 × 16, 16, and 10 × 20, 20 → 15 × 10+. External lifts only: elsewhere the body is part of the load, and we don't know its weight.
- **After dropping back** from a big jump, or on an assisted lift, every set must beat its reps from the last session before that jump by 2 before the next try, past the usual top if needed. 10 × 20, 20, then 15 lb and back: the next try comes after 10 × 22, 22. If that one is dropped too, the bar is 2 higher again. Lifting the heavier weight anyway is followed like any other session. This needs the whole history, so the query has no limit.
- **Assisted lifts** are reversed. 40 of help × 12, 12 → 30 of help. After the last step comes unassisted, and then more reps.
- **Bodyweight lifts** go up in added weight, or without an increment in reps, with no limit. They never go below bodyweight.
- **No lighter weight:** the weight stays and each set asks for one rep less. If the last session already had fewer reps than the one before, that isn't repeated, because it would lead down to 1 rep.
- **Units:** the unit used last stays. With none in the history, such as the first weight added to a pull-up, it is the one from Settings. In different units, weights closer than half an increment are the same: 60 kg and 132.5 lb.

**Known weaknesses:**

- **Big jumps take several tries.** 20 reps at 10 lb don't mean 10 reps at 15 lb. In a made-up year (`progressionYear.test.ts`), a lifter who doesn't improve tried 15 lb at most once. One who does improve tried it 5 to 7 times, each after more reps, and then stayed.
- After a failed jump, reps at the lighter weight can go to 30 and beyond, far past the range.
- **It drifts toward failure.** A set 1 below the target RIR still gets one more rep, so the next one often ends at RIR 0. In the made-up years at 100 lb, about two thirds of the sessions had a set at RIR 0 with a target of 2.
- **It is slow.** The made-up lifter's best single went from 135 to 160 lb (18%), and the suggested weight from 100 to 110 lb.
- It doesn't know about sleep, food, order of exercises or rest, and RIR is a guess (see above).
- The made-up lifter follows a formula. It tests how steady the rules are, not how people train.

| Choice | From |
| --- | --- |
| More reps as well as more weight | Us, in line with one trial. Plotkin and others (2022) compared adding weight with adding reps in 43 trained people over 8 weeks. Most results were similar. Growth of one thigh muscle leaned toward reps (2.8 mm, 90% interval −0.5 to 5.8), and the 1RM leaned toward weight (2.0 kg, −2.4 to 7.8). It trained legs only, with sets meant to go to failure, so it doesn't test our rules, RIR targets or cutoffs |
| 28 days, 2 misses, more than half the sets, 5%, RIR slack of 1, 10%, 5 extra reps, and 2 more reps before another try | Us, `needs source` |
| The RIR slack | Us: the presets save "RIR 1 to 2" as 2 |

## How suggestions turn out (`suggestion.ts`)

Worked out from the saved suggestion and the exercise's done working sets, every time it is asked. Warmups and drop sets are ignored. **Following a suggestion doesn't prove it was good.**

| Result | When |
| --- | --- |
| Followed | The suggested weight on every set done, and at least one set done. Heavier first sets are allowed, as many as last session had |
| Went heavier, went lighter | By the first set at another weight. Less help is heavier, and unassisted is the heaviest |
| Not done | No working set done |

For followed ones only:

- **Reps reached:** every suggested set was done with at least its reps. 12, 10 doesn't reach 12, 11, and neither does a single 12.
- **RIR:** within 1 of the target on all of those sets, further off, or blank if any has none. RIR 5 means "5 or more", so it is only near a target of 5.

First sessions have nothing to follow, so they aren't counted. Results are kept apart by `PROGRESSION_RULES_VERSION`. The 1 is a product choice, `needs source`.

## Ten sets to check by hand

Built-in exercises, in lb. `src/db/trainingMath.test.ts` runs these from the database on.

| Set | e1RM | Volume | Effective sets |
| --- | --- | --- | --- |
| Barbell bench press 135 × 8 at RIR 5, warmup | none: warmup | none: warmup | none |
| Barbell bench press 225 × 5 at RIR 2 | 277.5 | 1,125 | chest 1; front delts, triceps 0.5 |
| Dumbbell bench press 70 per hand × 10 at RIR 1 | 95.67 per hand | 1,400 | chest 1; front delts, triceps 0.5 |
| Barbell back squat 100 kg × 5 at RIR 3 | 279.25 (126.67 kg) | 1,102.31 (500 kg) | quads, glutes 1; adductors, lower back 0.5 |
| Romanian deadlift 185 × 10, blank RIR | none: blank RIR | 1,850 | none: blank RIR |
| Pull-up + 25 × 6 at RIR 1 | none: bodyweight | 150 | lats 1; biceps, upper back 0.5 |
| Assisted pull-up, 40 of help × 8 at RIR 1 | none: assisted | none: assisted | lats 1; biceps, upper back 0.5 |
| Lat pulldown 120 × 10 at RIR 5 | none: RIR 5 or more | 1,200 | none: RIR 5 or more |
| Dumbbell lateral raise 20 per hand × 15 at RIR 1 | none: 16 is over 12 | 600 | side delts 1 |
| Triceps pushdown 50 × 12 at RIR 0, drop set | none: drop set | 600 | none: drop set |

Total volume: 8,027.31 lb from 8 sets, with 1 warmup and 1 assisted set left out.

## Sources

Opened and read on 2026-12-31, as far as stated.

- Pelland JC, Remmert JF, Robinson ZP, Hinson SR, Zourdos MC. "The Resistance Training Dose Response". *Sports Medicine* 56, 481–505 (2026), published online December 2025. [doi.org/10.1007/s40279-025-02344-w](https://doi.org/10.1007/s40279-025-02344-w). **Abstract only:** the full text is behind a paywall.
- Nuzzo JL, Pinto MD, Nosaka K, Steele J. "Maximal Number of Repetitions at Percentages of the One Repetition Maximum". *Sports Medicine* 54(2), from page 303 (2024). [PMC10933212](https://pmc.ncbi.nlm.nih.gov/articles/PMC10933212/). Read: the abstract, the results used here and the discussion.
- Halperin I, Malleron T, Har-Nir I, Androulakis-Korakakis P, Wolf M, Fisher J, Steele J. "Accuracy in Predicting Repetitions to Task Failure in Resistance Exercise". *Sports Medicine* 52, 377–390 (2022). [PubMed 34542869](https://pubmed.ncbi.nlm.nih.gov/34542869/). **Abstract only.** The web page wouldn't open for a script, so it was read through PubMed's own data service.
- Reynolds JM, Gordon TJ, Robergs RA. "Prediction of One Repetition Maximum Strength from Multiple Repetition Maximum Testing and Anthropometry". *Journal of Strength and Conditioning Research* 20(3), 584–592 (2006). [PDF](https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf). Read: the abstract, the comparison of formulas, table 5 and the conclusions.
- Plotkin D, Coleman M, Van Every D, Maldonado J, Oberlin D, Israetel M, Feather J, Alto A, Vigotsky AD, Schoenfeld BJ. "Progressive overload without progressing load? The effects of load or repetition progression on muscular adaptations". *PeerJ* 10, e14142 (2022). [peerj.com/articles/14142](https://peerj.com/articles/14142/). Read: the abstract, training methods, discussion and limitations. PeerJ's page wouldn't open for a script, so it was read as the open-access copy in PubMed Central, [PMC9528903](https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903/), through its data service. One author advises an equipment maker, and two work for a training company.
