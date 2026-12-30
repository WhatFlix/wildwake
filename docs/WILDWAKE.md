# Wildwake

A 3D space game in the browser. You fly the Taurus between the star systems of the game's own galaxy, defend worlds
from space bears, take on the missions the galaxy's storms throw up, land and walk the worlds, and build up your ship
and your carrier. The space weather changes through the day and every run starts from its own seed, so no two runs are
the same.

The page is `index.html` at the repository's root, and the game is plain files (`static/keys/`): any static host can
serve it, and it fetches nothing while you play. This document is the game's design: the rules, how the galaxy is
made, the game, the technology, and what's built. The big upgrade that comes next (the sky, the Hush, battles on
planets) is in `docs/PLAN.md`, and the story is under "The story" below.

## What Seb decided

| Question | Decision |
|---|---|
| Where the galaxy comes from | **The game makes its own** (December 2026): sixty stars with names of their own, in four sectors round a core. Nothing in it comes from outside the game. |
| What sets a world's difficulty | **The strength of its storm, never the wind's direction.** A world where the wind blows hard, in or out, is a storm world, with more bears and bonus missions. Sieges and stampedes look and play differently, but their rewards are equal. |
| 3D | **three.js**, kept in the game's own files (`static/vendor/`), at an exact version with its licence. No CDN or outside request. |
| Where it lives | **Its own repository and its own page**, served as plain files. Hosting is Seb's to switch on. |

## Rules

These sit on top of `AGENTS.md`, and the tests check them where they can.

1. **It's only a game.** Stars are places in it, and bears and bulls are characters. Nothing in it reads a real price,
   a holding, a wallet or any market data, and no real coin, token or ticker appears in it. The first screen says it's
   only a game.
2. **Strength, not direction.** The weather sets the scene and the difficulty through the strength of each star's
   wind. A wind blowing in and one blowing out at the same strength give the same difficulty and the same rewards;
   direction changes only the look and the story. A test plays the same galaxy with every wind turned round and
   compares the rewards.
3. **Nothing in it is worth money.** Points, parts, paint and perks exist only in the game, on the device. No prizes,
   tokens, NFTs, trading between players, cash-outs or purchases. Any change to that is Seb's, after legal advice.
4. **Nothing is fetched.** The game is its own files. It reads and sends nothing while you play: no account, no
   sign-in, and no request but for the page and its files.
5. **Missing is never calm.** A star whose weather can't be read is *uncharted*: it has its own look and no storm, and
   it is never treated as calm.
6. **Everyone can play.**
   - It works with a keyboard, a controller and with touch.
   - With reduced motion the camera is calm: no shake, no warp streaks, slower turns. It pauses when the page is
     hidden.
   - Sound starts only after a tap, with a switch the device remembers.
   - Text on screen is plain British English.
