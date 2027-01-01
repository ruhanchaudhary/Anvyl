# Anvyl

Anvyl is a mobile app for science-based lifters. The name is provisional.

**Repo:** https://github.com/ruhanchaudhary/Anvyl (replaces the earlier `SBL-app` repo)

**Pitch:** "Latent for lifting." Friends see when you're training, every workout ends with a shareable card, and underneath sits a coach that explains itself.

**Team:** two student developers, Advaid Menon (`@AdvaidMenon`) and Ruhan Chaudhary (`@ruhanchaudhary`). Neither has a Mac.

This file is the source of truth for what we are building. [AGENTS.md](AGENTS.md) says how to work on it, and [docs/PROGRESS.md](docs/PROGRESS.md) says what is done.

## Vision and goal

- **First-year goal:** active users, not revenue. When two options compete, pick the one that gets people logging again next week.
- **Simple for any lifter:** someone who has never heard of RIR can log a workout without reading anything.
- **Deep for science-based lifters:** every suggestion, score and diagnosis can be opened to show the numbers and reasoning behind it.

## Core features

### (a) Live sessions
Friends and small crews (up to 20 people) can see when someone is training, and can send kudos and nudges.

- Kudos: a one-tap reaction to a live or finished session.
- Nudge: a prompt to a friend to go train.
- Live view shows who is training, elapsed time and the current exercise. Weights and reps appear only on the finished card. *(Assumption A1)*

### (b) End-of-session card
A Spotify-Wrapped-style recap, shareable as an image. It shows:

- every set as weight x reps @ RIR
- total volume
- hard sets per muscle
- the streak
- session photos, if the user adds any

Video is never required. Nutrition never appears on the card.

### (c) Set logging
Every set records weight, reps and reps in reserve (RIR). Logging must be fast, work one-handed and work with no connection.

### (d) Suggestions
The app fills in the weight and reps of each working set, with a short reason one tap away. **Suggestions come from past sessions, not from the set just done** (decided 2026-12-31). Example: "105 × 6+ · 12 and 12 at 100 lb, 2 left." They never feel like a tutorial: no cards, pop-ups, tips or extra taps, and no words but the engine's.

### (e) Plateau Doctor
Detects stalled lifts, names the likely cause and shows the evidence. The causes it can name:

| Cause | Evidence shown |
| --- | --- |
| Effort | RIR on recent sets of that lift |
| Weekly hard sets | Effective sets per week for the muscles involved |
| Rep ranges | Spread of reps used on the lift |
| Frequency | Sessions per week that train the lift or muscle |
| Missed sessions | Sessions completed against the weekly goal |
| Nutrition | Trend in the four daily numbers, if entered |

It says "likely", never "certainly". If there is too little data, it says so and does not guess.

### (f) Muscle body map
A glowing body map driven by weekly effective sets per muscle, as defined under "Training math definitions".

It can show a male or a female body, front and back; dragging sideways turns it. Users choose under "Body shown" in Settings (default male); onboarding (step 26 of the 30-step plan) will ask too. The choice only picks the drawing: it never changes any training math. Settings also has Lite mode, a simpler glow for slower phones.

The same figure shows an exercise's muscles, on every exercise page and in the custom exercise form, where tapping picks them. There it uses the level colors, never heat.

### (g) Weekly score (formerly the Strict tab)
Scores the week against science-based lifting principles. Each principle shows its own result, so the total is never a mystery number. Draft principles: effort, weekly sets per muscle, frequency, rep ranges, progression and consistency. Since step 3.5 it is a section of the Progress tab, not a tab of its own.

### (h) Daily nutrition
Four numbers a day, typed from the user's own diet app: calories, protein, carbs and fat. Optional. No food search, barcode scanning or meal logging.

### (i) Evidence cards
Short explanations of the science. We write and source the content ourselves. A card without a source checked by one of us does not ship.

### (j) Messages (planned, built after the feed)
Direct messages between friends and group chats, opened from the messages button at the top right of Feed. It needs accounts and friends, so it comes after the friend feed. Step 3.5 adds only the screen, with empty Direct and Groups sections and no message box.

## Navigation

Set in step 3.5. Four tabs, each with our own icon and a text label:

| Tab | What it holds |
| --- | --- |
| Today | Only the large burning anvil (cold until work is logged), which is the button, with a small "Start workout" label (or "Resume workout" when one is open). No cards or stats. It opens the workout full screen. |
| Feed | Friends' sessions. A messages button at the top right opens Messages (Direct and Groups). |
| Progress | In order: the body map (the hero, most of the first screen, with a Heat / Change switch and a week scrubber), Lifts (what moved, held or stalled), and the Weekly score. |
| Profile | Name, photo and streak, then two views: Sessions (past workouts) and Lifts (best and recent numbers per exercise). Settings is a gear at the top right. The exercise library opens from Lifts. |

