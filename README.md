# Wildwake

A space game you fly in the browser: a galaxy of stars and worlds, the Taurus and its pilot, bears and bulls, landings, a carrier to call home, and a story.

Wildwake began inside SEB COMMAND (at `/play`), and moved here to grow as a game in its own right. Its history up to the move stays in the SEB COMMAND repository.

## Play it on your computer

The game is plain files, with nothing to build. Serve the folder and open it:

    python3 -m http.server 8080

then go to <http://localhost:8080>. (Opening `index.html` straight from the disk doesn't work: browsers only load the game's modules from a web address.)

## Play it on the web

Once GitHub Pages is on, the game is at <https://whatflix.github.io/wildwake/>. It's a project site, so every file is named by a relative path and works under `/wildwake/`. Turning Pages on is a repository setting: Settings, then Pages, Source "Deploy from a branch", branch `main`, folder `/ (root)`.

## Tests

    npm test                                              # the rules, worlds, missions and saves, in Node
    npx playwright test --config playwright.config.cjs    # the page in Chromium, on a phone-sized and a desktop-sized screen

The browser tests need `@playwright/test` 1.58.2 and its Chromium (`npm install` and `npx playwright install chromium`).

## Working on it

`AGENTS.md` has the rules every contributor follows. The game's design and story are in `docs/WILDWAKE.md`, and what comes next in `docs/PLAN.md`. Everything made by someone else is credited in `docs/CREDITS.md`.
