# Progress log

Newest entry first. The entry format is in [AGENTS.md](../AGENTS.md#progress-entry-format).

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
