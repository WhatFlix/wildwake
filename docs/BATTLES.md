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
| Attack | Closes to its range and fires. |
| Charge | Runs into the enemy. |
| Retreat | Falls back to its own edge. |
| Rally | Brings a routed unit back, once it's clear of the enemy. |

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
- A unit that charges home hits harder for three seconds: three times for bulls and twice for shard-walkers. Its target is shaken by the impact.

**Morale.**

- Losses, being flanked and friends routing nearby all wear morale down.
- Below 35 a unit wavers and fights worse. Below 15 it routs and runs for its own edge.
- A routed Starherd unit can be rallied once no enemy is within 80. It comes back wavering.
- A routed Hush unit that reaches its edge leaves the field.

**The ground.**

- Each side's half has a hill, so neither starts with the high ground.
- A river crosses the middle, and wading it slows a unit to 40% of its speed, except at the ford. Woods slow a unit to
  70%, and climbing slows it too.

**Winning.**

- A side wins when every enemy unit has routed or fallen.
- If ten minutes pass first, the side with more soldiers on the beacon at the centre wins. A draw goes to the
  Starherd, as defenders.
- It pays points only: 100 for each Hush unit routed or destroyed (200 for the tower), and 500 for winning.

**Same every time.**

- Time moves in fixed tenths of a second, and nothing is random.
- A battle comes out the same at any frame rate, and replays the same from the same start and the same orders.

## Balance so far

In a simulation of three valleys, a Starherd that only holds its ground loses in about two minutes. With simple orders
(the rover hunting the lancers, the bulls charging a shard-walker unit already fighting) it held to the end and won at
the beacon in two of the three. So orders matter. Balance gets tuned properly once battles can be seen and played.
