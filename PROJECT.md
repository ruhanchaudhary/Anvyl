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
- **Burning anvil:** during a workout the Anvyl mark heats up and pulses, using the heat scale, from a mix of workout length and how hard the sets are (RIR). The hottest level adds a faint rainbow mist. Friends who are training appear at the top of Feed, each with their burning anvil below their profile picture. The intensity formula is a product default, lives in `src/science/`, and is not a scientific claim.

### (b) End-of-session card
A Spotify-Wrapped-style recap, shareable as an image. It shows:

- every set as weight x reps @ RIR
- total volume
- hard sets per muscle
- the streak
- a body animation that glows, with haptics, to show which muscles were worked and how effectively

When posting, the user can add a caption, up to 5 photos, a video of up to 1 minute (step 22.5) and a song. Photos or video become the main part of the post; without them, the body animation is. All of these are optional. The song is picked through Apple Music, and a short clip plays inside the app; check Apple's current rules before building it. Nutrition never appears on the card.

### (c) Set logging
Every set records weight, reps and reps in reserve (RIR). Logging must be fast, work one-handed and work with no connection.

**Focus mode:** pressing the anvil on Today moves it to the top of the screen, the tabs disappear and logging takes over.

**Custom exercises:** the user taps muscles on the body map to say what an exercise works, and gives each one a level: primary, secondary 1 or secondary 2. Each level glows in its own color and has a text label. These are selection colors, not the heat scale, which stays reserved for training effort. *(Assumption A8)*

### (d) Next-set suggestions
The app suggests weight and reps for the next set, with a plain-English reason. Example: "Last set was 8 reps with 3 left, so add a little weight."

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
A glowing body map driven by weekly effective sets per muscle, as defined under "Training math definitions". It shows training done, not muscle growth, and says so. In Progress, the user drags across weeks to watch muscles heat up or cool down (Heat), or sees only what changed since the week before (Change).

It can show a male or a female body, front and back; dragging sideways turns it. Users choose under "Body shown" in Settings (default male); onboarding (step 26 of the 30-step plan) will ask too. The choice only picks the drawing: it never changes any training math. Settings also has Lite mode, a simpler glow for slower phones.

The same figure shows an exercise's muscles, on every exercise page and in the custom exercise form, where tapping picks them. There it uses the level colors, never heat.

**Active body map (planned, step 13):** Profile shows how recently each muscle was trained, while Progress shows work done per week. Hard sets add heat, and one easy set can't make a muscle white-hot. Heat fades smoothly by one level for every 2 days the muscle isn't trained. Wording: "Heat shows how recently you trained a muscle. It isn't a measure of muscle gained or lost." The rate is a product choice, not a scientific claim.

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

Screens above the tabs (they cover the tab bar): Workout (full screen, with a close button), Messages, Settings and Exercise library (with a page per exercise, and forms to create and edit one). Their routes and their back fallbacks are listed in `src/navigation/routes.ts`; the tabs are in `src/navigation/tabs.ts`.

- While a workout is open, a "Workout in progress" bar (`WorkoutBar`) with its length sits directly above the tab bar and reopens it. The anvil lifts out of the bar, or out of Today's anvil on Today.
- Closing a workout leaves it running. Finishing shows a short summary at `/workout?done=<id>`, so a refresh shows it again.
- Pressing the anvil on Today lifts it to the top of the workout while the logging rises below it; closing reverses it. The workout covers the tabs, and its frame is `WorkoutStage`.
- Every back or close button still works after a browser refresh or a direct link: with nothing to go back to, it goes to the screen it opens from.
- Profile keeps its current view in the URL (`/profile?view=lifts`).

## Training math definitions

All of this lives in pure functions in `src/science/`.

| Term | Definition |
| --- | --- |
| Working set | A completed set that is not a warm-up (whether drop sets count: *A7*) |
| Effective set (shown as "hard set") | A working set at RIR 4 or less |
| Set credit | 1.0 for each primary muscle, 0.5 for each secondary muscle, whatever its level |
| Weekly effective sets | Sum of set credit per muscle over one week |
| Total volume | Sum of weight x reps over working sets |
| Week | Monday to Sunday in the user's local time *(A3)* |

