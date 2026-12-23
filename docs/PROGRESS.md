# Progress log

Newest entry first. The entry format is in [AGENTS.md](../AGENTS.md#progress-entry-format).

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
