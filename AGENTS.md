# Working on Wildwake

Every coding agent on this repository reads this first. It says who does what, how work passes between agents, and the rules nobody breaks. How the game works is in `docs/NO_MANS_KEYS.md` (the game's design, from its first name) and `docs/STORY.md`. If this file and the code disagree, the code on current `main` wins; say what you found.

## Who does what

| Who | Role | Branches |
|---|---|---|
| **Seb** (`WhatFlix`) | Owns Wildwake. Sets priorities, merges, and holds every account, key and setting, the site's hosting included. | — |
| **Claude** | Leads day-to-day building, review and verification. | `claude/…` |
| **Gemini** | Game design and art direction, when Seb brings proposals from it ("From Gemini"). | `gemini/…` |

Nobody but Seb merges, unless Seb asks Claude to merge a reviewed PR.

## How work passes between agents

1. **One focused PR per change**, branched from current `main`. Don't stack a PR on another PR's branch.
2. **Someone who didn't write a change reviews it** before it merges. For Claude's PRs that's a separate Claude reviewer: a fresh session that reviews from the diff and current `main`. Green checks alone aren't a review.
3. **Findings go on the PR as review threads**, each with `file:line`, a concrete failure (inputs → wrong result) and whether it blocks.
4. **The author answers every thread**: fixed (name the commit) or why not. Verify a finding before acting on it.
5. **Never push to another agent's branch**, and never force-push, reset or rewrite a shared branch.
6. **Hand over in writing**: what changed, which files, how it was checked (the exact commands and results) and what's left.
7. **A proposal from a chat** is a proposal, not a change. Whoever lands it checks it against current `main`, adds the tests and opens the PR under these rules.

A PR merges when its final commit has a clean review, passing checks and no conflict.

## Rules nobody breaks

**It's a game**

1. It's only a game. Nothing in it reads a real price, a holding, a wallet or any market data, and no real coin, token or ticker appears in it.
2. No real-money rewards: no prizes, tokens, NFTs, "play to earn", loot boxes bought with money, or sponsor payouts. Anything like that waits for Seb and for legal advice first.
3. Original work only. Wildwake can share a genre or mechanics with other games (space flight, landings, real-time battles), but never recreates another game's name, characters, art, music, levels or look.
4. Every outside asset (a picture, a model, a sound, a font) is one we may use: its licence is checked first, and it's credited in `docs/CREDITS.md` with its source and licence.

**Security and production**

5. Never ask anyone for secrets, and never put one in code, logs, comments, screenshots or chat. Don't ask Seb to paste or create credentials, sign in to new services or install anything unless Seb asks.
6. Production is Seb's. Don't switch on hosting, publish a release or change the repository's settings. Production checks are read-only.
7. Never disable TLS verification or any other security control to make something work.
8. Paid tools cost Seb money. Don't start duplicate paid runs.

## How the code is written

- **JavaScript:** vanilla modules, no framework and, for now, no bundler: the site is plain files that any static host serves. Pure game rules (`static/keys/fight.js`, `missions.js`, `world.js` and the like) are plain functions with no DOM, and their tests run in Node without a browser. The page, the scene and the sound are the thin layer on top.
- **Paths are relative** (`static/…`, `./scene.js`), so the game works at any address, a GitHub Pages project site included.
- **3D:** three.js, vendored in `static/vendor/` (licence beside it). Don't add a dependency or a build step without Seb's say-so.
- **Feel:** respect reduced motion, keyboard, controller and touch play, screen readers where the page has text, and 44 px touch targets. Phone first. Keep within the frame budgets the tests set.
- **Copy:** plain British English, sentence case, counts that agree ("1 shield"). See `docs/VOICE.md` and `docs/SPELLING.md`.
- **Bug fixes** come with a regression test that fails before the fix and passes after it. Say that you checked.

## Checks before you say it works

| Suite | Command |
|---|---|
| Node (rules, worlds, missions, saves) | `npm test` |
| Browser (the page in Chromium, phone and desktop) | `npx playwright test --config playwright.config.cjs` |

`.github/workflows/test.yml` runs both on every PR. Report evidence honestly: keep "implemented", "tested locally", "merged" and "live" apart.