Cutoffs we have not sourced yet (target sets per muscle, what counts as a stall, rep-range bounds) go in one constants file, marked `needs source`. They are product defaults, not scientific claims, until one of us attaches a real source.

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
- The anvil's heat during a workout comes only from `src/science/workoutHeat.ts`. Its numbers and level names (Cold, Warm, Hot, Blazing, White-hot) are product choices, not science, and the level is always shown in words.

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
- **Remote push notifications need a development build.** Nudges and kudos can start as in-app messages; step 21 decides when to add push.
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
src/workout/      The live workout: loading and saving it, what Today shares with it, and the demo
src/visuals/      Body map and burning anvil (Skia), their artwork, and the lab
src/content/      Evidence cards
docs/             PROGRESS.md
```

## Data model

The phone tables were settled in step 4 and live in `src/db/` (migrations in `src/db/migrations/`: 1 makes the tables, 2 adds the exercise library, 3 and 4 add settings). Screens use the typed repository in `src/db/index.ts` and never write SQL. Server tables are still a plan.

### Rules

- **IDs** are lower-case UUIDs made on the device (`expo-crypto`), so records can sync later without clashing.
- **Sync columns:** every table except `muscles`, `settings` and `schema_migrations` has `id`, `created_at`, `updated_at` and `deleted_at`. `settings` has `created_at` and `updated_at`.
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
- **Migrations** are numbered, run once each, in a transaction with their log row in `schema_migrations`. A failed migration rolls back, stops later ones and shows an error. Nothing is ever wiped to recover. Never edit a merged migration; add the next number.
- **Archiving** an exercise only hides it from lists. Old workouts still show it. An exercise used in a workout or routine can't be deleted, only archived.
- **Built-in exercises** (87) come only from migrations, with fixed UUIDs that are the same on every device. They can be hidden, but not edited or deleted. To change one after release, add a migration. Their muscle mappings are our product judgment, not research.
- **Custom exercises** can be edited. Workouts don't copy muscles, so changing an exercise's muscles also changes how its past sets count, and the form says so before saving.
- **Secondary levels:** 1 works hard but isn't the target, 2 works less. Both count as half a set for now; step 10 decides whether that changes.
- **Weight entry:** `total`, or `per_hand` for a pair (two dumbbells, or both sides of a cable crossover). A single dumbbell is a total. A barbell's total includes the bar.
- **Routines:** a workout started from a routine copies its exercises and targets, so editing or deleting the routine never changes history. `workouts.routine_id` is optional.

### On the phone (SQLite)

| Table | Columns (plus the sync columns above) |
| --- | --- |
| `muscles` | key, name. Fixed list of 18, added by migration 1: chest, front_delts, side_delts, rear_delts, lats, upper_back, traps, biceps, triceps, forearms, abs, obliques, lower_back, glutes, quads, hamstrings, calves, adductors |
| `exercises` | name, nicknames (a JSON list of text), equipment (barbell, dumbbell, machine, cable, bodyweight, band, kettlebell, other), load_type (external, bodyweight, assisted), movement (compound, isolation), weight_entry (total, per_hand), load_increment (optional, above 0), load_increment_unit (required when there's an increment), is_custom, is_archived |
| `exercise_muscles` | exercise_id, muscle_key, role (primary, secondary), level (1 or 2 for secondary, empty for primary); each muscle once per exercise |
| `routines` | name, notes |
| `routine_exercises` | routine_id, exercise_id, position, notes, target_sets (1–20), target_rep_min and target_rep_max (1–100, min ≤ max), target_rir (0–5); targets optional |
| `workouts` | title, started_at, ended_at (empty while unfinished, not before the start), local_date, notes, audience (only_me, friends, everyone; default only_me), routine_id (optional) |
| `workout_exercises` | workout_id, exercise_id, position, notes, and copied targets (target_sets, target_rep_min, target_rep_max, target_rir) |
| `sets` | workout_exercise_id, position, weight (0–9999), weight_unit, reps (0–999), rir (0–5 or blank), set_type (warmup, working, drop; default working), completed_at (empty until done; a done set needs reps) |
| `settings` | one row: weight_unit (default lb), weekly_session_goal (1–14, default 3), body_shown (male or female, default male), lite_mode (0 or 1, default 0), rir_explained (0 or 1, default 0) |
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

These are the steps of the developers' 30-step plan, plus the extra steps added since. One step is one coding session, one branch and one pull request. The developer pastes a detailed prompt for each step; if it differs from this summary, follow the prompt and update this section.

Put your name in the Owner column when you start a step. The other developer reviews it, before or after the merge. The first scaffold is logged as "Step 1.1" in PROGRESS.md; it is step 2 here.

### Phase 1: Foundation

| Step | Work | Owner |
| --- | --- | --- |
| 1 | Project context files (done) | Ruhan |
| 2 | Expo app skeleton (done) | Ruhan |
| 3 | Design system (done) | Ruhan |
| 3.5 | Logo and final navigation (done) | Ruhan |
| 4 | SQLite tables, migrations and repository (done) | Ruhan |
| 5 | Exercise library: 87 built-in exercises, search, filters, custom exercises (done) | Ruhan |
| 5.25 | Visual lab: prove the glowing body map and the burning anvil on a development-only screen (done) | Ruhan |
| 5.5 | Muscle picker on the body map for custom exercises (done) | Ruhan |

**Done when** the app opens in Expo Go on both phones and saved data survives a restart.

### Phase 2: Workout logging

| Step | Work | Owner |
| --- | --- | --- |
| 6 | Focus mode and live logging: start, resume and finish a workout; log sets in 2 taps or fewer when values repeat; first version of the burning anvil (done) | Ruhan |
| 6.1 | Workout feel: level-up effects, background glow and a clear next-exercise button | Ruhan |
| 7 | Last session's numbers and the rest timer | |
| 8 | Workout history in Profile > Sessions, with editing | |
| 9 | Routines, with 3 starter routines | |
| 10 | Training math in `src/science/`, documented in `docs/SCIENCE.md` | |

**Done when** both of us have logged a full week of real training in it.

### Phase 3: Coach and body map

| Step | Work | Owner |
| --- | --- | --- |
| 11 | Progression engine | |
| 12 | Next-set suggestions in the workout, with reasons | |
| 13 | Active body map on Profile, and the body map in Progress: weekly glow, Heat / Change views and the week scrubber | |
| 14 | Strength trend charts | |
| 15 | Plateau Doctor | |
| 16 | Fatigue check-in and deload suggestions | |
| 17 | Weekly progress report | |
| 18 | Evidence cards (structure only; we write and source the content) | |

**Done when** every suggestion and diagnosis shows its reason and evidence.

### Phase 4: Friends, sharing and feel

| Step | Work | Owner |
| --- | --- | --- |
| 19 | Accounts, including account deletion, and cloud sync | |
| 20 | Friends, followers, crews, private and public profiles, blocking and reporting | |
| 21 | Feed, live friends with their burning anvils, kudos, nudges and notifications | |
| 21.5 | Direct messages and group chats, text only at first | |
| 22 | Session card and post: body animation, caption, up to 5 photos, song | |
| 22.5 | Optional video of up to 1 minute on posts | |
| 23 | Streak flame, haptics and motion pass | |
| 24 | Daily nutrition, and nutrition causes in Plateau Doctor | |
| 25 | Weekly score section of Progress | |

**Done when** each of us can see the other training live and share a card outside the app.

### Phase 5: Polish and launch

| Step | Work | Owner |
| --- | --- | --- |
| 26 | Onboarding | |
| 27 | Settings, data export, import and reset | |
| 28 | Quality pass: edge cases, performance, accessibility | |
| 28.5 | Security review: access rules, dependencies, backups, data privacy | |
| 29 | App identity, privacy policy and store assets | |
| 30 | EAS builds, testers and store submission | |

**Done when** people we don't know can install it and are still logging a month later.

## Later, not now

Do not build these, or groundwork for them, unless this file changes:

- Apple Health / Health Connect sync
- Importing from Hevy or Strong
- Videos that verify a lift
- Big leaderboards
- A paid tier

## Assumptions to confirm

These are our working defaults, not final decisions. When one is settled, move it into the section it affects and delete it here.

| ID | Assumption | Settle by |
| --- | --- | --- |
| A1 | Friends see status, elapsed time and current exercise live, not each set | 21 |
| A2 | The streak counts weeks in which the user hits their own session goal (default 3); rest days never break it | 23 |
| A3 | Weeks run Monday to Sunday | 10 |
| A4 | RIR can be left blank; that set counts toward volume but not effective sets, and the app says so | 6 |
| A5 | Bodyweight lifts count only added weight toward volume | 10 |
| A6 | Users can hide any session from friends (a workout's audience `only_me`) | 20 |
| A7 | Whether drop sets count as working sets, and as effective sets, in the training math. The database stores them as their own set type (`drop`) either way | 10 |
| A8 | Secondary 1 and secondary 2 both count 0.5 toward weekly effective sets; the levels only show which matters more | 5.5 |
