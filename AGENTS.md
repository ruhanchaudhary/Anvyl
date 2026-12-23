# Rules for every coding session

Each session starts in a fresh chat with no memory of the last one. Anything the next session needs must be in this repo.

## Before you start

1. Read [PROJECT.md](PROJECT.md) and [docs/PROGRESS.md](docs/PROGRESS.md).
2. Run `git status` and `git config user.name`. If there are uncommitted changes you did not make, stop and ask.
3. Identify the current step: the one the developer names, or else the first roadmap step in PROJECT.md with no entry in PROGRESS.md. If the developer's instructions differ from the roadmap, follow the developer and update the roadmap.
4. State the step in one sentence before editing. If it is unclear or conflicts with PROJECT.md, ask.

## Scope

- Do only the current step. Put other ideas or bugs under "Known issues" in PROGRESS.md.
- Do not build anything on the "Later, not now" list.
- Do not settle an item under "Assumptions to confirm" yourself. Follow the default, or ask.

## Code

- Keep TypeScript strict. No `any`, `@ts-ignore` or loosened compiler settings to get past an error.
- Put all training math in pure functions in `src/science/`, each with unit tests. Pure means no React, database, network, or reading the clock; pass dates in. Screens and stores call these functions and never repeat the math.
- Test edge cases: no data, blank RIR, warm-ups, RIR of exactly 4, mixed kg and lb, and week boundaries.
- Never edit a database migration that has been merged. Add a new one.
- Never commit secrets. A Supabase service-role key must never be in the app or the repo.

## Science

- Never invent research citations. That covers authors, titles, years, links, numbers and phrases like "studies show".
- Only use a source that a developer supplied or that you opened and read in this session. Record its link.
- If a claim or cutoff has no source, mark it `needs source` and say so in PROGRESS.md. Do not show it to users as science.
- A developer must check every source before an evidence card ships.

## Dependencies

- Never add a dependency without stating why: what it does, why the current stack can't do it, and whether it runs in Expo Go. Record the reason in PROGRESS.md.
- Install app packages with `npx expo install`, so versions match the Expo SDK.
- Do not upgrade the Expo SDK unless that is the step.

## Expo Go

- Everything must run in Expo Go unless the step says a development build is needed.
- If a step turns out to need a development build, stop and ask.
- We have no Mac. Do not suggest Xcode, the iOS Simulator or local iOS builds.

## Design

- Follow "Design direction" in PROJECT.md. Copy no other app's screens, colors or icons.
- Take colors, spacing and motion from `src/theme/`, not hard-coded values.

## Git and shared ownership

Two people own this project, and the history should show truthfully who did what.

- Never commit straight to `main`. Use one branch per step, named like `step/2.2-log-sets`.
- Commit as the developer running the session, using their existing git identity. Never change the git name or email, and never attribute work to someone who did not do it.
- In a cloud session the git identity may be Claude's. Leave it as it is, and credit the developer who directed the work with a `Co-authored-by:` line.
- Otherwise, add `Co-authored-by:` for the other developer only when they really worked on that commit.
- Make small commits that each do one thing. Message format: `type: what changed`, with type one of `feat`, `fix`, `test`, `docs`, `refactor`, `chore`.
- Open one pull request per step. The other developer tests it on their phone, reviews it and merges it.
- Merge with a merge commit, not a squash, so individual commits survive.
- Never force-push a shared branch, rewrite merged history or backdate commits.
- Push or open a pull request only when the developer asks.

## Finishing a step

1. Run the tests, type check and lint. Fix failures; do not skip or weaken a test to get a pass.
2. Add an entry at the top of the log in docs/PROGRESS.md, using the format below.
3. Update PROJECT.md if the data model, roadmap or an assumption changed.
4. Commit.
5. Tell the developer how to check the step in Expo Go. Say plainly what you did not or could not test.

### Progress entry format

```md
## Step 0.0: Name (YYYY-MM-DD, developer)

**Built:** what now works
**Files changed:** main files, and why
**How to test:** commands, then taps in Expo Go
**Dependencies added:** name and reason, or none
**Known issues:** bugs, gaps and anything marked `needs source`, or none
```
