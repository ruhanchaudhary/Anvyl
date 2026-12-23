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
A glowing body map driven by weekly effective sets per muscle, as defined under "Training math definitions".

### (g) Strict tab
Scores the week against science-based lifting principles. Each principle shows its own result, so the total is never a mystery number. Draft principles: effort, weekly sets per muscle, frequency, rep ranges, progression and consistency.

### (h) Daily nutrition
Four numbers a day, typed from the user's own diet app: calories, protein, carbs and fat. Optional. No food search, barcode scanning or meal logging.

### (i) Evidence cards
Short explanations of the science. We write and source the content ourselves. A card without a source checked by one of us does not ship.

## Training math definitions

All of this lives in pure functions in `src/science/`.

| Term | Definition |
| --- | --- |
| Working set | A completed set that is not a warm-up |
| Effective set (shown as "hard set") | A working set at RIR 4 or less |
| Set credit | 1.0 for each primary muscle, 0.5 for each secondary muscle |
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

## Tech stack

| Need | Choice |
| --- | --- |
| App | Expo + TypeScript (strict) |
| Navigation | Expo Router |
| Storage | expo-sqlite, local-first |
| State | Zustand |
| Animation | react-native-reanimated |
| Haptics | expo-haptics |
| Body map | react-native-svg |
| Tests | Jest |
| Accounts and friend feed | Supabase, from Phase 4 |

**Local-first** means SQLite on the phone is the source of truth. Logging, the coach and the body map all work offline and without an account.

### Running and building

- Day to day, we test in Expo Go on real phones. Later, we build with EAS Build.
- **SDK:** start on Expo SDK 58. As of December 2026, the store version of Expo Go is reported to run only SDK 58. Check both phones before scaffolding. An SDK upgrade is always its own step.
- **Remote push notifications need a development build.** Nudges and kudos therefore start as in-app messages, and push comes in Phase 5.
- **iPhone builds** do not need a Mac with EAS Build, but installing on a device or using TestFlight needs a paid Apple Developer account.

### Folder plan

```
app/              Expo Router screens; thin, no training math
assets/           App icon, splash and favicon images
src/navigation/   Route lists and other navigation config
src/science/      Pure training math, with unit tests beside it
src/db/           Schema, migrations, queries
src/state/        Zustand stores
src/components/   Shared UI
src/theme/        Colors, type, spacing, motion
src/content/      Exercise list, evidence cards
docs/             PROGRESS.md
```

## Draft data model

This is a draft. The step that builds a table settles its final shape and updates this section.

Rules:

- IDs are UUIDs created on the phone, so records can sync later without clashing.
- Synced tables also have `created_at`, `updated_at` and `deleted_at` (soft delete), in UTC.
- Weight is stored as entered, with its unit. Convert only in `src/science/`.
- Weekly sets, volume, streaks and scores are calculated from sets, never stored.

### On the phone (SQLite)

| Table | Main fields |
| --- | --- |
| `settings` | weight_unit, weekly_session_goal, haptics_on |
| `muscles` | id, name, body_map_region |
| `exercises` | id, name, equipment, load_type (external, bodyweight, assisted), is_custom |
| `exercise_muscles` | exercise_id, muscle_id, role (primary, secondary) |
| `workouts` | id, started_at, ended_at, local_date, title, notes, visibility |
| `workout_exercises` | id, workout_id, exercise_id, position |
| `sets` | id, workout_exercise_id, position, weight, weight_unit, reps, rir (may be blank), is_warmup, completed_at |
| `workout_photos` | id, workout_id, local_uri |
| `nutrition_days` | local_date, calories, protein_g, carbs_g, fat_g |

Evidence cards ship as content files, not database rows: id, title, body, topic, sources (title, authors, year, link), reviewed_by, reviewed_on.

### On the server (Supabase, Phase 4)

| Table | Main fields |
| --- | --- |
| `profiles` | id, username, display_name, avatar_url |
| `friendships` | requester_id, addressee_id, status |
| `crews` | id, name, owner_id |
| `crew_members` | crew_id, user_id, role (20 per crew, enforced on the server) |
| `live_sessions` | user_id, workout_id, started_at, current_exercise, last_seen_at, visibility |
| `shared_workouts` | id, user_id, workout_id, card_data, created_at |
| `kudos` | id, from_user_id, live_session_id or shared_workout_id |
| `nudges` | id, from_user_id, to_user_id, created_at |

Every server table uses row-level security. Only accepted friends and crew members can see a session. Nutrition stays on the phone. A live session with no recent `last_seen_at` is treated as ended.

## Roadmap

One step is one coding session, one branch and one pull request. Owners alternate; swap freely, but update the table. The person who does not own a step reviews it.

### Phase 1: Foundation

| Step | Work | Owner |
| --- | --- | --- |
| 1.1 | Scaffold Expo with strict TypeScript, Expo Router, ESLint, Prettier and Jest; bottom tabs with placeholder screens | Ruhan |
| 1.2 | Theme, tab icons and styling, and base components | Advaid |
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
| 3.1 | Next-set suggestions with reasons | Advaid |
| 3.2 | Muscle body map | Ruhan |
| 3.3 | Daily nutrition entry | Advaid |
| 3.4 | Plateau Doctor | Ruhan |
| 3.5 | Evidence cards | Advaid |
| 3.6 | Strict tab | Ruhan |

**Done when** every suggestion, score and diagnosis shows its reason and evidence.

### Phase 4: Friends, sharing and feel

| Step | Work | Owner |
| --- | --- | --- |
| 4.1 | Final end-of-session card, photos and image sharing | Advaid |
| 4.2 | Supabase accounts, including account deletion, and workout sync | Ruhan |
| 4.3 | Friends and crews | Advaid |
| 4.4 | Live sessions, kudos and in-app nudges | Ruhan |
| 4.5 | Streak flame, haptics and animation pass | Advaid |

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
| A3 | Weeks run Monday to Sunday | 2.4 |
| A4 | RIR can be left blank; that set counts toward volume but not effective sets, and the app says so | 2.2 |
| A5 | Bodyweight lifts count only added weight toward volume | 2.4 |
| A6 | Users can hide any session from friends | 4.4 |
