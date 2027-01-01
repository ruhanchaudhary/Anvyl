# Progress log

Newest entry first. The entry format is in [AGENTS.md](../AGENTS.md#progress-entry-format).

## Step 12: Suggestions in the live workout (2026-12-31, Ruhan)

On `step/12-suggestions`, built on `step/11-progression`, so merge that first. **Not yet run on a phone.**

**Built:**

- **Filled in:** the working set has the suggested weight and reps, and "6+" beside Reps when the reps are a minimum. RIR always starts blank. With no history nothing is filled in.
- **The note** ("Up 5 lb") sits in the Weight label's row. Tapping it swaps last session's line for the target and why. If the numbers were changed, that line has "Use 105 × 6+" to put them back.
- **Later sets** take the next set's reps, or copy the last set after "6+". Another weight ends it for that exercise, except heavier first sets, as many as last session had.
- **Warmup** clears untouched suggested numbers and brings them back. The first working set after a warmup starts with blank RIR.
- **Saved once**, when an exercise is first opened in a workout, words included, so nothing changes it later.
- **Measured** on the development database screen: followed, heavier, lighter or not done, by action and rules version. Worked out from the sets every time.

**Files changed:**

- `src/db/migrations/0009_suggestions.ts`: one new table. Never edit after merge. `src/db/suggestions.ts`: making, reading and measuring. `workouts.ts`, `logging.ts` and `pastWorkout.ts` delete and restore a suggestion with its exercise.
- `src/science/suggestion.ts`: what a saved suggestion asks next, and how it turned out. `progression.ts` also returns `topSets`; its rules are the same. `rulesVersion.test.ts` fails if they change without a new version.
- `src/workout/logging.ts`: filling in, putting back and Warmup. `suggestedSets.test.ts` goes through the live workout's steps on a real database.
- `SuggestionNote.tsx`, `SuggestionWhy.tsx`, `SetLogger.tsx`, `NumberStepper.tsx`, `app/workout.tsx`.
- `Button.tsx` and `NumberStepper.tsx`: with large text, "Enter weight and reps" stays on one line and an empty field is as high as a full one, so "Log set" doesn't move when Warmup empties them.

**How to test:** `npm test`, then `npx expo start --clear`.

1. Log Barbell bench press 100 × 12 at RIR 2, twice, and finish. Start again and add it: 105, 6, "6+" and "Up 5 lb", with RIR blank.
2. Tap a RIR, then **Log set**. That is all it takes.
3. Tap "Up 5 lb", change the weight, then tap **Use 105 × 6+**.
4. Turn **Warmup** on and off.
5. Change the reps, force-close the app and reopen it.
6. Log a different weight: the note goes away and the next set copies yours.
7. Gear > **Create a sample year**, then open a few exercises in a new workout.
8. Finish, then open `/dev/database` for the totals.

**Checks done here:** 732 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. In headless Chrome at 360 × 640 and 390 × 844: everything above, an assisted, a bodyweight and a per-hand lift, the exercise twice, removing with undo, a bad number typed and a reload mid-set, with no console errors. Top sets, kg, a late suggestion and the update with an open workout are covered by unit tests only. "Log set" stayed in the same place in every state, also with 1.5× text (by a temporary change). The note and "Use" are at least 44 px high to the touch.

**Speed** with the sample year, production web build in Chrome. From tapping an exercise to its numbers being filled in: 50 to 87 ms, and 140 to 158 ms with the processor slowed 4×. These are not phone numbers. This happens once per exercise; after that the numbers are there at once.

**Not tested:** a phone, VoiceOver, TalkBack, and the system's large text.

**Dependencies added:** none.

**Known issues:**

- The first time an exercise is opened, its fields are empty for a moment before the numbers appear.
- An exercise that already had a working set when the app was updated gets no suggestion in that workout.
- With the sample year present, suggestions in a real workout come from it, and are measured. Remove it before trusting the totals.
- At 360 × 640 with 1.5× text, the very first set ever, while RIR is explained, has "Log set" 25 px below the screen until you scroll. Before this step it was 35 px.
- With large text, "Added weight · blank if none" is cut off beside the note. Screen readers still read all of it.
- On web, screen readers aren't told whether the note is open. React Native for web drops that state.
- **`needs source`:** within 1 RIR as "near", besides step 11's rules.

## Step 11: Progression engine (2026-12-31, Ruhan)

On `step/11-progression`. No screen uses it yet. No migration.

**Built:** `suggestNext` works out an exercise's next session: an action, a weight or none, reps and RIR per set, a reason code, the sets it used, whether they all had an RIR, and three short texts (target, note, why). [SCIENCE.md](SCIENCE.md#next-session-progressionts) has the rules, examples and weaknesses.

**Files changed:**

- New in `src/science/`: `progression.ts` (the rules) and `progressionText.ts` (the words). The cutoffs are in `constants.ts`.
- `src/db/exerciseSessions.ts`: `getExerciseSessions`, every finished session of an exercise with the targets saved for each set. `rows.ts` now exports how targets are read.
- `progressionYear.test.ts`: a made-up year for lifters who do and don't improve, with ordinary steps and with light dumbbells.

**How to test:** `npm test`. For the made-up years, session by session, run in Git Bash: `SHOW_YEAR=1 npx jest progressionYear`. In Expo Go nothing looks different.

**Changed after Ruhan's review of 12 cases:**

- After dropping back from a big jump, or on an assisted lift, every set must beat its reps from before that jump by 2 before the next try. The made-up dumbbell lifter who doesn't improve now goes up at most once a year, not 24 times.
- After a break the target is "100 × 6+".
- A heavier top set counts as one of the target sets done.
- The screen that uses `suggestNext` should pass `settingsUnit`, for lifts with no unit in their history, and every session.

**Checks done here:** 674 unit tests, type check, lint, Prettier, and production bundles for Android and iOS.

**Not tested:** a phone or a browser, and the engine with real training.

**Dependencies added:** none.

**Known issues:**

- **Big jumps take several tries.** The made-up dumbbell lifter who improves tried 15 lb 5 to 7 times before staying there, and did up to about 32 reps at 10 lb.
- **It drifts toward failure.** A set at RIR 1 with a target of 2 still gets one more rep, so about two thirds of the sessions at 100 lb had a set at RIR 0.
- Without an increment in the unit used, the step is 2.5 kg or 5 lb (`weightStep`), which may not exist on every machine.
- **`needs source`:** all the rules and their cutoffs: 28 days, 2 misses, more than half the sets, 5%, RIR slack of 1, 10%, 5 extra reps, and 2 more reps before another try.
- PeerJ's page blocks scripts, so the one source was read as the copy in PubMed Central. A developer should open it.

## Step 10: Training math (2026-12-31, Ruhan)

On `step/10-training-math`, built on `step/8-history`, so merge that first. No new screens, dependencies or migration. Step 9 (routines) was done as splits in step 7.

**Built:** pure functions for the numbers the coach and Progress will show. [SCIENCE.md](SCIENCE.md) has each formula, an example, what is left out, its weaknesses and its sources.

- **Estimated 1RM** for a set, a session and any sets of one exercise, with the set it came from.
- **e1RM trend:** one point per training day, raw and smoothed.
- **Volume load** in kg or lb, with how many sets were left out and why.
- **Weekly effective sets** for all 18 muscles, direct and indirect, with the sets not counted by reason. A set with 0 or no reps never counts, here or in volume.
- With no honest answer they return `null` and a reason, never a made-up 0.
- Decided by Ruhan: weeks are Monday to Sunday (A3), bodyweight lifts count only added weight (A5), and drop sets count toward volume but not effective sets or e1RM (A7).

**Files changed:**

- New in `src/science/`: `constants.ts` (every cutoff, with its reason and source), `e1rm.ts`, `volume.ts`, `weight.ts`.
- `hardSets.ts`: `countHardSets` from step 8 now also returns every muscle's direct and indirect sets, and the sets at RIR 5+ and with no reps. A past workout's "Not counted" line names sets with no reps too (`src/history/detail.ts`). `hardSetsInWeek` uses it for a week.
- `week.ts`: `weekEnd`, now used by the history list too. `getSetsBetween` returns `weightEntry` (per hand or total).
- `src/db/trainingMath.test.ts`: ten realistic sets from the database through the math. `speed.test.ts`: the time limit.
- `PROJECT.md`: definitions, roadmap, and A3, A5 and A7 taken off the open list.

**How to test:** `npm test`. Check the ten sets in [SCIENCE.md](SCIENCE.md#ten-sets-to-check-by-hand) by hand. In Expo Go nothing looks different: open Profile, a past workout and its muscles to see that they still work.

**Checks done here:** 610 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. The new tests also pass with the computer set to New York, London and Auckland time. A year of 200 workouts and 4,000 sets takes about 15 to 35 ms here, in Jest on a computer, not on a phone.

**Not tested:** a phone or a browser.

**Dependencies added:** none.

**Known issues:**

- **`needs source`:** RIR 4 as the cutoff, the limit of 12 reps + RIR, adding RIR to reps in Epley, the 14-day half-life, 3 days for a trend, the same half for both secondary levels, and leaving out drop sets.
- The source on 1RM formulas advises no more than 10 reps, so the limit of 12 is looser than what we read.
- Two sources were read as abstracts only: Pelland (paywall) and Halperin (PubMed's page blocks scripts, so it was read through PubMed's data service). A developer should open both.
- `getSetsForExercise` doesn't return load type or per hand, so use `getSetsBetween` for these functions.
- A workout's page doesn't mention sets at RIR 5+ among those not counted, as before.

## Step 8, stage 2: One workout, and the year (2026-12-31, Ruhan)

On `step/8-history`, after stage 1. **Not yet run on a phone.**

**Built:**

- **Opening:** tap a row and its anvil flies up into the header while the details rise. Going back reverses it, and the list keeps its place.
- **The page:** heat level, title, date, times, working sets and duration; the body map in heat colors beside each muscle's hard sets; exercises with their sets; notes. Tapping a muscle outlines the exercises that trained it. One line says which sets with blank RIR and drop sets weren't counted.
- **Editing:** tap a set to change or delete it, or add one that was missed. "..." has title and notes, date and times, and delete. Deletes can be undone for 8 seconds. The last set of an exercise takes the exercise with it, and the last set of a workout offers to delete the workout.
- **After any change,** the heat, week totals, calendar, last session's numbers and suggested split day follow, because all of them are worked out from the saved sets.
- **The whole year:** "Year" in the calendar shows twelve small months on one screen, with how many days were trained in each. Tap a month to open it.

**Files changed:**

- `src/science/hardSets.ts` (step 10 reuses it) and `workoutTimes.ts`: the math.
- `src/db/pastWorkout.ts`: reading, correcting, deleting and restoring. No migration.
- `src/history/detail.ts`, `year.ts`, `open.ts`: what the page and year show, and what the list and page share.
- `app/record/[id].tsx`, and new in `src/components/`: `PastWorkoutPage`, `MusclesWorked`, `PastExerciseCard`, `Sheet`, `SetSheet`, `WorkoutSheets`, `DayPicker`, `YearView`.
- `SetLogger` is shared with logging, where "Move up" and "Move down" work as before. `src/visuals/body/bake.ts` keeps its last pictures, so the map isn't drawn again on every open.

**How to test:** `npm test`, then `npx expo start --clear`. Gear > **Create a sample year** first.

1. Profile: tap a workout, then the back arrow. Try it again after scrolling down.
2. In a workout, tap a muscle, then look at the exercises.
3. Tap a set, change the reps, **Save**. Tap it again, **Delete set**, **Undo**.
4. "..." > **Change date and times**: pick another day, save and go back. The row and calendar have moved.
5. "..." > **Delete workout**, then **Undo** in the list.
6. **Year** in the calendar, then a month.

**Checks done here:** 548 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. In headless Chrome at 360 × 640 and 390 × 844, with no console errors: everything above, deleting a workout down to its last set, warmups only, a workout moved to another year, and a missing workout. Reduce motion and Lite mode at 390, and 1.5× text at 360 by a temporary change.

**Speed** with the sample year, production web build in Chrome at 390 × 844. These are not phone numbers:

| | Full speed | Processor slowed 4× |
| --- | --- | --- |
| Tap on Profile until the list shows | 372 to 407 ms | 746 to 1009 ms |
| Scrolling 60 points a frame, median and slowest | 16.6 and 25 ms | 33 and 198 ms |
| Tap on a workout until all is in place | 330 to 365 ms | 600 to 963 ms |
| The same, first time after starting | 642 ms | 944 ms |
| Back to the list | 283 to 305 ms | 371 to 656 ms |
| Opening the year | 157 to 162 ms | about 250 ms |

The first open includes about 300 ms in which the web router loads the page's code, which phones already have. The first body map takes another 0.4 s after the page is in place.

**Not tested:** everything on a phone, above all how smooth the flight is, the keyboard over the sheets, Android's back button, VoiceOver, TalkBack and the system's large text. The loading shapes were never seen, because loading was always faster than 200 ms. A real change of time zone was only tested in the unit tests.

**Dependencies added:** none.

**Known issues:**

- At 4× slowdown, opening a workout takes longer than 0.4 s, and fast scrolling drops frames.
- On a phone, a tap on the list during the 0.24 s flight back may be lost.
- iOS's swipe from the edge doesn't go back from this page; use the arrow.
- Times change in steps of 5 minutes or an hour, so an exact odd minute can't be entered.
- A muscle is white-hot from 4 hard sets in one workout. Ruhan chose it (2026-12-31) so the map never rewards piling sets onto one muscle. It is a product choice, not science.
- Reverse curls count half for biceps, because the exercise list has forearms as their target. So 2 of them and 2 preacher curls give biceps 3, not 4.

## Step 8, stage 1: The record (2026-12-31, Ruhan)

On `step/8-history`, built on `step/7-splits-and-rest`, so merge that first. Stage 2 (one workout, and editing it) follows here. **Not yet run on a phone.**

**Built:** Profile > Sessions lists every finished workout.

- **Rows by week,** with workouts, working sets and total time. Each row has a still SVG anvil in the color of the heat it ended on, the level in words, title, day, duration, working sets, and three exercises, then "+4 more". Warmups never count, and drop sets are separate (A7).
- **Calendar:** a week, or a month from its handle. It stays pinned while the name and photo scroll away. A tapped day goes to its workout and outlines it. Dragging the list moves the calendar; turning the calendar leaves the list alone.
- **Paging:** the list loads 24 workouts at a time, with their sets in one query. A week that may have more to load waits, so a heading's totals never change.
- **No workouts:** an empty week, one line and a button to Today.
- **Settings > Development only:** create and remove a sample year of about 250 workouts. Their IDs can't match a real workout's.

Rows can't be tapped yet. That is stage 2.

**Files changed:**

- `src/science/week.ts`, `setCounts.ts`, and `finalHeat` in `workoutHeat.ts`: the math.
- `src/db/record.ts`: the queries. `sampleYear.ts`: the sample. `history.ts`: `listFinishedWorkouts` now sorts by local date first, so a flight west can't split a week. No migration.
- `src/history/`: what rows and days say, exact row heights (so the list can go straight to any workout), and loading.
- New in `src/components/`: `RecordList`, `RecordRow`, `TrainingCalendar`, `Pager`, `HeatAnvil`, `heatLook`, `useLate`, `SampleYearTools`.
- `Screen.tsx` shares its header, `SegmentedControl.tsx` has full-height targets, and the profile photo circle is 48 points, not 64, for room on small phones.

**How to test:** `npm install`, `npm test`, then `npx expo start --clear`.

1. Profile, with no workouts: the empty week and **Go to Today**.
2. Gear > **Create a sample year**, then back. Fling the list; the calendar follows.
3. Swipe the calendar, then tap a trained day. Pull the handle down, go back some months and tap a day there.
4. Go to Feed and back: the list is where you left it.
5. Gear > **Remove the sample year**: only your own workouts are left.

**Checks done here:** 493 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web (web again after the last changes). In headless Chrome at 360 × 640 and 390 × 844: all of the above except removing the sample (unit tests only), and no console errors. Opening the month with reduce motion, and 1.5× text by a temporary change to the text sizes.

**Speed** with the sample year, production web build in Chrome at 390 × 844. These are not phone numbers:

| | Full speed | Processor slowed 4× |
| --- | --- | --- |
| Tap on Profile until the list shows | 368 to 393 ms | 571 to 618 ms |
| of which after the page itself shows | 47 to 69 ms | 218 to 261 ms |
| Scrolling 60 points a frame, median and slowest | 16.6 and 21 ms | 21 and 111 ms |

The first 320 ms is the same for Feed at full speed: it is the web router opening a tab for the first time.

**Not tested:** everything on a phone, above all swiping and pulling the calendar inside the scrolling list, how smoothly it pins, the month opening, VoiceOver, TalkBack and the system's large text. Midnight passing while the app is open wasn't tried either.

**Dependencies added:** none.

**Known issues:**

- At 4× slowdown, a fast fling drops some frames.
- The colors and glow of each heat level in the list are product choices, like the levels.
- Long titles are cut to one line.

## Step 7, stage 4: Last session and rest timer (2026-12-25, Ruhan)

On the same branch, `step/7-splits-and-rest`. **Not yet run on a phone.** This is the last stage of step 7.

**Built:**

- **Last session:** under the exercise name, the date and each set from the latest finished workout with a completed working set of it, as entered, with RIR. No warmups; drop sets are labelled. The set matching the one you are on is outlined with an arrow. It is one line that scrolls sideways, so many sets never push "Log set" down. With no history: "First time logging this".
- **Rest timer:** logging a working or drop set starts it, in place of any running rest. Warmups, edits and undo don't. Deleting the set that started it stops it, and undoing that doesn't start it again.
- 3:00 after compound exercises and 1:30 after isolation. Both can be changed in Settings, from 0:15 to 15:00.
- Time left, −15 s, +15 s and Skip sit under "Log set". It also shows in the "Workout in progress" bar.
- **The end time is in the database,** and the time left is always worked out from it.
- **When rest ends:** with the app open, three even knocks and "Rest done". Otherwise a local notification. If rest ended while you were away, reopening the app doesn't buzz.
- **Permission** is explained first, once, after the first rest starts. After "Not now" the timer still works in the app and it never asks again. The switch is in Settings.
- **Development tools > Rest for 10 seconds.**

**Files changed:**

- `src/db/migrations/0008_rest_timer.ts`: the `rest_timer` table and three settings. Never edit after merge.
- `src/db/rest.ts`, `src/db/lastSession.ts`: the queries. `src/workout/restRules.ts`, `lastSets.ts`: the rules, as pure functions.
- `src/workout/rest.ts` (shared state), `restAlert.ts` (notifications; `restAlert.web.ts` does nothing), `src/components/RestKeeper.tsx` (says when rest is over, on any screen).
- New: `RestBar`, `LastSets`, `TimeStepper`. Changed: `SetLogger`, `WorkoutBar`, `WorkoutDevTools`, `haptics.ts`, `app/settings.tsx`, `app/workout.tsx`, `app/_layout.tsx`, `useWorkout.ts`.
- `src/workout/stage.ts`, `tokens.ts`: room for the two new rows. The smallest anvil is now 80 points, not 112.

**How to test:** `npm install`, `npm test`, then `npx expo start --clear`.

1. Add an exercise you never did: "First time logging this". Log a warmup: no rest. Log a set: rest starts, and the app explains alerts. Allow them.
2. Try −15 s, +15 s and Skip. Log another set while resting. Close the workout: the bar shows the rest.
3. Development tools > **Rest for 10 seconds**, and stay in the app: three knocks and "Rest done", no notification.
4. The same, then lock the phone: one notification, and no second buzz on opening the app.
5. Start a rest, force-close Expo Go and open it again: the time is right.
6. Finish, start again with the same exercise: last session's sets show, and the mark moves as you log.

**Checks done here:** 450 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. In headless Chrome at 360 × 640 and 390 × 844: starting, changing, stopping and restoring a rest (drop sets and compound exercises only in unit tests), "Rest done", Clear, the bar, Settings and last session's sets. Once the first set is logged, "Log set" stays in place when a rest starts, ends or is skipped. During a countdown only the time itself redraws. No console errors.

**Not tested:** notifications, haptics, the permission question, locking and force-closing need a phone. So do VoiceOver, TalkBack and large text.

**Dependencies added:** `expo-notifications` (with `npx expo install`). It plans a notification for when rest ends while the app is in the background, which nothing in the current stack can do. Local notifications run in Expo Go; remote push doesn't on Android, and we don't use it. It may print a warning about that in development.

**Known issues:**

- The rest lengths are product defaults, `needs source`. The app doesn't show them as science.
- The anvil is smaller while logging, to make room: about 184 points instead of 240 on an 860-point-high phone.
- The first time ever, "Log set" moves about 20 points when the RIR explanation closes after the first set. After that it stays put.
- On very short screens the "Next exercise" button, and with tall safe areas the rest row, may need a scroll.
- Android may deliver the notification some minutes late when the phone is asleep, because we don't ask for the exact-alarm permission. Decide that for the store build. "Force stop" in Android's settings cancels it.
- Browsers get no notification.
- A database opened on this branch can't be opened by older branches (migration 8).

## Step 7, stage 3: Heat per exercise (2026-12-25, Ruhan)

On the same branch, `step/7-splits-and-rest`. **Not yet run on a phone.**

**Built:**

- **A set's heat depends on its place within its exercise:** 1st 100%, 2nd 90%, 3rd 65%, 4th 20%, 5th and later 0%. A new exercise starts at 100%. Coming back to one continues its count, also if it was added twice.
- Completed working and drop sets count, in the order they were done. Warmups take no place and keep their small heat. Edits, deletes and undo recalculate. Changing the listed order of sets changes nothing.
- **The flare shrinks the same way,** and the haptic with it. From the 5th set there is a light tap and nothing to see. The app says nothing about it.
- All other heat values are unchanged. They and the new ones are **product choices, not science.**
- The demo workouts have exercises. Easy ends Warm, Normal ends Blazing and Hard ends White-hot. Hard's mix of RIR 0 and 1 changed, so that each burst still plays.

**Heat over time**, all sets at RIR 1, spread evenly over 60 minutes:

| Minutes | 8 exercises × 2 | 5 × 3 | 3 × 5 |
| --- | --- | --- | --- |
| 10 | 0.16 Warm | 0.16 Warm | 0.16 Warm |
| 20 | 0.39 Hot | 0.36 Hot | 0.24 Warm |
| 30 | 0.61 Blazing | 0.50 Hot | 0.40 Hot |
| 40 | 0.77 Blazing | 0.71 Blazing | 0.49 Hot |
| 50 | 0.99 White-hot | 0.84 Blazing | 0.64 Blazing |
| 60 | 1.00 White-hot | 1.00 White-hot | 0.73 Blazing |

**Files changed:** `src/science/workoutHeat.ts` (the rules), `src/db/live.ts` (each set's exercise), `src/workout/demo.ts`, `useDemo.ts`, `logging.ts` (`heatSets`), `useWorkout.ts` and `app/workout.tsx`.

**How to test:** `npm test`, then `npx expo start --clear`.

- In a workout, log five hard sets of one exercise. The flare shrinks, and the fifth gives only a light tap. Then log one set of a new exercise: a full flare.
- Go back to the first exercise and log again: still only a light tap.
- Delete the first set: the heat drops. Undo: it comes back.
- Development tools > **Play demo workout** for Easy, Normal and Hard.

**Checks done here:** 427 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. The tests cover each place, switching between exercises, an exercise added twice, reordering, deleting, warmups, drop sets, bursts and all three demos. In headless Chrome at 360 × 640 and 390 × 844: six hard sets of one exercise stay at Warm, two of a new one reach Hot, "Log set" doesn't move between them, and no console errors.

**Still to test on a phone:** how the smaller flares and haptics feel.

**Dependencies added:** none.

**Known issues:** 11 hard sets over 9 exercises now reach White-hot at about 54 minutes instead of 48, because second sets add 90%. A workout open during the update may show a little less heat.

## Step 7.1: Make your own split, fast (2026-12-25, Ruhan)

On the same branch, `step/7-splits-and-rest`. Also holds the two changes asked for when stage 2 was approved. **Not yet run on a phone.**

**Taps** for Upper, Lower, Upper, Lower, Upper, Lower, Rest with 7 exercises per training day, counted from the screen the anvil opens:

| | Before | Now |
| --- | --- | --- |
| Save the pattern | part of the total | 3 |
| Fill both lists | part of the total | 20 |
| Total | 81, plus typing 8 names | 23, no typing |

**Built:**

- **Changes from the stage 2 review:** workouts always start empty, and only that day's exercises are highlighted and first in "Add exercise".
- **One screen to make or edit a split:** quick patterns, chips to add days, and buttons to move and remove them. It names itself. "Save split" works with no exercises. Changing the pattern asks first if picked exercises would be lost.
- **Days of the same type share one list.** "Make this day different" gives one its own copy. Rest days have no list and are skipped.
- **Picking exercises:** a list to tick, grouped by muscle, opening on the day's muscles with "Show all". Picks stay in a row above it. "Use suggestions", "Copy from another day" and "Name and order". Every tap saves itself. Suggestions and copies add to what is picked and take nothing out.
- **After a workout** on a split day, new exercises are offered, ticked: "Save these to Upper?" with Save and Not now. Nothing is removed for being skipped.

**Files changed:**

- `src/db/migrations/0007_shared_days.ts`: day types, shared lists, rest days, `splits.auto_name` and `workouts.split_day_id`. Never edit after merge. Identical lists of the same type in one split are joined; ones that differ stay apart. A day someone had named "Rest" stays a custom day.
- `src/db/splits.ts`: rewritten for the above. `src/splits/pattern.ts`: names, quick patterns, day muscles and what is new to a day. `plan.ts`, `presets.ts`, `src/library/search.ts` (groups).
- `app/split/edit.tsx` replaces `new` and `[id]`; `app/split/day/[id].tsx` is now the list to tick. New: `SplitDayRow`, `PickedStrip`, `TickBox`, `SaveToDay`. Changed: `ExerciseList`, `SplitStart`, `WorkoutSummary`, `app/workout.tsx`, `useWorkout.ts`.
- `src/db/testing/raw.ts`: fills old databases in upgrade tests.

**How to test:**

```sh
git switch step/7-splits-and-rest
npm install
npm test
npx expo start --clear
```

- Your splits from stage 2 are still there, with their exercises.
- Press the anvil > **Change split** > **Make your own** (or straight to **Make your own** without a split) > **U L U L U L Rest** > **Save split**.
- **Edit split** > **Day 1 · Upper**: tick exercises, search, tap **Show all**, then **Done**. Days 3 and 5 have them too.
- **Day 3** > **Make this day different**: it becomes Upper B. Change it; Day 1 stays the same.
- Leave Lower empty and start it. Do two exercises and finish: untick one, then **Save**. Start Lower again: the saved one is highlighted.

**Checks done here:** 417 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. The tests cover shared days, making one different, copying a list with it, rest and empty days, new patterns, saving from a workout, and upgrading a version 6 database with matching and differing lists, deleted days, and finished and open workouts. In headless Chrome at 360 × 640 and 390 × 844: the flows above, creating an exercise while picking, reset, delete, no console errors, every button on the builder and the list at least 44 points, and names and states for screen readers. "Log set" ends at 570 to 580 of 640.

**Still to test on a phone:** the update on a phone's own database, how quick ticking feels, the keyboard over the list and the name field, Android's back button, VoiceOver and TalkBack, and the system's large text.

**Dependencies added:** none.

**Known issues:**

- **`needs source`:** the suggestions are the presets' exercises, so the same product defaults. Which muscles a day opens on is our judgment too. Neither is shown as science.
- There are no suggestions for Full body and Custom days.
- Days are moved with buttons, not by dragging.
- A database opened on this branch can't be opened by an older branch (migration 7).

## Step 7, stage 2: Splits (2026-12-25, Ruhan)

**Changed since:** see step 7.1 above. Days no longer bring exercises into the workout, only that day's are highlighted, and `split/new` and `split/[id]` are gone.

On the same branch as stage 1, `step/7-splits-and-rest`. It brings the routines part of step 9 forward. **Not yet run on a phone.**

**Built:**

- **Pressing the anvil** opens your split with the next day filled in; one tap starts it, and any day can be picked. Without a split it offers "Choose a split", "Make your own" and "Start without a split". An unfinished workout is resumed instead. Nothing is created until a day is picked.
- **Presets:** Upper/Lower, Push/Pull/Legs and Upper/Lower/Push/Pull/Legs. Choosing one makes your own copy. Choosing it again returns to that copy, and resetting it asks first.
- **Make your own:** name it, pick 1 to 7 days, name them, then add exercises. The list stays open while you add, and tapping an exercise again takes it out. Days and exercises can be renamed, reordered and removed later. Every change saves itself.
- **In the workout:** a preset day brings its exercises, with "Set 1 of 2" and the rep and RIR targets in the labels. Warmups don't count toward the 2, and a third set is just "Set 3". Exercises with no sets are left out on finishing, and the question says how many. Reopening carries on at the exercise with the latest set.
- **Add exercise:** today's exercises first, then the rest of the split, then all others, in searches too. Split exercises have a star, a red outline and "In your split".

**Added beyond the request:** deleting a split (asks first), "Edit split" beside "Change split", and "Start without a split" on the choosing screen too, because it would otherwise be out of reach once a split is in use.

**Files changed:**

- `src/db/migrations/0006_splits.ts`: two tables and `settings.active_split_id`. Never edit after merge. `src/db/splits.ts`: everything that reads or changes a split. `routines.ts`, `workouts.ts`, `positions.ts`: parts reused inside its transactions. `useLoad.ts`: loads data for a screen.
- `src/splits/`: `presets.ts` (data and targets) and `plan.ts` (next day, order, where a workout left off). Pure and tested.
- `app/split/`: `choose`, `new`, `[id]` (a split) and `day/[id]`. `src/components/`: `SplitStart`, `EditableRow`, `NameField`, `TextLink`.
- `app/workout.tsx`, `src/workout/useWorkout.ts` (no longer creates a workout on opening), `logging.ts` (`setTitle`), `SetLogger.tsx`, `NumberStepper.tsx`, `RirPicker.tsx`, `WorkoutExerciseCard.tsx`.
- `src/library/search.ts`, `ExerciseList.tsx`, `Icon.tsx` (star), `src/theme/colors.ts` (`highlight`), `app/library/new.tsx` (adds a new exercise to the day being edited).

**How to test:**

```sh
git switch step/7-splits-and-rest
npm install
npm test
npx expo start --clear
```

- Finish or discard any open workout. Press the anvil, then close: Today still says "Start workout".
- Press it again > **Choose a split** > **Upper/Lower** > **Day 1 · Upper**. Log three sets of the chest press: "Set 1 of 2", "Set 2 of 2", "Set 3".
- **Add exercise:** the split's exercises are first and outlined in red. Search "curl": Incline dumbbell curl is first.
- Force-close the app and resume: you are on the same exercise. Finish: 7 exercises are left out. Press the anvil: Day 2 is next.
- **Change split** > **Make your own**. Name it, set 2 days, add exercises to both. Start a day: it is empty, and **Add exercise** shows that day's exercises first.
- **Edit split:** rename, reorder and remove a day. On a preset, tap **Reset**.

**Checks done here:** 397 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. The tests cover the presets' days and exercise IDs, targets, 1 and 7 days, two days with the same name, the next day after skipping, deleting and resetting, a second workout being refused, and upgrading a version 5 database. In headless Chrome at 360 × 640 and 390 × 844: every flow above, a refresh during a workout and while editing, and no console errors. "Log set" ends at 570 to 580 of 640 and doesn't move from set to set.

**Still to test on a phone:** the lift into the split screen; opening the split screens from the workout on iPhone, which sit above a see-through screen; the keyboard over the day names, above all on Android; Android's back button on each screen; VoiceOver and TalkBack; the system's large text.

**Dependencies added:** none.

**Known issues:**

- **`needs source`:** the presets' exercises, 2 sets per exercise, rep ranges and RIR target. The app shows them as a starting point, never as science.
- The RIR target reads "target 2", because one number is stored for "1 to 2".
- Targets can't be edited yet. An exercise added to a preset's copy gets the usual ones for its movement.
- "Log set" moves once, after the very first set ever, when the RIR explanation closes. That dates from step 6.
- A database opened on this branch can't be opened by an older branch (migration 6).

## Step 7, stage 1: More exercises (2026-12-25, Ruhan)

Built on `step/6.1-workout-feel`, so merge that first. Stages 2 to 4 (splits, heat per exercise, last session and rest timer) follow on this branch. **Not yet run on a phone.**

**Built:**

- **161 more built-in exercises** (migration 5): the 160 in `docs/step-7-exercises.csv` with the file's IDs, and Recline curl, with the same muscles as Preacher curl. That makes 248. The 87 from step 5 are unchanged.
- A custom exercise with the same name as a new one stays as it is, and both are listed. Custom ones say "Custom".
- **Search stays quick:** names are prepared for searching once, not on every key; the list draws after the search box; unchanged rows aren't redrawn; and fewer rows are kept off screen.

**Files changed:**

- `src/db/migrations/0005_more_exercises.ts`: the list. Never edit after merge.
- `src/library/search.ts`, `src/components/ExerciseList.tsx`: the speed changes. Results and their order follow the same rules.
- `src/db/library.test.ts`, `migrate.test.ts`, `src/library/search.test.ts`: new tests, and longer expected lists where new exercises match. `src/db/testing/node-fs.d.ts` lets a test read the file.

**How to test:**

```sh
git switch step/7-splits-and-rest
npm install
npm test
npx expo start --clear
```

- Profile > Lifts > Exercise library: 248 exercises, plus your own. Your custom exercises and past workouts are still there.
- Type "zercher", then "recline". Clear, then fling the list to the bottom and back.
- In a workout, tap **Add exercise** and search for "bayesian".

**Checks done here:** 370 unit tests, type check, lint, Prettier, and production bundles for Android, iOS and web. The tests compare every exercise with the file; look for repeated IDs, names and nicknames, and unknown muscles; and upgrade a version 4 database with custom exercises (two named like new ones, one hidden), a hidden built-in and a finished workout. Nothing changed or was lost, and a failed update left it as it was. That ran on Node's SQLite, not on a phone.

Speed, in headless Chrome at 390 × 844 with the production web build, typing "bench", "curl" and "zercher". The first key was 544 ms on the slowed processor before the list changes. These are not phone numbers:

| | Full speed | Processor slowed 4× |
| --- | --- | --- |
| Key press to next frame | 10 to 32 ms | 38 to 167 ms |
| Scrolling the whole list, slowest frame | 40 ms | 202 ms |

**Still to test on a phone:** the update on a phone's own database, how quick typing and scrolling feel, and whether a hard fling shows blank rows for a moment.

**Dependencies added:** none.

**Known issues:**

- Recline curl's equipment wasn't given. It is set to a pair of dumbbells, isolation, weight per hand, 5 lb steps. It can be changed until this branch is merged.
- The muscles of the new exercises are our product judgment, not research, and the load increments are in lb only, as in step 5.
- A database opened on this branch can't be opened by an older branch (migration 5).

## Step 6.1: Workout feel (2026-12-25, Ruhan)

Built on `step/6-live-workout`, so merge that first. **Not yet run on a phone.**

**Built:**

- **Level-up burst:** the set that first reaches a level strikes the anvil. Sparks and a little dust fly off the face, fall and fade within a second, and the anvil kicks and flares. It grows from Warm to White-hot. The haptic is one heavy hit, then 2, 2, 3 or 4 fading taps, and it replaces the set haptic.
- **When it plays:** once per level per workout, only for logging a set. Heat from time, an edit, undo or resuming never plays it, and uses up that level. A set that jumps two levels plays the higher one.
- **Background:** a dull ember glow from Blazing up, about every 4 seconds, and stronger and deeper every 2 seconds at White-hot. It fades between states over 3 seconds and goes still with the anvil after 30 seconds without a touch.
- **The anvil's pulse** is now 2 seconds at White-hot, on Today too, so the two stay in time. Below that, the approved look is unchanged.
- **Next exercise:** the + in the exercise header is gone. After the first set, a "Next exercise" button sits 32 points below "Log set". It opens the list, or moves to the exercise after this one and names it.
- **Add exercise** at the bottom now keeps you on the current exercise. Before, it moved you to the new one, so "Next: ..." would never have shown.
- **Reduce motion:** a steady tint and one haptic. **Lite mode:** 40% of the sparks and a plain gradient.
- **Development only:** "Replay a level-up burst", with a button for each level.

**Files changed:**

- `src/science/levelUp.ts`: the level-up rules. `src/workout/session.ts` remembers the highest level while the app runs.
- `src/visuals/anvil/burst.ts` (how specks and the kick move, pure), `AnvilBurst.tsx` (draws them). `src/visuals/backdrop/`: the glow. `BurningAnvil.tsx` shares its pulse, and flares at most once every 0.7 seconds.
- `src/components/WorkoutStage.tsx`: puts them together. `haptics.ts`: `burstHaptic`. `SetLogger.tsx`, `app/workout.tsx`: the button. `Button.tsx`: long labels are centered when they wrap.
- `src/theme/`: `borderOnGlow` and `glowTheme`, brighter outlines inside the workout only.
- `src/workout/stage.ts`: keeps room for the new button from the start, so "Log set" doesn't move when it appears. The anvil is a little smaller on phones shorter than about 850 points.
- `src/workout/useDemo.ts`, `src/components/WorkoutDevTools.tsx`: the demo's bursts and the replay buttons.

**How to test:**

```sh
git switch step/6.1-workout-feel
npm install
npm test
npx expo start --clear
```

- Press the anvil, scroll down, pick Hard and tap **Play demo workout**. In 30 seconds it plays all four bursts and both backgrounds. White-hot comes near the end and stays until **Close demo**.
- Tap **Warm**, **Hot**, **Blazing** and **White-hot** under "Replay a level-up burst".
- Leave White-hot alone for 30 seconds: anvil and background go still. Touch the screen: they start again.
- Add Barbell bench press and log two sets at RIR 0: the second bursts. Delete it and log it again: no burst.
- Tap **Next exercise** and pick one. Add another with **Add exercise**: you stay where you are, and after a set the button names the next one.
- Turn on reduce motion in the phone's settings, then Lite mode in ours, and replay a burst with each.

**Checks done here:** 364 unit tests, type check, lint, Prettier, and production bundles for Android and iOS. The tests cover undo, edits, resuming, two-level jumps, time, contrast and flash limits. In headless Chrome, measured from the screen:

- White-hot breathes every 2.00 seconds. The background's brightness changes by about a tenth of what WCAG counts as a flash.
- The gray text under the anvil is never below 5.1:1, even during a burst at White-hot.
- A burst is one brightening and one fade.
- Logging, planning ahead and moving on work at 360 × 640 and 390 × 844. Resuming, deleting, undo and Lite mode were checked at 390 × 844. No console errors.
- With reduce motion, nothing is redrawn at White-hot.

**Still to test on a phone:** every haptic, above all whether the taps feel like settling sparks; the frame rate and battery use at White-hot, with and without Lite mode; how the glow looks on an OLED screen; and a burst while the keyboard is closing, when the anvil is still growing back.

**Dependencies added:** none.

**Known issues:**

- The highest level is kept only while the app runs. If you reach a level, delete that set, force-close the app and log again, its burst plays a second time. Saving it would need a new database column.
- On a phone 640 points tall, "Next exercise" is partly below the screen until you scroll. "Log set" is fully visible.
- Android has no softer tap than light, so its taps fade less than on iPhone.

## Step 6, stage 2: Live workout, the logging completed (2026-12-24, Ruhan)

On the same branch as stage 1, `step/6-live-workout`. Ruhan chose to test on a phone only after this stage, so **neither stage has run on a phone yet**.

**Built:**

- **Heat, retuned** at Ruhan's request: about 11 sets at RIR 0 to 1 (8 or 9 exercises, 1 or 2 sets each) now reach White-hot in about 50 minutes. Easy workouts still can't. The Hard demo is now this workout.
- **Sets:** one active set, with a Warmup switch beside "Log set". The next set copies the last, so a matching one takes one tap. A lift with weight needs a weight; bodyweight and assisted ones don't. The label says what to enter: total, per hand, added weight or assistance.
- **RIR** is explained the first time, until the first set is logged. After that the text is behind an info button. It says a blank RIR won't count as a hard set.
- **Editing:** tap a set to change, move or delete it. The "..." button moves or removes an exercise. Deleting shows Undo for 8 seconds. Heat follows every change.
- **Resuming:** a set being entered is saved too, and elapsed time comes from the saved start time. Closing shows the bar above the tabs, on every tab.
- **Finishing** always asks first. It names sets not marked done and leaves them out, offers to discard an empty workout, and if the last set was over 3 hours ago offers to end there. The summary shows duration, exercises and sets done, with a success haptic, while the anvil cools for about half a minute.

**Files changed:**

- `src/db/logging.ts`: undone sets, undo and finishing. `src/db/migrations/0004_rir_explained.ts`: one new setting. Never edit after merge.
- `src/workout/logging.ts`: copying, checks, ordering and the summary. Pure and tested. `useSave.ts`: one save at a time. `useWorkout.ts`, `session.ts`, `format.ts` extended.
- `src/components/`: `ActionDialog.tsx`, `UndoBar.tsx`, `WorkoutExerciseCard.tsx`, `WorkoutSummary.tsx`, `BackCloses.tsx`, `useScrollTop.ts`; `SetLogger.tsx`, `RirPicker.tsx`, `WorkoutStage.tsx`, `WorkoutBar.tsx`, `TodayButton.tsx` extended.
- `app/workout.tsx`, `app/(tabs)/_layout.tsx` (the bar), `app/(tabs)/index.tsx`.
- `src/science/workoutHeat.ts`, `src/workout/demo.ts`: the new heat values.

**How to test:**

```sh
git switch step/6-live-workout
npm install
npm test
npx expo start --clear
```

- Press the anvil, add Barbell bench press, and read the RIR sentence. Enter weight and reps, tap **Log set**, then tap it again: a second set, with one tap.
- Tap **Warmup** and log. Tap a logged set: change it, move it, delete it, then **Undo**.
- Add Pull-up and Dumbbell bench press, and compare the weight labels. Use "..." to move and remove one.
- Tap + on reps, then force-close the app. Reopen it: the bar and "Resume workout" show, and the changed reps are still there.
- Go to Feed and open the workout from the bar.
- **Finish workout:** it names the set you didn't log. Finish, and watch the anvil cool.
- Start again and finish at once: it offers to discard.

**Checks done here:** 333 unit tests, type check, lint, Prettier, and Android, iOS and web production builds. The tests cover restart and resume, blank RIR, RIR 0 and 5+, kg and lb, deleting and undoing, reordering, an empty workout and an overnight one. In headless Chrome at 360 × 640 and 430 × 932: all of the steps above, the overnight question with the clock moved 9 hours, refresh on the summary, and no console errors.

**Still to test on a phone** (both stages):

- How heavy the lift feels, whether it stutters, and whether taps in the third of a second while closing are missed.
- Every haptic: press, each RIR, warmup, finishing.
- The real keyboard, above all on Android: does it cover the reps field, and does "Log set" work while it is open?
- Force-closing the app in the middle of a set, and leaving it overnight.
- The system's large text. In Chrome at 360 × 740 with 1.5× text the button ended 5 px below the screen, but Chrome doesn't shrink the anvil for large text and phones do. With the RIR sentence also open it may need a scroll.
- The notch, the status bar, and the undo bar above the home indicator.
- VoiceOver and TalkBack, including whether they stay inside the finish question.
- Opening from the bar, and creating an exercise from the workout on iPhone.
- The frame rate and battery use at White-hot, with and without Lite mode.

**Dependencies added:** none.

**Known issues:**

- Settings has no kg or lb choice yet, so a first set starts in lb. Sets saved in kg stay in kg and are copied in kg.
- Closing the workout while changing a logged set drops that change without asking.
- A finished workout can't be reopened or edited.
- Drop sets can't be logged. They are still stored and shown if a workout has them (A7).
- On web, refreshing sometimes shows "couldn't open local storage", because the old page still holds the file. "Try again" fixes it. Phones don't use this storage.
- A database opened on this branch can't be opened by an older branch (migration 4), as in step 5.5.

## Step 6, stage 1: Live workout, the anvil in action (2026-12-24, Ruhan)

Numbered from the 30-step plan. Built on `step/5.5-muscle-picker`, so merge that first. Stage 2 is the entry above.

**Built:**

- **Starting:** pressing the anvil on Today opens a workout. The anvil lifts to the top, the tabs fade and the logging rises. Closing (or Android's back button) reverses it.
- **Logging:** add exercises with `ExerciseList`, or create one from there. Log weight, reps and RIR (0 to 5+, or blank). Each set is saved right away. The next set starts from the last one's numbers. Tapping an exercise below makes it the current one.
- **Heat** (`src/science/workoutHeat.ts`): lower RIR adds more; warmups, blank RIR and RIR 4+ add little and are capped together; time adds at most 0.15. (Stage 2 raised the values.) Levels: Cold, Warm, Hot, Blazing, White-hot, always shown in words. All numbers are product choices, not science.
- **Flare:** logging a set makes the anvil flare and settle, with a haptic, both stronger at low RIR. A flare never makes the mist.
- **Calm:** the pulse eases to a stop 30 seconds after the last touch, and everything pauses in the background. With reduce motion there is no lift, pulse, mist or flare. Lite mode applies.
- **Size:** the anvil is as large as it can be while the active set still fits, and small while the keyboard is open.
- **Development only,** at the bottom of the workout: "Play demo workout" (easy, normal, hard; about 30 seconds; never writes to the database) and "Discard this workout".

**Brought forward from stage 2, because stage 1 can't be used without it:** pressing the anvil again reopens the unfinished workout, so Today already says "Resume workout" and shows its heat.

**Files changed:**

- `src/science/workoutHeat.ts`: heat, levels and flare strength.
- `src/workout/`: `useWorkout.ts` (load and save), `session.ts` (what Today and the workout share while running), `stage.ts` (anvil size), `demo.ts`, `useDemo.ts`, `useCalm.ts`, `format.ts`.
- `src/components/`: `WorkoutStage.tsx` (the frame and its animation), `SetLogger.tsx`, `RirPicker.tsx`, `Anvil.tsx`, `WorkoutDevTools.tsx`, `useKeyboardOpen.ts`. `NumberStepper.tsx` now passes on each usable number while it is typed, so "Log set" works with the keyboard open.
- `src/visuals/`: flare and calm in `BurningAnvil.tsx`; `SkiaPart.tsx` remembers what it loaded, so the second anvil appears at once.
- `src/db/workouts.ts`: `openWorkout`, the unfinished workout or a new one.
- `app/workout.tsx`, `app/(tabs)/index.tsx`, `app/_layout.tsx`, `app/library/new.tsx`.

**How to test:**

```sh
git switch step/6-live-workout
npm install
npm test
npx expo start --clear
```

- Today: press the anvil. Close it with the X, and press it again.
- In the workout, scroll to the bottom, pick Hard and tap **Play demo workout**. Watch the anvil for 30 seconds. Repeat with Easy.
- Tap **Close demo**, then **Add exercise**. Enter weight and reps, pick RIR 0 and tap **Log set**. Then try RIR 5+ and blank.
- Leave the phone alone for 30 seconds: the pulse stops. Touch the screen: it starts.
- Close and reopen the app: Today says "Resume workout", and the sets are there.
- **Discard this workout** starts over.

**Checks done here:** 309 unit tests, type check, lint, Prettier, and Android, iOS and web production builds. In headless Chrome at 360 × 640 and 430 × 932: opening, closing, typing, logging, blank RIR, a refused number, creating an exercise, refresh and discard, with no console errors. The active set fits at both sizes, and at 360 × 740 with text at 1.5×. The lift took 468 ms, and the anvil was visible in every frame. The three demos end at Warm, Blazing and White-hot; Hard gets there after 28.8 of 30 seconds.

**Still to test on a phone** (nothing here has run on one): how heavy the lift feels and whether it stutters; the haptics; the real keyboard, above all on Android; whether taps in the third of a second while closing are missed; the notch and status bar; the system's large text; VoiceOver and TalkBack; creating an exercise from the workout on iPhone; the frame rate at White-hot; battery use.

**Dependencies added:** none. Zustand is still not installed: the little that screens share fits in `session.ts`.

**Known issues:**

- Drop sets heat the anvil like working sets. That is only about the glow; A7 stays open.
- On web, refreshing the page sometimes shows "couldn't open local storage", because the old page still holds the file. "Try again" fixes it. No data is lost. Phones don't use this storage.

## Step 5.5: Muscle picker (2026-12-24, Ruhan)

Numbered from the 30-step plan. Built on `step/5.25-visual-lab`, so merge that first. Ruhan approved the three colors in the gallery before the rest was built.

**Built:**

- **Custom exercise form:** pick Primary, Secondary 1 or Secondary 2, then tap muscles on the body map. Tapping a muscle that has that level removes it; tapping one with another level moves it. Drag or Front / Back turns the figure and keeps the choices. Chips below, grouped by level, remove a muscle. One line says both secondary levels count as half a set.
- **"Use list instead"** swaps the map for a list of all 18 muscles with the same levels. If the map can't load, the list appears by itself with a message.
- **Exercise pages**, built-in and custom, show the same map, which turns but can't be edited. It opens on the side that shows more of the primary muscles.
- **Colors** (`colors.muscleLevel`): cyan, green and violet. No heat colors and no pulse. They stay distinct in simulations of red, green and blue color blindness.
- **Settings:** Body shown (male or female) and Lite mode, both saved.
- Editing loads the exercise's muscles and keeps the warning that past results change.

**Files changed:**

- `src/db/migrations/0003_body_settings.ts`: two new columns in `settings`. Never edit after merge. `src/db/settings.ts` now changes only the values it is given, so two quick changes can't undo each other. `src/db/useSettings.ts` loads and saves them for a screen.
- `src/library/draft.ts`, `labels.ts`: the picking rules (`toggleMuscle`, `removeMuscle`), levels and groups. Pure and tested.
- `src/components/`: `MusclePicker.tsx`, `MuscleMap.tsx` (the map with the saved settings), `MuscleGroups.tsx`, `LevelDot.tsx`, `Toggle.tsx` (moved out of the lab). `SegmentedControl.tsx` can show a mark before a label.
- `src/visuals/`: `BodyMap.tsx` and `muscleShader.ts` can draw levels instead of heat; `body/LevelMap.tsx` adds the Front / Back control; `body/bestSide.ts`; `SkiaPart.tsx` loads Skia for one part of a screen.
- `app/library/[id].tsx`, `app/settings.tsx`, `app/dev/gallery.tsx`.

**How to test:**

```sh
git switch step/5.5-muscle-picker
npm install
npm test
npx expo start --clear
```

- Profile > gear: change Body shown and Lite mode, leave, and come back. Both are kept.
- Profile > Lifts > Exercise library > Barbell row: the map opens on the back. Drag it round.
- Library > +: tap Chest. Pick Secondary 1 and tap Chest again: it moves. Tap it once more: it goes. Swipe up and down starting on the map: the form scrolls and nothing is picked.
- Tap **Use list instead**, pick a muscle, and switch back: the map shows it.
- Save with no primary muscle: an error asks for one. Fix it, save, then Edit, change a muscle, and read the warning.

**Checks done here:** all unit tests, type check, lint and Prettier. Android, iOS and web production builds work. In headless Chrome at 360 and 430 px, 39 checks on the form and exercise page passed at each width, and at 360 px again in the production web build. They cover assigning, moving, removing, turning, touch scrolling from the map, the list, saving, editing and the past-results warning. Settings, reduce motion and the message without WebGL also passed. The checks found two bugs, both fixed: chips were laid out over the map and took its taps, and on web a swipe that started on the map couldn't scroll the page (this affected the lab too).

**Still to test on a phone** (nothing here has run on one):

- Swiping up and down from the map scrolls smoothly, and swiping sideways turns it, on Android and iPhone.
- Small muscles (side and rear delts, forearms, adductors) are easy to hit with a thumb.
- On iPhone, turning the figure near the left edge doesn't trigger the swipe that goes back.
- Quick flicks turn the figure. In simulated flicks some short ones didn't, both here and in 5.25.
- The light haptic on each pick, and whether opening an exercise page pauses while the figure is prepared.
- How the three colors look on the phone's screen, and whether Lite mode is noticeably faster on a slower phone.
- VoiceOver and TalkBack: the map reads out its muscles, and the list can be used on its own.

**Dependencies added:** none.

**Known issues:**

- The body artwork is now in the app itself, not only in the lab. Its MIT license must appear in the app's acknowledgements before the app ships.
- Lite mode wasn't asked for as a setting. It needed a switch somewhere, so it went next to Body shown.
- On web, any page with the map downloads about 8 MB of Skia the first time. Phones have it built in.
- The map can't be used with a keyboard on web. The list can.
- A database opened on this branch can't be opened by an older branch: migration 3 makes the older app refuse it, without changing any data. Switch back to this branch, or clear the site's data in the browser.

## Step 5.25: Visual lab (2026-12-24, Ruhan)

Added between steps 5 and 5.5. Approved by Ruhan after round 2. Development only, with no user-facing changes; neither visual is in the real app.

**Round 2:** Ruhan liked the anvil and found the body underwhelming at full heat, so every muscle now gets the anvil's metal. One shader draws them all: raised plates of steel with fibers, heat that starts in the core and works outward, cooler rims and a white-hot center. The light slides across the metal as the figure turns, and side-on the figure is a sliver instead of vanishing. Brachialis counts as half a set for biceps (Ruhan), so it belongs to Biceps and shows half its heat. The anvil looks the same as in round 1.

**Approved look:** the lab's opening slider values, saved as `BODY_LOOK_DEFAULT` (pulse 20 a minute, glow 45%) and `ANVIL_LOOK_DEFAULT` (pulse 16 a minute, glow 50%, mist 50%) in `src/visuals/presets.ts`.

**Also fixed: "Local storage isn't available" on web.** Expo answers the address `/` before the code in `metro.config.js` that added the two storage headers. Opening the app at `/` and clicking to the exercise library therefore showed an error instead of the exercises, while opening `/library` directly worked. This dates from step 4. The headers are now added to every response. Checked in Chrome: from `/`, Profile > Lifts > Exercise library lists all 87. Restart `npx expo start` and reload the tab to get the fix.

**Built:**

- **Lab** at `/dev/visual-lab` (Profile and the tabs don't link to it; the gallery does). It has sliders for heat, pulse speed, glow size and mist; pickers for body, side and muscle; "Play cold to hottest", "Sample heats" (made up) and "All cold"; switches for reduce motion and lite mode; a frame rate readout; and "Save values".
- **Save values** prints a named constant, such as `BODY_LOOK_SLOW_BURN`, in the Expo terminal and on screen, ready to paste into `src/visuals/presets.ts`. The app can't write to the repo itself, and the on-screen list clears when the lab closes.
- **Body map** (`BodyMap`): male and female, front and back, blank faces. Muscles go from cold steel through dull red and the heat scale to white-hot, with light spilling past their edges. Heat changes flow, and muscles above 70% pulse slowly. Tapping selects a muscle (light haptic, name in text), and small muscles have a wider tap area. Dragging sideways turns the figure: it narrows and shades, swaps at halfway, then settles with a spring and a light haptic. The Front / Back control does the same.
- **Burning anvil** (`BurningAnvil`): the Blocks logo as one shader. Heat starts in the middle of the face and runs to the horn, heel, waist and base. Edges stay cooler, dark scale forms and burns off, and the pulse grows with heat. A faint rainbow mist appears only near 100%.
- **Reduce motion:** steady glow, no pulse or mist, and front and back fade instead of turning. **Lite mode:** no mist, simpler metal texture, smaller glow without the extra bloom, and the pulse redraws at about half the rate.

**Muscle mapping** (`src/visuals/body/muscleMap.ts`, tested on both bodies):

| Our muscle | Shapes in the artwork |
| --- | --- |
| Chest | pectoralis major |
| Front / side / rear delts | anterior / lateral / posterior deltoid |
| Lats | latissimus dorsi |
| Upper back | posterior rotator cuff, middle and lower trapezius |
| Traps | upper trapezius (front and back), upper lateral trapezius |
| Biceps | biceps brachii, and brachialis at half the heat |
| Triceps | triceps brachii |
| Forearms | forearm flexors (front), extensors (back) |
| Abs | rectus abdominis (all 8 tiles) |
| Obliques | external oblique (front and back) |
| Lower back | erector spinae |
| Glutes | gluteus maximus, gluteus medius |
| Quads | rectus femoris, vastus lateralis, vastus medialis |
| Hamstrings | biceps femoris, medial hamstrings |
| Adductors | hip adductors (front and back) |
| Calves | gastrocnemius, soleus (front and back) |
| Not tracked, neutral | sternocleidomastoid, serratus anterior, tensor fasciae latae, iliopsoas, sartorius, tibialis anterior, fibularis, kneecap, patellar tendon, iliotibial band, back of knee, Achilles tendon |

**Files changed:**

- `src/visuals/artwork/`: the artwork (unmodified), its MIT license and `SOURCE.md` with the link and commit. `.gitattributes` and `.prettierignore` keep it byte-for-byte.
- `src/visuals/body/`: `muscleMap.ts` (mapping), `artwork.ts` and `geometry.ts` (reading the files), `hit.ts` (taps), `bake.ts` (blurs and surface shape drawn once into images), `muscleShader.ts`, `BodyMap.tsx`.
- `src/visuals/metalShader.ts`: the metal code both shaders share. `shaders.test.ts` compiles every shader.
- `src/visuals/anvil/`: `shader.ts`, `BurningAnvil.tsx`.
- `src/visuals/`: `heat.ts` (color, pulse and turning math), `presets.ts`, `useFrameLoop.ts` (one loop per visual, paused when hidden), `SkiaGate.tsx` and `loadSkia*.ts`, and `lab/`.
- `metro.config.js`: the storage headers on every page.
- `app/dev/visual-lab.tsx`, `app/_layout.tsx`, `app/dev/gallery.tsx`: the route and its link.
- `src/theme/colors.ts`: `steel` colors for unheated metal. `src/components/haptics.ts`: `lightHaptic`.

**How to test:**

```sh
git switch step/5.25-visual-lab
npm install
npm test
npx expo start --clear
```

In Expo Go there's no address bar: on the phone, open the link `exp://<IP>:8081/--/dev/visual-lab`, using the IP that `npx expo start` prints. On web, press `w` and go to `/dev/visual-lab`. Then:

- Drag the body sideways, slowly and with a flick. Tap the side delts, rear delts and forearms.
- Tap **Play cold to hottest**. Select a muscle and move the heat slider.
- Open **Burning anvil**, play it, and watch 25%, 50% and 100%.
- Turn on **Reduce motion**, then **Lite mode**, on both.
- Read the frame rate on the phone while the hottest state pulses and while turning the body.

**Checks done here:** all unit tests, type check, lint and Prettier. Production bundles for Android, iOS and web build and contain none of the lab, artwork or Skia web code. Development bundles that include the lab compile for Android and iOS. In headless Chrome at 360 and 430 px, 82 checks passed, including tapping, dragging, flicking, a vertical drag not turning the figure, refresh, back, and the message when WebGL is missing.

**Performance, measured in Chrome on Ruhan's PC** (AMD Radeon integrated graphics, 390 × 844 at 3× pixels). These are not phone numbers:

| | Normal | Processor slowed 6× |
| --- | --- | --- |
| Body map, sample heats | 60 fps, script busy 8% of the time | 60 fps, 58% |
| Anvil, 100% heat | 60 fps, 5% | 59 fps, 33% |

Slowing the processor doesn't slow the graphics chip, so this says little about either visual on a phone: both are mostly graphics work. Counting draw calls showed no redraws when everything is cold, with reduce motion on, or while the app is hidden. One canvas is on screen at a time, and there are no live blurs.

**Dependencies added** (all with `npx expo install`; the Expo SDK 58 docs list Skia and Reanimated as included in Expo Go):

- `@shopify/react-native-skia` 2.14.0: shaders, and light that blends and spills. react-native-svg can't run shaders or redraw this much every frame.
- `react-native-reanimated` 4.7.1: runs the animation off the JavaScript thread, which the built-in `Animated` can't do for Skia.
- `react-native-worklets` 0.13.3: required by Reanimated.
- `react-native-gesture-handler` 3.3.0: the drag and taps, also off the JavaScript thread. Expo Router already installed it, along with Reanimated and worklets, in slightly newer versions than SDK 58 recommends; listing them here pins the recommended ones.

**Known issues:**

- **Not yet run on a phone.** Unknown until then: the frame rate, haptics, how the drag feels, and the colors on a phone's screen.
- Body map, weakest parts: the turn is still a flat figure narrowing, not a 3D one; the hottest muscles lose some fiber detail at the top of the pulse; the body is small in the lab, so the glow has little room.
- Burning anvil, weakest parts: the dark scale can still look like a camouflage pattern around 25 to 75%; the mist looks murky on the dark background; at 100% it is close to a neon sign, because the glow is so even.
- Changing glow size redraws the body's light, and first turning on lite mode compiles a second shader. Each causes a short hitch (the shader took about 0.4 s once in Chrome).
- Hammer and reverse curls still count as they did in step 5. The half-set rule for brachialis only affects the drawing, because exercises don't list brachialis; step 10 can decide whether it changes any set credit.
- The lab's sliders can't be moved with a keyboard on web.
- The artwork's license must appear in the app's acknowledgements before it ships.
- After `npx expo export`, type check can report errors about `/library`. The export writes a wrong `.expo/types/router.d.ts`, and `npx expo start` doesn't replace a file that is already there. Delete that file (it is generated and not in git), then run `npx expo start` once.

## Step 5: Exercise library (2026-12-24, Ruhan)

Numbered from the 30-step plan. The list was shown as a table first and approved before any code was written. No workout logging, charts or training math.

**Built:**

- **87 built-in exercises** (migration 2), covering all 8 equipment types except band. Each of the 18 muscles is primary in at least 2. IDs and times are written into the migration, so they are identical on every device. A test holds a checksum of the migration, so an accidental edit fails.
- **New columns:** nicknames, movement (compound or isolation), weight entry (total or per hand), and a level (1 or 2) on each secondary muscle. Secondary muscles saved before this step became level 1. `exercise_muscles` is rebuilt to add a rule that every secondary muscle has a level and no primary muscle does.
- **Repository:** `updateExercise` edits custom exercises. Built-in ones refuse editing and deleting, and can only be hidden. `createExercise` now always makes a custom exercise.
- **Library** (Profile > Lifts > Exercise library): search by name or nickname ignoring case, spaces, hyphens and accents; filter by primary muscle and equipment; result count; "Clear all". With no match it offers to create that exercise, and says if a hidden one matches.
- **Exercise page:** primary and secondary muscles, equipment, movement, how to enter weight, the usual weight jump, and a line saying history isn't available yet. Hide and show again.
- **Custom exercise form:** name, equipment and a primary muscle are required. The rest is under "More options", with defaults that follow the equipment and muscles. It warns about duplicate names (hidden exercises and nicknames count) but still lets you save. If you change the muscles of a saved exercise, a warning above the button explains that past results change too, and the button says "Save and update past results".

**Files changed:**

- `src/db/migrations/0002_exercise_library.ts`: the columns and the list. Never edit after merge.
- `src/db/exercises.ts`, `types.ts`, `rows.ts`, `parse.ts`, `progress.ts`, `sample.ts`: the new fields, editing and the built-in rule.
- `src/library/`: `search.ts`, `draft.ts` (form defaults and checks) and `labels.ts` are pure; `useExercises.ts` loads the list for a screen.
- `src/components/ExerciseList.tsx`: the reusable list. Step 6 can pass its own `onSelect`.
- `src/components/ExerciseForm.tsx`, `TextField.tsx`, `LoadStatus.tsx`, `keyboard.ts`: new. `Screen.tsx` has a `fixed` layout for long lists, `Chip.tsx` can open a panel, `Icon.tsx` has a plus.
- `app/library/`: the list, exercise page, create and edit screens.
- `src/db/library.test.ts`, `src/library/*.test.ts`: new tests. Older database tests were updated for the second migration and the built-in list.

**How to test:**

```sh
git fetch
git switch step/5-exercise-library
npm install
npm test
npm run typecheck
npm run lint
npx expo start
```

If type check complains about `/library` routes, run `npx expo start` once; it regenerates the route types.

In Expo Go, or press `w` for web:

- Profile > Lifts > Exercise library. It says "87 exercises".
- Type "pullup": Pull-up is first. Tap **Clear all**.
- Tap **Muscle**, then Adductors: 2 exercises. Tap **Equipment**, then Cable: 1 exercise. Tap **Clear all**.
- Open an exercise, tap **Hide from lists**, go back: 86 exercises and a "Hidden (1)" chip. Use it to find the exercise and show it again.
- Search "Zercher squat" and tap **Create**. Pick Barbell and Quads, then **Create exercise**. Go back: 88 exercises.
- Open it, tap **Edit** and add Glutes: the warning about past results appears. Save.
- Fully close the app and open it again: your exercise is still there.

**Checks done here:** 220 tests, type check, lint, Prettier, and Android, iOS and web bundles (`npx expo export`). The tests include upgrading a version 1 database that has custom exercises (one named the same as a built-in, one hidden), a workout and a set: nothing was lost or duplicated, and a failed upgrade left it unchanged. That upgrade was tested on Node's SQLite, not in the browser or on a phone. With a script driving headless Chrome, 70 checks passed at both 360 px and 430 px: every flow above, refresh and back on each screen, direct links, a short window standing in for an open keyboard, Tab and Enter, text scaled to 1.7×, and no console errors. The script isn't in the repo.

**Dependencies added:** none.

**Known issues:**

- Not yet tested on a phone, including the real keyboard, screen readers and the system's large text setting.
- **Load increments in kg must be settled in step 11.** Built-in increments are in lb only, and new custom exercises default to lb.
- The muscle mappings are our product judgment, not research. The closest calls are deadlift (lower back or hamstrings as primary), rows (lats and upper back both primary), chin-up (biceps), dips, overhead presses (side delts), adductors on squats and leg press, and forearms on curls.
- Custom exercises can be hidden but not deleted from the app. `deleteExercise` exists, but no screen uses it.
- Leaving the form with unsaved changes discards them without asking.
- Search and filters reset when the browser is refreshed.
- Planks and carries are left out, because a set has no time or distance.
- On web, desktop browsers show a light scrollbar on the dark background.

## Step 4: Local storage with expo-sqlite (2026-12-23, Ruhan)

Numbered from the 30-step plan; it is the schema half of roadmap 1.3 (step 5 adds the starter exercises). The tables were shown first and approved with changes: 18 muscles, `weight_unit` default lb, `workouts.routine_id` kept and optional, optional load increment, and the drop-set question left open as A7 in PROJECT.md. No new user-facing features: the tabs look and work exactly as before.

**Built:**

- **Tables** (migration 1): muscles, exercises, exercise_muscles, routines, routine_exercises, workouts, workout_exercises, sets, settings, plus schema_migrations. The full list and rules are in PROJECT.md under "Data model". Every table except muscles, settings and schema_migrations has a UUID `id` and `created_at`, `updated_at` and `deleted_at`.
- **Enforced by the database:**
  - Valid values: `STRICT` tables plus `CHECK`s on every enum, range, UUID, UTC time and real local date.
  - Weight and unit together, or neither.
  - Load increment and its unit together, or neither.
  - A done set must have reps.
  - RIR 0 to 5 or blank.
  - Foreign keys, turned on every time the database opens.
  - At most one unfinished workout, and unique positions, both ignoring soft-deleted rows.
  - Indexes for every query below.
- **Migrations:** numbered, each run once in its own transaction with its log row. A failure rolls back, stops later migrations and shows "Database update N (name) failed and was rolled back. Your saved data was not changed." A database from a newer app version is refused, untouched. Nothing is ever wiped.
- **Typed repository** (`src/db/`; screens never write SQL; multi-step writes are transactions):
  - Logging: `createWorkout`, `getUnfinishedWorkout`, `finishWorkout`, `updateWorkout`, `deleteWorkout`, `addWorkoutExercise`, `removeWorkoutExercise`, `reorderWorkoutExercises`, `addSet`, `updateSet`, `deleteSet`, `reorderSets`, `getSets`.
  - Routines: `createRoutine`, `getRoutine`, `listRoutines`, `updateRoutine`, `deleteRoutine`, `addRoutineExercise`, `updateRoutineExercise`, `removeRoutineExercise`, `reorderRoutineExercises`, and `startWorkoutFromRoutine`, which copies targets so later routine edits never change history.
  - Exercises and settings: `createExercise`, `getExercise`, `listExercises`, `setExerciseArchived`, `deleteExercise` (refused while a workout or routine uses it; archive instead), `getSettings`, `updateSettings`.
  - Live workout: `getLiveWorkout`, one query returning the start time and each set's type, RIR and completed time.
  - Profile: `listFinishedWorkouts` (paged, newest first, safe when two workouts start at the same moment), `getWorkoutDetail`, `getSetsForExercise`.
  - Progress: `getSetsBetween(from, to)`, one query returning every live set in that local-date range with its exercise and muscle roles. It's raw data; the math comes later in `src/science/`.
- **One write at a time:** every database call goes through a queue, and a transaction holds it until it finishes. On web, expo-sqlite has no exclusive transaction, and other queries can run in the middle of `withTransactionAsync` (Expo SDK 58 docs), so without the queue a stray query could be committed or rolled back with someone else's transaction.
- **Reordering** runs in one transaction: every row first moves past the highest position in use, then to its place, so the unique position rule never clashes partway through.
- **Web:** `metro.config.js` serves SQLite's `.wasm` file and sends the two cross-origin isolation headers, following the Expo SDK 58 expo-sqlite docs (https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup). Data survives a reload and a browser restart. If storage can't work (no isolation, Safari, some private windows), the database screen shows an error with the reason, and every other screen keeps working, because only screens that call `useDatabase()` wait for storage.
- **Dev database screen** at `/dev/database` (development only, linked from the gallery): create a sample workout, see it, and delete only that sample. The sample is finished (so it never blocks a real workout) and has its own exercise "Sample bench press (development)". It has warm-up, working and drop sets, in lb and kg, with RIR blank, 2, 0 and 5+. Deleting it soft-deletes the sample workout and its exercise, unless a real workout or routine uses that exercise.

**Files changed:**

- `src/db/migrations/0001_initial.ts`, `migrations/index.ts`: the schema. Never edit after merge.
- `src/db/migrate.ts`: the migration runner and `getAppliedMigrations`.
- `src/db/driver.ts`: the small SQL interface and the serial queue with transactions.
- `src/db/database.ts`, `useDatabase.ts`: open expo-sqlite (WAL on phones, foreign keys on, migrations, lower-case UUIDs from expo-crypto), web support check, and the hook screens use.
- `src/db/types.ts`, `rows.ts`, `parse.ts`, `context.ts`, `errors.ts`, `positions.ts`: types, row mapping, the injectable clock and IDs, errors and ordering.
- `src/db/exercises.ts`, `workouts.ts`, `sets.ts`, `routines.ts`, `settings.ts`, `history.ts`, `live.ts`, `progress.ts`, `sample.ts`, `index.ts`: the repository.
- `src/db/testing/`: a Node SQLite driver, test database and fixtures (tests only).
- `src/db/*.test.ts`: 121 tests (see below).
- `app/dev/database.tsx`, `app/_layout.tsx`, `app/dev/gallery.tsx`: the dev screen, its route and a link to it.
- `metro.config.js`: web setup for expo-sqlite. `app.json`: the expo-sqlite config plugin, added by `npx expo install`.
- `PROJECT.md`: the final data model, the social model plan, server table draft, A7 (drop sets, step 10) and the step 4 note.

**How to test:**

```sh
git fetch
git switch step/4-local-storage
npm install
npm test
npm run typecheck
npm run lint
npx expo start --clear
```

Use `--clear` once so Metro picks up the new `metro.config.js`. Press `w`, and use Chrome, Edge or Firefox (not Safari).

- Go to http://localhost:8081/dev/database (or the gallery's "Open database screen"). It says "Saved on this device in anvyl.db", "Updates applied: 1 (initial tables)" and "No sample workout."
- Click **Create sample workout**. A card shows "Sample workout", today's date, a 45 min span, the sample bench press with "Target 3 sets × 6–10 reps @ RIR 2", and four sets ending "RIR blank", "RIR 2", "RIR 0" and "RIR 5+".
- Reload the page: the sample is still there. Close the browser tab, open it again: still there.
- Click Today, Feed, Progress and Profile: all as before.
- Back on /dev/database, click **Delete sample**: "Deleted 1 workout and 1 exercise. Nothing else was changed." Reload: "No sample workout."

In Expo Go there's no address bar: on the phone, open `exp://<IP>:8081/--/dev/database`, using the IP that `npx expo start` prints. The same taps apply. To check the sample survives, fully close Expo Go and open the link again.

**Checks done here:** tests (165 pass: 121 new, running the real migrations and SQL on Node's built-in SQLite), type check, lint, Prettier, `npx expo-doctor` (20 of 20), Android and web bundles (`npx expo export`), and `npx @expo/agent-cli status` (Expo Go compatible). With `npx expo start --web` and a script driving headless Chrome at 390 px:

- 16 checks passed on the database screen: isolated page, migration listed, create, all four sets and targets shown, kept after a reload, kept after closing and reopening the browser, the tabs still working, delete, still deleted after a reload, and no console errors or warnings.
- With the two headers stripped by a proxy, the screen showed the clear storage error, and Today, Feed, Progress and Profile all still worked, with no console errors.

I looked at the screenshots. The script isn't in the repo.

The tests cover:

- a new database
- running migrations twice
- a failed migration (rolled back, earlier data kept, recovers when fixed)
- a newer database
- one unfinished workout
- blank RIR, RIR 0 and 5, and rejected RIR 6, −1, 2.5 and text
- invalid values in every table
- kg and lb stored exactly (including 22.7)
- soft deletes, including a deleted workout disappearing from history, progress, per-exercise and live queries
- archived exercises still showing in old workouts
- set and exercise order, adding after a delete, and reordering (a check: removing the two-phase step makes 5 tests fail)
- routine edits and deletes not changing workouts
- paging with equal start times
- date ranges that cross a Monday-to-Sunday week and a new year, and a late-night workout whose UTC date is the next day

**Dependencies added:**

- `expo-sqlite` (`npx expo install`, ~58.0): the local database, already chosen in PROJECT.md. React Native has no database of its own. Part of the Expo SDK, runs in Expo Go and on web (with the Metro setup above).
- `expo-crypto` (`npx expo install`, ~58.0): `randomUUID()` for IDs made on the device. React Native has no secure random UUID, and `Math.random` isn't safe for IDs that must never clash during sync. Part of the Expo SDK, runs in Expo Go and on web.
- No test dependency: Jest uses Node's built-in `node:sqlite` (Node 22.5 or newer; we have 24). A small type file (`src/db/testing/node-sqlite.d.ts`) declares just the parts used, because the project's tsconfig loads only Jest's types.

**Known issues:**

- Not yet tested on a phone. Everything above was checked in Chrome on Windows. Untested: expo-sqlite in Expo Go on Android and iOS, data surviving an app restart on a phone, WAL mode, upper-case UUIDs from iOS being lowered, and the dev screen's layout on real devices.
- Tested in Chrome only. Firefox and Edge should work; Safari is expected to show the storage error, because it doesn't support `Cross-Origin-Embedder-Policy: credentialless`.
- A web deployment must send the same two headers (the Expo docs say so; `expo-router`'s `headers` option covers Expo Hosting). Not needed until we deploy web.
- Node prints "SQLite is an experimental feature" once per test file. It's harmless; `node:sqlite` is still marked experimental in Node 24.
- Positions can have gaps after deletes (0, 2, 3). Order is still correct, and the next reorder renumbers 0, 1, 2.
- `getSetsBetween` returns sets not done yet and the workout in progress too (raw data); the science functions must filter on `completedAt` and `setType`. `getSetsForExercise` returns done sets only.
- The sample is found by its notes text and exercise name. That's fine for a dev tool, but a real user could in theory type the same notes.
- The database doesn't check that a done set on an external-load exercise has a weight; that crosses tables. The logging screen (step 6) should require it.
- Drop sets and the training math: open as A7, settled in step 10.
- No `needs source` items in this step.

## Step 3.5: Final navigation and screen structure (2026-12-23, Ruhan)

Numbered from the 30-step plan. Built in two stages: three draft logo marks in the gallery, then, after Ruhan picked **C. Blocks**, the navigation built around it. No logging, database, accounts, messaging or charts.

**Built:**

- **Logo:** the Anvyl mark "Blocks", an anvil built from three separate blocks (face with horn, waist, base). One filled SVG path, one color, readable from 24 px to 200 px. The other two candidates (A. Profile and B. Monogram) were deleted; they're in commit `ffc7a72`.
- **Four tabs: Today, Feed, Progress, Profile.** Each has its own icon from a new icon set (one style: 24-unit grid, 2-unit round strokes) and a text label. The current tab has a bar above its icon and bold text.
- **Today:** only the large logo, which is the button, with a small "Start workout" label. Pressing it sinks it to 92% in 90 ms and springs it back, with a firm haptic on phones. The workout opens on release and never waits for the animation. With reduce motion on, only the color changes. It opens **Workout**, a full-screen placeholder above the tabs with a close button. A "Resume workout" state (a ring around the mark and a different label) is in the gallery; Today always shows Start until workouts exist.
- **Feed:** an empty state for friends' sessions. A messages button at the top right opens **Messages**, with Direct and Groups sections, each empty. No message box.
- **Progress:** in order: **Body map**, the hero (62% of the window height, at least 360 px), with a working Heat / Change switch, dashed space reserved for the map and a reserved week scrubber row. No body is drawn; step 13 builds it. Then **Lifts** (moved, held or stalled) and **Weekly score** (the former Strict tab), each with one honest empty line.
- **Profile:** photo placeholder, "No name yet" and "No streak yet" at the top, then a Sessions / Lifts switch. Sessions holds the old History empty state. Lifts has its own empty state and opens the **Exercise library** (the old Library tab). **Settings** (the old Settings tab) is a gear at the top right. The chosen view is kept in the URL (`/profile?view=lifts`), so refresh and the library's back button return to it.
- **Workout in progress bar:** built (`WorkoutBar`), shown only in the gallery until step 6.
- **Back and refresh:** every back or close button goes back one screen, or after a browser refresh or direct link, to the screen it opens from (listed in `src/navigation/routes.ts`).
- The old History, Library and Settings tabs are removed; `/history` now shows the not-found screen.
- No fake friends, messages, stats or scores. Sample values appear only in the gallery and are labelled.

**Files changed:**

- `src/components/logo/AnvylLogo.tsx`: the mark.
- `src/components/icons/Icon.tsx`: our icon set (today, feed, progress, profile, messages, settings, back, close, chevron).
- `src/components/IconButton.tsx`, `BackButton.tsx`: 44 px icon-only buttons with required screen-reader labels; back with a fallback.
- `src/components/SegmentedControl.tsx`: Heat / Change and Sessions / Lifts. Selected is filled and bold, not color alone.
- `src/components/TodayButton.tsx`, `WorkoutBar.tsx`: Today's logo button (Start and Resume) and the in-progress bar.
- `src/components/Screen.tsx`: optional `leading` (back or close) and `trailing` (top-right icon buttons) slots.
- `src/components/haptics.ts`: `heavyHaptic`, a medium impact for the logo press.
- `src/theme/tokens.ts`: logo, icon, avatar and hero sizes; the heavy-press scale and spring.
- `app/_layout.tsx`: the root stack with Workout (full screen), Messages, Settings, Library and the gallery above the tabs. Screen transitions are off with reduce motion.
- `app/(tabs)/_layout.tsx`, `index.tsx`, `feed.tsx`, `progress.tsx`, `profile.tsx`: the tabs. Removed `history.tsx`, `library.tsx`, `settings.tsx` from the tabs.
- `app/workout.tsx`, `messages.tsx`, `settings.tsx`, `library.tsx`: screens above the tabs.
- `src/navigation/tabs.ts`, `routes.ts`, `tabs.test.ts`: tab and stack route lists, with tests for order, unique names and back fallbacks.
- `app/dev/gallery.tsx`: logo, both Today button states, the workout bar, every icon, the icon button and the segmented control.
- `PROJECT.md`: a Navigation section; Strict renamed Weekly score and moved into Progress; Messages added as a planned feature after the feed (roadmap 4.6); the logo and icon rules; a note that this replaces the tabs in steps 2, 21 and 25.

**How to test:**

```sh
git fetch
git switch step/3.5-navigation
npm install
npm test
npm run typecheck
npm run lint
npx expo start --clear
```

Use `--clear` once: a dev server that was already running before you switched branches can keep serving the old five tabs. Press `w` and open your browser's device toolbar (F12, then Ctrl+Shift+M) at 360 and then 430 px wide.

- Today: only the logo and "Start workout". Press and hold: it sinks; let go: it springs back and Workout opens over the whole screen, with no tab bar. Click × to close. Open it again and use the browser's back button. Go to http://localhost:8081/workout directly, refresh, and click ×: you land on Today.
- Feed: click the speech-bubble icon at the top right. Messages shows Direct and Groups, both empty. Click ‹ to go back. Refresh on /messages, then click ‹: you land on Feed.
- Progress: the Body map card fills most of the screen. Switch Heat / Change; the empty line changes. Scroll to Lifts and Weekly score.
- Profile: click Lifts (the URL gets `?view=lifts`), then Exercise library, then ‹: you're back on Lifts. Refresh: still Lifts. Click the gear for Settings, then ‹.
- Go to http://localhost:8081/history: it shows the not-found screen.
- Gallery (http://localhost:8081/dev/gallery): the logo at all sizes, Start and Resume buttons, the workout bar, the icons and the segmented control.
- Reduce motion: turn off Settings > Accessibility > Visual effects > Animation effects in Windows, reload, and hold the logo: it changes tone but doesn't shrink.

In Expo Go the same taps apply. Pressing the logo should also give a firm haptic thump, and Workout should slide up from the bottom.

**Checks done here:** tests (44 pass), type check, lint, Prettier, `npx expo-doctor` (20 of 20), Android and web bundles (`npx expo export`), and `npx @expo/agent-cli status`, which reports Expo Go compatible. In headless Chrome at exactly 360 and 430 px I ran a script that clicks through every route, close and back button, the browser back button, and a refresh on every route (78 checks, all passing, with no console errors or warnings), and I took screenshots of each screen. I also measured the logo while held: 200 px to 184 px with motion on, staying 200 px with reduce motion emulated. The script isn't in the repo; it lives outside it and needs Chrome. In the logo stage, the screenshots showed one problem, now fixed: on web, react-native-svg passed accessibility props to the page and React warned. Labels now go on a wrapping View.

**Dependencies added:**

- `react-native-svg` (installed with `npx expo install`, 15.16.0): draws the logo and icons. React Native has no way to draw vector shapes, and an icon font or images wouldn't let one mark scale from 24 to 200 px in any color. PROJECT.md already lists it for the body map. It is part of the Expo SDK, runs in Expo Go, and works on web.

**Known issues:**

- Not yet tested on a phone. All checks were in a browser: the logo haptic, Workout's full-screen slide-up, safe areas on notched phones, the Android back button, reduce motion on iOS and Android, and screen readers (TalkBack, VoiceOver) reading the tabs, icon buttons and segmented controls are all untested.
- The press feel (92% scale, spring speed 24 and bounciness 6, medium haptic) is a first guess; tune it on a phone.
- On iOS, the full-screen Workout can't be swiped down to close (gestures are off so a swipe can't end a workout by accident); the × is the only way. Check this is right once workouts are real.
- Profile shows "No name yet" and "No streak yet" because there are no accounts or streak math yet (streaks are step 2.4, assumption A2).
- The app icon, splash and favicon are still the Expo template's. They should use the new mark; that's not part of this step.
- The 30-step plan still isn't in the repo, so the step numbers 2, 6, 13, 21 and 25 mentioned here can't be checked against it.
- Earlier commits in this step don't all type-check on their own (the gallery still imported the deleted candidates until its own commit). The branch head is clean.
- No `needs source` items in this step.

## Step 3: Design system (2026-12-23, Ruhan)

Numbered from the developers' new 30-step plan, which replaces the PROJECT.md roadmap numbers (noted there). It covers roadmap step 1.2's theme and base components, but not tab icons. Built in two stages: a dev gallery comparing two directions ("Machined" and "Forged"), then the chosen one, **Forged**.

**Built:**

- A dark "Heat means work" theme in `src/theme/`: named tokens for color, a five-stop heat scale (for effort and progress only), spacing, type, radius, motion and layout. `useTheme()` returns it, and is built so a light scheme can be added later.
- Components in `src/components/`, all with typed props:
  - `Screen`: safe areas, scrolling, standard header, 640 px max width on web.
  - `Card`: default and pressable. The pressable one has a border and a chevron.
  - `Button`: primary and secondary; pressed, disabled and loading states that keep the same size.
  - `NumberStepper`: tap to step, hold to speed up, tap the number to type. Takes step, min, max and unit, with whole numbers for reps. It steps by 2.5 with no rounding errors, accepts a comma as the decimal mark, allows an empty value, shows a labelled error for invalid input, and has 56 px buttons.
  - `Chip`: default, selected (check mark) and disabled.
  - `InlineMessage`: warnings and errors, always with the word.
  - `AppText`: text styled from the type tokens.
- Motion: a tone change on every press, and a 90 ms shrink on cards and stepper buttons that is skipped when reduce motion is on. The action fires straight away and never waits for an animation. Stepper changes give a light haptic on phones and nothing on web.
- The five tabs are rebuilt with `Screen` and `Card`, each with a title and one honest empty-state line. The tab bar is dark; the current tab is shown by a bar and bold text, not color alone.
- `/dev/gallery` (development only, not a tab) shows every token, component and state. All values on it are labelled sample data.
- The design rules are written into PROJECT.md under "Design system rules".

**Files changed:**

- `src/theme/colors.ts`, `tokens.ts`, `index.ts`: tokens and `useTheme()`.
- `src/theme/contrast.ts` and `contrast.test.ts`: WCAG contrast math, and tests that every text color is at least 4.5:1 on every surface, and that disabled text, heat stops and outlines are at least 3:1. The tests caught two colors that fell short (dull ember and the outline color), and both were brightened.
- `src/theme/useReducedMotion.ts`: reads the system reduce-motion setting.
- `src/components/stepperValue.ts` and `stepperValue.test.ts`: pure stepper logic (step, snap to grid, limits, parse typed input, error text, hold timing) with 25 tests. It uses integer thousandths internally so 2.5 steps never drift.
- `src/components/AppText.tsx`, `Screen.tsx`, `Card.tsx`, `Button.tsx`, `NumberStepper.tsx`, `Chip.tsx`, `InlineMessage.tsx`, `usePressScale.ts`, `haptics.ts`: the components.
- `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/*.tsx`: dark stack and tab bar; the rebuilt screens.
- `app/dev/gallery.tsx`: the gallery. It redirects to the app in a production build.
- `app.json`: `userInterfaceStyle` set to dark, and a dark background color.
- Removed `src/components/PlaceholderScreen.tsx` (replaced by `Screen`) and the stage 1 draft `src/theme/directions.ts`.
- `PROJECT.md`: design system rules, the numbering note, `app/dev/` in the folder plan, and how animation is done for now.

**How to test:**

```sh
git fetch
git switch step/3-design-system
npm install
npm test
npm run typecheck
npm run lint
npx expo start
```

Press `w` to open http://localhost:8081 in a browser.

- Click through all five tabs. Each shows a title and one line saying what's missing, on a dark background. The current tab has a bar above its label.
- Go to http://localhost:8081/dev/gallery.
- Steppers: click + and − on Weight; it moves by 2.5. Hold + on Reps; it speeds up. Click a number and type `8.5` into Reps, `999` into Weight, and `abc`: each shows "Error: Not changed …". Type `102,5` into Weight; it becomes 102.5. Clear the field; it shows "Empty". The "At maximum" + and "At minimum" − are dimmed and do nothing.
- Buttons: press and hold to see the pressed state. Click `Load "Save set"`; the Save set button shows a spinner and does not change size.
- Chips: select Back, then Chest. The disabled chip does nothing.
- To check reduce motion on Windows, turn off Settings > Accessibility > Visual effects > Animation effects, reload, and hold a stepper button: it should no longer shrink.
- Use your browser's device toolbar (F12, then Ctrl+Shift+M) at 360 and 430 px wide.

In Expo Go, the same taps apply, and stepper taps should give a light haptic tick.

**Checks done here:** tests (40 pass), type check, lint, `npx expo-doctor` (20 of 20), Android and web bundles (`npx expo export`), and `npx @expo/agent-cli status`, which reports Expo Go compatible. I screenshotted the gallery and all five tabs in headless Chrome at exactly 360 and 430 px, and clicked through the stepper, typing, hold-to-repeat and loading-button checks above in that browser. The screenshots showed five weak details, now fixed:

1. An empty stepper showed a heavy dash that looked like a minus sign. It now says "Empty".
2. Stepper labels sat as close to the row above as to their own. The spacing now groups each label with its row.
3. Disabled primary and secondary buttons looked identical. The secondary one now stays outlined.
4. A pressable card was told apart from a plain one only by a faint border. It now has a chevron too.
5. A long gallery label wrapped awkwardly at 360 px. It's shorter now.

**Dependencies added:**

- `expo-haptics` (installed with `npx expo install`): the light tick on stepper changes. React Native has no haptics API of its own. It is part of the Expo SDK, already listed in PROJECT.md's tech stack, and runs in Expo Go. On web we skip calling it.

**Known issues:**

- Not yet tested on a phone. All checks so far were in a browser: haptics, the phone keyboards for typing numbers, safe areas on notched phones, reduce motion on iOS and Android, and screen readers (TalkBack, VoiceOver) are all untested.
- Large font sizes were only roughly checked: I scaled every font to 150% in the browser, which doesn't match how phones scale. Stepper rows still fit. Check with the phone's largest text setting.
- The tabs still have no icons; only the labels show. We need our own icon set or a dependency decision.
- Hold-to-repeat timing (400 ms before the first repeat, then speeding up to every 50 ms) is a guess, so tune it on a phone. Typed values off the step (such as 61.3 with a 2.5 step) are kept as typed; the next + or − snaps to the step.
- The full 30-step plan isn't in the repo yet. PROJECT.md notes the numbering change, but its roadmap table still shows the old phases.
- Stage 1's comparison (Machined vs Forged) isn't kept in the app; the commit history has it (`154bd18`).
- No `needs source` items in this step.

## Step 1.1: Scaffold Expo app (2026-12-23, Ruhan)

Ruhan asked for this as "Step 2". The work matches roadmap step 1.1, plus the placeholder tab layout taken from 1.2, so it is logged as 1.1 and the roadmap now says so.

**Built:** an Expo SDK 58 app with strict TypeScript and Expo Router. It opens on a bottom tab bar with five placeholder screens: Today, History, Progress, Library and Settings. ESLint (with Prettier as a lint rule), Prettier and Jest are set up, and one sample test passes. It also runs on the web with `npx expo start` (press `w`). The Android and web bundles build (`npx expo export --platform android` and `--platform web`), `npx expo-doctor` passes 20 of 20 checks, and `npx @expo/agent-cli status` reports the app as Expo Go compatible.

**Files changed:**

- `package.json`: entry point `expo-router/entry`; scripts `start`, `web`, `test`, `typecheck`, `lint`, `format`, `format:check`; Jest preset `jest-expo`. The template's `ios` and `android` scripts were removed because they try to open a simulator or emulator, which we don't use.
- `app.json`: name "Anvyl", deep-link scheme `anvyl`, Expo Router plugin, typed routes.
- `tsconfig.json`: `strict: true`, Jest types.
- `eslint.config.js`, `.prettierrc.json`, `.prettierignore`: lint and format config. Prettier skips Markdown so it doesn't reflow our docs.
- `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/*.tsx`: root stack, tab bar and one placeholder screen per tab.
- `src/navigation/tabs.ts`: the list of tabs and their order, which the tab layout reads.
- `src/navigation/tabs.test.ts`: the sample test. It checks the five tabs, their order, and that the app opens on Today.
- `src/components/PlaceholderScreen.tsx`: shared "Coming soon" screen.
- `assets/`: the template's icon and splash images, to be replaced with our own.

**Folder structure:**

```
app/                    Expo Router screens. Every file here is a route.
  _layout.tsx           Root layout: a stack that holds the tabs.
  (tabs)/               The brackets make a group: it sets the layout, not the URL.
    _layout.tsx         The bottom tab bar.
    index.tsx           Today (index is the tab the app opens on).
    history.tsx
    progress.tsx
    library.tsx
    settings.tsx
assets/                 App icon, splash and favicon images.
src/                    Everything that is not a route. Nothing here becomes a screen.
  components/           Shared UI. PlaceholderScreen for now.
  navigation/           Tab list (tabs.ts) and its test.
docs/                   PROGRESS.md.
eslint.config.js        ESLint rules (Expo's config plus Prettier).
.prettierrc.json        Prettier settings: single quotes, 100-character lines.
app.json                Expo config: name, icons, scheme, plugins.
tsconfig.json           TypeScript settings (strict).
package.json            Dependencies and npm scripts.
```

Keep non-route code out of `app/`, because Expo Router turns every file there into a screen. Tests sit beside the file they test, named `*.test.ts`. The other folders in PROJECT.md's folder plan (`src/science/`, `src/db/`, `src/state/`, `src/theme/`, `src/content/`) get created by the steps that first need them.

**How to test:**

In a browser (no phone needed):

```sh
git fetch
git switch step/1.1-scaffold
npm install
npm test
npm run typecheck
npm run lint
npx expo start
```

When the dev server is up, press `w` in the terminal to open the app in your browser (or go to http://localhost:8081). It opens on "Today". Click each tab along the bottom (History, Progress, Library, Settings); each shows its name and "Coming soon".

On a phone, check once: in Expo Go on each phone, the app's settings should show that it supports SDK 58. If not, update Expo Go from the Play Store or App Store.

Then run `npx expo start` as above. It prints a QR code in the terminal. Put the phone on the same Wi-Fi as the computer, then:

- Android: open Expo Go and tap "Scan QR code".
- iPhone: scan the QR code with the Camera app and tap the banner to open it in Expo Go.

If Windows Firewall asks about Node.js, allow it on private networks. If the phone can't connect (for example on school or public Wi-Fi), stop the server and run `npx expo start --tunnel` instead; it may ask to install `@expo/ngrok` the first time.

In Expo Go: the app opens on "Today". Tap each tab along the bottom (History, Progress, Library, Settings); each shows its name and "Coming soon".

**Dependencies added:** all installed with `npx expo install` at the versions SDK 58 expects. All run in Expo Go.

- `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `expo-linking`, `expo-constants`: Expo Router and the packages its install guide requires. Router is our chosen navigation.
- `react-dom`: Expo Router's web code lists it as a peer. Without it, npm pulled in `react-dom` 19.3.1, which conflicts with the SDK's `react` 19.3.0 and blocked further installs. Pinning it to the SDK's version fixes that. The phone app does not use it.
- `react-native-web`: renders React Native components in a browser, so the app runs on the web. Expo Router needs it for web; without it the web bundle fails with "Unable to resolve react-native-web". It is plain JavaScript that only loads on web, so Expo Go is unaffected (`npx @expo/agent-cli status` still reports it compatible).
- Dev only: `jest`, `jest-expo`, `@types/jest` (tests with Expo's mocks); `eslint`, `eslint-config-expo` (linting); `prettier`, `eslint-config-prettier`, `eslint-plugin-prettier` (formatting, enforced through lint).

**Known issues:**

- Not yet tested on a phone. The Android bundle builds, but nobody has opened the app in Expo Go yet. Both of us need to, and to check that our Expo Go supports SDK 58.
- Web: I checked that `npx expo start` serves the page and bundles the web app with no errors. I did not look at it in a browser; Ruhan is checking that tonight.
- Tabs have no icons and use default light styling. Theme, icons and dark mode belong to step 1.2.
- App icon and splash are still the Expo template's images.
- `npm audit` reports 35 vulnerabilities (16 high), all inside Expo's own build tooling (`@expo/cli`, `@expo/config` and their dependencies). `npm audit fix --force` would move packages off the SDK 58 versions, so it was not run. Check again when Expo ships a patch release.