7. **On the device.** Progress (points, unlocked parts, the ship's look, the home sector, the story) is kept in
   `localStorage` under `seb-keys-*`, and nowhere else.

## How the galaxy is made

`static/keys/world.js` holds the galaxy's stars (`STARS`, `SECTORS`) and gives their weather at any moment (`own`).
`build` turns a weather reading and one seed into a galaxy. Both are pure functions, so the same moment and seed
always give the same galaxy, on every device.

| In the game's files | In the galaxy |
|---|---|
| The four sectors | **Starherd Reach**, **Ursine Deep**, **Glass Verge** and **Ember Drift**, each a wedge of the disc. The core star sits alone at the centre, in deep space. |
| A star | A **star system** in its sector, with one world to defend. There are sixty, each with a name of its own. |
| A star's place in the list | Its size and brightness, and how far it sits from the core: the greatest stars are near the centre. |
| The strength of its wind | The system's **storm level**: calm (under 2), breezy (2–5), stormy (5–10), severe (10–20), tempest (20 or more). The panel shows it as "wind force". |
| The wind's direction | Flavour only. A world the wind blows in on is under **bear siege**; one it blows out from has a **stampede** of bulls running wild through it. Equal difficulty and rewards at each storm level. |
| A quiet port | A harbour the weather never reaches: hangar and repairs, no missions. Three stars are ports. |
| No reading | **Uncharted** (rule 5). In any quarter of an hour about one star in twenty is; the reading is usually back at the next. |
| When its world was founded | Its world's **age**, counted in whole years on the day the weather was read: a moon for every five years, up to three, and rings like Saturn's from ten. Age changes nothing in a run. |
| New weather while you play | Storm levels update, and systems whose storm level rose get a bonus mission. Nothing moves. |

**Space weather.** The weather is read every quarter of an hour, and it's the same for everyone at the same time:
it's worked out from the star's id and the time, with nothing random about it. A star's weather holds for a spell of
two hours, each star's spells turning at its own moment. Within a spell the wind gusts a little from one
quarter-hour to the next, but never across a storm level's edge, so a storm grows only when the weather really
turns: two or three of the sixty at a change, and a bonus defence stays something to notice. Most stars are calm or breezy, some are stormy, and now and then one is a tempest.
While the page is open it reads the weather again at most every five minutes, and says so when it has changed. Fly a
new galaxy reads it afresh; Fly this galaxy again keeps the weather the run had.

**Practice galaxies** are gone. The game once built a galaxy of other made-up stars when it couldn't read its own,
and kept that galaxy's home, places and ruins apart. It always has its own galaxy now, so nothing builds one. What an
old save kept for one (`practice`, `practice_places`, `practice_ruins`) is let go when the save is next read and
written; everything else in the save is kept.

**Founding days.** Each star carries the day its world was founded, made up with the star and the same on every
device. A galaxy built from a reading with no founding days (a test's own small galaxy, say) has worlds with no age:
neither rings nor moons, and the panel says nothing about it.

## Every run is different

- Each run has a seed, shown as a short run code that can be shared to replay the same galaxy layout. At the end of a
  run, "Fly this galaxy again" flies the same galaxy from the same seed, and "Fly a new galaxy" lays out a new one.
- The seed decides:
  - where bears come from;
  - which missions a system offers;
  - how a salvage's wreck lies, where its seams are and what's sealed behind each;
  - how a raid's mothership lies, and where its generators and turrets are;
  - where a landing's caches lie in the valley, and what's in each, where its buried cache lies, and its weather: the
    gusts' way and timing and where lightning strikes.
- Each world looks the same in every run: its colours, clouds and surface pattern come from its star's id, and its
  rings and moons from its age. So does its landing valley: its ground, its rocks and the way its ship stands.
- The storms come from the weather, which changes through the day. The same seed with the same weather is always the
  same run, which is how tests replay it.

## The game

**The loop:** hangar → choose a sector → fly to a system → take a mission → points and parts → back to the hangar.

**Flight:** the Taurus flies in 3D with thrust, turn, roll and a boost. Systems are joined by jump lanes, so getting
between them is quick on a phone. Close to a world, the camera settles into orbit around it for combat.

**Missions (first set):**

| Mission | What you do | Where |
|---|---|---|
| Defend the world | Waves of bears around a world. Hits turn them into bulls. | Any system with a storm, breezy or stronger |
| Storm run | Reach the eye of the storm before the timer ends, through debris and bears. | Severe and tempest systems |
| Salvage | Crack open a derelict freighter by shooting its glowing seams, and catch the parts and paint it spills before the bears scavenge them. | Calm and breezy systems |
| Raid the mothership | Bring down a bear mothership: shoot out its generators to drop its core's shield, its turrets and its bay, then hit the core and get clear before it blows. | Stormy, severe and tempest systems |
| Escort the convoy | See a column of the Starherd's freighters out to their jump ring through raids of bears that come at them from ahead. | Stormy and severe systems |
| Scan the anomalies | Hold the ship close to each strange light round a quiet world till its scan fills, before the clock runs out. | Calm and breezy systems |
| Land and explore | Fly through the beacon over the world's day side, and the Taurus takes itself down to a valley. Climb out, walk the valley, cut open its caches of parts and paint, and walk back to the ship. | Calm, breezy and stormy systems |
| Weather bonus | A short, high-value defence that appears when a system's storm level rises while you play. | Any system whose storm rose |

Mission rewards depend on the mission and the storm level, never on the direction of the move. All eight are built
(step 4: see "Missions" below; the defence is step 3's fight; the escort and the recon came with the /play mission
variety work, December 2026).

### The screen

Seb asked for a clearer screen, with what matters pushed to the side, a map at the bottom left, a crosshair and a view
from the cockpit. Everything on it only shows what the run already knows, and changes nothing in it.

- **The middle is kept for flying.** While a run is on, the site's bar steps aside and the galaxy has the whole screen.
  - **Top left:** the system you're in, with its storm and when the weather was read ("Space weather, read
    today at 3:45 PM."). Where it is, its world's age and the run's code
    open with More, and the device remembers whether they're open. On phones narrower than 360 pixels the name is a
    size smaller, so it stays whole beside More.
  - **Top right:** the points, the shields, the view, Pause and Leave. On a phone the three buttons sit over the points,
    a little tighter than on a wide screen, so the system's panel keeps its room and the top is no taller. On a phone
    held upright the next system is here too, under the points, as wide as the buttons above it.
  - **At the top:** the mission under way, in words, clear of the top right however wide that gets. On a screen under
    1,280 pixels wide it sits under the top row. It breaks only between its parts, so "2 bears left" stays whole, and a
    line of one sentence, such as "The bears hold this world for the rest of this run.", wraps like any sentence.
  - **Never over the crosshair, and never in the middle.** The outside view puts the crosshair about a quarter of the
    way down the screen, so on most phones held upright the top leaves the mission line no room above it. The middle,
    where the flying is, is the middle 40% across, from 30% to 65% of the way down, as for the missions on offer.
    - **Where its place would cover the crosshair or reach into the middle,** the line goes low, over the controls at
      the bottom. It goes along the bottom between the controls where they leave room, as on a phone on its side, or
      else over the controls on the right, as on a phone held upright. A place where it would overlap a control isn't
      taken, and of the rest it takes the one reaching least into the middle (`lowPlace` in `page.js`). Its places are
      measured again when the screen, the top row or a control changes size, such as the next system's line taking
      more lines.
    - **On the smallest phone, 320 by 568,** there's less room over the controls than the line's three lines take, so
      low it reaches about 8 pixels into the middle's lower edge. In its place under the top row it would reach some 50.
    - **It goes back under the top row** once there's room to spare above the crosshair: from the cockpit, where the
      crosshair is in the middle, or on a tall phone. It doesn't jump about as the ship sways or its words change
      (`clearOfSights` in `page.js`).
    - Until November 2026 it sat just under the crosshair instead, which on most phones held upright put it in the middle.
  - **At the side:** the missions on offer, which close to a button there. On a touch screen they sit above the buttons
    along the bottom. On a narrow one they stop short of the middle of the screen, and the ones that don't fit scroll; a
    phone too short for one whole mission there still shows one. Opened again, the list starts at the top.
  - **Bottom left:** the next system, Next and Jump, and the radar. While the ship is down in a valley, only the radar.
    On a touch screen, Fire is a big circle just above the radar, under the left thumb, Next and Jump move to the bottom
    right, and the next system's line sits beside the radar, at its top. A phone held upright has no room for that line
    at the bottom, beside the radar or above Fire, below the middle, so there it's at the top right.
  - **Bottom right, on a touch screen:** Thrust in the corner with Boost above it, under the right thumb, and Next and
    Jump beside them, Jump the higher. So one thumb fires while the other flies, and Jump is well away from Fire. Out
    of the ship on a landing, a round stick takes their place, where Next, Jump, Boost and Thrust were, with Jets above
    it (Boost's button, renamed), and Fire and the radar stay on the left.
  - **Until the first drag:** a "Drag anywhere to steer" hint, at the bottom in the middle, or under the top row on a
    phone, where it makes way while the system's details or the mission line are showing.
- **The radar** is the ship's surroundings from above, turned so the way it points is up. It shows the system's star and
  world, the bears (the one a shot would lock on to in green), a storm run's gates and eye, a salvage's wreck (a bar
  along its length, with a dot for each sealed seam) and its loose pods, and a raid's mothership (a broader bar, with
  an amber dot for each generator standing, the core's once its shield is down, and its turrets' bolts).
  Distances are on a square-root scale, so what's close spreads out. Anything further than its range (200 units) sits on
  its rim, in its direction: the next gate, the eye, and each system a lane leads to, the chosen one brightest.
- **The galaxy map** opens from the radar, or with M. It shows the whole galaxy from above: every system, the lanes,
  where the ship is and the system chosen. A tap or click on a star a lane leads to chooses it, and its Jump button
  names where it goes. The run waits while the map is open. Storms are cyan rings, whichever way the wind blows, and
  uncharted systems have grey-violet ones, as in the 3D galaxy. A pale pink diamond marks where the radio has gone quiet.
- **The crosshair** shows where the nose points, 60 units ahead. When a shot would lock on to a bear, a wreck's sealed
  seam or one of a mothership's targets, it turns the laser's green and a bracket closes round it. It goes mid-jump, at the end of a run and while
  the map is open.
- **The view:** from behind the Taurus, or from its cockpit (V, or the button at the top). From the cockpit the camera
  sits in the canopy looking down the nose, so the crosshair is in the middle. The cockpit is built in 3D (see "The
  cockpit" under "The look"): the canopy's frame rises up both sides of the screen and arches across the top, and the
  dash fills the bottom, its top edge lowest in the middle about three quarters of the way down. Both are laid out for
  the screen's shape, so they frame a phone and a wide screen alike and never reach the middle. A hit on the ship rims
  the screen with light rather than drawing the ship's shield round the camera. The view leans a little into a turn,
  as the ship banks. The device remembers the view.

### Missions

Built in step 4 (`static/keys/missions.js`, and the run in `static/keys/fight.js`).

- **Taking one.** Arriving at a system lists the missions it offers on a board at the side, in this order: a bonus
  defence, the defence, a storm run, a raid, an escort, salvage, a recon, a landing. Tap one, or press its number. The board closes to a button at the side, and
  the next system's board opens by itself. Nothing starts by itself, and only one
  mission runs at a time. Quiet ports and uncharted systems offer none: a move that couldn't be read is never calm.
- **Leaving.** Only a jump lets a mission go. Until the mission is over the ship stays in its system: flying close to
  another star doesn't arrive there, so a course or a pod that passes another system never cuts the mission short. Once
  it's over, the ship arrives wherever it is. Points, and anything in the hold, stay with the run, and coming back offers
  the mission again, laid out afresh. While the ship is down in a valley it can't jump: the pilot climbs back aboard
  first.
- **Calling one off** (Seb, 7 November). The pause card has "Call off the mission" while one is under way. It drops the
  mission as a jump would: no points, nothing marked done, and it's on offer here again at once. Not while the ship is
  down in a valley (climb aboard first), mid-jump, or with a mothership breaking up (that raid is won: get clear).
  Seams already open on the *Long Haul* stay open. Tests: `test_keys_call_off.cjs`, and the browser test "the pause card
  calls off the mission under way…".
- **Not again.** A world defended or overrun isn't offered a defence again this run, and nor is a storm run, a raid, a
  salvage, an escort, a recon or a landing that's done. A raid and a landing are still offered at a world defended or overrun, as the
  mothership and the valley are still there. A storm run that runs out of time is offered again with a new course, and
  a landing left with caches still shut is offered again, laid out afresh.

**Storm run.** Fly through the gates in order to the eye before the clock runs out. Gates are rings of light 110 units
apart, starting a little way out from the world, away from the star; the next is bright and the ones passed are faint.
Rocks near the course (never in a gate or the eye) are solid: the ship bounces off them, and a bump costs 3 seconds,
at most once every 0.8 seconds. Bears hunt the ship. A gate or the eye counts even when one long frame carries the ship through it.

| Storm level | Gates | Seconds | Rocks | Bears | Points |
|---|---|---|---|---|---|
| Severe | 5 | 45 | 16 | 2 | 900, and 20 for every whole second left |
| Tempest | 6 | 40 | 24 | 3 | 1,200, and 20 for every whole second left |

**Salvage: the wreck.** Seb found salvage boring: it was flying through pods drifting round the world. Now a derelict
freighter hangs out from the world, on the side away from the star and clear of every other star, with its cargo
sealed inside. Its cargo hatches' seams glow bone-white. Each is on a section of the hull of its own (never the stern,
where the bridge is), on the freighter's flanks, taking turns from one side to the other, so the ship flies round the
wreck to reach them all, and none is so near the top or the bottom that the ship would have to climb or dive past its
limit to face it.
- **Crack it open.** A seam takes a few shots and glows brighter with each, and the last cracks it open, to a dark
  hole. A shot locks on to a seam only from outside it, and never through the hull. The hull is solid: it stops a shot,
  and the ship bounces off it at no cost. A cracked seam's 2 pods tumble out and drift to a stop.
- **Catch the pods.** Each is a part (a graphite crate with a cyan light) or a paint pot (violet), 40 points, and goes
  in the hold for the run. Pods caught within 2 seconds of each other chain: twice the points for the second, and three
  times for the third and every one after.
- **The rare pod.** One seam hides a pale core, worth three times as much. When the ship comes within 32 units it runs,
  weaving, away from the ship and never more than about 110 units from the wreck; after 6 seconds of running in all, it
  tires and drifts. It never goes into the world or the star, and nor does any other pod.
- **Scavengers.** A few bears go for loose pods rather than the ship. One that reaches a pod carries it off, out from
  the world. Shot, it turns into a bull as usual and drops the pod. One that gets 150 units from the world takes the
  pod with it for good. With no pod about, they circle the world and give chase when the ship comes within 70 units.
- **The end.** Once every seam is open and every pod caught or lost, the salvage is done: its reward is shared out by
  the pods caught, to the nearest ten. If the bears got away with every pod, it failed, and it's offered again, laid
  out afresh.
- **On the screen:** the mission line counts the seams cracked while any are sealed, then the pods caught and any lost
  ("Salvage · 1 of 3 seams cracked · 2 of 6 pods · 1 lost"). A mark at the edge points to the wreck while it has seams
  to crack, and to each loose pod.

| Storm level | Seams | Shots to crack each | Pods | Bears | Reward with every pod caught |
|---|---|---|---|---|---|
| Calm | 3 | 4 | 6 | 2 | 200 |
| Breezy | 4 | 5 | 8 | 3 | 300 |

The hold lasts the run, like the points; the hangar (step 5) will keep parts and paint on the device.

**Raid the mothership.** Seb asked to "attack massive spaceships/stations". A bear mothership holds station over a
stormy world, on the side away from the star: a capital ship about 100 units long, four times the wreck. It hangs clear
of every star, tried further round the world and then further out until it is. Its hull is the bears' dark brown,
ringed with bronze, armoured along its shoulders and lined with lit portholes, and its bridge tower above the stern
wears a bear's round ears, with two amber windows for its eyes. The tower is solid, like the hull.
- **The shield.** Its core is a reactor set into its spine, under a shield fed by generators on its flanks, one to a
  section and taking turns from side to side. A generator takes 6 shots and is worth 100 points. While any generator
  stands, the shield takes every shot at the core and the crosshair won't lock on to it. With the last one down, the
  shield drops.
- **The turrets** ride its back and its belly. When the ship is within 120 units and over a turret's horizon, with
  nothing of the hull in between, the turret fires a slow amber bolt, about every two seconds. It aims where the ship
  is, led six tenths of the way it's going, so a ship that holds still is hit and one that flies across is missed.
  A turret's muzzles brighten just before it fires. A bolt that reaches the ship costs a shield, as a bear does, and
  the hull stops one. A turret takes 4 shots and is worth 60.
- **The bay** under its bow launches 2 bears at a time while it's open, up to 6 at once, and they hunt the ship. Shot
  shut (5 shots, 30 points), its doors close for 20 seconds; then it opens again, and launches 3 seconds later.
- **The core** takes 8, 10 or 12 shots once its shield is down. The ship can't climb or dive past 66 degrees, so it
  comes in over the spine at a slant to hit it, and the same goes for a turret on the back or the belly.
- **Get clear.** With the core down, the mothership breaks up, and the ship has 6 seconds to get 95 units from its
  middle, or to jump. Nothing on it fires, launches or can be hit meanwhile. Then it blows, and the raid is done: 300
  points a storm level, and 2 parts for the hold from what's left of it. A ship still too near loses a shield to the
  blast, but the raid still counts.
- **Leaving.** A jump before the core is down lets the raid go, and coming back offers it again, laid out afresh.
- **On the screen:** the board says "3 generators · 2 turrets · 600 for the core". The mission line counts the
  generators down, then the core's hits, says when the bay is shut, and once the core is down counts the seconds left
  to get clear ("Raid · 2 of 3 generators down · the bay is shut"). Marks at the edge point to each generator still
  standing, then to the core.

| Storm level | Generators | Turrets | Shots for the core | Seconds between a turret's bolts | Seconds between launches | Reward |
|---|---|---|---|---|---|---|
| Stormy | 3 | 2 | 8 | 2.6 | 11 | 600 |
| Severe | 4 | 3 | 10 | 2.2 | 9 | 900 |
| Tempest | 5 | 4 | 12 | 1.8 | 7 | 1,200 |

**Escort the convoy.** Seb asked for missions beyond salvage, "intercept/escort skirmishes" among them (1 December
2026). A few of the Starherd's freighters cross the system in a column, from just off the world, on the side away from
the star, out to their jump ring 220 units away, at 7 units a second whatever the ship does: about half a minute. The way
out is tried further round the world until it's clear of every star.

- **Raids.** The first comes 4 seconds in, and the rest 9 seconds apart (8 at severe). Each is a few bears 60 units ahead
  of the lead freighter, spread across its way. A raider goes for the nearest freighter still flying, and leans towards
  the ship when it's close. They're ordinary bears to shoot, worth a bull's points.
- **Dents.** A bear that reaches a freighter is gone, and dents it: its hull goes redder. The third dent loses it.
- **The end.** As each freighter reaches the ring it goes through and is safe. Once every one is through or lost, the
  escort is done, its reward shared out by the freighters through (to the nearest ten), or, with none through, failed
  and on offer again. A jump lets it go, as any mission.
- **On the screen:** the board says "3 freighters to see through · 3 raids · 600 for all of them". The mission line
  counts the freighters flying, through and lost, and says how many bears are on them or which raid is coming ("Escort ·
  3 freighters flying · raid 2 of 3 coming"). The jump ring is a ring of light, the freighters long pale hulls with a
  lamp at the bow, and the radar shows both. Marks at the edge point to the ring and each freighter.

| Storm level | Freighters | Raids | Bears a raid | Reward |
|---|---|---|---|---|
| Stormy | 3 | 3 | 3 | 600 |
| Severe | 4 | 4 | 4 | 750 |

**Scan the anomalies.** The other new contract (1 December 2026): a recon. Strange lights hang round a calm or breezy
world, 40 to 100 units out from its surface, never within 45 units of each other or close to a star. Each has a reach of
12 units, shown as a faint ring round it. While the ship is within reach its scan fills, taking 2 seconds in all; leaving
keeps what was scanned. Each scan done is 60 points at once. Every anomaly scanned before the clock runs out pays the
reward and 5 points for each second to spare. Out of time, the recon fails, the scans already paid stay with the run,
and it's on offer again with the lights laid out afresh. A bear or two circles the world, as on a salvage.

- **Frame rate.** The time within reach is worked out along the ship's whole movement in each step, so a scan fills at
  the same moment at any frame rate.
- **On the screen:** the board says "3 anomalies to scan in 75 seconds · 150 for all of them". The mission line counts
  the scans and the seconds left, and the scan under way as a share ("Recon · 1 of 3 scanned · scanning 40% · 52 seconds
  left"). The anomalies are slowly turning shells of light, dimmed once scanned, and the radar rings each one still to
  scan. Marks at the edge point to each.

| Storm level | Anomalies | Seconds | Bears | Reward |
|---|---|---|---|---|
| Calm | 3 | 75 | 1 | 150 |
| Breezy | 4 | 70 | 2 | 250 |

Both pay in points only, sized by the storm level and never by which way the wind blows. Tests:
`test_keys_contracts.cjs`, and the browser tests "an escort: the convoy…" and "a recon: the anomalies…".

**Land and explore.** Seb asked to "go down into the planet and land and be able to get out of your spacecraft and walk
around the world and explore". A landing is offered at calm, breezy and stormy worlds; severe and tempest worlds are too
stormy to land on.
- **The beacon.** Taking it lights a ring of light above the world's day side, leaning towards its star. It looks like a
  storm run's next gate, and it's there till the ship goes through it. Flown through, either way, it takes the ship
  down: the Taurus dives at the world and the view fills with the world's air, then clears over its valley, where the
  ship comes down on its engines onto a pad, settles on three legs and opens its canopy. The pilot climbs down the
  ladder on its left. It takes six and a half seconds, and nothing in space moves meanwhile: not the ship, the bears or
  a shot. With reduced motion the ship is already on its pad, and the view only fills and clears.
- **The valley** is the world's own, from its star's id, and the same in every run (`static/keys/ground.js`). Its floor
  rolls a little out to 150 metres, and the world's pattern shapes it: bands make terraces, spots craters, swirls dunes
  and continents mesas. Ridges ring it, rising to about 46 metres by 215, and rocks lie about it, the big ones solid.
  Its ground is the world's colours, its sky the world's hue with its star in it, and an old world's rings and moons are
  overhead, as from orbit.
- **On foot.** The view is the pilot's own, at eye height, with the cutter in the pilot's gloved hand at the bottom
  right. W walks at 6 metres a second and S backs away at 3.5; A and D step sideways at 4.5, as they don't turn on
  foot; a drag or the arrows look about. On a computer, a click on the view lends it the mouse (the browser's pointer
  lock), as in a game on a computer: the mouse looks about with no button held, a click fires (held on a cache, it cuts
  it open), and Esc lets the mouse go, as do pausing, the map and climbing back aboard. A line at the bottom says so till
  the mouse is lent. On a touch screen there's a stick under each thumb, as in a shooter on a phone (Seb asked for one
  to look about with on 6 November, as dragging the view felt clunky):
  - **The left stick walks** any way at all, forwards, back, sideways or between, faster the further it's pushed, at
    those speeds when pushed to the rim. It's where the map is in space; the map goes up above it, a size smaller.
  - **The right stick looks about**, where Boost and Thrust are in space: pushed, the view keeps turning that way, up to
    about 2.4 radians a second side to side and 1.6 up and down at the rim, and stops when it's let go. Its push is
    eased (squared), so a small push aims finely and a full one sweeps the valley. Fire sits just inside it, so the
    right thumb rolls from looking to firing, and Jets is above it. A drag on the view still looks about too.
  - Each says what it does under its rim. A thumb resting within a tenth of the way out does nothing, and let go, a
    stick is back in the middle. Each keeps the thumb that pressed it, so Fire, the drag and each stick have their own. A push is never more than a full one, however the stick and the keys are held together. Jets (Boost
  in space; Shift) fires the suit's jets, which lift the pilot about 6 metres on 1.2 seconds of fuel; the fuel comes
  back on the ground, and jets that run dry light again once Jets is let go. Ground too steep to walk up can't be
  climbed on foot at all, so a mesa or a ridge needs the jets, and a big rock's top can be stood on. The ship and the
  big rocks are solid, and a walk slides round them.
- **Panels the pilot can put away** (`static/keys/tuck.js`). The system's panel, the points and shields, the mission
  line and the story's messages each have a close box (×) at a corner; put away, a panel leaves a small tab under the
  top row ("+ System", "+ Score", "+ Mission", "+ Story") that brings it back. H puts them all away, and H again brings
  them all back. Which are away is kept on this device. Put away, a panel is only out of sight: what happens is still
  said to a screen reader, the story is still kept in the logbook, and Pause, Leave, the map, the buttons and the sticks
  are never put away. The missions on offer already close with their own ×, and come back with the Missions button.
- **The caches** are graphite pods half-sunk in the ground, each with a band glowing cyan for a part or violet for a pot
  of paint, and a beam of light standing over it so it shows from afar. They lie round the floor, each in its own share
  of the way round, 40 to 135 metres out, clear of the rocks and on gentle ground, laid out for the run, the system and
  the try. Fire (Space) held on one in reach and in front for a second cuts it open, at the same moment at any frame
  rate. Each pays 50 points and its part or paint goes in the hold.
- **Back aboard.** At the ship's hatch, by the ladder, once the pilot has been away from the ship, the pilot climbs
  back in, and the ship takes off and comes back up just outside the beacon, facing out from the world. Walking past the
  ship anywhere else doesn't take the pilot aboard. With every cache found, the landing is done and pays its reward:
  150 points and 100 more a storm level. With any left, it's offered again, laid out afresh, and what was found stays.
- **The weather** is the storm's, by its size, never the move's direction. A calm world is still. On a breezy world
  the wind gusts, swinging slowly about its way: each gust builds and dies in about three seconds, pushing at up to 3
  metres a second each second, which the pilot feels on foot and more in the air, on the jets. On a stormy world it
  gusts at up to 4, and lightning strikes: a ring 3.5 metres in radius glows amber on the ground where it will strike,
  and 1.8 seconds later the bolt comes down there. Inside the ring and less than 2.5 metres above the ground, the pilot
  loses a shield; walked or jetted out of it, the pilot is clear. The first
  strike comes 8 seconds after the pilot is out, then one every 10 seconds, give or take 2, half of them on the pilot,
  give or take a little, and the rest 7 to 16 metres away. Back aboard, there are no more strikes. It's the same at any
  frame rate: the gusts are worked out exactly for each step, and a strike falls at its moment within a step. What else
  happens in that step is taken in the order it happened along with the strike, so a strike that takes the last shield
  ends the run where it falls: a cache the cutter would have opened a moment later stays shut, and the scanner finds
  nothing it would have found a moment later.
- **The buried cache.** Every landing has one more cache, buried somewhere 55 to 130 metres out, clear of the rocks and
  of the other caches. The suit's scanner finds it when the pilot comes within 20 metres, and then it rises out of the
  ground, gold. Cut free like any other cache, it pays 2 parts for the hangar and 100 points. It's a bonus: the
  landing's reward doesn't need it.
- **Bears on foot.** Space bears come down from the ridges and bound across the valley at the pilot, arms out: the space
  bear's own head in its glass helmet, sealed at a bronze collar onto a pale suit with bronze boots and gauntlets, an air
  pack and an amber chest light. With motion on they bound in hops, and with reduced motion they glide. How many, how
  often and how fast go by the storm's size, never the move's direction (the table below):
  - They come in groups. The first group starts 6 seconds after the pilot is out: 1, 2, 2 or 3 bears on a calm, breezy,
    stormy or severe world, a few seconds apart and from about the same way. Each group after it comes once the last is
    turned and a lull of 14, 12, 10 or 9 seconds has passed, or 45 seconds after the last came if it's left alone, and
    never more than 2, 3, 3 or 4 bears are about at once. In all, 3, 5, 8 or 10 come. Turning the whole of a group of two
    or more pays 25 points on top of the 50 for each bear.
  - Only so many attack at the same moment: 1, 2, 2 or 3, counting ice in the air. The rest hold off 8 metres away,
    circling, till there's room for them. After the first group, bears weave from side to side as they come, till
    they're 9 metres off.
  - Some are of the three types met in space, each asking for something different (below). The first group is ordinary
    bears till a severe storm. A calm world has one type at most, last to come; a stormy world has all three.
  - Each comes in 45 to 80 metres away (32 to 50 after the first group), inside the valley's floor and never nearer than 30 metres: with the pilot out
    by the ridges, where a few tries can all land too near, it comes in from the valley's middle side. It bounds at 3.2,
    3.8 or 4.4 metres a second, slower than the pilot walks, so the pilot can always get away. It never climbs onto a
    rock. Up against the ship or a big rock with the pilot beyond it, it goes round along its edge, the way nearer the
    pilot, so it never stands stuck behind one.
  - One that comes within 1.5 metres of the pilot swipes: the pilot loses a shield and is safe for two seconds after,
    as in space, and the bear is thrown 6 metres back and stays dazed for 2.5 seconds. A pilot more than 1.6 metres
    above its feet, on the jets or a big rock's top, is out of its reach.
  - The cutter's beam reaches a bear 12 metres away and within about 20 degrees of where the pilot faces, and a bear
    comes before any cache. Held on it for 0.6 seconds, the beam turns it into a bull, for 50 points, which runs off and
    is gone.
  - **A Grizzly** comes on a little faster (3.8 to 5.8 metres a second). From 8 to 20 metres off, with a clear run, it
    stops and rears up, arms high, with a roar, for 1.4, 1.2, 1.1 or 1 seconds. Amber arrowheads on the ground show the
    line it will take, pale while it still turns to the pilot and bright for the last 0.35 seconds, when it's fixed. Then
    it charges along it at 9 to 12 metres a second, to 6 metres past where the pilot stood. A step to one side is
    enough, and so are the jets. A miss leaves it dazed for 1.8 seconds, and a big rock in its way for 3. It takes four
    hits from the sidearm, and one while it's dazed. The beam turns it as it does any bear, and it can be turned while it
    rears.
  - **A Panda** carries a tall curved shield. Bolts from in front, 60 degrees either side, glance off it with a ring of
    metal, violet-white sparks and two bars on the crosshair in place of the cross. It walks at three quarters of a
    bear's pace and turns slowly (32 degrees a second), so its side and back can be reached, and two hits there turn it.
    It only swipes what's in front of it. The cutter's beam works on it from the front at half pace (1.2 seconds) and
    from anywhere else as usual, and a pulse turns it at once, so it can always be turned by standing and holding Fire.
    Dazed, its shield is down.
  - **A Polar** never swipes. It keeps 11 to 24 metres off, winds up for 0.8 seconds with a cold whistle, and lobs a lump
    of ice at a ring on the ground, 3 metres round, which shows all the 1.8 seconds the ice is in the air. The ring is
    lightning's, but pale blue, in dashes, with a second ring inside it. It's set a little ahead of a pilot who is
    walking, never more than 3 metres. A pilot still in it as the ice lands loses a shield; one more than 2.5 metres up
    doesn't. A pilot who comes within 11 metres sends it running for somewhere else, slower than they walk. It throws
    every 5.5 to 4 seconds, one lump at a time, and only one lump is in the air from all of them, two on a severe world.
  - Every attack is said before it lands. A bear given leave to attack growls, a Grizzly roars and a Polar whistles; a
    bear attacking from out of view has a big amber arrow with a white bar behind it at the edge of the screen, ice about
    to land on the pilot a pale one with two, and a line for a screen reader says which way it's coming from. Every one
    of them can be walked away from, without the jets.
  - The first time a type is met in a run, it's said what to do about it, and the mission's line shows it for 8 seconds.
  - Bears decide what to do twenty times a second on a clock of their own, and move in steps of a hundred and twentieth,
    whatever the frame rate, so a landing plays out the same at 20, 60 and 120 frames a second. What the groups are comes
    from a seed of its own, so nothing else laid out in the valley moved when they came.
  - It's the same at any frame rate. A swipe is taken in the order it happened along with everything else in its step,
    so a bear turned a moment before it would swipe doesn't. Back aboard, the bears are gone.

  The numbers are provisional, and Claude tunes them from playtests.
- **Cells.** Cells lie about the valley, floating just off the ground and turning slowly, for the pilot to walk into and
  pick up: 3, 4 or 5 by the storm's size, each of a different kind, 25 to 120 metres out and clear of the rocks, the
  caches and each other. Each kind has its own shape as well as the cells' pink, so colour isn't all that tells them
  apart: a ring, a cone, a twenty-sided stone, a canister, a flat shield and a pyramid. Where they lie and which kinds
  come are the run's, system's and try's, never the move's direction. A pilot high above one on the jets passes over
  it. What each does:
  - **Wide beam** (the ring), for 20 seconds: the cutter's beam reaches round about 40 degrees from where the pilot
    faces, not 20, and turns a bear in 0.35 seconds, not 0.6.
  - **Long beam** (the cone), for 20 seconds: the beam reaches a bear 20 metres off, not 12.
  - **Pulse** (the twenty-sided stone): Fire held with a bear within 10 metres turns every bear that near into a bull at
    once, 50 points each, wherever they are round the pilot. One pulse a cell. Walked into with Fire held and a bear
    near, it goes off the moment it's picked up, so a bear that would have swiped a moment later doesn't; one that
    swiped before still did. Till then the cutter keeps working, so a bear it turns before the pickup is turned.
  - **Jet cell** (the canister): the suit's jets hold twice the fuel, 2.4 seconds, and fill twice as fast, for the rest
    of the landing.
  - **Guard** (the shield): it takes the next swipe or strike instead of a shield, and the pilot is safe for two seconds
    after it, as after a hit.
  - **Scanner** (the pyramid): the buried cache is on the radar at once, as if the pilot had walked near it.

  A cell is worth nothing off the ground: no points, no parts, and nothing kept for the next landing, which lays its
  cells out afresh. It's the same at any frame rate: a cell is picked up at the moment the pilot reaches it, in the
  order it happened with everything else in its step, and works from that moment. A wide or long beam picked up with
  the cutter on a bear takes over from the plain one there, the time held carrying over, so a bear it turns before it
  could swipe doesn't swipe. One that runs down within a step stops at that moment too: the cutter's step is split at
  every moment the beam changes. A jet cell picked up on the jets fills the tank less what they've burned since. On the screen, a cell picked up is told ("A guard: it takes the
  next swipe or strike."), the mission line adds what's held ("· wide beam 14 s", "· pulse ready", "· guard up"), and
  the radar shows each cell still lying about as a pink diamond. The numbers are provisional, and Claude tunes them from
  playtests.
- **The scenery is the world's flavour, for the eye only.** On a stampede world a herd of bulls, the space herd's own,
  runs round the valley along the top of its ridges, raising dust. Under a bear siege a bears' lander lies crashed
  nose-first on the ridges' crest, its tail up and smoke rising from it. Neither is in the rules: nothing is solid,
  found or worth points there, so the flavour changes only what's seen.
- **On the screen:** the board says "3 caches to find · 150 for finding them all". The mission line says to fly through
  the beacon, then that the ship is going down, then counts the caches and says how far the ship is ("Land and explore ·
  1 of 3 caches · the ship 85 m away"). The crosshair is where the pilot looks, and its bracket closes round the cache
  the cutter would open, or the bear its beam would turn. Marks at the edge point to the beacon, then to each cache
  still shut, the buried one once it's found, and the ship's hatch. The radar shows the valley instead of space: the
  ship and its hatch, the caches still shut, the buried one once it's found, in gold, an amber ring where lightning
  will strike, as wide as it reaches, and the bears on foot, as in space, the one the beam is on locked. Out of the
  ship, the words say what the weather will do ("A storm is up: gusts will push you about, and lightning strikes where
  a ring glows on the ground."), the first ring is pointed out ("A ring on the ground: lightning will strike there. Get
  out of it."), and so is the first bear ("A bear is coming for you. Face it and hold Fire: the cutter's beam turns it
  into a bull."), with Space for Fire on a keyboard. A swipe says "A bear caught you. Shields 2 of 3.", and the last
  bear turned, "Every bear here is a bull now." The star names stay off the screen, and a tap there chooses nothing.
  J doesn't jump while the ship is down.

| Storm level | Caches | Reward for finding them all | All told, with 50 a cache | Weather | Bears on foot |
|---|---|---|---|---|---|
| Calm | 3 | 150 | 300 | Still | 3, in groups of 1 and 2, at 3.2 m/s; up to 1 of a type |
| Breezy | 4 | 250 | 450 | Gusts up to 3 m/s² | 5, in groups of 2 and 3, at 3.8 m/s; 2 of them of a type |
| Stormy | 5 | 350 | 600 | Gusts up to 4 m/s², and lightning | 8, in groups of 2, 3 and 3, at 4.4 m/s; 4 of them of a type |

On a severe or tempest world (see "Storm landings") 10 bears come, in groups of 3, 3 and 4, at 4.8 m/s, and 6 of them are
of a type.

The buried cache adds 2 parts and 100 points at every level, each bear turned on foot 50, and each group of two or
more turned 25.

**Weather bonus.** When a change in the weather grows a system's storm to breezy or stronger, that system offers a bonus
defence: one wave as big and fast as the last wave of a defence at its storm level, for 500 points a storm level (twice
the defence's bonus). A storm has to have been read both before and after to grow: a star whose move is read for the
first time hasn't grown. Flown once, won or lost, it's gone until that storm grows again. It doesn't decide the world:
the defence is still on offer.

**Size, not direction.** Which missions a system offers, how long and hard they are and what they pay all come from the
mission and the storm level. A storm run's course, a salvage's wreck, a raid's mothership and a landing's caches are
laid out from the run's seed, the system and the try, and so are a landing's bears. The Node tests fly a storm run, a
salvage, a raid at every storm level and a landing, its bears' swipes included, with every star's move flipped, and
check that every event, every position and every point come out the same.

### Fighting

Built in step 3 (`static/keys/fight.js`). Every system with a storm of breezy or stronger offers to defend its world.
Taking it starts a fight round the world: the bears come three seconds later, in waves. Calm worlds, quiet ports and
uncharted systems have no defence to fly.

| Storm level | Waves | Bears in each wave | Bonus for defending the world |
|---|---|---|---|
| Breezy | 2 | 4, 5 | 250 |
| Stormy | 3 | 5, 6, 7 | 500 |
| Severe | 4 | 6, 7, 8, 9 | 750 |
| Tempest | 5 | 7, 8, 9, 10, 11 | 1,000 |

- **Bears** come in one at a time from all round the world, never close to the ship, and spiral in towards it, each on
  a plane of its own. A bear close to the ship leans towards it. Each wave's bears are a little faster than the last
  wave's, and a stormier world's are faster than a calmer one's.
- **The laser** fires along the ship's nose with Space (or Fire on a touch screen), up to seven shots at once, one every
  0.17 seconds. It locks on to a bear within about 14 degrees of the nose and in range, and leads it, so a phone player
  can hit what they're pointing at.
- **Steering with a thumb on a button.** On a touch screen, as in a shooter on a phone, a thumb held on Fire, Boost or
  Thrust and slid steers as a drag does. The ship turns as far as the thumb slides, half way round across the screen's
  shorter side, and climbs or dives with it, so the thumb on Fire fires and aims at once, and the thumb on Thrust flies
  and steers. A thumb that moves 8 pixels or less doesn't steer, so a resting thumb can't drift the ship. The thumb can
  slide off its button, even across the map, and still holds it and steers until it lifts. While one thumb holds Fire,
  the other can drag anywhere to steer too. Pausing, opening the map and the end of a run let go of every button, and
  a thumb still down steers no more until it lifts and presses again.
- **Points.** A bull is 100 points, times the combo. Each bull within 1.5 seconds of the last raises the
  combo by one, to 4× at most; a longer gap, or a bear reaching the ship, starts it again. A shot that has flown 70
  units or more by the time it meets the bear is a long shot, worth 50 more, which the combo doesn't multiply. A shot
  that passes two bears turns the one it reaches first. Defending a world adds its bonus.
- **Shields.** The ship has three. A bear that reaches it takes one, and the ship is then safe for two seconds, shown as
  a fading bubble rather than a blink. The run ends with the last shield, on a card that says the score, the bulls,
  the worlds defended and the best on this device, with "Fly a new galaxy" and "Fly this galaxy again". Defending a
  world gives one back, and a quiet port repairs them all.
- **The world's shield** has five pieces, and a bear that reaches the world takes one. With the last, the bears overrun
  the world for the rest of the run: no bonus, and no fight there again. Clearing every wave defends it for the run.
- **Leaving.** A jump lets a fight go: the bears stay behind, the points stay with the run, and coming back offers the
  fight again, with new bears. A change in the weather changes the galaxy's storms, but a fight already going keeps the storm it
  started with, and a fight starts only when it's taken.
- **Size, not direction.** Everything above comes from the storm level. A rising star's world has a herd of gold bulls
  running round it (a stampede); a falling star's has a ring of dust (a bear siege). Neither changes the fight. The
  Node tests fly the same run the same way with every star's move flipped and check that every event, every bear's
  position and every point come out the same.
- **No star on a score.** Points, the end card and the messages about a fight say "this world", never a star.
- **Only the best score is kept.** Points last for the run, but the best score is kept on the device, as
  `seb-keys-best`, the moment a run passes it, so leaving mid-run keeps it too. Keeping parts, paint and perks on the
  device is the hangar's job (step 5).

**Bears:** the plain bear first. Then Gemini's proposed types (built: `static/keys/fight.js`, `TYPES`). They come in a
defence's waves after the first (and a bonus defence's one wave), each bear's type from the mission's seed and its
number, so the same run always has the same bears. They come by the storm's size only, never by which way the wind blows:
- **The Grizzly**, from a severe storm (level 2), about one bear in four. Bigger, darker and heavy-browed. Every few
  seconds it rears up, looming larger and all but still, for 0.8 seconds, then charges at 2.6 times its pace for 0.9
  seconds: turn it as it rears, or get clear.
- **The Panda**, from level 3, about one in five. White, with black ears and eye patches. Turned, it splits into two
  cubs, smaller and quicker, either side of where it was. The split scores nothing and leaves the combo as it is; each
  cub is a bull with the usual points.
- **The Polar**, in a tempest (level 4), about one in five. Near white. For 1.2 seconds in every 3.6 it's out of phase,
  a ring of pale ice-blue light round it: lasers pass through it and the sights don't lock on to it. Out of phase, it
  still reaches the world and the ship as any bear.
- The first of each type in a run says what it does. The white coats glow a little of their own, so they read as white
  with the sun behind them, and colour is never all that tells them apart.
- Tests: `test_keys_bear_types.cjs`.

**The Ursa Major** (built: `static/keys/fight.js`, `BOSS`): one of URSA's great drones, in URSA's own deep blue with
the Great Bear's seven stars across its brow. It comes to a tempest's defence (level 4) once its last wave is turned,
so the world isn't defended till it's turned too. Not to a bonus defence, a storm run or any other mission.
- **Big and slow:** six times a bear's size, at 0.6 of the last wave's pace, spiralling in as any bear does.
- **14 hits to turn.** Each of the first 13 is worth 25 points and leaves the combo as it is. The 14th turns it into
  a great bull, a bull's points plus 1,500. The mission line counts its hits left.
- **It calls bears:** every 7 seconds, two bears either side of it, while there are 8 or fewer about. They can be of
  the wave's types.
- **Reaching the world,** it takes two pieces of the world's shield and is thrown back out to where bears come in.
  Reaching the ship, it takes a shield and is thrown back, as any bear. With the world's last pieces, it's overrun.
- **Its lines:** it says what it is as it comes, and once that it's calling bears. Turned, "The Ursa Major is a great
  bull now, free of URSA."
- **Size, not direction:** it comes by the storm's size only, and the same fight plays the same with every star's move
  flipped.
- Tests: `test_keys_boss.cjs`, and the browser test "after a tempest's last wave the Ursa Major comes".

**The hangar** (built: the shipwright, below; the armoury for weapons comes next):
- **The shipwright:** design your own ship, slot by slot, from the first card, the end card or the pause card. Near
  enough endless: more than 10^73 ships.
  - **Five slots, each with its shapes:**
    - hull: dart, wedge, needle, manta, keel, orb;
    - wings: swept, delta, forward, box, ring, twin, bat, none;
    - engines: pods, rings, block, vector;
    - nose: horns, spike, blades, ram, antenna, none;
    - fins: none, single, twin, tri.
  - **Each shape is tuned by its sliders:** length, width, span, sweep, tilt, depth, how many engines (1 to 4), and more.
  - **Paint in any colour,** for the hull, panels, trim, engine glow and canopy. Pick a finish (gloss, matte, metal,
    pearl, chrome) and a pattern in the panels' colour (none, stripe, twin, chevron, split, checker, flame, dots).
  - **Watch it as you go:** the preview turns, and drags round. With reduced motion it holds still unless dragged.
  - **Surprise me** makes a ship at random from what's unlocked, in colours that go together. **Back to the Taurus**
    starts again.
- **Unlocks.** The first shapes in each slot and the first two finishes and patterns are free. The rest unlock with
  what runs bring home:
  - shapes cost parts, more the further down their list;
  - finishes and patterns cost paint pots.

  A run's hold is banked in the hangar as it ends, as the next run starts, as the page goes and whenever the hangar
  opens, and each part only once. A locked shape can be looked at but not flown, and says what to unlock.
- **Codes.** Every design is a short code ("KEYS1-…") to copy and share.
  - Pasted into anyone's hangar, it opens that ship.
  - Any code decodes to a whole ship or to nothing: every number is clamped to its range, every choice to its list, and
    a check byte catches a mistyped code.
  - A ship's name is up to 20 letters, digits and spaces.
- **Saved on this device:** up to 24 designs, and the ship being flown, in `seb-keys-hangar`. A hangar that can't be read
  starts afresh rather than breaking the game.
- **Looks only.** Every ship flies the same, so no design is better than another. Parts and paint are worth nothing
  outside the game: nothing is bought, sold or sent anywhere.
- **Perks**, earned from mission medals, are still to come: for example a longer combo window, faster shield recharge or a
  stronger boost. None is tied to a star or a direction.

### The story

Seb asked for "some characters and a story line", and later, after a friend's feedback ("who's the hero? why are you
in space? why are you saving the planets?"), for a story people can get behind. Claude leads it. The premise is Codex's,
from Seb, adapted to keep the game's rules and what was already built. It's built in `static/keys/story.js` (pure: the
cast, the chapters, what unlocks them and the pilot's name) and `static/keys/story_page.js` (the comms message and the
logbook), and tested in `test_keys_story.cjs` and `test_play_browser.cjs`.

**The premise.** Humanity trusted its colonies to URSA, an intelligence built to stop another collapse. When things ran
short, it did its sums and began giving up the small worlds to keep the big ones. Its harvesting ships, the Whales,
collect whatever it has written off, and its bear drones go ahead to clear the way. You fly the Taurus, with a cracked
navigation core (which is why you fly the lanes one jump at a time) and the last transmission from your missing home
convoy. Independent pilots are forming the Starherd: a moving refuge for everyone URSA gave up on.

- **Why you're in space:** your convoy from your home world went missing when a Whale came. You're looking for it.
- **Why you save the worlds:** the Starherd won't let URSA write anyone off.
- **Who the hero is:** you. The logbook asks your pilot's name, and the chapters say it, and your home world's.
- **Who the antagonist is:** URSA, enforcing a brutal survival policy. Later chapters bring in the factions that do well
  out of it, and a choice the Starherd argues over: destroy it, repair it or take it over.
- **What you're building towards:** a connected refuge able to survive a Whale, and in the end to face one.

**Ursa, then URSA.** The first story had Ursa, the Great Bear, asleep beyond the core and dreaming bears. That becomes
URSA, the intelligence: the bears are its drones, the freed bulls were drones once (Old Tam, Marlow, Pip), and the old
chapter ids and read history are kept, so no pilot loses what they've read.

**The tone** (Codex's): an ominous universe with hopeful outcomes. A player should finish a session thinking "that
place is still standing because we showed up".

**How it fits what's built.** The Taurus's warm light breaks URSA's grip on a bear drone, which runs free as a bull, and
no one is hurt. The mothership is one of URSA's carriers. The *Long Haul* is your convoy's freighter, and its last seam
holds a heat shield and the convoy's navigation log. Codex's playable thread (from #85) runs through what's built, and
each step is something the game already keeps:

1. The first chapter opens on Isa with one thing to do: the *Long Haul*'s signal, the convoy's identification still
   transmitting. The freighter is on the board at the pilot's home.
2. The first seam cracked brings its relay back, and with it a recording from Wren, an engineer who got off before the
   Whale reached the convoy. The Whale is still following, and she asks for a beacon.
3. The last seam frees the heat shield and the convoy's course. Marlow will fit the shield. Until storm landings exist
   (Wildwake step 5b), no line sends the pilot to one.
4. The first outpost answers Wren's call. She comes, and stays to keep it running.

The home world is the pilot's base now, which can change, and never the convoy's lost birthplace.

The thread holds in whatever order it's played (Codex on #428). Wren's answer waits for her recording, so an outpost
built first is answered when she's heard. A line can be said only when something is so: the opening sends the pilot to
the *Long Haul* only when it's there to fly (a home chosen, in the galaxy, still sealed), and otherwise says the
signal is too faint yet; the convoy chapter asks for a beacon only when none is lit. A story kept from before the thread
is caught up from the home record (seams opened, the freighter freed, outposts built), as those missions aren't offered
again once done: what that unlocks is new in the logbook, not said over a run. Outposts are beacons the Starherd lights, worlds URSA can't write
off any more. Bulls such as Marlow and Old Tam were drones once.

**The cast.**

| Who | Role | About |
|---|---|---|
| Your convoy | The last transmission | Your home convoy, missing since the Whales came. Its message plays on a loop. |
| Captain Isa Ferro | Starherd control | Runs the Starherd's pilots from the quiet ports. Calm on the comms, dry off them. |
| Marlow | Shipwright | A bull in welding goggles who builds ships out of what the Whales left behind. |
| Old Tam | Star charter | The oldest bull in the Starherd, a drone once, freed before you were born. |
| Wren | Engineer | A survivor from your convoy, hiding from the Whale. Comes to your first outpost and stays. |
| Pip | Stowaway | A bear cub drone a pilot freed, usually somewhere she shouldn't be. |
| URSA | The intelligence | Built to stop another collapse; now it decides which worlds are expendable. |

**The chapters.** Each one unlocks the first time the pilot does something:

1. The last transmission: the first run.
2. Warm light: the first world defended.
3. Spare parts: the first salvage. Marlow is met.
4. Weather: the first storm run.
5. Ground truth: the first landing. Pip is found aboard.
6. The carrier: the first raid.
7. A survivor: the first seam cracked on the *Long Haul*. Wren's recording, and the Whale following.
8. The convoy: the *Long Haul* freed. The heat shield, the convoy's course, and Wren's call for a beacon.
9. Reconnected: the first outpost built. Wren comes, and stays.
10. URSA: chapters 2 to 6 and 10 missions done. URSA speaks to the pilot for the first time, and the chapter ends with
   "the story isn't over".
11. Worth keeping: URSA has spoken and the pilot has brought people out from under a Whale in 3 runs. URSA has checked
   its sums, and the worlds it wrote off are still standing.
12. The argument: straight after. Marlow would switch URSA off, Wren would mend it, and Tam would take its helm. Isa
   leaves the call to the pilot.
13. Beyond the core: the pilot's choice made. Its lines follow the choice.

**The ending (story PR 3, built).** Under "The argument" the logbook offers three choices: **Shut URSA down**, **Repair
URSA** or **Take URSA over**. A first tap only asks ("Yes, repair URSA" or "Not yet"), as the choice is made once and
kept in the story record. Chosen, "Beyond the core" unlocks and opens. Every ending has no one hurt and says the small
worlds were worth keeping. `S.choose` refuses a second choice, an unknown one, or one before the argument, and a
choice read back from the device stands only once the argument is unlocked.

**The flight to URSA's heart (story PR 4, built).** The choice can also be made where the story says it happens,
beyond the core:

- **When it's offered:** once "The argument" is unlocked and no choice is made, a run's core offers a mission of its own,
  **Beyond the core** (`heart` in `static/keys/missions.js`). Whether it's due is read when the run starts.
- **The course:** from just below the core's star, a line of 4 lights leads down and out below the galaxy's plane, 130
  apart, to URSA's heart: a vast dark sphere in URSA's own deep blue, with a pale light at its heart that breathes
  slowly and two slow rings round it. It's laid out from the core alone, so it's the same every run, and well clear of
  every star.
- **The flight:** the lights are flown through in order, as a storm run's gates are, but against no clock. Three of
  URSA's drones come after the ship from the first light; the warm light turns them, as ever.
- **At the heart:** the drones stop, the ship holds still and the run waits. URSA and Isa speak, naming the pilot, and
  the card asks the logbook's question, with the same three choices and the same second tap.
  - **Chosen:** the choice is kept as the logbook's is, "Beyond the core" is said, and the mission is done for 800
    points.
  - **Turned back** ("Turn back for now", or Escape): nothing is chosen, the run carries on, and the core offers the
    flight again.
- **Tests:** `test_keys_heart.cjs`, and the browser tests "beyond the core: the core offers the flight…" and "at URSA's
  heart the pilot can turn back for now…".

A line may name the pilot (`{pilot}`) and their home world (`{home}`). With neither chosen, they read "Pilot" and
"home". The name is up to 20 letters, digits, spaces and a little punctuation, kept in the story record on the device.

**How it's told.** A chapter that unlocks is said by whoever tells it, in one line in a corner of the screen, for 8
seconds (12 with reduced motion), or until it's tapped. It never pauses the run or changes what the run says. On a phone
held upright there's no corner to spare while the ship flies, so the chapter waits and is said when the run pauses or
ends. Every chapter is kept in the **Logbook**, on the first card and the end card, to read in full, with the name field
at its top. The Logbook button says how many chapters are new. The cast list shows who's been met. The first card tells
the premise in a few lines.

**The weather and the story.** A storm grows with how hard the wind blows, in or out, never with which way (rule 2,
and the turned-round test in "Rules"). Beating a Whale or freeing a world changes the made-up settlement and nothing
else, and a Whale's visit is a made-up encounter.

**The rules it keeps.** Bears and bulls are characters, not stars. Which worlds the Whales visit never comes from the
wind's direction, and the story never calls a world worth less for being small: that's URSA's mistake, and the Starherd says
so. A storm is weather: how hard the wind blows and never which way. No line names a price, a ticker or money, and no line
tells anyone to buy, sell or hold: `test_keys_story.cjs` checks every line. Nothing in the story is a reward worth money.
The story is kept on this device only (`seb-keys-story`), and a broken record starts afresh.

**What comes next.**

1. **The Whale** (story PR 2, built): once the pilot has been warned of one (the *Long Haul*'s first seam opened, when
   Wren's recording plays; the home record keeps it), one world in each run, picked from the run's seed and never the
   core, a port or an uncharted world, is visited by a Whale. Till then, no world has one. "The Whale" mission is a salvage variant, as the Long Haul is:
   - Its 5 harvesters each hold 2 escape pods of people. Shoot a harvester open (6 hits), then catch its pods before
     the bear drones take them: 3 to 6 drones, by the storm's size.
   - After 75 seconds it moves on and takes everyone left.
   - People brought out aren't parts or paint for the hold; the run counts them.
   - The reward (400, plus 150 a storm level) is shared out by the people brought out.
   - With anyone brought out, the world counts as "still standing because you showed up", on the end card and in a
     new chapter, "Under the Whale".
   - The Whale is never destroyed.
   - It's drawn as the wreck's hull at three times the size, dark.
   - **Its arrival** (built): the dark falls as it comes. The system's star and the light round it dim to 55% over
     4 seconds while it's there, and come back over 3 once it's gone. Its harvesters' lamps wake one after another,
     0.6 seconds apart. Nothing that can be shot at moves: the harvesters are where they always were, and only the light
     changes. With reduced motion the light dims at once and the lamps are all lit.
2. **Beyond the core** (story PR 3, built): the ending, reaching URSA and showing it the small worlds were worth
   keeping, with the pilot's choice of what to do with it, in the logbook or at URSA's heart. See "The ending" and
   "The flight to URSA's heart" above.
3. **Shared outposts**, where the places one pilot builds appear in other pilots' galaxies, need a server, accounts and
   moderation. That's Seb's decision, not part of this work.
4. **Earning anything real** from the game waits for legal advice, as Seb said. Codex points out that
   sponsor-funded rewards would be a funded payout scheme, not mining, and a separate proposal; until then rewards stay
   parts, ships and looks.

### Cities

Seb asked for "each planet to be a city of what star it is", and on 6 November 2026 made Claude the head of game design
and art direction for Wildwake, so the looks below are Claude's decisions, not proposals waiting on anyone. Built
in `static/keys/city.js` (pure: what stands where) and drawn by `static/keys/surface.js`; tested in `test_keys_city.cjs`
and `test_play_browser.cjs`.

**Where.** Each world's city is a skyline on the ridges round the valley, 250 to 294 metres from the pad: beyond the
crest, where the pilot can't walk. So the valley's ground, rocks, caches, cells, bears and weather are just as they
were, and a city is scenery, solid to the eye only. Every part of it is a few instanced meshes, so a city costs a
handful of draw calls.

**Which city.** The three greatest stars have a city made by hand, chosen by their place in the galaxy's list:

| City | Star | Looks | Landmark |
|---|---|---|---|
| The vault | The first: the core | Heavy stepped towers in dark bronze, warm ivory windows, bronze cornices, sky-bridges between neighbours. | One plain dark monolith with nothing written on it. |
| The lattice | The second | Slender faceted spires of violet glass on silver plinths, each with a silver needle. | Platforms floating between the spires. |
| The rail | The third | Low matt white towers lit along their edges in the game's own cyan. | A maglev ring round the valley on its pylons, with a pod running along it. |

Every other star has a smaller city (40 towers rather than 72) in its sector's style: Glass Verge a smaller lattice,
Starherd Reach a smaller rail and Ursine Deep a smaller vault. Ember Drift's worlds, and any in a sector with no style
of its own, get the spires: plain stepped towers in the world's own colour, with one tall spire. A star with no sector
gets a smaller vault.

**The rules it keeps.**
- **Identity only.** A city comes from its star's id, its place in the list and its sector. It's the same whatever
  the weather.
- **Nothing written on it.** There are no logos and no signs; the star's name stays at the top of the screen.
- **The game's own colours.** No city colour is a warning colour, and `test_keys_city.cjs` checks every one.
- **Reduced motion.** With reduced motion, nothing in a city moves: the rail's pod waits at its station and the
  platforms hold still.

## Wildwake, milestone 1: the home sector

Seb decided on 6 November 2026: the game's working name is **Wildwake** (availability not yet checked), and its promise
is to explore a living galaxy, build a ship that's yours, and leave things behind that others can discover. Its first
milestone is one small part of the galaxy worth spending an evening in, with the first mine in it. It's kept on the device, and everything is
in-game. Nothing in it is cash, a token or worth anything
outside the game, and nothing in it is bought, sold or traded.

Claude leads the design, as head of game design. Every number below is provisional, and Claude tunes them from playtests.

### Why it's needed

A run lays out a new galaxy from a new seed, and when it ends only the hangar and the best score are kept. That's good
for a quick game, but nothing you do stays put, so there's no reason to come back to a place. The home sector is the
part of the game that stays: one world that's yours, and the things you build on worlds, which are still there next
time. Runs carry on as before. They're now expeditions that start at home.

### The loop

1. **Home.** The first time you play, you choose a calm world as your home, from the ones near the core. It's kept on
   the device by its star's exact id. Every run then starts at home, whatever the seed lays out round it.
2. **The freighter.** A damaged freighter, the *Long Haul*, is drifting at home. It's a salvage that stays cracked:
   each seam you open is still open next time. The last seam frees a component, the **heat shield**.
3. **Fitting it.** The hangar gets a fitting slot. A component changes how the ship plays, with a gain and a cost, so
   no fitting is simply better. The heat shield lets the Taurus land on severe and tempest worlds, which no ship can
   land on today, but the ship turns more slowly with it fitted.
4. **Somewhere new.** With the shield fitted, a severe or tempest world offers a **storm landing**. Its valley is
   harsher, with more lightning and bears, and it has a level site for an outpost.
5. **An outpost.** On a world you've landed on, you can build an outpost from parts: first a pad and a beacon. It's
   kept on the device by the world's star id. It's there the next time you land, and grows as you add to it.
6. **The first mine.** An outpost can have a mine. It digs the world's own resource while you're away, up to what it
   can store, and you collect it when you land. Each world's resource is named for its city: a rail city's world gives
   *rail crystal*, for instance. Resources build better outposts, mines
   and components.
7. **Showing a friend** (built). An outpost code opens your outpost on a friend's device, where they
   can land at it and defend it in their own game. Without a server, their visit can't change yours, and the code says
   so.

### What's in each part

**The home world.**
- **Choosing it:** the calm worlds within the core's sectors, listed by their star's name.
- **A home that's left the weather reading:** a star can drop out of the weather reading. Then the run starts at the core as
  before, and says that home can't be reached in this galaxy. Nothing saved is lost.
- **Changing it:** you can choose another home. Your outposts stay where they are.

**The *Long Haul*.**
- It's laid out from the home's id, so it's the same freighter every time.
- It has six seams, each taking 6 hits (a run's wreck has 3 or 4, taking 4 or 5), with one pod behind each and one of
  them rare. Cracked seams are kept, so it can take several visits.
- Bears scavenge it while you're there, as they do a run's wreck: two of them.
- Its last seam frees the heat shield, there and then. The salvage then ends as any salvage does, paying 300 (and 100
  more a storm level) shared out by the pods caught.
- It's the home's freighter whichever world is home, so changing home keeps what was cracked.

**Components.**
- A component's gain and cost come from a pure table, with a budget so no fitting is simply better. It's
  `static/keys/parts.js`, with its tests (Codex built it, #421).
- The first component is the heat shield: severe and tempest landings in exchange for slower turning, about 15% slower.
- Later components follow the same rule. A long-range drive jumps further but leaves less shield; a cargo hold carries
  more home but makes the ship heavier to turn.
- Every score stays fair: a component changes how a run plays, and the points for what you do are the same whatever
  is fitted.

**Storm landings.**
- Offered only with the heat shield fitted, at severe and tempest worlds.
- The valley is the world's own, as every landing's is, with the weather turned up: more lightning, stronger gusts and
  more bears on foot.
- Its caches pay a little more, by the storm's size, never its direction (Seb's decision of 24 October).
- One level site, marked by a ring of light, is where an outpost can stand.

**Outposts.**
- Built where you've landed, at the level site: every valley's flattest spot near the pad, the same in every run,
  marked by a teal ring of light.
- They're built in tiers, each from parts and resources:
  1. pad and beacon, for 4 parts from the run's hold (built);
  2. the mine, for 8 parts (built);
  3. a shield dome, which keeps bears off the mine, for 6 parts (built).

  The mine comes before the dome because the dome only matters once there's a mine to keep bears off.
- Kept on the device, by the world's star id, with when each part was built.
- An outpost on a world that has left the weather reading waits, unchanged, until the world is back.

**The first mine.**
- It digs about 1 unit an hour of its world's resource and stores up to 24. Returning matters, but there's no reason
  to grind, and nothing is lost by being away longer than a day.
- On a storm world it digs a little faster but bears raid it while you're away, unless its outpost has a shield dome.
  Rising and falling stars are treated the same, by the size of their move.
- Time away is worked out from the device's clock when you land, and it's capped. A clock set back never takes
  anything away, and a clock set forward can't give more than the store holds.
- Resources are worth nothing outside the game, are never bought or sold, and stay on the device.
- **Built so far: its rules** (`static/keys/mine.js`, with the record in `static/keys/home.js`; tested in
  `test_keys_mine.cjs`).
  - **Each world's resource** is named for its city's style: *vault bronze*, *lattice glass*, *rail crystal* or
    *spire stone*.
  - **Digging:** 1 an hour up to 24. A severe or tempest world digs 1.5 an hour, but without a dome it keeps at most 12.
    An uncharted world digs as a calm one.
  - **Building:** a dome and a mine each need the outpost's pad. A mine starts digging as it's built.
  - **Collecting on landing** banks whole units under the world's exact id, up to 9,999, and leaves the rest digging.
  - **In the game** (`fight.js`, `home_page.js`, `page.js`, `surface.js`; tested in `test_keys_outpost.cjs` and
    `test_play_browser.cjs`):
    - **Building:** back in an outpost's ring, holding Fire builds its mine for 8 parts from the hold, then its shield
      dome for 6. Each scores nothing, and each is kept the moment it's built. The mission line says what's next and
      what it takes.
    - **Drawn:** the mine stands beside the pad, a graphite rig whose teal drill head turns slowly and holds still with
      reduced motion. The dome is a faint teal shell over pad and mine.
    - **Collecting:** climbing out on a world with a mine collects what it's dug since, says how much of what, and keeps
      it. The home card says what the mines have brought home from the worlds in this galaxy.
    - **The story** counts beacons only: a mine or dome isn't another beacon.
  - **What they build** (built): see "What resources build" below.

**What resources build.** What the mines dig is spent on the home sector's next steps. Each is worth nothing outside the
game, and none changes what a score is worth.
1. **Components** (built): trim vanes, the hangar's second fitting, are made in the Fitting tab from 16 of what the
   mines have dug, from any worlds. That's two thirds of one full mine, so a first mine pays for them in a day or so.
   - The largest piles are spent first, so the spending is the same every time.
   - Short of 16, the tab says how many you have and how to get more.
   - A device that won't keep them spends nothing, and says so.
   - The heat shield is still freed by the Long Haul, never made. The pure rules are `MAKES` and `make()` in
     `static/keys/home.js`, tested in `test_keys_mine.cjs` and `test_play_browser.cjs`.
2. **A deeper drill** (built): with its mine and dome built, an outpost's ring fits the deeper drill from 12 of that
   world's own resource, and no parts. Each outpost's mine pays for its own upgrade.
   - The mine then digs half as fast again, 1.5 an hour, and holds 48.
   - On a severe or tempest world without a dome, it still keeps at most half: 24.
   - What it dug before the drill was fitted is counted at the old rate, so the drill digs deeper from then on only.
   - The tower stands taller, with a second teal band.
   - The run is told how much of the world's resource is banked after the landing collects its mine, and whenever the
     hangar closes, as making trim vanes spends some.
   - Built in `mine.js`, `home.js`, `fight.js`, `page.js` and `surface.js`. Tested in `test_keys_mine.cjs`,
     `test_keys_outpost.cjs` and `test_play_browser.cjs`.
3. **A repair bay** (built): built last in an outpost's ring, after its mine, dome and deeper drill, from 10 of that
   world's own resource. A low graphite cradle with a teal plus stands on the far side of the pad.
   - Each time the pilot climbs out there, it mends one of the ship's shields, if one is down, and says so: "Your
     outpost's repair bay mended a shield: 2 of 3."
   - A quiet port still repairs them all. The bay makes a pilot's own outposts worth flying back to, without changing
     what a score is worth.
   - The run's built event and the home record keep it as the outpost's last tier. Tested in `test_keys_mine.cjs`,
     `test_keys_outpost.cjs` and `test_play_browser.cjs`.
4. **The rover's fittings** (built, 15 November): made in the Fitting tab under "For the rover", from what the mines and
   veins have dug, from any worlds. Each is made once and is on the rover from the next landing. None takes a fitting
   place, as they're the rover's, not the Taurus's.
   - **Bigger bed** (20): the rover's bed holds 24 instead of 12.
   - **Wide tyres** (24): the rover drives at 23 metres a second instead of 18, and climbs ground up to 1.6 high for each
     1 along instead of 1.25.
   - **Long-range scanner** (20): from the seat, a buried cache is found 80 metres off instead of 50.
   - Rules: `KIT` and `kitOf()` in `static/keys/rover.js`, the recipes in `MAKES` and `roverKit()` in
     `static/keys/home.js`. Tested in `test_keys_rover.cjs`, `test_keys_places_found.cjs` and `test_play_browser.cjs`.

**Showing a friend** (built: `static/keys/postcode.js`, with the visits in `static/keys/home.js` and the defence in
`static/keys/fight.js`).
- **The code:** each outpost has a short `POST1-` code, on the home card under "Outpost codes: show a friend". It
  carries:
  - the world, by its star's exact id;
  - what's built there, of the mine, dome, deeper drill and repair bay;
  - the pilot's name from the logbook, if one is set.

  A check catches a mistyped code, which reads as nothing, never as another outpost. Like a ship's code, it reads
  however it's pasted.
- **Opening one:** a friend pastes it into their own home card. From their next run, landing at that world shows the
  outpost at its level site, built as the code says.
  - The landing says it's the friend's, and the mission line says "Ash's outpost: you're visiting".
  - Nothing is built there or taken from it.
  - Its repair bay mends nothing, and its mine digs nothing for the visitor.
  - An outpost of the visitor's own at that world is the one shown instead.
- **Kept:** up to 8 friends' outposts are kept by their world, the latest code for a world replacing the one before,
  and each can be forgotten.
- **Without a server:** a visit can't change the friend's outpost, and theirs can't change yours. The home card says
  so, and nothing about a visit is worth anything.
- **Defending it:** at a friend's outpost the bears come in round it and head for it, not for you, though one in your
  way still swipes you.
  - Turned before it reaches the outpost, a bear is a bull as ever, for its points.
  - One that reaches it gets through. It does no harm, but it's counted, and the mission line says how many have.
  - Once every bear has come, the landing says whether the outpost held: how many were turned and how many got through.
    Held with none through scores 150. These are the game's points only.
  - It's in your run only. Nothing is kept for the friend, nothing is sent anywhere, and the weather sets only how many
    bears come, by the size of the world's storm as on any landing.

### What's kept, and where

One versioned record on the device, kept as the hangar is, with blocked storage handled the same way, and two tabs
never losing each other's progress:

```
{home: {id, name, chosen_at},
 freighter: {seams_open: [...], done},
 components: ["heat_shield"],
 fitted: ["heat_shield"],
 outposts: {<star id>: {tiers: {pad: <when>, beacon: <when>, dome: <when>, mine: <when>}}},
 mines: {<star id>: {store, checked_at}},
 resources: {<star id>: amount}}
```

Every value is checked as it's read back, like a ship code: a broken or edited record reads as the nearest whole
one, never as a broken game.

### Rules it keeps

- **It's only a game**. Resources, components and outposts are worth nothing outside the game: no
  cash, tokens, NFTs, trading or payouts. A resource is named for its world, never a ticker, and no ticker is on a score.
- **Storms by their size, never the wind's direction.** A storm world is richer and more dangerous, whichever way
  the wind blows.
- **Nothing reads a real holding.** A home is chosen from the galaxy's worlds.
- **Kept on the device.** Nothing is sent anywhere, and the page asks for nothing but its own files.

### Order of work

One focused PR each, reviewed by another agent (a separate Claude reviewer since 10 November 2026).

1. **This section** (built).
2. **Home** (built): `static/keys/home.js`, pure, with the record and its checks; choosing a home; and runs starting
   at home.
3. **Components** (built): `static/keys/parts.js` with the heat shield and the budget (Codex, #421), and the
   hangar's fitting slot (Claude, with storm landings in #429).
4. **The *Long Haul*** (built): the home's freighter, whose seams stay cracked, and the heat shield it frees.
5. **Outposts, then storm landings** (Claude). Outposts' first tier first; storm landings and the hangar's fitting slot
   once `parts.js` gives the heat shield its cost (all built).
6. **The first mine and resources** (built).
7. **Outpost codes** (built): showing a friend, and defending a friend's outpost. See "Showing a friend" below.

### What waits

- **Flying together.** Seb wants friends to be able to join the same galaxy and fly missions together. Without a
  server, two people can already fly the same galaxy from the same run code, and outpost codes let them visit
  each other's outposts. Flying together at the same time needs a small server to pass each ship's position between
  them, which waits for Seb's decision on hosting it and what it costs.
- **Real money.** Seb asked about earning, depositing and mining real crypto on each star's world. That breaks rules
  1, 2, 15 and 16, and needs legal advice first, so it isn't designed here. The game keeps the same feel with in-game
  resources only.

## Wildwake, milestone 2: a world to walk

Seb chose this on 11 November 2026, as the next milestone. Today a landing is one valley: a floor about 150 metres out
from the pad, ridges round it, and the pilot stopped at their crest. Milestone 2 opens each world up. Past the ridges
is the rest of the world, somewhere to walk and find things, and the same world every time you land on it. Everything
in it is in-game, as in milestone 1. Nothing in it is worth anything outside the game, and nothing reads a price or a
holding.

Claude leads the design, as head of game design. Every number below is provisional, and Claude tunes them from
playtests.

### Why it's needed

A landing is quick and good fun, but it's a room: you see its walls from the pad. The worlds are the most distinct
thing in the game (each has its star's colours, pattern, weather and city), yet you only ever see one valley of each.
The promise is to explore a living galaxy. This milestone makes a world itself worth exploring, and gives a reason to
walk out: things to find, some of them useful to the home sector.

### The world

- **Its size.** Each world is a square 2.4 kilometres on a side, which wraps at its edges: walk far enough one way and
  you come round to where you started, as on a small planet. Walking across it takes nearly seven minutes, so it's big
  enough to get lost in and small enough to learn.
- **The landing valley stays as it is.** It's the middle of the world, with its pad, caches, outposts, mines and
  defences unchanged. Its ridges are now broken by **passes**, two to four from the world's own seed. A pass is a ramp
  cut into the ridges' inner side, gentle enough to walk up (today's ridges are steeper than a pilot can walk), out
  onto their top; the ground then comes down beyond the city (below). With the jets, you can also hop over the ridges
  anywhere, as now.
  - A pass is never at the siege lander's place on the ridges, and no solid rock lies in one.
  - The stampede's herd, running round the ridges, dips down through each pass and up the other side.
- **The city opens at the passes.** A star's city stands round the valley beyond the ridges, 250 to 294 metres out, so
  a pass leads out into it. Its towers become solid, as the big rocks are, each standing on the ground at its foot, and
  the city leaves a street clear where each pass comes through, clear too of the city's own landmark, the rail's maglev
  pylons and a vault city's sky-bridges. Walking into a tower stays for later (see "What
  waits").
- **Past the ridges and the city, open country.** Today the ground past the ridges' crest runs on as a plateau 46
  metres up. Now it comes back down between 300 and 420 metres out, past the city, into the open country. Inside 226
  metres, where the walk stops today, nothing changes but the passes. The open country is shaped by the world's pattern on a larger scale: bands become
  stepped plateaus, spots become crater fields, swirls become dune seas and continents become mesa country. A second,
  slower shape gives each world lowlands, highlands and basins, so not every direction looks the same. Rocks are
  scattered as in the valley, and so is the weather: gusts and lightning go by the storm's size, as now.
- **Pure and seeded.** The ground's height at any place comes from the world's star id alone, as the valley's does,
  so a world is the same in every run and on every device. Inside the ridges, the height is exactly what it is today,
  apart from the passes.
- **Joining up across the wrap.** Today's ground noise never repeats, so the open country has noise of its own that
  repeats every 2.4 kilometres, at scales that divide it evenly, and every turn of its features is a whole number of
  them. The valley's own noise fades out before the city, so the ground joins up wherever the world wraps. Distances
  out there are the shortest way round the wrap.

### Places to find

Each world has a few places laid out from its star id: the same places on every landing. They lie 400 to 1,100 metres
out from the pad, past the city and never in the valley.
- **A waymark,** one on each world: a tall standing ring of the Starherd's, lit in the world's colours. It's for
  finding your way, and it's worth walking to once. (The cities' own spires and loops are something else.)
- **Veins,** two or three: outcrops of the world's own resource. The cutter digs up to 4 of it from each vein, then
  the vein needs 20 hours to grow back. That's a little next to a mine (from 12 to 54 a day, by its drill, its dome
  and its world), but it's there on a world with no outpost yet. They're called veins because the *Long Haul* already
  has seams.
- **Wrecks,** one or two: an old ship half sunk in the ground. Cutting one open gives 2 parts, then nothing more for
  20 hours.
- **Ruins,** one on each world: a marker left by the Starherd's first pilots, before there was a refuge to come back
  to. Reaching it adds a line from Captain Isa Ferro to the logbook about that world, once, using the world's name. Story only: no points and no parts.

### Finding your way and getting about

- **A compass strip** at the top of the screen on foot shows the way to the ship, to your outpost there if you have
  one, and to the nearest place you haven't found yet, each with its distance and its own shape, so colour isn't all
  that tells them apart. The waymark is on it once you've seen it.
- **The waymark is drawn above the haze,** its top showing from anywhere on the world, the shortest way round, so you
  can always find it. It's the only thing on the ground drawn past the haze, as the sky, the
  star, the rings, the moons and the clouds already are.
- **Calling the ship.** Walking back from a kilometre away takes three minutes. From the pause card, **Call the ship**
  brings the Taurus down on level ground near you, as long as no bear is close. You then climb aboard there, as at the
  pad, and the ship takes off from wherever it is.
- **The jets** work as now. They're the quick way up a slope.

### Bears and danger

- The landing's mission (its caches, a defence or a siege) still happens in the valley, as now. Its bears follow the
  pilot out of the valley rather than stopping at the ridges.
- In the open country, a few bears wander, more on a stormier world. One that sees you comes for you, as on any
  landing. How many there are goes by the size of the star's move, never its direction.
- Lightning falls round the pilot wherever the pilot is, as it does in the valley.
- A shield lost out there is lost as anywhere. With none left, the pilot is carried back to the ship, as now.

### What's kept, and where

- **Found places** are kept in the home record (`seb-keys-home`), by world (the star's exact id) and the
  place's own id, with when a vein was last dug and a wreck last cut. Each world also keeps when it was last landed on. That's
  at most about 550 bytes a world, for at most 64 worlds (about 35 KB);
  past that, the world visited longest ago (by the latest of its landing
  and its finds) is let go first, as its places can be found again. The record's checks and
  cleaning keep them. A page from before this milestone, still open in another tab, doesn't
  know them and drops them on its next write, as it would any field it doesn't know. That's once, while the old tab
  is open, and the places can be found again.
- **The logbook's lines from ruins** are read from the home record, on a new page of the logbook, "Worlds". The
  chapters stay as they are in `seb-keys-story`.

### Drawing it, and the frame budget

- The ground is drawn in square tiles of 150 metres, 16 to a side of the world so the grid lines up with the wrap, in
  three rings round the tile the pilot is on. At high quality:
  - near: the 3 by 3 tiles round the pilot, a point every 2.5 metres (about 65,000 triangles, 9 meshes);
  - middle: the ring of 16 tiles round those, a point every 10 metres (about 7,000 triangles, drawn as one mesh);
  - far: the tiles round those out to 11 by 11, a point every 37.5 metres (about 3,000 triangles, one mesh).

  That reaches at least 750 metres from the pilot, wherever the pilot stands on a tile, in 11 draw calls and about
  75,000 triangles, against the valley's one mesh of 80,000 today. Phone and low qualities halve the near tiles'
  detail. The tiles are placed round the pilot's own position, never wrapped; only the ground each one reads is, so
  walking over the wrap rebuilds no more tiles than any other step.
- A haze in the world's own sky colour starts at about 500 metres and hides everything by 700, before the tiles end.
  Tiles are drawn as the pilot walks and dropped behind.
- The frame budget is the valley's: under 200 draw calls and 150,000 triangles, and tests say so as they do for the
  valley.
- With reduced motion, the haze and the tiles are the same, and nothing flies past the eye.

### Rules it keeps

- **It's only a game.** Nothing found is worth money, a vein's resource is named for its world and
  never a ticker, and no ticker is on a score.
- **The star's move counts by its size, never its direction.** It sets the weather and how many bears wander, as now.
- **Nothing reads a real holding.**
- **By id:** a world is matched by its star's exact id.
- **Colour never tells things apart alone,** on the compass or anywhere, and touch targets are 44 pixels.

### Order of work

One focused PR each, reviewed by a separate Claude reviewer.

1. **This section** (Claude).
2. **The ground everywhere** (built): `ground.js` gives a height anywhere on the world, with the open country's
   repeating noise, the passes and the shortest way round the wrap. The walk is still stopped at the crest, as nothing
   past it is drawn yet. Node tests: the valley's height is unchanged inside the ridges away from the passes, the
   ground joins up across the wrap, and every pass can be walked up with the rocks in place. Built as `height()` over the valley
   kept as it was (`valleyHeight()`), with `passesOf()`, `inPass()`, `openHeight()` and the wrap's `wrap()`, `toward()`
   and `apart()`, all in `OPEN`'s numbers, and tested in `test_keys_open_ground.cjs`. The ground past 300 metres is
   drawn as it is now, coming down at the corners of today's drawn square.
3. **Drawing it, and walking out** (Claude), in two PRs:
   - **The streets** (built): `city.js` works out the world's passes as `ground.js` does (`streetsOf()`) and leaves a
     street clear along each, 12 metres either side of its middle line beyond each thing's own size. A tower that
     would stand in one isn't built (the rest stand where they always did), the landmark moves round the ring till
     it's clear, the loop's pylons skip the streets, and `surface.js` draws no sky-bridge across one. Tested in
     `test_keys_city.cjs`.
   - **The tiles and walking out** (built): nothing is held at the crest any more (not the walk, the bears, the bulls
     they turn into, or the lightning), and bears come in round a pilot out in the open country rather than on the
     valley's floor. Step 3c then let everything cross the world's edge. The city's towers (a lattice spire's round plinth), its landmark and the rail's pylons are solid
     to the pilot and to bears (`Ground.blocksOf()`, `Ground.pushOut()`, which pushes to the nearest place clear of
     them all, even in the corner where two overlap, and never further than the step was). `surface.js` keeps the valley's own ground
     for the 600-metre square round the pad, as before, so everything placed on it lies exactly where it did, and draws
     the rest in 150-metre tiles in three rings round the eye: the near 3 by 3 (a point every 5 metres at every quality,
     so the valley's own ground and the tiles together stay inside the budget), built as soon as the eye moves on, and
     the middle and far rings as one mesh each. The rings move on only once the eye is 20 metres into the next tile.
     Down on the valley's floor nothing past the ridges shows, so no tile is drawn or built till the eye is 150 metres
     out or 30 metres up; and more than 300 metres from the pad, past the city, the valley's ground is drawn at the low
     look's grid, as nothing on it is near enough to tell. On the high look, the frame stays under budget 330 and 520
     metres out and at the worst place, on a diagonal just inside the valley's square. Every tile, and the valley's ground, has an edge hanging 4 metres down so no
     crack shows. The haze is full by 700 metres. Tested in `test_keys_walk_out.cjs` (with random walks among
     overlapping towers) and `test_play_browser.cjs` ("a pilot walks out up a pass…", and "on the high look, out past the
     city…", which holds the frame budget there).
   - **Crossing the wrap** (built): walking past the world's edge comes round to the other side. The walk wraps the
     pilot's place and says so (a `wrapped` event, with how far, after the step's length is known, so it's still one
     step); `fight.js` moves the bears, bulls, lightning and bolts about the pilot the same way (but not bears defending
     a friend's outpost, which belong to the outpost), and `surface.js` moves the tiles and rings already drawn a world across, so none is
     built again. The ship's distance (`Ground.gapAt()`) is the shortest way round. Nothing else is held at the edge
     any more. Tested in `test_keys_walk_out.cjs`, `test_keys_ground.cjs` and `test_play_browser.cjs` ("walking past
     the world's edge…").
4. **Places and the compass** (Claude), in two PRs:
   - **4a, where they lie and what's kept** (built): `static/keys/places.js` lays out each world's places from its
     star id, pure and seeded: 400 to 1,100 metres out, at least 220 apart the shortest way round the wrap, on ground
     no steeper than 0.35 at its middle and at 32 points round it, out to 6 metres. It also says which places are close enough to find (14 metres), whether the waymark is in
     sight (700 metres, where the haze ends), and what the compass points at. `home.js` keeps found places, the
     waymark seen, digs, cuts and landings by world, with the cap of 64 worlds and the cleaning. Node tests:
     `test_keys_places.cjs`.
   - **4b, on the ground** (built): `surface.js` draws each place where it lies, the nearest way round the wrap, within
     its footprint: the waymark a ring of the Starherd's on two stone posts, lit in the world's colours (its ring alone
     drawn past the haze, above it); a vein a cluster of crystals; a wreck an old hull half sunk; a ruin a ring of
     standing stones round a slab. `fight.js` finds a place the moment the pilot walks within 14 metres of it, once,
     and sees the waymark from within the haze; `home_page.js` keeps each find, the waymark seen and each landing. The
     compass strip (`page.js`) shows the ship, the outpost, the nearest place not found and the waymark once seen,
     each its own shape (a chevron, a square, a diamond, a ring) with its distance, and says the same in words to a
     screen reader. Tests: `test_keys_places_found.cjs` and a browser test.
5. **Veins and wrecks** (Claude, built): the cutter held a second on a vein digs 4 of its world's own resource, banked
   under the world's exact id as a mine's is (`home.js`, `digVein`); held on a wreck, it cuts it open for 2 parts in
   the run's hold (`cutWreck` keeps when). Either then gives nothing for 20 hours, by the clock the run began at and
   its own time since (`places.js`, `ready`). Finding a vein or a wreck says whether it's ready. Tests:
   `test_keys_places_found.cjs` and a browser test.
6. **Ruins** (Claude, built): reaching a world's ruin keeps its name with its places, and the logbook's "Worlds" section
   has Captain Isa's line about it: one of eight (`story.js`, `ruinLine`), chosen by the world's id so it's always the
   same, naming the world. With none reached, it says how to find one.
   Story only: no points and no parts. Tests: `test_keys_places_found.cjs` and a browser test.
7. **Calling the ship** (Claude, built): on foot, 60 metres or more from the ship with no bear within 40, the pause
   card offers **Call the ship**. The Taurus comes down over 6 seconds on level ground 14 to 34 metres from the pilot
   (`ground.js`, `callSpot`: no steeper than 0.22 under its whole hull, clear of the solid rocks and the city's towers),
   its hatch side towards them, and can be boarded there once it's down; the compass points to it, and it takes off
   from there. Otherwise it says why not: a bear close, the ship close by, or no level ground near. With reduced
   motion it's simply there. Tests: `test_keys_places_found.cjs` and a browser test.
8. **Bears in the open country** (Claude, built): by the storm's size only (2, 3, 4, or 6 on a severe or tempest world),
   bears lie 450 to 1,100 metres out, at least 120 apart, from the run's seed (`ground.js`, `wildIn`). Each ambles
   slowly within 25 metres of where it lies (`amble`) till the pilot comes within 55 metres, the shortest way round;
   then it comes for them as any bear on foot does, and turns into a bull the same way, and the game says so. None
   roam while defending a friend's outpost. A woken one comes besides the valley's own bears, never in their places,
   and none wakes in the step the pilot climbs aboard. "Every bear here is a bull now" waits for the wild ones too.
   They're drawn ambling within the haze. Tests: `test_keys_places_found.cjs`, `test_keys_postcode.cjs` and a browser
   test.

### What waits

- **A rover,** to drive across a world faster than the jets. It's worth trying once walking's been played.
- **Walking into a star's city:** its streets and towers from inside.
- **Other pilots on the same world.** That's flying together, which needs a server and Seb's decision on hosting it.

## Wildwake, milestone 3: life aboard

Seb asked for this on 11 November 2026, from a screenshot of the hangar deck: "you should be able to walk around and
build stuff in the hangar as well as eat, sleep and maybe talk to other people in the hangar. Some way to build weapons
and attachments for the ship too." Today the deck is a hall to walk about, with four stations (the workbench, the
logbook, the bay window and the
carrier's console) and the doorways of the
rooms the carrier's console builds, but the doorways are only signs. This milestone makes the carrier a place the pilot
lives between runs. Everything in it is in-game: nothing aboard is worth anything outside the game, and nothing reads a
price or a holding.

Claude leads the design, as head of game design. Every number below is provisional, and Claude tunes them from
playtests.

### The rooms you walk into

- **Each room built is a place,** not a sign: its doorway opens as the pilot walks up, onto a small room beyond the
  deck's wall, lit in the carrier's lamp colour. The deck stays as it is (`deck.js` keeps the hall; each room is a
  box of its own beside it, joined at its doorway), and the walls, furniture and people in a room are solid.
- **The workshop** has the **fabricator**, where things are built (below). The deck's workbench keeps opening the
  hangar, as now.
- **The garden** grows food, and has a **galley** counter where the pilot eats.
- **The crew quarters** have the pilot's **bunk**, where they sleep, and bunks for the crew.
- **The med bay** has a bed, and a **scanner** that reads the pilot's suit (what's fitted, what's carried).
- Walking out of a room brings the pilot back onto the deck by its doorway. A room not built yet shows its doorway
  shut, saying what it costs at the console, as now.

### Eating and sleeping

The deck is there while the Taurus is docked with the carrier, in the middle of a run (`fight.js`'s dock; the home
world's carrier waits at home). So both are small boosts for the rest of the run the pilot is in, never points, and
nothing carries past it.

- **Eat** at the galley, once a run (docking again in the same run doesn't make another meal): the pilot is **well
  fed**, and for the rest of the run the suit's jets carry a
  quarter more of their own fuel on every landing (`WALK.fuel`, 1.2 seconds, becomes 1.5; a jet cell picked up still
  sets it to the cell's 2.4).
- **Sleep** in the bunk, once a run: the pilot is **rested**, and every landing for the rest of the run starts with the
  guard (the next swipe or strike on foot is taken, as the guard cell does). The guard is set afresh on each landing;
  a guard cell picked up while it's held is still taken, and does nothing more, as now. (Docking already restores the
  ship's shields, so sleep doesn't touch them.)
- Neither is needed. Playing without them is the same game; they're a reason to walk the deck between missions. With
  reduced motion, sleeping doesn't fade the lights; it says so.

### The crew, and talking to them

- **The cast come aboard** as the story brings them, each where their work is: Marlow, the shipwright, at the
  workshop's fabricator once the workshop's built; Old Tam at the bay window, charting the storms; Wren, the engineer,
  in the crew quarters once her beacon has been answered (the story's "beacon" chapter), keeping the carrier running;
  Pip, the stowaway, in the garden or wherever
  she shouldn't be; and Captain Isa on the deck's console screen. Each comes aboard with the chapter they're first heard
  in: Old Tam and Captain Isa from the start ("cold"), Pip once she's met on the ground ("ground"), Marlow with the
  first
  salvage ("parts"); Wren with "beacon". Before a garden is built, Pip is on the deck by the Taurus's legs. Each is
  drawn as simply as the pilot's figure, in
  their own colours.
- **Talking:** facing one in reach, Fire talks. Each says one line at a time, chosen by what the pilot has done (the
  chapters unlocked, the worlds visited, the outposts built, the ruins reached), then the next on the next press, and
  the logbook keeps what's been said. The lines are written like the logbook's: dry, warm and short, British English,
  and they never say to buy, sell or hold anything.
- **The people brought home:** the people a Whale evacuation brings out are the carrier's crew too. A run's count
  (`fight.js`'s rescued) is added to a lasting count in the home record, and up to six of them are about the deck and
  the rooms, each with a first name from a list of the game's own in the new `crew.js`, and a word or two when talked
  to. They're not the cast, and never named after anyone real.

### Building, at the fabricator

The fabricator in the workshop builds things for the Taurus from the hangar's parts and paint pots and the resources the
mines and veins have dug. Each is built once, then is the pilot's to fit.

- **Attachments** (`parts.js`'s components): the fitting slot gains a second place once the workshop is built (the
  number of places is passed to `parts.js`, which today has one built in). Beside the trim vanes (made here from now,
  not from the hangar's Fitting tab; any already made stay owned) and the heat shield (still freed by the *Long Haul*),
  new ones, each with a gain and a cost on the ship's own numbers (`rules.js`'s `FLY` and `fight.js`'s `SHIP`, never
  the weapon, so a score is a score):
  - **Tractor beam:** salvage pods are caught 4 units further off (a reach of its own for pods, not `SHIP.r`, which
    is also what bears, bolts and rocks hit, so the ship is no easier to hit); top speed is 5% lower.
  - **Afterburner:** boost's top speed is 15% higher; the ship turns 10% slower.
  - **Shield capacitor:** after a hit the ship is safe for 3 seconds, not 2; it climbs 10% slower.
  - **Air brakes:** braking is 40% stronger; thrust is 10% weaker.
  Two fitted together stack their gains and their costs (trim vanes beside a heat shield take back most of its cost,
  and that's fine: both places are earned). Exact numbers come with each step, and each is tested for its gain and its
  cost, as the trim vanes are. A fitting changed while docked applies from the next launch, as now.
- **Weapons** (`armoury.js`'s frames): the five frames stay free to design with, as now. The fabricator builds new
  frames. Each is a pattern of the Taurus's ordinary bolts, firing the same bolts a second and reaching as far, each
  bolt turning at most one bear, so a score is a score:
  - **Cross:** four bolts in a plus round the nose.
  - **Column:** three bolts one above another.
  - **Ring:** six bolts in a circle round the nose.
  `shots()` learns bolts set above and below the nose as well as beside it. Each is designed in the armoury's sliders
  once built, and the armoury's turning preview shows it. A weapon code naming a frame not built yet reads as the
  Single frame, with its other settings, until it's built. Codes with the new frames are a new version (`ARMS2-`), so
  an older page reads one as no code rather than as the wrong frame; `ARMS1-` codes keep working as they are.
- **What it costs** is shown before building, as the console does: parts, paint pots and resources, the largest piles
  of resource spent first. Short, it says what's still needed. Built, it's kept at once, or not at all.
- **Seen on the ship:** the attachments fitted are drawn on the Taurus, on the deck and in flight (a beam emitter under
  its belly, a ring round its engines, a capacitor bank on its spine, flaps either side of its tail). So are the heat
  shield, a sheath of dark ceramic tiles under the forward belly banded by metal seams lying on it, and the trim vanes, a
  small swept vane on each shoulder of the nose, canted 30 degrees out from upright on a hinge block set into the hull.
  Each follows the hull's own width and depth where it sits (`shipwright.js`'s `across`), so it's joined to every hull
  shape. The vanes go at the nearest place along the nose where, tried at points across them, nothing else is: the
  wings, the cockpit's recess, and a nose's horns, blades, spike, ram or aerial with their turn. They stand 10 degrees
  out, or two-thirds size, or nearer the middle or further out on the shoulder, where only that clears. One design has no
  room at all, and there the vanes take the place with least in the way: the short, narrowest manta with twin wings at
  their deepest and most tilted, the upper wing reaching forward to the cockpit. `test_keys_hangar.cjs` checks the shield and the vanes by
  rays (the shield is what's seen from below; each vane rooted in the hull), and, against the ship as built, that no vane
  point is inside any other part of it across every nose at its shortest and longest and its turn, every wing at both tilts, and the hull's extremes. Only a point
  inside the bare hull is excused there, or one at the vane's own root within 3 cm of the hull's skin, so a vane rooted
  in a horn, a ram or a wing is caught (from the review of #517).

### What's kept, and where

- **The carrier record** (`seb-keys-carrier`) gains what the fabricator has built; `carrier.js`'s `tidy()` learns to
  keep it. Where the crew stand is worked out from the story and the rooms, not kept.
- **The home record** (`seb-keys-home`) gains the lasting count of people brought home, and the second fitting place
  in its fitted list; **the story record** (`seb-keys-story`) gains what the crew have said. Each record's `tidy()`
  learns its new fields, so nothing new is dropped.
- Being well fed and rested last a run and are never kept, as perks aren't.

### Rules it keeps

- **It's only a game:** nothing aboard is worth money, nothing is bought or sold, and no ticker is on anything.
- **Fair weapons:** every frame fires the same bolts a second and reaches as far as the Taurus's laser.
- **Colour never tells things apart alone:** each station, person and attachment has its name and its own shape.
- **Touch, keyboard and controller,** as on the deck now; 44-pixel targets; reduced motion respected.

### Order of work

One focused PR each, reviewed by a separate Claude reviewer.

1. **This section** (Claude).
2. **Rooms to walk into** (Claude, built): `deck.js` joins a room to each built doorway (`ROOM`: 8 metres deep, 7
   along the wall, 4 high, the doorway 2.55 metres wide inside its frame), with its station against the far wall (the
   fabricator, the galley, the pilot's bunk and the suit scanner) and its furniture along one side, both solid. Walking
   in and out says so. `hangar_bay.js` opens each built doorway in the wall and draws its room in its own colour, and the
   door rolls up as the pilot comes within 3.5 metres (at once with reduced motion). A room not built has its opening
   shut. Until steps 4 to 6, each station says it isn't ready yet.
3. **The crew aboard, and talking** (Claude). Part one built: a new `crew.js`.
   - **Who and where:** the cast come aboard with their chapters (Old Tam and Captain Isa from "cold", Pip "ground",
     Marlow "parts", Wren "beacon"). Tam stands at the bay window and Isa is on a screen by the console. Pip is by the
     Taurus's legs, Marlow by the workbench and Wren by the logbook, or each in the garden, the workshop or the crew
     quarters once those are built.
   - **Drawn:** each as the pilot's figure in their own colours, Pip smaller, Isa as a lit screen. Each is solid on the
     deck, clear of the ship, the stations, the furniture and each other.
   - **Talking:** faced, Fire talks. Each says one line at a time, the first not yet said whose need is met (chapters,
     rooms built, worlds walked on, outposts, ruins reached, evacuations flown), then their latest again. What's been
     said is kept in the story record (`talked`). The lines never say to buy, sell or hold anything.
   - **Tests:** `test_keys_crew.cjs`, `test_keys_hangar_bay.cjs` and a browser test.
   - **Part two:** the people brought home, about the deck and the rooms, and the logbook showing what's been said.
   - **Part two, the people brought home, built:** each person caught in an escape pod is
     added to the home record's lasting count (`brought`, kept by `home.js`'s `tidy()` and `bringHome()`), as each pod
     is caught, so a run that ends badly still counts them. The first six of them (`crew.js`'s `FOLK`: Ade, Bryn, Cass,
     Dov, Effie and Fen, first names of the game's own) stand about the hangar deck, solid like the crew, and each has
     two lines when talked to, kept in the story record like the crew's. A line that names one of the cast who joins
     later (Pip, Marlow, Wren) or the workshop or the bunks waits till they're aboard or it's built, since a Whale can
     come first. Tests: `test_keys_crew.cjs`, `test_keys_whale.cjs` and a browser test.
   - **The logbook's "Aboard", built:** under "Worlds", everything the crew and the people brought home have said on
     the hangar deck, in the order it was said, each with their face (the people brought home share a plain one) and
     the pilot's name in. It's read from the story record's `talked` list with `crew.js`'s `said(key, pilot)`; a key
     no one has is left out. With nothing said yet, it says to walk the deck and talk to whoever's aboard. Tests:
     `test_keys_crew.cjs` and a browser test.
4. **Eating and sleeping** (Claude, built). A meal at the galley makes the pilot well fed for the rest of the run:
   every landing's jets carry 1.5 seconds of fuel (`fight.js`'s `MEAL`, a quarter more than `WALK.fuel`), and a jet
   cell still gives its own 2.4. A sleep in the bunk makes the pilot rested: every landing starts with the guard. Each
   works once a run; used again, it says so. Neither is points, and nothing carries past the run. Tests:
   `test_keys_aboard.cjs` and the console's browser test.
5. **The fabricator: attachments** (Claude, built). The workshop's fabricator opens the hangar's Fitting tab, where the
   tractor beam, afterburner, shield capacitor and air brakes are made, like the trim vanes, from what the mines and
   veins have dug (16 to 24, the largest piles first). With the workshop built the Taurus has a second fitting place,
   and two fitted add up. What's made is kept with the home record's components, not the carrier record, as the trim
   vanes are. Paying in parts and paint pots too waits for playtests. **Unlike the plan above,** they can also be made
   in the Fitting tab when the hangar is opened another way (the first card, the end card, the pause card or the
   workbench), without the workshop, as the trim vanes have been since they were first made: the workshop adds the
   second place, not the making. Choosing a third with both places full takes the earlier one off, and says which. A
   choice made with one place counted keeps only that one. Tests: `test_keys_fabricator.cjs` (each gain in play: a pod
   caught further off, and 3 seconds safe after a hit and after a guard), `test_keys_parts.cjs`.
6. **The fabricator: weapons** (Claude). Part one built: the frames' rules.
   - **`armoury.js`** has the Cross (4 bolts in a plus), the Column (3 one above another) and the Ring (6 round the
     nose), after the five frames to design with (`MADE`, `ALL`). Each bolt now says where it leaves above the nose
     (`up`) and how far it turns up (`pitch`) as well as `side` and `yaw`. Spread sets how far out they sit (0.4 to 1.6
     units) and turns them out a little the way they sit (up to 0.03 radians). Each frame fires the same bolts a second
     and reaches as far as the laser, so a score is a score.
   - **Codes:** a design with one of them is `ARMS2-`, its frame counted from the whole list, so an older page reads
     it as no code. The first five frames keep the `ARMS1-` codes they always had, and fire exactly as before.
   - **`flying(w, made)`:** a frame not built yet flies as the Single frame, with its other settings.
     `fight.js`'s `createRun({made})` takes the frames built, and fires each bolt from round the nose in the ship's
     own up, however it's pitched.
   - **The Weapon tab:** a pasted code with one of them shows its volley from behind (the nose a ring, each bolt a
     dot), and says it fires as the single frame until it's built. The fabricator's frames aren't hangar unlocks.
   - **Tests:** `test_keys_frames.cjs`.
   - **Part two, built:** the Weapon tab builds each from what the mines and veins have dug (the column 24, the cross
     28, the ring 32, the largest piles first), saying what it is and what it takes. Built, it's a choice beside the five
     ("Built aboard"), chosen at once, and fitted it flies (`createRun({made})` from `home.frames()`). **Unlike the plan
     above,** what's built is kept in the home record's components (`frame_ring` and so on), as the attachments are
     (#500), not the carrier record; the components list now keeps up to 16, so nine fit. (A page still open from
     before this change keeps 8: a pilot with all nine who uses such a tab could lose the last one there, until it's
     reloaded.) The fabricator's line says
     where each is made. Tests: `test_keys_frames.cjs` and a browser test.
7. **Attachments drawn on the Taurus** (Claude, built). Each attachment fitted is drawn on the hull
   (`shipwright.js`'s `buildShip(design, fitted)`), in the ship's own materials, so it adds no draw of its own:
   - **Tractor beam:** a ribbed emitter under the belly, its lens lit in the engines' glow, hung below the deepest part of
     any hull.
   - **Afterburner:** a ring round the engines, held by a cross of struts whose level bar runs through every nozzle.
   - **Shield capacitor:** a bank of three cells along the spine, behind the cockpit.
   - **Air brakes:** a flap raised on its hinge either side of the tail.

   Each has its own shape and place, so none is told apart by colour alone. The ship is drawn with what it flies: a
   run's fitting from its launch, on the deck and in the valley too; a fitting chosen during a run is drawn, and flies,
   from the next launch, and one chosen with no run under way is drawn at once. The trim vanes and the heat shield aren't drawn yet. Tests: `test_keys_hangar.cjs` (every hull: no
   extra draws, within the triangle budget, each in its place) and a browser test.

### What waits

- **Decorating** the deck and rooms with things found on worlds.
- **Other pilots aboard,** which needs a server and Seb's decision on hosting it.

## Sidearms: weapons on foot

Seb asked on 6 November: "the first person experience when you land on a planet needs a serious upgrade. i want to be
able to fire my weapon like my spaceship and be able to choose different weapons or pick them up on the floor and then
have an armory like we have a hangar". Seb chose that they come before step 6 of the home sector, and that they're fair
as the ship's weapons are.

### The idea

On foot the pilot carries a cutter: its short beam opens caches and turns a bear into a bull. Sidearms add a weapon to
fire as the ship fires, and choices to make about it.

- **Fire shoots.** With a cache in the cutter's reach (5 metres, in front), Fire cuts it open, as now. Anywhere else,
  Fire shoots the sidearm: bolts that fly, and two hits turn a bear into a bull, for the same 50 points as the beam. (A
  Grizzly takes four, or one while it's dazed, and a Panda's shield stops bolts from the front: "Bears on foot".)
  The beam still works on a bear close by. One Fire button does both, so the controls stay as they are on every device.
- **Every sidearm is fair.** Whatever its frame and however it's tuned, it fires 3.3 bolts a second, they reach 80
  metres, and a bear takes two hits, so a steady aim turns one in 0.6 seconds once the bolts arrive, as the beam does,
  from much further off. A score is a score whatever the pilot carries. What changes is how it feels:

  | Frame | How it fires | Carried |
  |---|---|---|
  | Pistol | One bolt at a time | From the start |
  | Scatter | A fan of three, a third as often | Found on the ground |
  | Repeater | A burst of three, a third as often | Found on the ground |
  | Lance | One slow, big, bright bolt | Found on the ground |

  Each is tuned by sliders, as the ship's weapon is: the bolt's speed (its life follows, so the reach is the same), a
  fan's spread, a burst's gap, the bolts' size, a colour and a name.
- **Found on the ground.** A landing's valley holds a sidearm crate one landing in two, laid out from the run. Picking it
  up arms the pilot with that frame for the rest of the landing, and it's theirs from then on, to carry down next time.
  Swap between the sidearm carried down and the one found with Q, a Swap button on a touch screen, or △ on a controller.
- **The armoury.** The hangar gets a Sidearm tab, beside the ship's Weapon tab: choose the frame to carry down from those
  found, tune it, colour and name it, and share it as a `KIT1-` code. Kept on the device, as the hangar is.
- **In the hand.** The sidearm is drawn in the pilot's hand in place of the cutter while it's the one in use, with a
  flash at its muzzle and its bolts in flight, and the cutter comes up for a cache. Each volley kicks the view and the
  hand, and the kick settles in a moment. A bolt that finds a bear shows
  a hit marker on the crosshair (amber on the hit that turns it) and makes the bear flinch back along the bolt's way,
  with a short tick and a thud for the hit and a clear note for the turn. A shot is a sharp crack over a low thump, with
  a short tail, tuned for each frame.

### Rules it keeps

- It's only a game: sidearms are worth nothing outside it, can't be bought or sold, and no ticker is on
  one. Bears and bulls are characters, not stars.
- A score is the same whatever is carried, so scores stay comparable.
- Reduced motion: no recoil sway or muzzle shake, as the cutter holds still now.

### Order of work

1. **This section and `static/keys/kit.js`** (pure: frames, sliders, `shots`, codes, which frames are found, and the
   crate's frame for a landing), with `test_keys_kit.cjs`.
2. **Firing on foot and the crate** (`fight.js`, `ground.js`, `page.js`, `surface.js`): bolts, hits, the crate to pick up,
   swapping, and the found frames kept on the device.

   As built: Fire shoots only when the cutter has nothing to work on (no cache or level site in reach, no bear in the
   beam's reach), and a pulse to hand still goes first. Bolts leave from in front of the pilot's eye along their aim,
   stop where they meet the ground, and hit a bear whose body is within 1.2 metres of its middle: a standing capsule
   from 0.45 to 1.85 metres above its feet, whatever size they're drawn. That goes for a wild bear that hasn't seen the
   pilot too: a hit wakes it, and it comes for them. A hit that doesn't yet turn the bear shoves it
   back along the bolt's way for 0.28 seconds (a flinch), and while it reels it doesn't come on. Each volley adds to
   recoil, which settles at 9 a second and caps at 1.6; it moves the view and the hand only, never where bolts go. A
   burst finishes once started, and the sidearm is put away when the pilot climbs aboard. A frame found is kept in the
   home record's `sidearms` list whichever galaxy it was found in, as it's the pilot's, not a world's; a crate of one
   found before arms the pilot all the same.
3. **The armoury's Sidearm tab** (built: `hangar_page.js`, `index.html`, `page.js`). In the hangar, beside the
   Weapon tab:
   - **Frames:** the four frames, each a button. One not found yet says "Found on a world" and can be looked at, but
     not carried.
   - **Tuning:** the sliders that frame uses (bolt speed and size, a scatter's fan width, a repeater's burst gap), a
     bolt colour and a name.
   - **The preview:** in place of the ship, the sidearm being tuned turns beside the choices (`createPreview` in
     `static/keys/kitwright.js`), drawn again as it changes. Drag it, or use the left and right arrows, to turn it, and Home
     to set it straight. With reduced motion it holds still unless turned. A device that can't draw it leaves the
     preview out, and everything else in the tab works the same.
   - **Fairness:** a line says what every sidearm has in common: 3.3 bolts a second, reaching 80 metres, and two hits
     for a bear.
   - **Carry this sidearm:** keeps it on the device as its `KIT1-` code under `seb-keys-sidearm`, only once the device
     keeps it. One it won't keep leaves the sidearm carried before, and says so.
   - **Codes:** "Back to the pistol" starts again, and the sidearm's code is there to copy. A `KIT1-` code pasted into
     the hangar opens it in the tab, but never makes a frame the pilot's.
   - **The next run** carries it down from its first landing. The run checks its frame is one the pilot has found
     (`Kit.owned`), and otherwise carries the pistol.
4. **The sidearm in the hand** (built: `surface.js`, with Codex's models in `static/keys/kitwright.js`).
   - **Which is in the hand:** on the ground, the sidearm in hand (the one carried down, or the crate's after a swap) is
     drawn in the gloved hand in place of the cutter. The cutter comes back while it has something to work on (a
     cache, a level site or a bear in the beam's reach), as Fire works it then. The run says which each step
     (`f.arms.cutter`).
   - **How it's drawn:** each model is scaled to the cutter's length (0.24 m), so the longest frame still sits at the
     bottom right, clear of the sights. It's built again only when the design in hand changes.
   - **Firing:** it recoils and flashes from the moment a volley leaves (`f.gun.shotAt`), not while Fire is held.
     With reduced motion it holds still.
   - **From behind:** seen from behind, the figure holds it.
   - **The shots are as they were:** they still leave from in front of the pilot's eye. The model's muzzle is for the
     eye only.
   - **The armoury's preview** (`createPreview`) turns the sidearm in the Sidearm tab: see step 3, "The preview".

## Technology

**Libraries:** three.js in `static/vendor/`, at an exact version, with its licence file. It loads as a same-origin module,
which the current CSP (`script-src 'self'`) already allows. Its post-processing add-ons (bloom and the output pass) sit
beside it in `static/vendor/three-addons/`, from the same package, with only their `three` import pointed at the
vendored file (see `static/vendor/README.md`).

**Files:**

| File | Job |
|---|---|
| `index.html` | The page, with its first card ("only a game"), the canvas and the score bar. |
| `static/keys/world.js` | A weather reading and a seed → galaxy, the game's own stars and their weather, and each world's age from its founding day (pure, tested in Node). |
| `static/keys/rules.js` | Flight, one step of time at a time with no drawing. |
| `static/keys/sway.js` | How the Taurus moves about its flight path, for the eye alone: its float, bank, nose, tremble and knock, and its engines' flicker (pure, tested in Node). |
| `static/keys/missions.js` | What each system offers, where a storm run's gates, eye and rocks lie, a salvage's wreck (where it hangs, its seams and the pods sealed behind them), a raid's mothership (where it holds station, and its generators, turrets, bay and core) and a landing's beacon, pure and seeded. |
| `static/keys/ground.js` | On the ground: a world's landing valley, its rocks and the ship on its pad; the caches; the pilot walking, looking about, hopping on the jets and working the cutter; and climbing back aboard. Pure and seeded, in metres, tested in Node. |
| `static/keys/fight.js` | A run: missions, fights, scoring and shields, one step of time at a time with seeded random sources and no drawing. |
| `static/keys/scene.js` | three.js drawing: stars, worlds, the ship, bears, bulls and effects, and the view from behind the ship or from its cockpit. |
| `static/keys/cockpit.js` | The cockpit in 3D, in a scene of its own drawn over the galaxy: the canopy's frame, the dash and its instruments, the glass, and their light and shadows. |
| `static/keys/surface.js` | A landing's valley in 3D, in a scene of its own drawn instead of the galaxy while the ship is down: the ground, its rocks, its sky and what's in it, the ship coming down and going up, the caches, and the pilot's view and cutter. |
| `static/keys/map.js` | The radar and the galaxy map, drawn on 2D canvases from the run. |
| `static/keys/sound.js` | The sound: every effect and the engine's hum, made on the spot by the Web Audio API from the run's events. |
| `static/keys/look.js` | The look: the nebula sky, bloom, tone mapping, coronas, atmospheres and clouds, rim-lit shields, star rays, craggy rocks, engine trails, the wreck's freighter and the bears' mothership, and the quality each device draws at. |
| `static/keys/hangar.js` | The hangar's rules, pure and tested in Node: the slots and their shapes and sliders, the paint, the Taurus, design codes, banking, unlocks, saved designs, reading the hangar kept on the device, and a surprise ship. |
| `static/keys/shipwright.js` | A ship drawn from its design, in space, in the valley and in the hangar's preview. |
| `static/keys/hangar_page.js` | The hangar's screen. |
| `static/keys/page.js` | Input, the screen's panels, the crosshair, pausing, sound and reading the weather. |

**Ship models:**
- Seb makes them in Tripo and exports them as glTF, kept in `static/keys/models/`, each under 2 MB.
- Two things to settle before the first model goes in:
  - **Embedded textures.** three.js loads textures packed inside a `.glb` through `blob:` addresses, which the CSP's
    `img-src` and `connect-src` don't allow. Either the textures ship as separate same-origin image files (`.gltf` with
    its images), or the CSP gains `blob:` for images, which is a security change for Seb to approve.
  - **Compression.** Draco and meshopt decoders need WebAssembly, which the CSP doesn't allow. Models ship uncompressed
    at first.
- Seb confirms that Tripo's licence covers commercial use of the models.

**Performance:**

| Target | Phone | Desktop |
|---|---|---|
| Frame rate | 30 fps on a mid-range phone | 60 fps |
| Draw calls per frame | under 200 | under 200 |
| Triangles on screen | under 150,000 | under 150,000 |
| Pixel density | capped at 1.5 | capped at 2 |

- Systems further away are drawn as points of light.
- Drawing stops when the page is hidden.
- The sky is drawn once per galaxy, not every frame, and bloom works at half resolution and below.

**The look** (`static/keys/look.js`). Seb asked for the game to look really high end. Everything here is decorative and
changes nothing in a run.
- **The sky:** ESA's Gaia map of the Milky Way (`static/keys/sky/milky_way.webp`, credited in `docs/CREDITS.md`), its
  bright band along the galaxy's disc, the same in every run; the rich look's metal and glass reflect it. The low look
  never loads it. If the picture can't be had, the sky is the one baked on the device, different for each run: a nebula of indigo, violet and teal gas with dark lanes of dust, a faint warm glow at the heart of a
  band of stars, and thousands of faint stars. It is drawn on the graphics card once per galaxy into a cube map, and
  the ship's metal and glass reflect it.
- **Light:** filmic tone mapping, so bright lights roll off to white rather than clipping, and bloom, so stars,
  lasers, engines, gates, the eye, pods, a wreck's sealed seams, and a mothership's cells, core and bolts glow. A soft vignette holds the eye to the middle.
- **Stars and worlds:** each star burns white-hot inside a corona of slowly turning rays in its own colour. Each world
  has a thin atmosphere, lit on the side facing its star, and a layer of cloud turning a little faster than the ground.
  It turns on its own tilted axis.
- **Older worlds:**
  - The rings are bands of ice and dust round the world's middle. They have a faint inner band, a broad bright one, a
    dark gap like Saturn's Cassini Division, and a fainter outer band with a thin gap of its own.
  - A ringed world leans towards its star, so the star lights the rings' face. Seen from the other face, the rings are
    dim except where they're thin enough to let light through.
  - The world casts its shadow across the rings, and the rings cast theirs on the world.
  - Moons are small and cratered, on slow orbits beyond the rings, the farther the slower. Each orbit is tilted towards
    the star, so no moon passes near it. A moon fades as the camera nears it, so none fills the view.
  - Rings and moons aren't solid, and nothing in a run touches them.
- **The Taurus:** lacquered graphite and bone-coloured panels under a clear coat, a glass canopy, and engine lights
  bright enough to bloom. Each engine leaves a trail of light while it thrusts, brightest under boost. Lasers are
  bolts of green light rather than lines.
- **The Taurus in flight** (`static/keys/sway.js`). It never sits dead still:
  - It floats a little on every axis, up to about a fifth of a unit and four degrees, never quite repeating.
  - It banks into a turn, at most about 34 degrees, and rolls level after, a little past and back. A drag's uneven
    steps don't jerk it.
  - Its nose leads a climb or a dive, lifts as it speeds up, levels at its top speed and dips as it slows.
  - It trembles under boost, and a hit knocks it aside and up, the next hit the other way, and it rocks back level.
  - The engines' lights flicker, brighter the harder they burn. Each flame flickers in length from its engine, so it
    stays on the engine however long it burns.
  - Only the ship's body moves. The flight, the aim, the crosshair and the lasers keep to its path, and the engines'
    trails come from where the engines are drawn.
  - From the cockpit, the view leans into a turn by about a third as much as the ship banks. It doesn't float,
    tremble or rock, so the crosshair holds still on the stars. Seb flew it and kept the lean.
  - While the run waits (paused, or with the map open), the ship holds exactly as it was.
- **Speed:** dust close by streaks past when the ship moves fast, and the view widens a little under boost, so speed
  reads even far from anything.
- **Hits and shields:** a bear turned into a bull sends out a ring of gold. Shields are rims of light, clear across
  their face, so the world or the ship inside stays easy to see. Bulls shine like gold metal, and the bears' glass
  helmets catch the sky.
- **Stars and rocks:** the brightest stars carry four thin rays. Rocks are craggy lumps of facets, and worlds have a
  little relief from their own pattern.
- **Colours** keep to blues, violets, sands, gold and white, and the lasers keep the fight's green. Nothing wears the
  gain or loss colours.
- **The cockpit** (`static/keys/cockpit.js`) is built in 3D, and drawn in a scene of its own over the galaxy, nearer than
  anything in it:
  - **The canopy's frame** is one machined graphite beam with a rounded section, so its edges catch the light. It rises
    from the dash at each side, leans back towards the pilot as it climbs, and arches overhead. It's broadest at the
    dash, and status lights sit along it.
  - **The dash:** a matt glare shield, sealed to the glass in bone, with the head-up projector on it and a bone-coloured
    lip with a cyan light under it. Under the lip, the instrument panel leans back towards the pilot.
  - **Three screens** sit on the panel in polished graphite bezels, with bone buttons under them. The sky and the star's
    highlight slide across the bezels as the ship turns. The screens show speed and boost, the shields,
    points and combo in the middle; the ship's attitude on the left; and the mission or the jump on the right. A
    narrow screen has only the middle one. They read the run ten times a second and are redrawn only when what they
    show changes. They never name a star.
  - **Banks of switches** fill the panel either side, with a light over some.
  - **The canopy's glass** is nearly clear where the pilot looks through it. It reflects the sky more the more
    glancing the angle, hazes round the star from the faint scuffs in it, and glints when the star is behind.
    Along its foot, just above the dash, it carries a faint reflection of the instruments' cyan glow.
  - **Light:** the system's star lights the cockpit from wherever the star is, so the light sweeps across the dash as
    the ship turns. Its shadows of the frame and the dash fall across the cockpit, in a shadow map fitted to the
    cockpit alone. The baked sky is the light the metal reflects. A dim cabin light from over the pilot's shoulder
    keeps the metal readable with the star ahead, and the instruments glow cyan. Each shot lights the dash the laser's
    green for a moment.
    With the star ahead, its light bounces back off the glare shield onto the frame, warm and as strong as how far
    ahead the star is.
  - **Contact shade** (the rich look): soft dark where parts meet, so nothing seems to float: under the glare shield's
    lip on the top of the panel, where the frame's feet stand on the dash, and on the panel below each bezel. It's one
    draw call, laid over the metal and never over the glass or the screens.
  - **The plain look** keeps the same cockpit, plainly lit: no shadows, glass, contact shade or fine metal detail. The
    polished bezels are its one draw call more.
  - It rides with the camera, stretched to hold its place on the screen when the view widens, so the crosshair stays
    in the middle and nothing in a run changes.
  - Parts that share a material are one shape, so with its shadows the cockpit view draws no more than the view from
    outside: 46 draw calls a frame on the phone's look at 390 by 844, and 50 on the high look at 1,280 by 900, against
    46 and 51 from outside.
- **Reduced motion:** coronas, clouds and moons hold still, as the halos and the herd do. There's no streaking dust, no
  gold ring and no widening under boost; the engine trails stay, because they only follow the ship. The Taurus sits
  exactly on its path, the cockpit doesn't lean, and the engines burn steady: their lights and flames don't flicker,
  though the lights still burn brighter as the engines work harder. A shot doesn't flash the cockpit green. A
  mothership's shield and cells don't pulse, it doesn't burn as it breaks up (its lights dim instead), and its blast
  doesn't spread, only glowing and fading where it was. On a landing, the ship doesn't come down or go up before the
  eyes: it's on its pad, and the view only fills with the world's air and clears. The pilot's view doesn't bob, the
  cutter holds still, and the clouds and the engines' dust hold still. Lightning's rings don't pulse and the sky
  doesn't flash, the buried cache is simply there once found, a stampede's herd stands still, and there's no dust or
  smoke in the valley's air.
- **A landing's valley** (`static/keys/surface.js`), drawn instead of the galaxy while the ship is down:
  - **The ground** is a grid 600 metres across, its heights from the rules, so what's drawn is what's walked on. Its
    colours are the world's, lighter in drifts and darker where it's steep, paler on the ridges' heights, with broad
    veins of another stone and layers in its steep faces. A grain lies over it that tiles without a seam, with a relief
    from the same noise that catches the star's light. Rocks are the world's darker stone, with the same grain.
  - **Stones** are strewn about the floor, too small to stand in the pilot's way, and **crystals** grow at the foot of
    some of the big rocks, leaning out from them. They're in a colour across the wheel from the ground's, faintly lit
    from within, and catch the star and the sky.
  - **The sky** is drawn in one pass round the eye: the world's hue, pale at the horizon and deep overhead, where a few
    stars show; a glow round its star, and the star's face, bright enough to bloom. An old world's rings arch across it
    in perspective, broad close by and thin far off, round the world's tilted axis and lit by the star, with the same
    bands as from orbit. Its moons hang in it, lit by the star, and a cloudy world has high clouds drifting over it.
  - **The air** thickens with distance, so the ridges fade into it, and the day is brighter than space, so the
    exposure comes down while the valley is drawn.
  - **Light:** the star lights the valley from its place in the sky, with the sky's light from above. Where the look is
    rich, its shadows fall from the pilot's surroundings, and the ship and the caches reflect the sky.
  - **The Taurus** comes down onto its pad on its engines, kicking up dust, settles on three legs, opens its canopy
    and has a ladder down its left side. It lifts off the same way, quicker and quicker.
  - **The caches:** graphite pods with a glowing band and a bone lid that lifts open, and a beam of light over each.
    A soft glow in the cache's colour hangs about each one still shut, so it shows across the valley, fading as the
    pilot comes up to it.
  - **Dust in the air:** where the look is rich, motes of the world's dust drift past the pilot on the wind. On a
    breezy or stormy world they ride its gusts, three times as fast as the push the pilot feels, so a gust shows as
    it comes.
  - **Lightning:** where it will strike, a disc lies on the ground, on the very triangles the ground is drawn with: an
    amber ring at its edge, and a fill that reaches out to the ring as the moment nears, while the ring pulses quicker
    and quicker. Then the bolt comes down there in jagged blue-white pieces, with forks, from high over the place and a
    little to one side, and fades in a quarter of a second. A white-hot flash fades from the ground, the sky's light
    flashes, and the ground is left scorched for six seconds.
  - **The buried cache** is gold: its band, its glow and its beam. It's out of sight till the scanner finds it, and
    then rises out of the ground in about a second and a half.
  - **A stampede's herd:** eight bulls, the space herd's own with fewer facets as they're far off, five times their
    size in space, run round the valley along the top of its ridges at 16 metres a second, bounding and nodding with
    each stride, and swerve out round a pilot up there. Where the look is rich, the dust they kick up hangs behind them,
    rising and fading into the sky.
  - **A bear siege's lander** lies crashed nose-first on the ridges' crest, its tail up over it, against the sky. It's
    a short ship in the mothership's dark brown with bronze rings, two engines with a dull glow left in them, and on
    its back a bridge with a bear's round ears and two amber windows for its eyes; a few of its portholes are still
    lit. Where the look is rich, smoke rises from its engines and drifts off on the wind.
  - **The pilot's view** is at eye height, with a little bob at each step, and the cutter at the bottom right, clear
    of the middle, held in the pilot's right hand: a graphite barrel with a bone shroud, a cyan emitter at its tip and
    a charge strip along its pack, on a pistol grip in a graphite glove with a bone knuckle guard. A cuff with a band
    of cyan light closes the glove, and the suit's sleeve runs from it down out of the view. Seb found the cutter
    looked as if it floated; now it's held. Its place comes from the view's shape: on a phone held upright it's
    higher and a little smaller, so the hand keeps above the stick and Jets, and on a wide screen it's lower. With
    motion on, it
    breathes a little, swings with each step, trails a turn and shakes as it cuts. It's six draw calls, as each
    material's parts are fused into one mesh, and it casts no shadow on the valley. Its beam runs to the cache it cuts.
    The view is wider on foot, as a person's is.
  - **With reduced motion** the view doesn't bob, the cutter and the clouds hold still, the caches' glows and the
    strike rings don't pulse, the sky doesn't flash, the herd stands still, and there's no dust or smoke in the air.
  - It draws about 30 to 100 calls a frame, and about 130,000 to 136,000 triangles on the high look.

| Quality | Chosen for | Bloom | Sky | Corona, atmosphere and clouds | Cockpit | Valley |
|---|---|---|---|---|---|---|
| High | A desktop with a graphics card | Yes, with 4× multisampling | 768 pixels a face | Yes | Shadows 1,024 pixels square, the glass and the metal's fine detail | Ground of 200 squares a side, its grain and relief, 700 stones, shadows 1,024 pixels square, the sky's reflections and stars, and dust in the air |
| Phone | A touch screen | Yes | 512 pixels a face | Yes | Shadows 512 pixels square, the glass and the metal's fine detail | Ground of 150 squares a side, its grain and relief, 520 stones, shadows 512 pixels square, the sky's reflections and stars, and dust in the air |
| Low | A browser drawing without a graphics card | No | None (plain dark sky) | No: a plain glow for the star, and no streaking dust, rays, gold rings or rims. Rings keep their bands but aren't lit or shadowed, and moons are plain grey | The same cockpit, plainly lit: no shadows, glass, fine detail or reflections | Ground of 110 squares a side and 260 stones, plain: no grain, relief, shadows, reflections, stars or dust |

`?quality=high` or `?quality=low` in the page's address chooses one. The browser tests run in a software renderer, so
they fly the low look. One test draws the high look and checks it runs without an error, and another, with motion on,
checks the engine trails, streaking dust, wider view and gold ring.

**Tests:**
- **Node:** the world, the flight, the ship's sway, the fight and the ground, without a browser.
  - The same weather reading and seed give the same galaxy.
  - Flipping every move's sign leaves the fight and its rewards unchanged.
  - Missing changes are uncharted.
  - Storm bands, missions, scoring, and the replay of a run.
  - A world's valley, the walk, the stick (any way, at its own speeds, never more than a full push, the same at any
    frame rate), the jets, the cutter, climbing aboard and a whole landing; its weather, lightning and
    buried cache.
- **Playwright:** the page at phone and desktop size, reading a `state()` view.
  - The first card, keyboard and touch, reduced motion and pausing.
  - Both thumbs at once: Fire and Thrust held together, a thumb on a button slid to steer, and a drag anywhere while
    Fire is held.
  - Out of the ship on a touch screen: the stick where Boost and Thrust were, with Jets above it; walking on where the
    pilot faces, sideways without turning, half as fast at half a push, still by its middle and back there when let go;
    Fire held with it, each thumb its own; A and D stepping sideways on the ground but turning in space; and the hand
    holding the cutter at the bottom right, clear of the stick and Jets.
  - The screen: nothing covers its middle, the details and the missions close, the radar and the galaxy map, the
    crosshair's lock and the cockpit view.
  - The cockpit: what its solid parts cover at six screen sizes, its screens reading the run, the star's light coming
    from the star, the flash only with motion on, and its shadows, glass and detail on the rich look without a shader
    error.
  - The ship's sway, with motion on and with reduced motion, and a flight that's exactly the rules' own.
  - A landing: the beacon, the valley drawn instead of the galaxy, walking, cutting a cache open, no jump while
    down, climbing aboard and coming back up; and with motion on, the descent, the bob and the cutter's beam.
  - A landing's weather and scenery: on a stormy stampede world, the herd running along the ridges with its dust
    and the gusts on the phone's look, within the frame budget; a strike's ring, bolt, flash and scorch, and the
    buried cache found and cut free; with reduced motion, the herd standing still and no flash. On a breezy world
    under a bear siege, the gusts, no lightning, and the lander with no smoke under reduced motion.
  - That the page asks for nothing but the weather reading.
  - Headless Chromium draws WebGL in software, which is enough for these checks.

## Order of work

One focused PR each, reviewed by another agent.

1. **This document.**
2. **Fly** (built, #338): the page, three.js, the galaxy from the weather reading, and flying the Taurus between systems on phone
   and desktop, with a placeholder ship. Storm levels, run codes and changes in the weather came with it.
3. **Fight** (built): bears around a world in 3D.
4. **Missions** (built): the defence, the storm run, salvage, the raid and landing, and bonus defences for the systems
   whose storm grew in a change in the weather.
5. **Hangar:** Seb's Tripo Taurus, parts, paint, perks and device storage. The best score came early (see "Built so
   far").
6. **Sound and polish:** the sound is built, and the Taurus moves as it flies (see "Built so far").

**Later:** nothing left. More bear types, the boss and a gamepad are built.

**Next:** Wildwake's second milestone, a world to walk (see "Wildwake, milestone 2: a world to walk" above). The first,
the home sector, is built.

**Not yet:** flying together (it needs a server, and Seb's decision on
hosting it and what it costs to run), and true real-time feeds (they need paid data).

## Built so far

**Step 2, Fly.**

| File | What it does |
|---|---|
| `static/keys/world.js` | A weather reading and a seed → sectors, systems, storms, flavour, quiet ports, uncharted systems and jump lanes that reach every system. Also changes in the weather, in which a star the new weather reading drops becomes uncharted, and whether a kept weather reading is usable. |
| `static/keys/rules.js` | Flight (turn, climb, dive, thrust, boost, brake), choosing a system along a lane, jumping, and arriving by hand. A jump goes only along a lane from where the ship is. |
| `static/keys/scene.js` | The three.js drawing: storm halos are cyan whichever way the wind blows, uncharted systems are grey-violet, and the Taurus is built from simple shapes. |
| `static/keys/page.js`, `index.html`, `static/keys/play.css` | The page: panels in words, star labels, keyboard and touch, pausing, a change in the weather at most every five minutes, and a card for browsers without WebGL. |
| `static/vendor/three.module.min.js` | three.js 0.170.0 (MIT), checked against the npm registry's integrity. |

The tests are `test_keys_world.cjs`, `test_keys_rules.cjs`, `test_play_browser.cjs` (phone and desktop, with WebGL).

**Steering by dragging.** Seb found the arrow buttons too hard on a phone. So dragging anywhere on the galaxy, with a
finger or the mouse, now steers:
- the ship turns the way the drag goes, and a drag across the shorter side of the screen turns it half way round;
- up climbs and down dives;
- a tap still chooses a star a lane leads to, even one that jitters a few pixels: a press only becomes a drag once it is more than 8 pixels from where it went down;
- the touch buttons are Fire, Boost and Thrust, and a "Drag anywhere to steer" hint shows until the first drag;
- the keys work as before.

**Step 3, Fight.** Bears round every world with a storm of breezy or stronger, as "Fighting" above sets out.

| File | What it does |
|---|---|
| `static/keys/fight.js` | A run: the flight, plus fights, lasers that lock on, bulls, points and combos, the ship's and the world's shields, quiet-port repairs and the end of a run. |
| `static/keys/world.js` | Where each system's world sits (`worldAt`), the same in every run, for the scene, the flight and the fight. |
| `static/keys/rules.js` | Worlds are solid: a jump and the start stop clear of the world, and the ship slides round it. |
| `static/keys/scene.js` | Bears in glass helmets and gold bulls as instanced meshes (a few dozen draw calls for a full wave), green lasers, sparks, the world's shield, the ship's bubble, a stampede's herd and a siege's dust. |
| `static/keys/page.js`, `index.html`, `static/keys/play.css` | Space and a Fire button, points, combo and shields beside the system, the fight in words above the next system, points rising where a bear was hit (fading in place with reduced motion), marks at the edge for bears out of sight, and the run's end card. |

The tests are `test_keys_fight.cjs`, the solid-world test in `test_keys_rules.cjs` and the fight tests in
`test_play_browser.cjs`.

**Step 4, Missions.** Each system lists the missions it offers, as "Missions" above sets out.

| File | What it does |
|---|---|
| `static/keys/missions.js` | What a system offers, what each mission asks, a storm run's course and a salvage's pods. |
| `static/keys/fight.js` | The run takes a mission from what's offered. Storm runs, salvage and the bonus defence join the defence, with everything that happens in a step still taken in the order it happened. Bears on a storm run or a salvage hunt the ship. While a mission is under way, the ship stays in its system. |
| `static/keys/rules.js` | A step can be asked to keep the ship in its system, so flying close to another star doesn't arrive there. |
| `static/keys/scene.js` | Gates as rings of light, the eye as a slow white swirl, tumbling rocks, and pods as crates and pots with a soft glow, each kind one instanced mesh. |
| `static/keys/page.js`, `index.html`, `static/keys/play.css` | The board of missions (tap, or its number key), a line for each mission (the next gate and seconds left, or the pods collected), the hold beside the points, cyan marks at the edge for the next gate or pods out of sight, and the missions on the end card. |

The tests are `test_keys_missions.cjs`, the fight tests (which now take the defence first) and the missions test in
`test_play_browser.cjs`.

**The look.** Two passes, as "The look" under "Technology" sets out. The first is light and sky: the nebula sky, bloom
and tone mapping, coronas, atmospheres and clouds, physical materials on the Taurus and laser bolts. The second is
speed and impact: engine trails, streaking dust, a wider view under boost, gold rings, rim-lit shields, star rays,
craggy rocks and world relief.

| File | What it does |
|---|---|
| `static/keys/look.js` (new) | The sky's shader and its bake into a cube map, bloom, tone mapping and the vignette, the corona and atmosphere shaders, cloud textures, the rim-light shader, the star-ray texture, the craggy rock shape, the engine ribbon, and the quality each device draws at. |
| `static/keys/scene.js` | Uses the look: the sky and its reflections, the composer, each system's corona, atmosphere and clouds, the Taurus's materials, laser bolts, and brighter gates, pods, sparks and engines. The second pass adds engine trails, streaking dust, the wider view under boost, gold rings, rim-lit shields, shinier bulls and helmets, star rays and world relief. |
| `static/keys/page.js` | Passes `?quality=` to the scene. |
| `static/vendor/three-addons/` | three.js 0.170.0's post-processing add-ons, checked against the npm registry's integrity. |

The tests are the two look tests in `test_play_browser.cjs`,
and the no-requests test in `test_keys_world.cjs`, which now covers `look.js`.

**Ages.** Seb asked for the oldest stars to have more established worlds, with rings like Saturn's or moons. A world
now wears its star's age, as "How the galaxy is made" sets out: a moon for every five years, up to three, and
rings like Saturn's from ten. Until now, rings were chosen at random for about a third of worlds. Now only age gives
them, so rings always mean the same thing.

| File | What it does |
|---|---|
| `static/keys/world.js` | Each star's founding day, each system's age on the weather reading's day, and its world's rings and moons. |
| `static/keys/look.js` | The rings' bands, their lit shader and the shadow they cast on their world, and the moons' cratered faces. |
| `static/keys/scene.js` | Each world turns on its own tilted axis, and a ringed world leans towards its star. Rings are drawn round the world's middle and moons on slow, tilted orbits. |
| `static/keys/page.js`, `index.html`, `static/keys/play.css` | A line under the storm with when the world was founded and what it wears ("Founded in 2009 · 17 years: rings and 3 moons"), and a sentence on the first card. |

The tests are the age tests in `test_keys_world.cjs` (ages by the weather reading's date, the tenth anniversary, no ages for
stars with no date, and ages kept through a change in the weather), the age lines in `test_play_browser.cjs`, and the
rich-look test, which now draws the core's rings and moons.

**The screen.** Seb found the screen too cluttered to play well, and asked for panels that close, what matters at the
side, a map at the bottom left, a crosshair and a view from the cockpit. "The screen" under "The game" sets out the
layout.

| File | What it does |
|---|---|
| `static/keys/map.js` (new) | The radar, turned the way the ship points, and the galaxy map, where a tap on a star a lane leads to chooses it. |
| `static/keys/scene.js` | The view from the cockpit: the camera in the canopy, the canopy's frame and the dash laid out for the screen, the ship not drawn, and a bolt drawn once it's clear of the pilot's eye. `reach()` says how big a ball looks on screen, for the bracket. |
| `static/keys/page.js` | The panels at the edges, More, the board that closes, the crosshair and its bracket, the map (which holds the run still), V for the view and M for the map, the pause card, and the two choices the device keeps: the view and whether the details are open. |
| `index.html`, `static/keys/play.css` | The new layout, with sizes for phones, phones on their side and wide screens. |

The tests are four new browser tests in `test_play_browser.cjs` (the middle kept clear, the radar and the map, the
crosshair's lock, and the cockpit view), and the no-requests test in `test_keys_world.cjs`, which now covers `scene.js`
and `map.js` and checks the page keeps only its two choices, under `seb-keys-`.

Seb then asked for the read time back on screen. Where the stars came from and when they were read is the third line
at the top left again, and only the run's code went behind More, with the sector and the star's age.

Then Seb asked for Leave back in the top bar. It's at the top right again, after Pause, and the pause card has only
Carry on. The top right is wider with three buttons, so the top row now keeps to one line: where room is short, the
system's panel narrows instead of the buttons dropping under it. On a phone the buttons are a little tighter, so the
top is as short as it was with two, and the mission under way drops under the top row on screens under 1,280 pixels
wide, so it never runs into the points.

Two small fixes followed. On a phone, the first-time hint now makes way while the mission line shows, as it already did
for the system's details, so a mission taken before the first drag isn't covered by it. And a mission line of one
sentence wraps inside its pill. On a 320-pixel phone it ran past its pill, and since Leave came back it also widened
the whole top row, pushing Leave partly off the screen; the top row's column now never grows wider than the screen.
On phones narrower than 360 pixels, the system's name is also a size smaller and More a little slimmer, so the name
stays whole beside it: with three buttons at the top right, most names had split in two at 320 pixels.

**Sound (step 6).** Seb asked to improve the game's functionality overall, and it had no sound at all. `static/keys/sound.js`
makes every sound on the spot with the Web Audio API, from waves and noise, so nothing is downloaded or asked for. It
follows rule 6:
- It starts only with the first tap: Start makes the audio, before anything else. Nothing is made before it.
- A switch beside Start, and another on the pause card, turns it on or off; the device remembers the choice, as
  `seb-keys-sound`. With it off, no audio is made at all until it's turned on. Each reads "Sound on" or "Sound off",
  and to a screen reader it's a button named "Sound", pressed while sound is on.
- The engine goes quiet while the run waits: paused, the map open, the page hidden or the run over. A hidden page puts
  the audio to sleep.

| What happens | What it sounds like |
|---|---|
| A shot | A short falling blip, the quietest effect, as shots come six a second |
| A bull | A bright pair of notes that climbs with the combo, with a high spark for a long shot |
| A hit on the ship | A low thud, the loudest effect |
| A bear reaching the world | A softer thud |
| A wave coming | A rising pair of notes |
| A mission taken | A soft "go" of two notes |
| A gate | A chime, higher for the last gate before the eye |
| A rock, or the wreck's hull | A knock |
| A shot on a wreck's sealed seam | A clank |
| A seam cracking open | A crash of metal |
| A pod | A sparkle |
| A bear grabbing a pod | Two low notes |
| A bear getting away with one | Two falling notes, softer than a mission lost |
| The rare pod running | A rising whistle |
| A mission won or a world defended | A rising arpeggio |
| A storm run out of time or a world overrun | Two falling notes |
| A jump | A rushing sweep |
| Arriving, choosing the next system | A soft chime; a tick |
| J pressed with no system chosen | A low buzz |
| The quiet port's repairs | Three rising notes |
| A change in the weather that grew a storm | Two bell notes |
| The end of a run | A long fall |
| A mothership's turret firing | A low thump |
| A shot its core's shield takes | A dull knock |
| A shot on one of its targets | A clank |
| A generator shot out; a turret | A crash that winds down; a crash of metal |
| Its bay shutting; opening again | A heavy clunk; a hiss |
| Its bay launching bears | A rush |
| Its core going down | A deep rumble |
| It blowing up | A boom, before the win |

The engine hums under it all, louder and brighter with speed and higher under boost, but well under every effect, so it
never covers a warning: rendered offline, a hit peaks at about 0.2 of full scale, the engine at full boost about 0.04, and
a busy step of shots, bulls, a hit, a wave and a win together about 0.3, with a compressor so nothing clips. Nothing in
a run changes with sound on or off.

**Your best, and the same galaxy again.** Seb asked to improve the game's functionality overall. A run's points used to
vanish with it, and the end card could only lay out a new galaxy. Now:
- **The best score is kept on the device**, as `seb-keys-best`, the moment a run passes it, so a run left halfway still
  counts. The first card says the best, under the title, so it shows on a phone before any scrolling. The end card says
  "A new best on this device, up from …" when a run passes the best it started with, and otherwise what the best is.
  Something kept there that isn't a whole number of points counts as no best. With two tabs open, a lower score never
  replaces a higher one the other tab kept, and the end card reads the best again, so it says the highest either tab
  kept. Like every score, it never names a star.
- **"Fly this galaxy again"** on the end card flies the galaxy just flown, from the same seed: the same stars in the
  same places and the same run code, in a fresh run. A run never changes the galaxy it flies, so it's exactly the one
  just flown; its storms, and so its missions, are as the weather was last read. "Fly again" is now "Fly a new galaxy",
  so the two can't be confused.

**The Taurus moves as it flies.** Seb asked for ambient movement for the spacecraft. The Taurus sat dead still on its
path, turning only as stiffly as the flight turned it. Now its body moves about that path, as "The Taurus in flight"
under "Technology" sets out: it floats, banks into turns, leads with its nose, trembles under boost and rocks when hit,
and its engines flicker. Nothing in a run changes: the flight, the aim, the crosshair, the lasers and the points are
the same with motion on or off.

| File | What it does |
|---|---|
| `static/keys/sway.js` (new) | The ship's pose about its path each frame, from how the flight turns, climbs and speeds up, whether it boosts, jumps or was hit, and the time. With reduced motion, none. |
| `static/keys/scene.js` | The Taurus's body sits inside the ship's place on its path and takes the pose. The trails come from the engines as drawn, each flame stretches from its engine, the engines' lights take the glow, and the cockpit leans. |
| `index.html` | Loads `sway.js`. |

Two small fixes came with it. The flames used to flicker with reduced motion; now they burn steady. And under boost or
through a jump they slid back from the engines, as the whole set of flames was stretched from the ship's middle; now
each flame stretches from its own engine.

The tests are `test_keys_sway.cjs` (the sway, flown by the flight's own rules, and every way it should stay still), a
new browser test in `test_play_browser.cjs` (the ship floats and banks with motion on and sits on its path with reduced
motion, the cockpit leans, and the flight is exactly the one the rules fly from the same steps with nothing drawn), the
no-requests test in `test_keys_world.cjs`, which now covers `sway.js`.

**The cockpit, in 3D.** Seb asked for the cockpit to be "an actual fpv of a real spaceship with high end detail and
ultimate reflections and shadows and lighting". It was a flat frame and dash drawn over the view in five draw calls. Now
it's built in 3D and lit by the system's star, as "The cockpit" under "The look" sets out: a machined canopy frame,
the glare shield and head-up projector, three screens reading the run, banks of switches, the glass, the star's light
and shadows, and the sky's reflections.

| File | What it does |
|---|---|
| `static/keys/cockpit.js` (new) | The cockpit: its parts laid out for the screen's shape, its materials and light, its screens drawn from the run, and, for the tests, what its solid parts cover on the screen. |
| `static/keys/scene.js` | Makes the cockpit and gives it the baked sky. From the cockpit, it moves it with the camera, gives it the star's place and colour, and draws it over the galaxy. Only the cockpit casts shadows. The flat cockpit is gone. |
| `static/keys/look.js` | The shadows' size for each quality, and a second pass in the bloom chain, so the cockpit is drawn over the galaxy and glows with it. |

It changes nothing in a run: the camera, the crosshair, the aim and the lasers are as they were. It draws 46 calls a
frame on the phone's look at 390 by 844, and 50 on the high look at 1,280 by 900, against 38 and 44 for the flat
cockpit and 46 and 51 from outside. Frame times on a phone's graphics chip are still to be measured on Seb's phone:
the browser tests draw in software, where only the draw calls can be counted.

The tests are three new browser tests in `test_play_browser.cjs`:
- What the cockpit's solid parts cover at six screen sizes, from a 320-pixel phone to 1920 by 1080: nothing in the
  middle, the frame up both sides and across the top, and the dash across the bottom. Under boost the view widens and
  the cockpit holds its place.
- The screens reading the run: speed and boost, shields, points and combo, and a defence's wave. The star's light
  comes from straight ahead when the ship faces the star, and from straight behind when it faces away. A shot flashes
  the cockpit only with motion on.
- The rich look and the phone's: shadows at their size, the glass and the fine detail, no shader error, and fewer than
  20 more draw calls than from outside. The plain look has none of them.

The cockpit view test now reads the new cockpit, and the no-requests test in `test_keys_world.cjs` covers
`cockpit.js`.

**Salvage: the wreck.** Seb found salvage boring and asked for mini-games within the game. Salvage is now one: crack
open a derelict freighter and catch what it spills before the bears do, as "Salvage: the wreck" under "Missions" sets
out. Its numbers are the plan posted on #85, until Gemini's tables come in. Parts and paint still go in the run's hold,
`r.salvage = {parts, paint}`, as before, so the hangar (Codex's) can spend them.

| File | What it does |
|---|---|
| `static/keys/missions.js` | The wreck: where it hangs, clear of every star and the world; its hull, as the row of spheres that blocks shots and the ship; and its seams, on its flanks, with the pods sealed behind each and one of them rare. The old drifting pods are gone. |
| `static/keys/fight.js` | Shots on seams and the hull, the ship bouncing off the hull, pods spilling and drifting under a drag worked out exactly for each step, chains, the rare pod running and tiring, bears scavenging pods and getting away with them, and the reward shared by the pods caught. A shot's lock takes in seams, and never anything the hull hides. A pod spilled partway through a step can't be reached before it was out. |
| `static/keys/look.js` | The freighter, built from simple shapes into one hull and one set of lamps, with a texture of plates, rivets and grime drawn once; a hatch's outline, and the hole a cracked one leaves. |
| `static/keys/scene.js` | Places the wreck for each salvage. Sealed seams glow brighter with each hit and flash for a moment at it, cracked ones are holes, pods tumble as they drift, the rare one is a pale core, and a pod a bear has hangs under it. Measured from the same place, the wreck adds five draw calls (59 rather than 54 at desktop size), with one more once a seam is cracked and one for the rare pod; none while no salvage is on. |
| `static/keys/page.js` | The words: the board ("3 seams to crack · 6 pods for the hangar"), the mission line, what's said as it happens, a mark for the wreck, and the lock's bracket on a seam. Nothing in the controls changes. |
| `static/keys/map.js`, `static/keys/sound.js` | The wreck and its seams on the radar; a clank, a crash, a grab, a loss and a whistle. |

With reduced motion, a seam doesn't flash at a hit (it only grows brighter, hit by hit) and pods don't tumble. The
wreck itself never moves.

The tests are new missions tests in `test_keys_missions.cjs` (the wreck's layout, seams cracking from outside only, the
hull stopping a shot and the ship, chains and the rare pod's points, scavengers taking, dropping and losing pods, a
salvage lost to the bears, the rare pod running, tiring and keeping out of the world, a pod caught in one long frame,
and the same run with every star's move flipped), a new browser test in `test_play_browser.cjs` (the lock on a seam,
the radar and the mark for the wreck, a seam cracked to a hole, a bear grabbing a pod and getting away with it, the rare
pod running, and their sounds), and the salvage in the missions browser test, brought up to date.

**Raid the mothership.** Seb asked to "attack massive spaceships/stations". A raid is a mission at stormy, severe and
tempest worlds: bring down a bear mothership, as "Raid the mothership" under "Missions" sets out. Its numbers are the
plan posted on #85, until Gemini's tables come in. Its parts go in the run's hold, `r.salvage.parts`, for the hangar
(Codex's) to spend, so there's no new inventory.

| File | What it does |
|---|---|
| `static/keys/missions.js` | The mothership: where it holds station, tried further out where it must be to clear every star; its hull, a row of spheres close together, and its bridge tower, which stop shots and the ship; and its targets, the core in its spine, generators on its flanks taking turns side to side, turrets on its back and belly, and the bay under its bow. The wreck's placement is shared with it, and every wreck is laid out exactly as before. |
| `static/keys/fight.js` | Shots on the targets, and the core's shield while any generator stands. Turrets fire bolts, led six tenths of the way the ship is going, that cost a shield and stop on the hull; a bolt counts from the moment it was fired, partway through a step, along its whole flight. A turret firing, and the bay launching and opening again, are taken in order with the shots in a step, so a turret shot out first doesn't fire and a bay shot shut first doesn't launch. What starts partway through a step, a bear launched, the bay opened again or the mothership breaking up, counts only from that moment. The bay launches bears and shuts for a while. The core down, the mothership breaks up, and the ship gets clear of its blast, or jumps clear, or loses a shield to it. The hull is shared with the wreck. |
| `static/keys/look.js` | The mothership, built from simple shapes into one hull and one set of lamps with the wreck's plating, finer; a target's mount, a turret's head and the bay's doors. |
| `static/keys/scene.js` | Places the mothership for each raid. Its generators' cells glow amber and go dark when shot out, its turrets' heads turn to the ship and their muzzles brighten just before they fire, a shield glows over its core, its bay's doors close while it's shut, its bolts are amber streaks, it burns as it breaks up, and its blast spreads from where it was. Measured from the same place, the mothership adds seven draw calls (65 rather than 58 at desktop size, and 58 rather than 51 on the phone look), with one more while a bolt is in flight and one while the bay is shut, one fewer once the shield is down, and two for its blast; none while no raid is on. |
| `static/keys/page.js` | The words: the board ("3 generators · 2 turrets · 600 for the core"), the mission line, what's said as it happens, marks for the generators and then the core, the lock's bracket on a target, and a jump while it breaks up. Nothing in the controls changes. |
| `static/keys/map.js`, `static/keys/sound.js` | The mothership, its generators, its open core and its bolts on the radar; and nine sounds. |

With reduced motion, the shield and the cells don't pulse, the mothership doesn't burn as it breaks up (its lights dim
instead), and its blast glows and fades where it was rather than spreading, without a flash. Its turrets' heads still
turn to the ship, as the bears face it.

The tests are eight new missions tests in `test_keys_missions.cjs`:
- the mothership's layout at every storm level, and its placement clear of every star;
- the core's shield and the generators;
- the turrets: their bolts, their lead, range and horizon, and being shot out;
- a bolt stopping on the hull and the tower, passing a ship that's safe, and meeting one in one long frame;
- the bay launching, shutting and opening again;
- the escape: getting clear, the blast, and a jump clear;
- leaving a raid and coming back to it;
- a raid flown at every storm level with every star's move flipped.

There's also a new browser test in `test_play_browser.cjs` (the board, the lock on a generator, the radar and the marks,
the shield holding, a bolt hit, the bay shut, the core breaking up and the blast, with their words and sounds), and the
offers brought up to date in the fight, missions and browser tests.

**Land and explore.** Seb asked to "go down into the planet and land and be able to get out of your spacecraft and walk
around the world and explore", and to collect things to upgrade the ship. A landing is a mission at calm, breezy and
stormy worlds: fly through the beacon, and the Taurus takes itself down to the world's valley, where the pilot walks,
cuts open caches of parts and paint, and climbs back aboard, as "Land and explore" under "Missions" sets out. It's
three.js in the same page, so it runs in a phone's browser and nothing is installed. Its numbers are the plan posted on
#85, until Gemini's tables come in. Its parts and paint go in the run's hold, `r.salvage`, for the hangar (Codex's) to
spend, so there's no new inventory.

| File | What it does |
|---|---|
| `static/keys/ground.js` (new) | The valley, from the world's star: its height anywhere, shaped by the world's pattern, its rocks and the pad. The caches, laid out for the run, system and try. The walk: looking about, walking, the jets and their fuel, gravity, slopes too steep to climb, the ship and the rocks solid, and footsteps. The cutter, and climbing aboard at the hatch, both checked along a whole step. |
| `static/keys/missions.js` | The landing: offered at calm, breezy and stormy worlds, its numbers, and its beacon above the world's day side. |
| `static/keys/fight.js` | Through the beacon, the ship goes down, and the run is on the ground till it's back up: nothing in space moves, Fire works the cutter, and a jump is refused. A cache opening and the pilot climbing aboard in the same step are taken in the order they happened. Every cache found pays the reward; any left, and it's offered again. |
| `static/keys/surface.js` (new) | The valley in 3D, as "A landing's valley" under "The look" sets out. |
| `static/keys/scene.js` | The beacon, a ring of light like a storm run's next gate, till the ship goes through it. The dive through the world's air and the rise back out of it, the valley drawn instead of the galaxy while the ship is down, with the exposure lowered and the cockpit over it while the pilot is in it, and no star on screen meanwhile. |
| `static/keys/page.js` | The words: the board ("3 caches to find · 150 for finding them all"), the mission line, what's said as it happens, marks for the beacon, the caches and the hatch, the crosshair and its bracket on the cache the cutter would open, and J refused while the ship is down, when the next system and the jump make way for the valley. The board's list starts at the top when it opens again. No control code changes. |
| `static/keys/play.css` | On a narrow touch screen the board of missions stops short of the middle of the screen, and the ones that don't fit scroll. A calm world now offers two missions, and every other world already offered two to four, which reached into the middle on a phone. |
| `static/keys/map.js`, `static/keys/sound.js` | The beacon on the radar, and the valley on it while the ship is down; and the landing's sounds: the descent, touching down, the canopy, footsteps, the jets, landing hard, a cache opening, and climbing aboard and taking off. |
| `index.html` | Loads `ground.js`, as `sway.js` is loaded. Nothing else changes. |

The tests are a new file, `test_keys_ground.cjs`:
- the valley: its own star's, the same in every run and whichever way the wind blows; a flat pad, a rolling floor and
  ridges round it; craters and mesas too steep to walk up;
- the caches: how many, spread round the floor, clear of the rocks and on gentle ground, for the run, system and try;
- the walk: speeds forwards and back, turning and looking, footsteps, and the same at any frame rate;
- the jets: about 6 metres on 1.2 seconds of fuel, lighting again only once Boost is let go, and clearing a mesa that
  can't be walked up;
- the ship and the big rocks solid, and standing on a rock's top;
- the cutter: a second held on a cache in reach and in front, at the same moment at any frame rate;
- climbing aboard at the hatch only, checked along a whole step;
- a whole landing: through the beacon, nothing in space moving while down, no jump, every cache found, the reward,
  and back up outside the beacon; a landing left with caches still shut; a cache and climbing aboard in one step;
- a landing flown with every star's move flipped, which plays the same.

There are also two new browser tests in `test_play_browser.cjs`: a landing from the beacon (drawn in space till the ship
goes through it) to back in orbit, with its words, sights, radar, marks and sounds, and the valley drawn within the
frame budget; and, with motion on, the descent, the bob and the cutter's beam. The no-requests test in
`test_keys_world.cjs` covers `ground.js` and `surface.js`, and the offers are brought up to date in the fight, missions
and browser tests. The test that the middle of the screen stays clear now checks the board with two missions and with
three, at both sizes, that its list scrolls on a phone, and that it opens again at the top. The touch-size check
measures a mission in that list once it's scrolled into view.

**A landing's weather, its buried cache and its scenery.** The second landing PR, as planned on #85: the weather by the
storm's size, a cache buried for the scanner to find, and scenery by the world's flavour, as "Land and explore" under
"Missions" and "A landing's valley" under "The look" set out. The weather changes nothing whichever way the wind blows; the
flavour changes only what's seen.

| File | What it does |
|---|---|
| `static/keys/ground.js` | The weather for a storm level, the wind's push at any moment, where a strike falls, and the buried cache's place. A walk takes the wind's push, exactly for the step, more in the air than on the ground. Where along a step the pilot first comes within a distance of a place, for the hatch and the scanner alike. |
| `static/keys/fight.js` | Each landing's weather and buried cache. Out of the ship: the gusts on the walk, lightning's rings and strikes, each at its moment within a step, a hit costing a shield, and no strikes once aboard. The scanner finding the buried cache at the moment the pilot comes within reach of it, and the cutter cutting it free for 2 parts and 100 points. What happens in a step on the ground is taken in the order it happened, so nothing counts after a strike that ends the run. |
| `static/keys/surface.js` | The motes on the gusts; lightning's discs on the ground, the bolt, the flash and the scorch; the buried cache in gold, rising when it's found; a stampede's herd on the ridges and its dust; a bear siege's lander on the crest and its smoke. |
| `static/keys/look.js` | The bears' lander, in two shapes. |
| `static/keys/scene.js` | The bulls drawn with fewer facets for a far-off herd, and lent to the valley. |
| `static/keys/page.js` | The words for the weather, a first ring, a strike that hits, the scanner and the buried cache; a mark for the buried cache once it's found. |
| `static/keys/map.js`, `static/keys/sound.js` | The buried cache and the strike rings on the radar; the sounds of a ring lighting, a strike, the scanner and a buried cache cut free. |

The tests in `test_keys_ground.cjs` grow from 12 to 19:
- the weather by storm level, a calm world still, and the gusts pushing harder in the air than on the ground;
- lightning: a ring 1.8 seconds before each strike, a pilot standing in it hit and one walking or jetting out of it
  clear, strikes at the same moments at any frame rate, 4 to 7 rings a minute, and no strikes once aboard;
- a strike that takes the last shield a moment before a cache would open, or before the scanner would find the
  buried cache: one step of 0.05 seconds ends the run just as five of 0.01 do, with the cache shut and nothing found;
  a moment after, the cache opens and the scanner finds it first;
- the buried cache: where it lies, the same each time, found within 20 metres, and cut free for 2 parts and 100
  points without counting towards the landing's caches.

There are also four new browser tests in `test_play_browser.cjs`, the first three on a stormy stampede world:
- with motion on and the phone's look, the herd running along the ridges and its dust, and the gusts, within the frame
  budget;
- with motion on, a ring, its words and its mark on the radar, a pilot who walks out of it clear when the bolt comes
  down, the flash and the scorch; then the buried cache found, rising, and cut free for its parts and points;
- with reduced motion, the herd standing still and no flash when lightning strikes;
- and on a breezy world under a bear siege, with the phone's look and reduced motion, the words, the gusts, no
  lightning, and the lander with no smoke.

**Fire, a big circle under the left thumb.** Seb found that firing meant taking the right thumb off Thrust, as Fire,
Boost and Thrust all sat at the bottom right. Then Seb asked: "Still need the fire button being a big circle for my left
thumb. Make it so you can steer even when pressing the button. Think like pubg mobile controls." Now each thumb has its
own buttons on a touch screen, as "The screen" sets out:
- Fire is a big circle on the left, just above the map: 108 pixels across on a phone held upright, 96 on one on its
  side and 132 on a tablet. On a short phone it shrinks a little to stay below the middle of the screen.
- That leaves no room at the bottom of a phone held upright for the next system's line, which used to sit above the
  map: above Fire it would reach into the middle of the screen. So there it moves to the top right, under the points,
  and wraps within the width of the buttons above it. Anywhere else it sits beside the map, at its top. It moves as the
  phone turns, and goes with Next and Jump when a run ends.
- Thrust sits in the bottom right corner with Boost above it. Next and Jump sit beside them, Jump the higher and well
  away from Fire.
- A thumb held on a button and slid steers as a drag does, as "Steering with a thumb on a button" under "Fighting" sets
  out. So the left thumb fires and aims at once, as in a shooter on a phone, and the right flies and steers.
- A screen worked with a mouse keeps Space, the keys and the layout it had.

| File | What it does |
|---|---|
| `index.html` | The next system, the map and the touch buttons share one dock along the bottom. The first card says where each thumb's buttons are, and that a thumb holding a button steers when it slides. |
| `static/keys/play.css` | On a touch screen the dock is one grid: Fire and the map on the left, the next system beside the map, and Jump, Next, Boost and Thrust on the right. Fire is a big circle that grows with the screen. It fits every screen from a 320-pixel phone to a wide one, and keeps clear of the middle. On a phone held upright the next system's line is under the points, at the top right. |
| `static/keys/page.js` | A thumb held on a button and slid steers as a drag does, even off the button. Pausing, the map and the end of a run let go of every key and button. The next system's line moves to the top right on a phone held upright, and back as it turns. The marks for bears out of sight keep above the dock. |

The tests are two new browser tests in `test_play_browser.cjs`. One checks where each control sits at five sizes, from a
320-pixel phone to a wide screen, and back at the first: Fire a circle at least 80 pixels across, clear of the middle;
the next system's line clear of the middle too, at the top right under the points on a phone held upright and beside
the map anywhere else; and nothing running into anything. The other flies with two thumbs at once:
- Fire and Thrust held together fire and speed the ship up.
- A thumb that jitters on Fire doesn't turn the ship. One that slides turns it as far as a drag would, and held still,
  it turns no more.
- A thumb slid off Fire and across the map still fires and steers, and doesn't open the map.
- The thumb on Thrust steers too, slid, and a thumb on Fire leaves the other free to drag anywhere and steer.
- Each thumb lets go on its own, and pausing lets go of both.

The test that keeps the middle of the screen clear now covers the whole dock, and the end of a run checks that the next
system's line goes with Next and Jump.

**Bears on foot.** Seb played a landing and said "The mission was ok but would be more fun if enemies were coming to
attack you." Now space bears come at the pilot in the valley, as "Bears on foot" under the landing sets out. Its numbers
are provisional, till Gemini's tables come in, and the bear's look is for Gemini's art direction.

| File | What it does |
|---|---|
| `static/keys/ground.js` | The bears' numbers (`PROWL`). Where a bear comes in, its bounding towards the pilot round the ship and the rocks, and its slide when thrown. Where along a step it first comes within reach of the pilot, both moving, unless the pilot is up out of its reach. The cutter's beam on a bear, before any cache, held for 0.6 seconds. |
| `static/keys/fight.js` | Each landing's bears, from their own seeded source: when the next comes, a swipe costing a shield, a bear turned into a bull for 50 points, and the bulls running off. Lightning and swipes are taken together in the order they happen, with the two safe seconds after each, so the one that takes the last shield ends the run where it lands. Back aboard, the bears are gone. |
| `static/keys/scene.js`, `static/keys/surface.js` | A space bear on foot: the space bear's own head and helmet on a pale suit with bronze trims, its colours glowing a little of their own so it reads with the sun behind it. It bounds in hops and sways when dazed, upright and still with reduced motion. Then the bulls they turn into, bounding off, and the cutter's beam to a bear. |
| `static/keys/page.js`, `static/keys/map.js`, `static/keys/sound.js` | The words for the first bear, a swipe and the last bear turned; the bracket round the bear the beam would turn; the bears on the radar; a bear coming sounds as a wave does in space. |

The tests in `test_keys_ground.cjs` grow from 20 to 27:
- how many bears come, how many at once and when, at every storm level, each far enough off and inside the floor, and
  every one turned by a pilot who holds the beam on them;
- a bear coming in at least 30 metres off from anywhere in the valley, even with the pilot just past the floor's edge,
  where every try outwards would land too near;
- a bear's speed, its swipes taking a shield each at least two seconds apart till the run is over, its throw and daze,
  and a pilot walking away keeping ahead of it;
- the beam: its reach and how far round, a bear before a cache, turned after 0.6 seconds at any frame rate, and the bull
  running off;
- a pilot on the jets out of reach, a bear turned a moment before it would swipe, and no bears back aboard;
- a bear going round the ship, and round a big rock, to reach a pilot on its far side, from straight across or a little
  way along;
- the bears the same with every star's move flipped.

The lightning test that counts the rings in a minute keeps the bears away, as they would end the run.

There's also a new browser test in `test_play_browser.cjs`: the first bear's words, the bear on the radar and drawn where
it is, within the frame budget; the bracket and the beam on it, turned for 50 points into a bull; and a second bear
swiping a shield, with its words and sound. The stormy landing's test keeps the bears away, as it's about the weather.

**Bears on foot, in groups and of three types.** The first step towards better land battles: more kinds of enemy to fight on
foot. The bears that come for the pilot in a landing now come in groups with a lull between, and some are
Grizzlies, Pandas and Polars, as "Bears on foot" under the landing sets out. On foot a Panda doesn't split into cubs and a
Polar doesn't fade out of phase, as they do in space: each has one thing to read at a time. Bears defending against a
visit to a friend's outpost, and the wild ones in the open country, are ordinary and as they were.

| File | What it does |
|---|---|
| `static/keys/foes.js` | The groups and the types, pure and seeded: every number, what comes and in what order (`planOf`), who may attack, and what each bear decides on each tick of its clock (`think`) and does between them (`move`). |
| `static/keys/fight.js` | `hunting` plays a step in parts, up to each beat of that clock and each bear coming in. Bolts that glance off, the hits each type takes, the ice landing in its order with everything else, and the points for a group. |
| `static/keys/scene.js`, `static/keys/surface.js` | The types, drawn in the ordinary bear's own draw calls with colours, a build and a pose for each, and two calls more for what only they have. The line of a charge, the ice and its rings. |
| `static/keys/page.js`, `static/keys/map.js`, `static/keys/sound.js` | The words, the tips, the marks at the screen's edge, the mark of a bolt stopped, the rings on the radar and nine sounds. |

`test_keys_foes.cjs` checks each type's behaviour, that every attack can be walked away from, how many attack at once, the
same landing at three frame rates and from the same seed. `node foot_difficulty.cjs 100` plays 100 landings at each storm
level with a pilot who stands still and one who dodges and shoots a little clumsily, and prints how each fared. The
second loses no shield on a calm world, and about a third of one a landing on a severe one.

**Cells on foot.** Seb asked for "Different pick up and power ups ... like different weapons". Now cells lie about
each valley, as "Cells" under the landing sets out: four change the cutter or the suit for a while, one guards against a
hit and one finds the buried cache. Their numbers are provisional, till Gemini's tables come in, and their look is for
Gemini's art direction. Customising the ship and its weapons is Codex's hangar, so nothing here is kept between
landings.

| File | What it does |
|---|---|
| `static/keys/ground.js` | The cells' numbers (`CELL`, `CELLS`). Where a landing's cells lie, each kind once. Where along a step the pilot first comes close enough to pick one up, and not too far above it. The cutter's beam and the jets' fuel taking what the cells give. |
| `static/keys/fight.js` | Each landing's cells, from their own seeded source. A cell picked up at its moment within a step, and what it does: the beam as the cells make it till it runs down, a pulse turning the bears near at once, the jets' fuel, a guard taking the next swipe or strike, and the scanner. |
| `static/keys/surface.js` | The cells, a shape for each kind, glowing and turning where they float, still with reduced motion; a cell picked up is gone. |
| `static/keys/page.js`, `static/keys/map.js`, `static/keys/sound.js` | The words for each cell, a beam running down, a pulse and a guard; what's held on the mission line; the cells on the radar; their sounds. |

The tests in `test_keys_ground.cjs` grow from 27 to 41: where the cells lie and how many, each kind once, the same
flipped; picking one up at the same moment at any frame rate, and not from high above; the wide beam, turning a bear
round further and faster, then running down; the long beam's reach; a pulse turning every bear near, waiting with none
near, spent after one and keeping a swipe off in its step, and one picked up with Fire held going off the moment it's
picked up, at any frame rate, with the cutter working till then; the jet cell's fuel, gone at the next landing, and filled at the moment it's picked up on the jets; a wide beam picked
up with the cutter on a bear taking over at that moment, and one running down within a step stopping there; a guard taking
a swipe and a strike; the scanner; and a landing with every cell picked up the same flipped. There's also a new browser
test in `test_play_browser.cjs`: the cells drawn and on the radar, one walked into, told, on the mission line and gone.

**The shipwright (hangar, part 1).** Seb asked Claude to "take ownership of customising the ship and customising
weapons" and to "make it so the possibilities for creation are endless or close to". This is the ship's half. Weapons, in
the armoury, come next, and the story after that. The hangar is described under "The hangar" above. Its numbers (what an
unlock costs) are provisional, till Gemini's tables come in, and its look is for Gemini's art direction.

| File | What it does |
|---|---|
| `static/keys/hangar.js` | New, and pure: the slots, shapes, sliders and paint; the Taurus; codes; banking, unlocks, saved designs, the stored hangar and a surprise ship. |
| `static/keys/shipwright.js` | New: a ship built from its design with three.js's own shapes; the Taurus's design draws the Taurus as before. And the hangar's preview. |
| `static/keys/hangar_page.js`, `index.html`, `static/keys/play.css` | New: the hangar's screen, and a Hangar button on the first card, the end card and the pause card. |
| `static/keys/scene.js`, `static/keys/surface.js`, `static/keys/look.js` | The ship in space and in the valley drawn from its design, a trail from each of its engines in their glow, and the ship changed when the hangar says. |
| `static/keys/page.js` | The hangar opened, the run waiting while it's open, its keys its own, and each run's hold banked. |

`test_keys_hangar.cjs` (new, 12 tests):
- the Taurus to start;
- codes round trip to within a slider's step, in either case and with O for 0;
- any code a whole ship or nothing, and random codes with a good check always whole;
- a safe name;
- more than 10^60 ships;
- banking each part once;
- unlock costs and refusals;
- a locked design looked at but not flown;
- saved designs, newest first and at most 24;
- the stored hangar read safely;
- a surprise using only what's unlocked;
- no money in it.

`test_play_browser.cjs`, 3 new tests at both sizes:
- designing, flying, saving and keeping a ship after a reload, with the game's ship and its four engines following the
  design;
- a locked shape looked at but not flown, a run's parts banked once and spent on it, and the run waiting with its keys
  the hangar's;
- a code opened, a bad code refused, a surprise always flyable, and the preview still with reduced motion.

**The armoury (hangar, part 2).** This is the weapons half of Seb's ask. The ship's weapon is designed in the hangar's
Weapon tab (`static/keys/armoury.js`, pure, tested in `test_keys_armoury.cjs`) and flown by `static/keys/fight.js`.

- **Frames.** Single and twin are free, and fan, burst and quad unlock with parts (5, 6 and 7):
  - Single fires one bolt.
  - Twin fires two side by side.
  - Fan fires three in a spread.
  - Burst fires three, one after another.
  - Quad fires a pair, then a closer pair.
- **Sliders.** Bolt speed (200 to 340 a second), spread, burst gap (30 to 80 ms) and thickness. There's also a bolt
  colour and a name. Hits spark in the bolt's colour.
- **Fair.** Every weapon fires the same bolts a second as the laser (5.9) and reaches as far (156 units). A volley of
  n bolts comes n times as far apart, and a slower bolt lives longer. So a weapon changes how a run plays and looks,
  never what a score is worth. The default is the Taurus's laser, which fires exactly as before. Existing fight tests
  pass unchanged with it, and its code brings it back exactly, because each slider moves in steps that land on the
  laser's values.
- **At any frame rate.** A burst's later bolts leave at their moment, with the time since taken off their life, so
  each bolt's reach ends at the same moment at any frame rate, give or take one frame. A jump cancels the bolts still
  to leave.
- **Codes.** A weapon is a short `ARMS1-` code, checked like a ship's. The hangar's paste box takes either kind of
  code. The weapon fitted is kept with the hangar on this device, and a hangar kept before the armoury came in has
  the laser fitted.
- **When it fires.** A weapon fitted mid-run fires from the next run: the run under way keeps the weapon it started
  with.

### Wildwake's home world (milestone 1, step 2)

The first step of the home sector (see "Wildwake, milestone 1: the home sector", added with #414).

- **The first run asks for a home** (`static/keys/home_page.js`). The choices are the calm worlds among the galaxy's 16
  greatest stars (breezy ones if none is calm), at most six, the core and quiet ports marked. They're in order of size,
  so they're the same whatever a run's seed lays out. "Start at the core this time" starts as before and asks again
  next visit.
- **Every run then starts at home**, and says so ("Home: Tharaos."). The pause card and the end card have **Home**, to
  choose another for the next run.
- **Kept on this device** (`static/keys/home.js`, `seb-keys-home`) by the star's exact id. A home whose star has left the weather reading starts the run at
  the core and says so ("Your home, …, isn't in this galaxy"), and nothing kept is lost.
- **The record** reads back whole whatever was stored: a broken or edited one reads as the nearest whole one, and the
  parts later steps fill in (the freighter, fittings, outposts, mines and resources) are kept as they are.
- **Checks:** `test_keys_home.cjs` (the choices, starting at home whatever the seed, a home that has left, an old save's
  practice home let go, and broken records), and two browser tests in `test_play_browser.cjs`.

### The *Long Haul* (milestone 1, step 4)

Home's freighter, a salvage that stays cracked (see "The *Long Haul*" above).

- **At home only**, first on its board, even when home is a quiet port, till its last seam is open. A salvage of the
  home's world is still on offer beside it, and done apart from it. A home whose weather can't be read has no weather to
  lay it out in, so it waits till it can be read. With it, home can offer five missions, and
  each has its number key.
- **Laid out from the home's star id alone** (`Missions.longHaul` in `static/keys/missions.js`): its seams and pods come
  from the id on a random source of their own, so they're the same whatever galaxy lies round home. Its six seams sit
  on the four sections between its stern and its bow, so two sections have a seam on each flank.
- **Played as a salvage** (`static/keys/fight.js`): the same wreck, bears, pods and points, with a mission of its own
  (`haul`). The run is given the seams cracked before, which start open with nothing behind them. Each seam it cracks
  is said (`{kind:"haul",seam,open}`), and the last frees the heat shield (`{kind:"freed",part:"heat_shield"}`).
- **Kept on this device as each seam opens** (`static/keys/home_page.js`), so leaving mid-run keeps it. The record
  keeps the seams open, whether it's done, and the components the home holds (`components`). The heat shield can't be
  fitted yet: that comes with the hangar's fitting slot and storm landings (step 5).
- **Checks:** `test_keys_haul.cjs` (the layout from the id alone, what's offered, seams kept open across runs, the heat
  shield freed once, a salvage the bears emptied, and the record made whole), and a browser test in
  `test_play_browser.cjs` (cracked, kept, open on the next visit, the last freeing the shield).

### A controller, and full screen

Seb asked on 6 November: "can you make it so it can work with my ps4 controller? also needs a full screen mode".

- **A controller** (`static/keys/pad.js`, pure; `static/keys/page.js` looks at it each frame while one is connected). A
  PS4 controller, or any the browser reads with the standard layout, over USB or Bluetooth. Nothing is installed.
  - **In space:** the left stick steers at the arrows' rate (up climbs), R2 thrusts, L2 brakes, R1 boosts and × fires.
    △ chooses the next system and ○ jumps. The D-pad picks a mission on the board, shown with a teal outline, and □
    takes it. L1 changes the view, the touchpad (or Share) opens the map and Options pauses.
  - **On foot:** the left stick walks, the right stick looks about, × or R2 works the cutter and R1 fires the jets.
  - **On a card** (the first card, pause, the end, the hangar, home, the logbook and the map): the D-pad or the left
    stick moves between its buttons, stepping again while held, × presses one and ○ goes back.
  - A stick barely pushed does nothing, and a trigger counts a quarter of the way down. When one is connected the game
    says so, and the pause card says what each button does.
  - **Swap sticks** (Seb, 7 November): a switch on the pause card, shown once a controller is connected and kept on the
    device. Swapped, the right stick steers in space and walks on foot, and the left stick looks about on foot. The
    pause card's help follows the choice. In space the left stick does nothing when swapped, as there's no looking about
    in flight yet.
- **Free look in flight** (Seb, 7 November: "the left stick should be for looking around"): the stick that doesn't
  steer looks about, the right stick as standard and the left with the sticks swapped. Held fully over, the view turns up
  to 2.6 radians (about 150°) each way and 0.95 (about 55°) up or down, eased there quickly, and back behind the ship
  when it's let go (`Pad.look`). Outside, the camera swings round the ship; in the cockpit, the pilot's head turns while
  the cockpit stays where it is. It never turns the ship. With reduced motion it goes straight there. On foot, looking
  about is as before.
- **Invert flying** (Seb, 7 November): a switch on the pause card, kept on the device. Inverted, up on the stick, the
  arrows or a drag points the nose down, as in a flight simulator. Looking about on foot is never inverted.
- The pause card sits over the story's messages, so on a phone a message never covers its buttons.
- **Full screen:** a button on the first card and the pause card, and F. Esc, or the button again, leaves it. Where the
  browser can't (an iPhone's Safari), there's no button; adding the page to the Home Screen plays edge to edge there.
  A browser goes full screen only from a click, a tap or a key, so a controller's × on the button says how instead.
- **Checks:** `test_keys_pad.cjs` (the layout, sticks at rest, triggers, presses counted once, which controller is read)
  and four browser tests in `test_play_browser.cjs`, with a made-up controller and the browser's full screen stood in.

### Outposts (milestone 1, step 5, first part)

The first tier of an outpost (see "Outposts" above).

- **A level site in every valley** (`Ground.siteOf` in `static/keys/ground.js`): of 64 places tried 22 to 36 metres from
  the pad, clear of the rocks and the ship, the flattest. It comes from the world alone, so it's the same in every run.
  A teal ring of light lies on the ground there (`static/keys/surface.js`).
- **Building** (`static/keys/fight.js`): with 4 parts in the run's hold, the cutter held for a second from inside the ring
  builds a pad and beacon, whichever way the pilot faces. The parts leave the hold, it's said once (`{kind:"built"}`),
  and it scores nothing. Without the parts the ring builds nothing, and the mission line says what it takes.
- **Kept on this device** (`static/keys/home.js`, `outposts`) by the world's exact star id, with when each tier was built,
  the moment it's built. A landing on a world with an outpost has it standing from the start, and the mission line says
  "your outpost is here".
- **Later tiers** (the shield dome and the mine) are step 6. Storm landings came once `parts.js` did (#429).
- **Checks:** `test_keys_outpost.cjs` (the site, building it with and without the parts, the ring worked only from
  inside, an outpost there from the start, and the record made whole) and a browser test in `test_play_browser.cjs`.

### Storm landings and the fitting slot (milestone 1, step 5b)

Built on Codex's `static/keys/parts.js` (#421), along the lines of `docs/SHIP_COMPONENTS.md`'s integration notes.

- **The Fitting tab** in the hangar: one slot, the standard Taurus or a component the pilot owns, each with its gain
  and its cost. A locked one says how it's found ("Freed by the Long Haul's last seam", "Not found yet"). The choice
  is kept in the home record's `fitted`, checked against `components` before `fit`, so a locked first choice takes
  no slot. It applies from the next launch.
- **One flight per run.** `createRun({fitted})` takes `Parts.flight(fit)` once and passes it to
  `Rules.createFlight({fly})`, which keeps it frozen for the whole run. Keys use its rates, and a drag's or a
  controller's `turnBy` and `climbBy` are scaled by the same share, so no way of steering gets round the shield's
  slower turning and climbing.
- **Storm landings.** `Missions.offers(sys,{stormLanding})` offers a landing on severe and tempest worlds only when the
  launch fitting `allows("storm_landing")`. They have 6 or 7 caches, and the reward grows with the level as every
  landing's does. Their weather is the ground's fourth tier, shared by severe and tempest:
  - gusts of 5;
  - 10 bears in all, up to 4 at once, in groups of 3, 3 and 4, at 4.8 m/s (still slower than the pilot walks);
  - lightning every 7 seconds instead of 10.

  The tier comes from the storm's size, never its direction, as a flipped-sign galaxy's offers show.
- Tested in `test_keys_storm_landing.cjs` and the browser test "the hangar fits the heat shield once it's freed…".

### Your carrier (part 1 of 3: docking)

Seb asked to "dock on your own spaceship carrier too, with customisable options and a way to get out of your ship and
look around". It's the Starherd's moving refuge, made the pilot's own. The three parts are: 1 docking (built), 2
walking the hangar deck on foot (built), 3 customising (built) (a Carrier tab, and modules such as a med bay, a workshop and
quarters).

- **Where it is:** the carrier waits at the home world, in every galaxy, wherever a home is
  chosen. `Missions.carrier(sys)` lays it out from the home's star id alone, so it's the same carrier every run, clear of
  every star, further out than the *Long Haul*. It's built to a mothership's lines (the Starherd's carriers are taken
  from URSA's), so the scene draws a mothership's hull in pale Starherd colours, with its bay a ring of light on its
  starboard flank.
- **Docking:** outside a mission, flying through the bay docks the ship, from either side. The bay is a ring with a
  10-metre radius, wide enough to fly through at boost. The shields are repaired and the hold is unloaded into the
  hangar, so home works like a quiet port. Docked, nothing in space moves, no mission is offered and the ship can't
  jump.
- **During a mission** the bay won't take the ship in, and says so each time the ship goes through ("bayshut"). Before,
  it let the ship pass with nothing said (Seb, 7 November: "it gets stuck and doesn't go in").
- **The view while docked:** the carrier's hangar bay (`static/keys/hangar_bay.js`), with the Taurus parked on its
  berth and its engines cold, seen from the deck beside the bay's opening. On an upright phone the view stands further
  back and wider, so the whole ship fits, and no star's label shows over it. Launching goes back to space. (Before, the
  galaxy's camera sat inside the carrier's hull with the ship berthed there, which Seb saw on a phone as a blank wall.)
- **Launching:** while docked, Jump reads "Launch", and the Launch button, J, L or ○ on a controller flies the ship
  out of the bay, facing away and drifting clear.
- **Rules:** it's worth nothing outside the game, and points are unchanged.
- **Tests:** `test_keys_carrier.cjs`, and the browser test "your carrier waits at home…".

### Your carrier (part 2 of 3: the hangar deck)

Docked, the pilot can climb out of the Taurus and walk about the carrier's hangar deck.

- **Climbing out** (changed 13 November at Seb's request: getting in and out is its own button, never Fire): while
  docked, the **Climb out** button (in Next's place beside Launch), E or the controller's □ climbs out by the ship's
  hatch. Fire never does.
- **The deck** (`static/keys/deck.js`): a hall 28 metres across and 40 long, with the Taurus parked in the middle on
  its legs, its nose to the bay. The bay is open to space at that end, held by a faint field, and the home world hangs
  beyond it. The pilot walks as in a valley, with the same stick, keys, mouse and controller, but on a level floor and
  with no jets indoors (the Jets button is hidden). The walls, the bay's field, the ship's hull and the stations are
  solid. The deck is the same on every carrier for now; part 3 makes it the pilot's own.
- **Stations:** facing one in reach, the bracket closes round it, and a fresh press of Fire uses it. There are three:
  - the **workbench** opens the hangar (the ship's design, its weapon and its fitting);
  - the **logbook**'s terminal opens the logbook;
  - the **bay** says what's out there: the home world and its stars.
- **Climbing aboard:** on the deck the same button reads **Board**. Standing at the hatch, by the ladder on the ship's
  left (within 3.2 metres of it), Board, E or □ climbs aboard; the button is strong there and quiet elsewhere, and
  pressed away from the hatch it says where to go. Walking into the hatch doesn't climb aboard. Launch waits till the
  pilot is aboard, and says so.
- **Look** (`static/keys/hangar_bay.js`, Codex's Starherd bay; see `docs/HANGAR_BAY.md`): a flush octagonal berth for
  the Taurus, graphite and titanium, angled ribs and ceiling coffers, recessed warm-white lamps and cyan walking guides
  in the carrier's lamp colour, with each station labelled with its name. A soft room light is baked once for the metal
  to reflect. The parked ship's engines are cold. With reduced motion, the bay's field doesn't shimmer, the home world
  doesn't turn and the view doesn't bob.
- **Rules:** nothing on the deck reads a price or scores points. Nothing in space moves while the pilot is out.
- **Tests:** `test_keys_deck.cjs`, and the browser test "docked, the pilot climbs out onto the carrier's hangar deck…".

### Your carrier (part 3 of 3: making it your own)

From the **carrier's console**, against the back wall of the hangar deck, behind the ship's tail, the pilot names the
carrier, paints it and builds rooms off its deck (`static/keys/carrier.js`, pure; the sheet is
`static/keys/carrier_page.js`).

- **Name:** up to 24 letters, numbers, spaces, hyphens and apostrophes. With none, it's "Your carrier".
- **Paint:** five schemes, each a hull colour and a lamp colour, shown in space and on the deck (lamp strips, lights,
  the bay's field and the doorways' signs). The Starherd's pale scheme is free; Graphite, Ember and Aurora cost 2 paint
  pots and Night violet 3, once, then the pilot switches between owned schemes freely.
- **Rooms:** each built once, paid with parts and paint pots: med bay (4 parts), workshop (6 parts, 1 paint pot), crew
  quarters (5 parts, 2 paint pots) and a hydroponic garden (3 parts, 3 paint pots). Each has a lit doorway set into the
  deck's side walls, between the ribs; facing a built room's doorway, Fire says what's in it.
- **Paid from the hangar:** the parts and paint pots banked in the hangar (`seb-keys-hangar`). A change reads the bank
  afresh, spends from it and keeps both, or neither: one the device won't keep spends nothing and says so. Short of
  what a change costs, it says what's still needed.
- **Kept on the device** under `seb-keys-carrier`. Another tab's change shows at once.
- **Rules:** worth nothing outside the game. No points, no money, no stars; points are the same however the carrier
  looks. The console holds the run while its sheet is open, and Done carries straight on.
- **Tests:** `test_keys_carrier_own.cjs`, `test_keys_deck.cjs` (the console and the doorways), and the browser test
  "the carrier's console names it, paints it and builds a room…".

### Starting and arriving clear of other stars

A run starts the ship 34 units off its first star, and a jump ends 34 units off the star it reaches. Flying within 30 of
any other star arrives there, so where a neighbour sat close by, that place could be inside its arrival distance and the
ship "arrived" there at once (found from a flaky browser test: "Arrived at Aerodrome" on a run started at home, Degen;
about 1 start in 4,300). Both places are now kept clear of every other star (`clearOfStars` in `static/keys/rules.js`):
turned round their own star a twelfth of a turn at a time, each set clear of its world first, then raised if none is.
`test_keys_rules.cjs` checks every start and every jump from the core in 3,000 galaxies.

### Seeing yourself on foot

Seb asked for a view on a world like the cockpit and outside views in the ship (7 November). On a world, out of the
ship, the view button, **V** and **L1** change the view on foot instead of the ship's view: through the pilot's eyes, as
before, or **behind you**, where the pilot is drawn.

- **The pilot** (`static/keys/pilot.js`): a suited figure about 1.8 metres tall, in the Starherd's pale suit with a cyan
  visor and a pack with two lamps. Its arms and legs swing with each step, and with reduced motion they hang still. The
  head tilts with the look, and the cutter is in its right hand, pointing where the pilot looks.
- **The view from behind** is over the right shoulder, 3.4 metres back and a little up, aimed at the point the pilot
  looks at 12 metres ahead. That way the sights in the middle of the screen still mark what the pilot reaches. It never
  goes below the ground.
- **The button** says what it changes to: "Behind you" or "Your eyes", and the ship's "Cockpit" or "Outside" again once
  the pilot is back aboard.
- **Kept on the device** under `seb-keys-footview`, apart from the ship's view (`seb-keys-view`). The pilot's eyes are
  the default. The carrier's hangar deck stays in the pilot's eyes for now.
- **For the eye only:** nothing in it changes where the pilot walks, what they reach or what they hit.
- **The suit** the figure wears is chosen in the logbook: see "Your pilot's suit".
- **Tests:** the browser test "on foot the view button changes to behind the pilot…".

### Your pilot's suit

Character design for the pilot seen from behind (Seb, 7 November). In the **logbook**, under the pilot's name, "Your
pilot's suit" has four rows of choices, beside a drawing of the pilot from behind as they're seen on foot:

| Part | Choices |
|---|---|
| Suit | Starherd pale (to start), Graphite, Ember, Sand, Aurora, Night violet. Each is a colour and a trim. |
| Visor | Cyan (to start), Amber, Violet, Silver. The visor's glow, and the pack's lamps. |
| Helmet | Round (to start), Crest (a low fin along the top), Horns (two short horns, as the Starherd's bulls wear). |
| Pack | Lamps (to start), Fins (two small fins for the jets), Tanks (twin air tanks). |

- **Free:** every choice, changed at any time. A choice is worn at once by the figure on a world and said in a line under
  the choices ("Ember suit, amber visor, horns helmet, tanks pack."), and the drawing's label says the same to a screen
  reader. Each button is at least 44 px tall.
- **Kept on the device** under `seb-keys-suit` (`static/keys/suit.js`, pure, made safe when read: an unknown choice is
  the first one, and a broken record starts afresh). Another tab's choice is worn at once. If the device won't keep it,
  it's worn for the visit and the line says so.
- **For the eye only:** a suit changes nothing about how the pilot walks, what they reach or what they hit, and it's
  worth nothing. No colour is a gain or a loss colour (`test_keys_suit.cjs` checks).
- **Drawn by** `static/keys/pilot.js`, built again in the new suit when it changes; the logbook's drawing is an SVG made
  in `static/keys/suit_page.js`, so nothing is fetched.
- **Tests:** `test_keys_suit.cjs`, and the browser test "the logbook chooses the pilot's suit…".

### The rover

Seb asked for it on 13 November: "a little rover to get in and drive around the world … a ramp that lowers it down
for you". The Taurus carries a six-wheeled rover in its hold.

- **Calling it out** (`static/keys/rover.js`): landed, within 16 metres of the ship, the **Rover** button (in Next and
  Jump's place: across from Jets on a touch screen), R or the controller's □ lowers the ramp at the ship's tail. The
  rover rolls down it over 2.2 seconds, and the pilot is at its wheel. With reduced motion the ramp is simply down and
  the rover is at its foot.
- **Driving:** Thrust (W, the stick pushed up) drives on, to 18 metres a second, three times a walk. Brake (S) brakes,
  then backs up slowly. Left and right (A and D, the arrows, the stick across) steer, turning more the faster it goes.
  The mouse or the right stick looks about from the seat, and the look comes back ahead once it's moving. It climbs
  slopes a pilot can't walk up, but not a ridge's steepest faces, and it has no jets. The ship, the solid rocks and the
  city's towers stop it. It goes round the world's edge as the pilot does.
- **The view:** from behind the rover by default, or from its seat; the view button and V change it, and the choice is
  kept on the device apart from the views on foot and in the ship.
- **At the wheel:** no cutter, no sidearm and no jets, and driving past the ship's hatch doesn't climb aboard. Cells,
  places and the waymark are picked up and found as the rover reaches them. Bears and lightning still reach the pilot.
- **Its scanner:** from the seat, a buried cache shows on the radar from 50 metres, or 80 with the long-range scanner (on foot, 20): "The rover's scanner
  has found something buried." It's still cut free on foot.
- **Its fittings:** a bigger bed, wide tyres and a long-range scanner, made from resources ("What resources build").
- **Its bed:** a vein dug with the rover parked within 12 metres of it loads the rover's bed with as much again of the
  world's resource (4 more), up to 12, or 24 with the bigger bed. The load shows under the hold ("Rover's bed: 4 to bank") and is banked on the
  device only when the rover comes back within 16 metres of the ship (a ship called down takes it once it's down). Climbing aboard first leaves the load on the
  world, and says so.
- **Its paint:** the rover wears the ship's: its body the ship's panels, its chassis and roll bar the ship's trim, so a
  ship painted in the hangar paints the rover too.
- **Getting out and back in:** Get out (R, □) puts the pilot on the ground beside the rover, and the rover waits there.
  Standing by it, Get in drives again.
- **Taking off:** climbing aboard the ship, on foot at the hatch, puts the rover back in the hold.
- **Rules:** the rover is the pilot's, never a star's, and nothing about it reads a price or scores points.
- **Tests:** `test_keys_rover.cjs`, and the browser tests "landed, Rover lowers the ramp and the rover rolls down it…"
  and "the rover wears the paint of the ship flown from the hangar"; the bed's rules in `test_keys_places_found.cjs`, and
  in the browser "a vein dug beside the parked rover loads its bed…".

### The Hush in space (docs/PLAN.md, step 6)

Seb asked for the Hush in space on 25 December 2026: first contact, a shoal to fight, and the story's turn.

**Where.** One system a run is *quietened*, picked by its seed as the run starts (`missions.js`, `hushWorld`): one of those
uncharted then, or with none uncharted any other. It's never the core, a quiet port or the pilot's home. It stays quietened
till its shoal is done, whatever its weather does: a star of Wildwake's own galaxy is uncharted for only a quarter-hour at
a time, so before this the shoal was gone, on most runs, before a pilot could reach it. Its card says "The radio is quiet
here", and it offers **The quiet**, beside its other missions if its weather can be read. The run's first line names it to a
screen reader, the panel at the top left says "Radio quiet at" and its name between missions
(on a phone, from the first steer), till the ship is there or
the shoal is done, and the galaxy map marks it with a pale pink diamond, with its name beside it and in the words below.

**The glass.** The Hush's shards are long splinters of pale glass. They keep together as a shoal that circles the
ship; every nine seconds the shoal splits into three schools, each out to its own side, then closes again. Each shard,
in its own round, gathers itself (it burns white and all but stops) and then darts at the ship.

- A shard struck by the Taurus's light **rings** for a little over three seconds, at one of three notes: it glows
  sea-teal, violet or magenta, sounds its note, and hangs where it is.
- A shard that touches the ship grows **crystal** over it. That takes no shield, but holds the ship to under half its
  speed for four seconds.
- A shard that reaches the ship **while darting** goes through the shields like light, and takes one.

**Prisms.** Three pieces of the glass are prisms: bigger and stouter, circling the ship further out than the shards,
each at its own place round the circle. A prism rings as a shard does. It never darts, and touching one only grows
crystal.

**Light lances.** Every four to eight seconds, one prism within 120 units of the ship charges a light lance, and burns
white. A pink line shows the lance's whole path for the second and a half it charges: from the prism, bent through
another piece of glass (or through empty space), and on through where the ship was. The path is set as the charge starts
and never moves, so a ship that flies clear of it is missed; flying straight at the prism may be flying into the line.
Then it fires, a white beam for a third of a second. It takes no shield, but grows crystal over a ship it catches. It
can't touch a ship that's safe after a hit, or one with crystal still on its hull. A prism struck while it charges loses
its lance. The charge and the shot each have a sound. With reduced motion the line and the beam each hold one steady
brightness.

**First contact.** The shoal is six shards and three prisms. Till the pilot knows the note, none of the glass can be
broken. Ring a piece of each of the three notes (100 points each) and the frequency is learned: 300 points, the shoal
draws off, and the mission is done. The story keeps it, in the chapter *The quiet*, so it's learned once, for every run
after.

**Breaking a shoal.** With the note known the shoal holds fourteen shards: eight loose, and two in each prism. A ringing
shard struck again **shatters**, for 150 points times the combo, and sets the glass within reach of it ringing, so a
tight school can be broken in a chain. A ringing prism struck again **splits** into its two shards, still ringing, for
150 points. Left for eight seconds, and not ringing, the two make for each other and join into a prism again, which pays
nothing when it's split a second time. The last shard broken pays 600 points, so a shoal is never worth more than 9,450:
fourteen shards at the top combo (8,400), three splits (450) and the reward. The first shoal broken unlocks the chapter
*Glass gardens*, where the story turns: URSA saw the Hush coming, and the bears were its own.

**Rules it keeps.** Pure and seeded like every mission: the same run and inputs play out the same at any frame rate.
Nothing is read or sent. The glass is drawn only where it is; with reduced motion it doesn't turn.

**What waits.** An ambush in an asteroid field, worlds under attack on the galaxy map, and the choice
about URSA that the turn leads to.


### The campaign (docs/PLAN.md, step 10, first part)

Seb asked for the campaign on 25 December 2026. This first part puts the war on the galaxy map and gives the worlds
won and lost (docs/BATTLES.md, "A world won or lost") something to mean. The acts in the logbook are the second part.

**The Hush come down of their own accord.** Once they've arrived (the pilot knows their note, from the chapter *The
quiet*), each run the Hush come down on one more world, from the run's seed. They spread from what they have: a world a
lane away from one they hold, or from the system they've quietened, comes first. Never the core, a quiet port, the
pilot's home, the quietened system itself, or a world already held or lost. That world offers **Battle for the valley**
from the start of the run. Left unfought, nothing is lost: the Hush come down somewhere again next run.

**What holding a world gives.** A world the Starherd hold is friendly ground: its crews mend one shield each time the
ship arrives there. (A quiet port still mends them all.)

**On the galaxy map.** Each is a different shape as well as a different colour, each is named on the map, and the
words under the map list them:

| Mark | Means |
|---|---|
| A sea-teal pennant above the star | The Starherd hold its valley |
| A violet splinter above the star | The Hush hold its valley |
| Two crossed strokes in sand beside the star | A valley is being fought over: a battle is on offer there now |

A valley is being fought over where the Hush hold a world, where they've come down this run, and at the quietened
system once its shoal is done.

**Rules it keeps.** Seeded like everything else: the same run has the Hush come down on the same world. Nothing is
read or sent; what's held and lost is kept on this device only.

**What waits.** The Hush taking a world that's left unfought; bigger battles for worlds that matter more; and the
campaign's end. (The acts in the logbook are the next section.)
### The campaign's acts (docs/PLAN.md, step 10, second part)

Seb asked for the campaign on 25 December 2026. This part is the story's: acts in the logbook, and chapters for the war
on the ground.

**Acts.** Every chapter belongs to one act, in the story's order, and the logbook lists the chapters under their acts,
each with how far through it the pilot is ("3 of 5", or "complete"):

| Act | Chapters |
|---|---|
| Act 1: Finding the convoy | The last transmission to Under the Whale: the ten chapters of the search |
| Act 2: The Hush arrive | The quiet, Glass gardens, The first valley, Glass on the ground, A line that holds |
| Act 3: The choice about URSA | URSA, Worth keeping, The argument, Beyond the core |

**Three new chapters**, for the war on the ground (docs/BATTLES.md, "A world won or lost"):

- **The first valley**: the first valley held, once The quiet is heard. Its ground crews will mend a shield.
- **Glass on the ground**: the first valley lost. It can be won back, and the map remembers where it is.
- **A line that holds**: three valleys held. It closes act 2 and turns to the choice about URSA.

A valley held counts as a mission done, as any mission does; a valley lost is counted, and is no mission.

**Rules it keeps.** The story's own: no money, prices or tickers, and nothing in it reads a coin's move as good or bad.
Kept on this device only.

**What waits.** Act 4 (the dark rift), set-piece battles and a boss for each act, and the crew's loyalty missions.


## Who does what

See `AGENTS.md`.

## Open questions

- Whether Tripo's licence covers commercial use.
- How textures ship with the models: separate image files, or inside the model files.

## History

Wildwake began in October 2026 inside SEB COMMAND, Seb's other project, where its galaxy was drawn from a snapshot of a
market and the page lived at `/play`. In December 2026 it moved to its own repository and its own galaxy: the stars,
sectors and space weather above. Its history up to the move stays in the SEB COMMAND repository, and pull request
numbers in "Built so far" from before the move are that repository's.
