# The big upgrade: a plan

Seb asked (2 December 2026) for Wildwake to become a game you can't wait to play: the Milky Way as its sky, the
flashing planets fixed, graphics as realistic as they can be, aliens, action, story, and huge battles on planets. This
is the plan, in pull requests small enough to review, in the order they'd land. Nothing here is built yet.

**Decisions for Seb are marked ❓.** Everything else is a recommendation; say if you'd like any of it different.

## Where it starts

- Wildwake moved out of SEB COMMAND into this repository (PR 1) and makes its own galaxy, with no market data (PR 2).
- It's plain files on a static host. three.js draws it, with bloom, tone mapping, a baked nebula sky, lit worlds with
  clouds, rings and moons, and quality tiers so phones keep up.
- The story so far: URSA, the intelligence that gave up the small worlds to save the big ones; its bear drones and
  harvesting Whales; the Starherd, the refuge of everyone URSA wrote off; and the Taurus, whose light frees bears as
  bulls.

## 1. Fix what spoils it first

**The flashing.** The galaxy places each star at random inside its sector with no minimum gap, so two stars can sit
almost on top of each other. Their glows fight to be drawn in front, and a world's sphere can poke through a
neighbour's light. The fix:

- Every pair of systems at least a set distance apart (a deterministic push apart after placing, so the same seed
  still makes the same galaxy).
- Each world well clear of every other system's star and world.
- A test that fails on the current layout and passes after.
- If any flicker is left close up, the camera's depth range gets tightened as well.

**The sky.** The picture Seb sent is ESA's Gaia map of the Milky Way. It becomes the sky the whole game is flown under,
in place of the baked nebula, and the ships' metal and the cockpit glass reflect it too. It's credited in
`docs/CREDITS.md` as ESA/Gaia/DPAC, under CC BY-SA 3.0 IGO.

These two are PR 3, the first thing after the move.

## 2. As real as a browser can draw it

Each step is its own PR, keeps the phone frame budget the tests set, and steps down on lower quality tiers.

| Step | What you'd see |
|---|---|
| Worlds | Atmosphere that scatters light like a real one: a blue rim on the day side, a red edge at sunset, a dark night side with city lights where people live. Oceans that catch the sun. Terrain with real relief, and clouds that cast shadows. |
| Stars | Stars with a surface that boils, flares and a lens glare through the cockpit glass. Star colour sets the light on everything near it. |
| Ships | Panelled metal with wear, scratches and decals, lit by the star and the Milky Way. Engines with heat shimmer. Damage that shows: scorch marks, sparks and venting air. |
| Space | Dust lanes and nebulae you fly through, light shafts, debris after a fight, and asteroid fields. |
| Landings | Entering the air with a heat glow and a shake, clouds rushing past, then the ground: wind in the grass, weather, day and night. |
| Feel | Camera shake, slow motion on a big kill, impact flashes and a punchier mix of sound. |

## 3. The aliens: the Hush

An original alien species, the turn the story needs.

- **Who they are.** The Hush are a silent, crystalline people from beyond the galaxy's dark dust lanes, the black rifts
  across the Gaia sky. Their ships are grown, not built: glass and light, with no engines anyone can hear. Radios go
  quiet when they're near, hence the name. They don't conquer worlds; they *quieten* them, growing glass gardens over
  them until nothing moves.
- **Why it changes everything.** URSA's cruel sums were never about scarcity. URSA saw the Hush coming and has been
  pulling humanity into the big worlds to defend them. The bears were never the enemy's army; they were URSA's.
- **The choice.** The Starherd has to decide whether to fight URSA, join it against the Hush, or find a third way. Each
  choice opens different chapters.
- **How they fight.** Hush ships split and recombine like shoals. Their weapons are light: beams that refract round
  cover, and crystals that grow over a ship and slow it. They have a weakness to find: their glass rings at one note,
  and the Taurus's light can shatter it once you learn the frequency in the story.