Screens above the tabs (they cover the tab bar): Workout (full screen, with a close button), Messages, Settings and Exercise library (with a page per exercise, and forms to create and edit one), and the split screens (choose a split, make or edit one, pick a day's exercises). Their routes and their back fallbacks are listed in `src/navigation/routes.ts`; the tabs are in `src/navigation/tabs.ts`.

- While a workout is open, a "Workout in progress" bar (`WorkoutBar`) with its length sits directly above the tab bar and reopens it. The anvil lifts out of the bar, or out of Today's anvil on Today. The bar also shows a running rest.
- The active set shows the last finished workout with that exercise on one line that scrolls sideways, with the matching set marked. A suggestion's note ("Up 5 lb") sits in the Weight label's row; tapping it swaps that line for the target and why. The rest timer sits under "Log set", and its place is kept when none runs, so the button doesn't move. `RestKeeper` (in the root layout) brings a rest back after a restart and says once when it ends: a haptic if the app is in front, else a local notification.
- Closing a workout leaves it running. Finishing shows a short summary at `/workout?done=<id>`, so a refresh shows it again.
- With no workout open, the workout screen first asks what to do today: the days of the split in use with the next one filled in (rest days are shown but can't be started), or, before there is a split, "Choose a split", "Make your own" and "Start without a split". The workout is created only when a day is picked, so closing leaves nothing behind.
- Pressing the anvil on Today lifts it to the top of the workout while the logging rises below it; closing reverses it. The workout covers the tabs, and its frame is `WorkoutStage`.
- Every back or close button still works after a browser refresh or a direct link: with nothing to go back to, it goes to the screen it opens from.
- Profile > Sessions lists finished workouts by week under a calendar that stays pinned. Only a tap on a day moves the list, and only dragging the list moves the calendar, so neither can set the other off. Heat is worked out with the end time as "now" (`finalHeat`). In lists, use the still `HeatAnvil`, never a Skia canvas per row.
- "Year" in the calendar zooms out to all twelve months on one screen (`YearView`). A tap on a month opens it in the calendar and doesn't move the list.
- A row opens that workout's page (`record/[id]`). Its anvil flies from the row to the header in under 0.4 s, and back. The page only reads until something is tapped. It never shows or edits the workout in progress.
- **Correcting a past workout** goes through `src/db/pastWorkout.ts`. Each delete returns the IDs of the rows it removed, and undo restores only those. A missed set takes the time of the exercise's last set. Moving the day moves the sets too; correcting only an hour leaves them. The date follows the start, by as many days as the start moved.
- Profile keeps its current view in the URL (`/profile?view=lifts`).

## Training math definitions

All of this lives in pure functions in `src/science/`.

| Term | Definition |
| --- | --- |
| Working set | A completed set that is not a warm-up or a drop set |
| Effective set (shown as "hard set") | A working set of at least 1 rep at RIR 4 or less |
| Set credit | 1.0 for each primary muscle, 0.5 for each secondary muscle, whatever its level |
| Weekly effective sets | Sum of set credit per muscle over one week |
| Drop set | Counts toward volume, but not toward effective sets or e1RM (A7, decided 2026-12-31) |
| Total volume | Sum of weight x reps over working and drop sets, doubled for weights entered per hand. Bodyweight lifts count only added weight (A5, decided 2026-12-31), and assisted lifts count nothing |
| Estimated 1RM (e1RM) | Epley: weight x (1 + (reps + RIR) / 30), from working sets with external weight and reps + RIR of 12 or fewer. Only for comparing a lift with itself |
| e1RM trend | Each training day's best e1RM, smoothed over time with a half-life of 14 days |
| Week | Monday to Sunday by local date (A3, decided 2026-12-31) |
| Next session | What `suggestNext` suggests for an exercise, from its last sessions and today's targets. Product rules, `needs source` |

[docs/SCIENCE.md](docs/SCIENCE.md) has the formulas, examples, weaknesses and sources. Every screen uses these functions and never repeats the math.

Cutoffs go in one constants file, `src/science/constants.ts`, each with its reason and a source or `needs source`. That includes later ones, such as target sets per muscle, what counts as a stall and rep-range bounds. Heat has its own numbers beside its code. Those without a source are product defaults, not scientific claims, until one of us attaches a real one.

## Design direction

- Visually rich, not a spreadsheet.
- Dark-first.
- Haptics on key actions: completing a set, finishing a session, sending kudos.
- Smooth animations that never delay logging.
- A weekly streak flame.
- Our own visual identity. Copy no other app's screens, colors or icons. "Latent" and "Spotify Wrapped" are shorthand for the team, not design references or marketing copy.
- Respect the system reduce-motion setting. Never use glow or color as the only signal; pair it with a number or label.

### Design system rules (step 3, "Forged")

Anvyl should feel like a precision instrument: calm, exact, fast, serious. Not a neon gym app, a spreadsheet or a generic dark template. Everything below lives in `src/theme/` and `src/components/`; the dev-only gallery at `/dev/gallery` shows every token, component and state.

**Heat means work.**

- The interface is cool, near-black steel with quiet neutral text.
- The heat scale (`colors.heat`, five stops from dull ember through orange to pale white-hot) is only for training effort and progress. Never use it for decoration, headings or ordinary buttons. Heat always sits next to a number or label.
- An exercise's muscles use `colors.muscleLevel` instead: cyan for Primary, green for Secondary 1, violet for Secondary 2 (approved by Ruhan, 2026-12-24). They glow steadily, never pulse, and always sit next to the level's name. Never use them for effort.
- Exercises in the user's split use `colors.highlight` (red) for a star and an outline, always with the words "In your split". Only the exercises of the day being trained get it. It is not a heat stop and not the error color. Use it for nothing else, and never for text.
- Unheated metal in the body map and the anvil uses `colors.steel`. Its `firstGlow` (dull red) sits below the coolest heat stop.
- Primary buttons are pale steel (`colors.primary`). Secondary buttons are outlined.
- Warnings (`colors.warning`) and errors (`colors.danger`) have their own colors and always show the word "Warning" or "Error" (use `InlineMessage`).

**Numbers are the heroes.** Use the `number` and `numberSmall` type styles: large, bold, with tabular (fixed-width) digits so values don't shift as they change. Labels and units are small and quiet (`label`, `unit`, muted tone).

**Shape and space ("Forged").** An 8-point spacing grid (`space`), softly rounded cards (`radius.card`, 16), and round buttons, chips and stepper buttons (`radius.pill`). Depth comes from surface tone (`bg` < `surface` < `surfaceRaised`) and thin borders. No gradients on cards, no glassmorphism, no heavy shadows, no emoji icons, and never a Card inside a Card.

**Tokens only.** Screens and components take every color, size, spacing, radius and duration from `useTheme()`. No hard-coded style values in screens. Dark is the only scheme for now; add light as another `ColorScheme` object and choose it in `useTheme()`.

**Components.** Build screens from `Screen` (safe areas, scrolling, header with optional back button and top-right icon buttons, 640 px max width on web), `Card` (default or pressable), `TextField`, `Button` (primary or secondary; pressed, disabled and loading never change its size), `NumberStepper` (weight and reps), `Chip` (default, selected, disabled), `SegmentedControl` (switching views of one screen), `IconButton` and `BackButton`, `InlineMessage` and `AppText`. Use `AppText` instead of a bare `Text`. `TodayButton` and `WorkoutBar` are single-purpose (see Navigation).

**Logo and icons.** The Anvyl mark is "Blocks": an anvil built from three separate blocks (face with horn, waist, base), in `src/components/logo/AnvylLogo.tsx`. It is one color only and reads from 24 px to 200 px. Icons are our own (`src/components/icons/Icon.tsx`), all in one style: a 24-unit grid, 2-unit round strokes, no fill. Icons are decorative; the control around them carries the screen-reader label, and tab icons always have a text label too.

**Touch and motion.**

- Stepper buttons are at least 56 px; every other target at least 44 px.
- Press feedback starts on touch and never delays the action: a tone change, plus a short shrink on cards and stepper buttons. With reduce motion on, there is no shrink.
- A light haptic on stepper changes on phones (`stepHaptic`), and nothing on web. Logging a set gives a firmer one at lower RIR (`setHaptic`).
- Logging a set that reaches a heat level for the first time in a workout plays one hammer strike (`burstHaptic`, sparks, a kick), instead of the set haptic. The rules are in `src/science/levelUp.ts`. Time, edits, undo and resuming never play it.
- The end of a rest is three even knocks (`restHaptic`). It waits for a haptic that is playing, and logging a set cuts it short.
- From Blazing up, the workout's background breathes with a dull ember glow (`src/visuals/backdrop/`), in time with the anvil: about every 4 seconds at Blazing and 2 at White-hot. It fades between states over 3 seconds. Nothing may flash near 3 times a second. Text and outlines stay at 4.5:1 at its brightest, so inside the workout outlines use `colors.borderOnGlow` (through `glowTheme`).
- The anvil's heat during a workout comes only from `src/science/workoutHeat.ts`. A set's heat and flare depend on its RIR and on its place within its exercise: 100%, 90%, 65%, 20%, then nothing. Warmups take no place. From the 5th set there is only a light haptic. Never tell the user those sets are wasted. Its numbers and level names (Cold, Warm, Hot, Blazing, White-hot) are product choices, not science, and the level is always shown in words.

**Accessibility.**

- Normal text is at least 4.5:1 against every surface it sits on; disabled text, heat stops and outlines at least 3:1. `src/theme/contrast.test.ts` checks this, so a new color must pass it.
- Every control has a screen-reader label. Never show meaning by color alone: selected chips have a check mark, the current tab has a bar and bold text, and errors have a word.
- Layouts use minimum heights, not fixed heights, so they survive large font sizes. Hero numbers cap font scaling at 1.3× (`maxNumberScale`) so a stepper row still fits.

**Empty states.** One honest line saying what is missing. No fake stats, sample numbers or dead buttons outside the gallery; sample data in the gallery is labelled as sample.

## Tech stack

| Need | Choice |
| --- | --- |
| App | Expo + TypeScript (strict) |
| Navigation | Expo Router |
| Storage | expo-sqlite, local-first; expo-crypto for device-made UUIDs |
| State | Zustand |
| Animation | React Native's built-in `Animated` for small press feedback; react-native-reanimated when a step needs richer animation |
| Haptics | expo-haptics |
| Rest alerts | expo-notifications, only for local notifications planned on the phone. No remote push |
| Body map and burning anvil | @shopify/react-native-skia 2.14 (the version Expo SDK 58 recommends; don't move to Skia 3 before an SDK step). Used through `SkiaPart`: the anvil by `Anvil` on Today and in the workout, the body map by `MuscleMap` |
| Gestures | react-native-gesture-handler |
| Icons and logo | react-native-svg |
| Tests | Jest |
| Accounts and friend feed | Supabase, from Phase 4 |

**Local-first** means SQLite on the phone is the source of truth. Logging, the coach and the body map all work offline and without an account.

**Skia.** It is included in Expo Go. On web it is an 8 MB WebAssembly file that must load before any code that imports Skia, so every screen that uses it goes through `src/visuals/SkiaGate.tsx`. If it can't load, that screen says so and the rest of the app keeps working.

**Body artwork.** `src/visuals/artwork/` holds unmodified copies of the male and female map data from [Open Muscle Map](https://github.com/PerspicaciousGuy/Open-Muscle-Map), commit `df85e6c6cfecb14f66fd0b39a8d409a417cc6407`, under the MIT license. The license notice must stay with the files and appear in the app's acknowledgements before the artwork ships (step 26 or earlier). Only `src/visuals/body/` knows about the files, so the art can be replaced behind `BodyMap`. `src/visuals/body/muscleMap.ts` decides which of our 18 muscles each shape belongs to. Brachialis belongs to Biceps and shows half its heat, because we count it as half a set for biceps.

### Running and building

- Day to day, we test in Expo Go on real phones. Later, we build with EAS Build.
- **SDK:** start on Expo SDK 58. As of December 2026, the store version of Expo Go is reported to run only SDK 58. Check both phones before scaffolding. An SDK upgrade is always its own step.
- **Remote push notifications need a development build.** Nudges and kudos therefore start as in-app messages, and push comes in Phase 5.
- **iPhone builds** do not need a Mac with EAS Build, but installing on a device or using TestFlight needs a paid Apple Developer account.

### Folder plan

```
app/              Expo Router screens; thin, no training math
app/dev/          Development-only routes (design gallery, database, visual lab); redirect away in production
assets/           App icon, splash and favicon images
src/navigation/   Route lists and other navigation config
src/science/      Pure training math, with unit tests beside it
src/db/           Schema, migrations, queries
src/state/        Zustand stores
src/components/   Shared UI
src/theme/        Colors, type, spacing, motion
src/library/      Exercise search, form logic and labels
src/splits/       Split presets, and the rules for the next day and the exercise order
src/history/      Past workouts: what the list, calendar, year and page show, exact row heights, and loading
src/workout/      The live workout: loading and saving it, what Today shares with it, and the demo
src/visuals/      Body map and burning anvil (Skia), their artwork, and the lab
src/content/      Evidence cards
docs/             PROGRESS.md, and SCIENCE.md (the training math and its sources)
```

## Data model

The phone tables were settled in step 4 and live in `src/db/` (migrations in `src/db/migrations/`: 1 makes the tables, 2 adds the exercise library, 3 and 4 add settings, 5 adds more exercises, 6 adds splits, 7 lets split days share a list, 8 adds the rest timer, 9 adds suggestions). Screens use the typed repository in `src/db/index.ts` and never write SQL. Server tables are still a plan.

### Rules

- **IDs** are lower-case UUIDs made on the device (`expo-crypto`), so records can sync later without clashing.
- **Sync columns:** every table except `muscles`, `settings`, `rest_timer` and `schema_migrations` has `id`, `created_at`, `updated_at` and `deleted_at`. `settings` has `created_at` and `updated_at`.
- **Deletes are soft:** they set `deleted_at`. Deleting a workout also marks its exercises and sets, at the same time. Every query skips deleted rows, and anything whose workout is deleted.
- **Times** are UTC ISO text with milliseconds (`2026-12-23T18:04:05.123Z`). Each workout also stores the user's `local_date` (`YYYY-MM-DD`), and weeks and history use that date, never the UTC one.
- **Weight** is stored exactly as entered, with its unit (`kg` or `lb`). Saved data is never converted; conversion happens only in `src/science/`. A weight always has a unit, and no weight means no unit. What weight means depends on the exercise's load type:
  - external: the load lifted
  - bodyweight: extra weight added (empty means none)
  - assisted: the amount of assistance
- **RIR** is a whole number from 0 to 5, or blank. 5 means "5 or more". Blank is stored as empty and is never treated as 0.
- **A set being entered** in a workout is a row with no `completed_at`, after the exercise's done sets, and an exercise has at most one. It survives closing the app and counts for nothing. Finishing removes it, and exercises with no done sets.
- **A done set** needs reps, and an external lift also needs a weight above 0 (the app checks the weight; the database doesn't).
- **Undo** brings a soft-deleted set or exercise back to its old place.
- **Nothing calculated is stored:** no volume, bests, weekly sets, streaks, scores, workout intensity or duration. Duration is `ended_at` minus `started_at`.
- **The database enforces** valid values (`CHECK`s on `STRICT` tables), foreign keys (turned on every time it opens), and these rules:
  - At most one unfinished workout (`ended_at` empty), ignoring soft-deleted ones.
  - Positions are unique within a workout, exercise or routine, ignoring soft-deleted rows. Reordering runs in one transaction.
- **Suggestions** are made once, when an exercise is first opened in a workout, and never change, whatever happens to the history.
  - None is made once a working set is done, and only the first of an exercise listed twice gets one. A failed or late one never holds up logging or changes what was entered.
  - **RIR is never filled in from a suggestion.** It is what the lifter reports, and a guess would feed the engine false data.
  - Logging another weight ends it for that exercise, except heavier first sets, as many as last session had. Warmups never use or end it.
  - Whether one was followed is worked out from the sets (`src/science/suggestion.ts`), never stored, so a later correction counts. Totals are only on the development database screen, without sample workouts.
  - Deleting or restoring an exercise or workout takes its suggestion along. Finishing leaves out exercises with no done sets but keeps their suggestions, which count as not done.
  - Raise `PROGRESSION_RULES_VERSION` whenever the engine's rules change. A test fails if that is forgotten.
- **Migrations** are numbered, run once each, in a transaction with their log row in `schema_migrations`. A failed migration rolls back, stops later ones and shows an error. Nothing is ever wiped to recover. Never edit a merged migration; add the next number.
- **Archiving** an exercise only hides it from lists. Old workouts still show it. An exercise used in a workout or routine can't be deleted, only archived.
- **Built-in exercises** (248) come only from migrations, with fixed UUIDs that are the same on every device. They can be hidden, but not edited or deleted. To change one after release, add a migration. Their muscle mappings are our product judgment, not research.
- **Custom exercises** can be edited. Workouts don't copy muscles, so changing an exercise's muscles also changes how its past sets count, and the form says so before saving.
- **Secondary levels:** 1 works hard but isn't the target, 2 works less. Both count as half a set (decided in step 10).
- **Weight entry:** `total`, or `per_hand` for a pair (two dumbbells, or both sides of a cable crossover). A single dumbbell is a total. A barbell's total includes the bar.
- **Routines:** a workout started from a routine copies its exercises and targets, so editing or deleting the routine never changes history. `workouts.routine_id` is optional.
- **Splits:** an ordered set of 1 to 7 days (the app checks the 7; the database doesn't). Each day has a type: upper, lower, push, pull, legs, full body, rest or custom. `settings.active_split_id` is the one in use.
  - **Exercise lists** are routines. Days of the same type share one, until "Make this day different" gives a day its own copy ("Upper B"). Custom days each have their own, and rest days have none. A list that no day uses is deleted.
  - **Names:** a split names itself after its days ("Upper/Lower") until the user types a name. Clearing it goes back to that.
  - **Next day** is worked out, never stored: the first training day after the one last finished, going round and skipping rest. `workouts.split_day_id` says which day a workout was from, because days can share a routine.
  - **Presets** (`src/splits/presets.ts`) are not in the database. Choosing one copies it, once per preset; choosing it again returns to that copy. Resetting replaces its days with new ones. The exercises, 2 sets, rep ranges (6–12 compound, 10–15 isolation) and RIR 2 (for "1 to 2") are product defaults, `needs source`. Never call a split optimal.
  - **A workout always starts empty.** The day's exercises come first in "Add exercise", highlighted, and bring their targets, if any, when added.
  - **After the workout**, exercises with done sets that aren't on the day's list are offered for saving to it. Nothing is ever taken off a list because it was skipped.
  - Targets are only shown. A set exists only once it is entered.

### On the phone (SQLite)

| Table | Columns (plus the sync columns above) |
| --- | --- |
| `muscles` | key, name. Fixed list of 18, added by migration 1: chest, front_delts, side_delts, rear_delts, lats, upper_back, traps, biceps, triceps, forearms, abs, obliques, lower_back, glutes, quads, hamstrings, calves, adductors |
| `exercises` | name, nicknames (a JSON list of text), equipment (barbell, dumbbell, machine, cable, bodyweight, band, kettlebell, other), load_type (external, bodyweight, assisted), movement (compound, isolation), weight_entry (total, per_hand), load_increment (optional, above 0), load_increment_unit (required when there's an increment), is_custom, is_archived |
| `exercise_muscles` | exercise_id, muscle_key, role (primary, secondary), level (1 or 2 for secondary, empty for primary); each muscle once per exercise |
| `routines` | name, notes |
| `routine_exercises` | routine_id, exercise_id, position, notes, target_sets (1–20), target_rep_min and target_rep_max (1–100, min ≤ max), target_rir (0–5); targets optional |
| `splits` | name, preset_key (which preset it is a copy of; empty if made by hand; one copy per preset), auto_name (0 or 1: it names itself) |
| `split_days` | split_id, kind (upper, lower, push, pull, legs, full_body, rest, custom), routine_id (the exercise list; days may share it; empty only for rest), position |
| `workouts` | title, started_at, ended_at (empty while unfinished, not before the start), local_date, notes, audience (only_me, friends, everyone; default only_me), routine_id (optional), split_day_id (optional) |
| `workout_exercises` | workout_id, exercise_id, position, notes, and copied targets (target_sets, target_rep_min, target_rep_max, target_rir) |
| `sets` | workout_exercise_id, position, weight (0–9999), weight_unit, reps (0–999), rir (0–5 or blank), set_type (warmup, working, drop; default working), completed_at (empty until done; a done set needs reps) |
| `suggestions` | workout_exercise_id (at most one each), action, reason, weight, weight_unit, reps (a JSON list, one per set), target_rir, or_more (the reps are a minimum), top_sets (heavier sets last session), rir_logged, rules_version, and the words shown: target_text, note, why |
| `settings` | one row: weight_unit (default lb), weekly_session_goal (1–14, default 3), body_shown (male or female, default male), lite_mode (0 or 1, default 0), rir_explained (0 or 1, default 0), active_split_id (optional), rest_compound_seconds (15–900, default 180), rest_isolation_seconds (15–900, default 90), rest_alert (ask, on or off; default ask) |
| `rest_timer` | at most one row: workout_id, set_id (the set that started it; empty for the development button), ends_at. Only on this phone, and really deleted when the rest is skipped or its workout or set goes |
| `schema_migrations` | id, name, applied_at |

Not built yet: `workout_photos` (id, workout_id, local_uri) with the end-of-session card, and `nutrition_days` (local_date, calories, protein_g, carbs_g, fat_g) with nutrition. Muscles get a `body_map_region` when the body map needs one.

Evidence cards ship as content files, not database rows: id, title, body, topic, sources (title, authors, year, link), reviewed_by, reviewed_on.

On web, expo-sqlite needs a cross-origin isolated page. `metro.config.js` sends the two headers on every page for `npx expo start`, and any web host must send them too. Where that isn't possible (Safari, for example), screens that need storage show an error, and the rest of the app keeps working.

### Social model (plan only, nothing built)

Accounts, friends, followers, the feed and messages live on the server. The phone has no tables for them.

- Profiles are private or public, and start private.
- Friends are mutual: they see each other's posts and can message each other.
- Following is one-way, only for public profiles, and gives no messaging.
- Private profiles are seen by friends only. Public posts can appear in anyone's feed.
- Feed setting: friends and followed people only, or those plus public posts.
- A post's audience (`only_me`, `friends`, `everyone`) can narrow the profile setting, never widen it. On a private profile, `everyone` acts as `friends`.
- Live workout status is friends only.
- Blocking and reporting must exist before public posts launch.

### On the server (Supabase, Phase 4, draft)

| Table | Main fields |
| --- | --- |
| `profiles` | id, username, display_name, avatar_url, visibility (private, public; default private), feed_setting (friends_and_following, everyone) |
| `friendships` | requester_id, addressee_id, status |
| `follows` | follower_id, followee_id (followee's profile must be public) |
| `blocks` | blocker_id, blocked_id |
| `reports` | id, reporter_id, target (profile or post), reason, created_at |
| `crews` | id, name, owner_id |
| `crew_members` | crew_id, user_id, role (20 per crew, enforced on the server) |
| `live_sessions` | user_id, workout_id, started_at, current_exercise, last_seen_at (friends only, always) |
| `shared_workouts` | id, user_id, workout_id, card_data, audience, created_at |
| `kudos` | id, from_user_id, live_session_id or shared_workout_id |
| `nudges` | id, from_user_id, to_user_id, created_at |
| `messages` | planned with direct messages and group chats, between friends only |

Every server table uses row-level security. Only accepted friends and crew members can see a live session. Nutrition stays on the phone. A live session with no recent `last_seen_at` is treated as ended.

## Roadmap

One step is one coding session, one branch and one pull request. Owners alternate; swap freely, but update the table. The person who does not own a step reviews it.

**Numbering change (2026-12-23):** the developers now work from a 30-step plan whose numbers replace the step numbers below. Step 3 of that plan is the design system, which covers the theme and base components from 1.2 (done; see PROGRESS.md). The full 30-step plan is not in this repo yet. Until it is added here, the phases below still describe the order of work, but new progress entries use the 30-step numbers.

**Step 4 (2026-12-23): local storage.** Step 4 of the 30-step plan builds the SQLite tables, migrations and typed repository (the schema half of roadmap 1.3). Step 5 adds the starter exercise list, and step 10 is the training math step.

**Step 5 (2026-12-24): exercise library.** The built-in list, search and filters, exercise pages and custom exercises. Step 5.5 replaces the muscle lists in the custom exercise form with a tappable body map. Step 6 reuses `ExerciseList` to pick exercises in a workout.

**Step 6 (2026-12-24): live workout.** Built in two stages. Stage 1: the anvil lifts from Today, basic logging, workout heat and a development demo. Stage 2: set types, editing with undo, reordering, resuming, the bar above the tabs and finishing. The final session card, last session's numbers, the rest timer and suggestions are later steps.

**Step 7 (2026-12-25): exercises, splits, heat per exercise, last session and rest timer.** One branch, built in four stages, each reviewed by Ruhan before the next:

1. 161 more built-in exercises, 248 in all (built).
2. Splits: an ordered set of 1 to 7 days, each a routine, with presets (built). **This was step 9 (routines) of the 30-step plan**, so step 9 is done.
   - 7.1: making a split on one screen, days that share a list, rest days, picking many exercises at once, and saving new exercises from a workout (built).
3. Workout heat that depends on a set's place within its exercise (built).
4. Last session's numbers beside the active set, and a rest timer with local notifications (built). This covers the previous-session half of roadmap 2.3.

**Step 8 (2026-12-31): workout history.** Two stages, each reviewed by Ruhan. Stage 1: Profile > Sessions, with the calendar (built). Stage 2: one workout's page, editing it, and the whole year on one screen, which Ruhan added (built). This covers the history half of roadmap 2.3. Step 10 reuses `countHardSets` in `src/science/hardSets.ts` for weekly sets.

**Step 9: routines.** Done as splits in step 7, stages 2 and 7.1. It has no entry of its own in PROGRESS.md.

**Step 10 (2026-12-31): training math.** Estimated 1RM and its trend, volume load and weekly effective sets, as pure functions with no screens yet (built). This covers the volume and effective-set half of roadmap 2.4; the streak is still to do. Settled A3, A5 and A7.

**Step 11 (2026-12-31): progression engine.** Suggests an exercise's next session, as pure functions and one query with no screens yet (built). This covers the math of roadmap 3.1. Load increments in kg stay at the default of 2.5 kg where an exercise has none in kg.

**Step 12 (2026-12-31): suggestions in the live workout.** The engine's suggestion is filled in, can be opened, changed and put back, and is saved for measuring (built). With step 11 this covers roadmap 3.1, which now means suggestions from past sessions.

**Step 6.1 (2026-12-25): workout feel.** Level-up bursts, the glowing background and the "Next exercise" button. No new features.

**Step 5.5 (2026-12-24): muscle picker.** Custom exercises pick their muscles on the body map, with a list as the alternative, and every exercise page shows the map. Adds the level colors, and Body shown and Lite mode in Settings (migration 3). Step 13 can reuse `MuscleMap` and `SkiaPart` to put the heat map in Progress.

**Step 5.25 (2026-12-24): visual lab.** A development-only screen, `/dev/visual-lab`, that proves the body map and the burning anvil before anything is built on them. Ruhan approved both on 2026-12-24, with the looks saved as `BODY_LOOK_DEFAULT` and `ANVIL_LOOK_DEFAULT`. Neither is in the real app yet. Step 5.5 uses `BodyMap` in the custom exercise form and on exercise pages, step 13 puts it in Progress, and step 26 (onboarding) adds the "Body shown" choice.

**Step 3.5 (2026-12-23): final navigation.** The "Navigation" section above is now the app's structure. It replaces the tabs planned in steps 2, 21 and 25 of the 30-step plan: History, Library and Settings are no longer tabs (sessions and lifts live in Profile, the library opens from Profile > Lifts, Settings from the gear), and Strict is the Weekly score section of Progress. Step 6 of that plan shows the "Workout in progress" bar and the "Resume workout" state for real, and step 13 builds the body map into the space Progress reserves for it. Direct messages and group chats come after the friend feed.

### Phase 1: Foundation

| Step | Work | Owner |
| --- | --- | --- |
| 1.1 | Scaffold Expo with strict TypeScript, Expo Router, ESLint, Prettier and Jest; bottom tabs with placeholder screens | Ruhan |
| 1.2 | Theme, tab icons and styling, and base components (done as step 3 of the 30-step plan, except tab icons) | Ruhan |
| 1.3 | SQLite schema, migrations and starter exercise list | Ruhan |

**Done when** the app opens in Expo Go on both phones and saved data survives a restart.

### Phase 2: Workout logging

| Step | Work | Owner |
| --- | --- | --- |
| 2.1 | Start, resume and finish a workout; pick exercises | Advaid |
| 2.2 | Log, edit and delete sets with weight, reps and RIR | Ruhan |
| 2.3 | Workout history and previous-session numbers | Advaid |
| 2.4 | Volume, effective sets and streak functions; basic end-of-session summary | Ruhan |

**Done when** both of us have logged a full week of real training in it.

### Phase 3: Coach and body map

| Step | Work | Owner |
| --- | --- | --- |
| 3.1 | Suggestions from past sessions, with reasons (done as steps 11 and 12 of the 30-step plan) | Ruhan |
| 3.2 | Muscle body map | Ruhan |
| 3.3 | Daily nutrition entry | Advaid |
| 3.4 | Plateau Doctor | Ruhan |
| 3.5 | Evidence cards | Advaid |
| 3.6 | Weekly score section of Progress (formerly the Strict tab) | Ruhan |

**Done when** every suggestion, score and diagnosis shows its reason and evidence.

### Phase 4: Friends, sharing and feel

| Step | Work | Owner |
| --- | --- | --- |
| 4.1 | Final end-of-session card, photos and image sharing | Advaid |
| 4.2 | Supabase accounts, including account deletion, and workout sync | Ruhan |
| 4.3 | Friends and crews | Advaid |
| 4.4 | Live sessions, kudos and in-app nudges | Ruhan |
| 4.5 | Streak flame, haptics and animation pass | Advaid |
| 4.6 | Direct messages and group chats (after the feed) | Unassigned |

**Done when** each of us can watch the other's session live and share a card outside the app.

### Phase 5: Polish and launch

| Step | Work | Owner |
| --- | --- | --- |
| 5.1 | Onboarding, empty states and accessibility | Ruhan |
| 5.2 | Development build with EAS; push for nudges and kudos | Advaid |
| 5.3 | Privacy policy, reporting and blocking, store listings | Ruhan |
| 5.4 | Beta with friends, fixes and store release | Both |

**Done when** people we don't know can install it and are still logging a month later.

## Later, not now

Do not build these, or groundwork for them, unless this file changes:

- Apple Health / Health Connect sync
- Importing from Hevy or Strong
- Lift videos
- Big leaderboards
- A paid tier

## Assumptions to confirm

These are our working defaults, not final decisions. When one is settled, move it into the section it affects and delete it here.

| ID | Assumption | Settle by |
| --- | --- | --- |
| A1 | Friends see status, elapsed time and current exercise live, not each set | 4.4 |
| A2 | The streak counts weeks in which the user hits their own session goal (default 3); rest days never break it | 2.4 |
| A4 | RIR can be left blank; that set counts toward volume but not effective sets, and the app says so | 2.2 |
| A6 | Users can hide any session from friends (a workout's audience `only_me`) | 4.4 |
