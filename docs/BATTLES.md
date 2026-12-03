# Battles on planets

Big real-time battles on a world's surface: the Starherd against the Hush (`docs/PLAN.md`). Seb chose (3 December
2026) to start medium-sized, five units a side and about ten minutes a battle, and grow from there.

This is part 1: the rules, in `static/keys/battle.js`, tested in Node by `test_battle.cjs`. Nothing draws them yet.

- **Part 2** draws the army and the commander's camera.
- **Part 3** brings the orders to touch, keyboard, mouse and controller, and wins or loses a world.

## The units

| Unit | Side | Soldiers | Range | What it's for |
|---|---|---|---|---|
| Starherd militia | Starherd | 20 | 70 | The line: holds ground and shoots |
| Heavy weapons team | Starherd | 8 | 110 | Hits hard from long range, slow |
| Freed bulls | Starherd | 12, tough | Hand to hand | Fast; a charge into a flank breaks units |
| The rover | Starherd | 1 vehicle | 80 | Quick, turns its gun anywhere |
| Shard-walkers | Hush | 24 | Hand to hand | The Hush's fighting mass; they go for flanks |
| Hush lancers | Hush | 10 | 100 | Light that bends round cover |
| Refractor tower | Hush | 1 tower | 150 | Never moves; the longest reach on the field |

## How it plays

**Orders.** The player gives orders to the Starherd's units:

| Order | What the unit does |
|---|---|
| Move | Goes to a point, and can be given a facing and a frontage (how wide its front is). |
| Hold | Stays put and faces the nearest enemy. |
| Attack | Closes to its range, turns to its target and fires. |
| Charge | Runs into the enemy. |
| Retreat | Falls back to its own edge. It's the one order that pulls a unit out of a fight. |
| Rally | Brings a routed unit back, once it's clear of the enemy. |

A unit that's fighting hand to hand takes only a retreat or a hold; any other order is refused till the fight is over.
A retreat breaks it off: it costs the unit 8 morale, and for three seconds nothing can catch it. The units it broke
from take those three seconds to re-form before they follow, and can't charge it while it's still falling back (that lasts till they next meet anyone, it's given another order, or 20 seconds pass). A faster
enemy will catch it again in time, so a retreat buys a breathing space, not safety.

The Hush follow a plan of their own:

- The tower fires.
- The lancers keep at the edge of their range.
- The shard-walkers circle to a flank and charge.

**Fire:**

- Each ranged unit fires at the nearest enemy in range in front of it. A vehicle or a tower can turn its gun anywhere.
- Units never fire into a melee, because they'd hit their own side.
- High ground reaches further and hits harder: up to a quarter more each.
- Woods cut hits on the units inside them by 40%. Hush lances, whose light bends, lose only 20%.

**Hand to hand.**

- Units that meet fight.
- A blow on the flank does 1.6 times the damage of one on the front, and a blow from the rear 2.2 times.
- A unit that charges home hits harder for three seconds: three times for bulls and twice for shard-walkers. Its target is shaken by the impact. That's so for both sides, and for both units when two charge each other. A charge needs a real run-in, 12 or more at the charge: a unit that only steps into its enemy meets it and hits no harder.
- A unit in a fight turns, slowly, to face whoever it's fighting, so a flank or rear blow tells for a few seconds, not for the whole fight. Hit from two sides at once, it's shaken as from the worse of them.
- The tower can't fight hand to hand, so it goes on firing at whoever is on it. It has no flank or rear.

**Morale.**

- Losses, being flanked and friends routing nearby all wear morale down.
- Below 35 a unit wavers and fights worse. Below 15 it routs and runs for its own edge.
- A routed Starherd unit can be rallied once no enemy is within 80. It comes back wavering.
- A routed Hush unit that reaches its edge leaves the field.
- The tower never wavers or routs: it has nowhere to run, and falls only when it's destroyed.

**The ground.**

- Each side's half has a hill, so neither starts with the high ground.
- A river crosses the middle, and wading it slows a unit to 40% of its speed, except at the ford. Woods slow a unit to
  70%, and climbing slows it too.

**Winning.**

- A side wins when every enemy unit that can move has routed or fallen. A tower can't hold the field alone, though a side of towers alone stands till they fall. A side with no units can't win.
- If ten minutes pass first, the side with more soldiers on the beacon at the centre wins. A draw goes to the
  Starherd, as defenders.
- It pays points only: 100 for each Hush unit routed or destroyed (200 for the tower), and 500 for winning.

**Same every time.**

- Time moves in fixed tenths of a second, and nothing is random.
- A battle comes out the same at any frame rate, and replays the same from the same start and the same orders, in the same browser. Replays aren't promised to match between different browsers, whose sums can differ in the last figure.

## Balance so far

Measured on these rules, on five valleys:

- A Starherd that only holds its ground loses in about two minutes.
- With the simplest orders (the rover hunting the lancers, the bulls charging shard-walkers already in a fight) it
  still loses, in about 100 seconds. The Hush are too strong for a player who does little.
- The tower alone beats a militia or heavy weapons unit sent at it, nearly beats the bulls, and falls to the rover in
  about 75 seconds.

So the Hush want weakening, or the Starherd strengthening, before a battle decides anything. That's tuned once battles
can be seen and played (parts 2 and 3), not from numbers alone.