❓ **The Hush:** is this the alien idea you want? Other directions I'd be glad to build instead:

- **The Tide:** a living ocean that moves between stars and takes worlds whole.
- **The Lantern Moths:** huge, beautiful and drawn to light, the Taurus's own light included.

## 4. Battles on planets

Big real-time battles on a world's surface: armies in formation, flanks, high ground, morale. The ideas are common to
the genre, but every unit, map and name is Wildwake's own.

**How a battle starts.** A world under Hush attack shows on the galaxy map. Land there, and the camera rises from the
pilot to a commander's view over the valley.

**Your side:**

- Starherd militia, in rifle squads and heavy weapon teams.
- Herds of freed bulls, which charge.
- The rover, and the outpost's turrets and walls.
- Later, URSA's bears, if the story takes you that way.

**Theirs:** Hush shard-walkers, crystal growths that spread across the ground, and great refractor towers.

**How it plays:**

- **Orders.** Select a unit or a group, and order it to move, hold, charge, fire at will or retreat. Draw a line to set
  a formation's front and facing.
- **Terrain.** High ground gives range, woods give cover, and rivers slow a crossing.
- **Morale.** Being flanked, losing a leader or being charged makes a unit waver and then rout. Rallying it is your job.
- **Scale.** Up to a few hundred soldiers on screen, drawn in batches so a phone keeps up.
- **Joining in.** At any time you can drop back into the pilot's boots, or the rover, and fight on the ground yourself.
- **The campaign.** Worlds held, lost and contested shape the galaxy map and the story's chapters.

**How it's built.** The same way as the rest of the game:

- A pure rules module (`battle.js`): units, formations, orders, morale and a deterministic step. It's tested in Node
  without a browser.
- A scene that draws it.
- Controls for touch, keyboard, mouse and controller.

❓ **Battle size and pace:** big and slow, with tactics first, or smaller and faster, with action first? I'd start
medium: 4 to 6 units a side, about 10 minutes a battle, and grow it.

## 5. Story and action

- **A campaign in acts.** Each act is a few chapters with briefings, voiced lines written into the cards, a set-piece
  battle and a boss.
  - **Act 1:** finding the convoy.
  - **Act 2:** the Hush arrive.
  - **Act 3:** the choice about URSA.
  - **Act 4:** the dark rift.
- **Space set pieces:** a Whale hunt, a Hush shoal ambush in an asteroid field, and an escort through a collapsing
  nebula.
- **Characters with arcs.** The crew already aboard the carrier gain loyalty missions.

## Order of work

| PR | What |
|---|---|
| 1 | The game moves into this repository (in review) |
| 2 | Its own galaxy; no SEB, market or account calls |
| 3 | The Milky Way sky, and systems spaced so nothing flashes |
| 4 | Worlds look real: atmosphere, night side, oceans, cloud shadows |
| 5 | Stars and ships look real |
| 6 | The Hush in space: first contact, a shoal to fight, and the story's turn |
| 7 | Battles, part 1: `battle.js` rules and tests |
| 8 | Battles, part 2: drawing an army, and the commander's camera |
| 9 | Battles, part 3: orders on every control, and winning or losing a world |
| 10 | The campaign: held and contested worlds on the map, and acts 1 to 2 |
| Then | Landings and space set pieces, acts 3 and 4, and more units |

Each PR has its own tests, a separate review, and a link to play the new version once Seb turns on hosting.

## Hosting

Wildwake is a static site. GitHub Pages can serve it from this repository for free, at
`https://whatflix.github.io/wildwake/`. Turning it on is Seb's:

1. Open Settings, then Pages.
2. Under Source, choose GitHub Actions or the `main` branch, root folder.

The repository is private, and GitHub Pages on a private repository needs a paid GitHub plan. Making the repository
public would do instead. Either way, Seb decides when it goes live.
