# Battles on planets

Big real-time battles on a world's surface: the Starherd against the Hush (`docs/PLAN.md`). Seb chose (3 December
2026) to start medium-sized, five units a side and about ten minutes a battle, and grow from there.

Part 1 is the rules, in `static/keys/battle.js`, tested in Node by `test_battle.cjs`.

- **Part 2** draws the armies and gives the commander's camera: a battle to watch ("Seeing the battle", below).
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

Part 2's standing plan points the other way: with it the Starherd won on all 12 valleys tried (seeds 1 to 12). So how
the Starherd are ordered matters more than the numbers suggest. Measure again with a player's orders before tuning
either side.

## Seeing the battle (part 2)

Seb asked for the battles' next part on 25 December 2026. `battle.html` is a battle to watch, linked from the start
card. It began as a battle to watch; orders came next ("Giving orders", below).

**What's drawn** (`static/keys/battle_scene.js`):

- The valley from the battle's own ground: its hills, the river and its ford, the woods and the beacon's ring.
- Every soldier, in ranks across the unit's frontage: militia and the heavy weapons team as figures, the bulls larger,
  the rover as a vehicle; the Hush's walkers and lancers as splinters of pale glass, and the tower as one tall crystal.
  Figures are drawn larger than life, as on a commander's table, so a unit reads from high up.
- A banner over each unit in its side's colour (sea-teal for the Starherd, violet for the Hush). Steady, it flies at
  full height; wavering, it dips and turns sand; routed, it's down and red-violet, and the ranks are loose. So a
  unit's state shows by height and shape as well as colour, and the card says it in words.
- A line of light from each unit that's shooting to its target.
- A whole battle is about fifteen draw calls. With reduced motion nothing bobs, sways or flickers.
- The rules move units ten times a second. Each is drawn between its last two places, so a march glides at any frame
  rate, a tenth of a second behind the rules.

**The commander's camera** (`static/keys/battle_view.js`, pure and tested in Node). It looks at a point on the field
from a distance, round a bearing. Close in it looks along the line; far out it looks down as on a map. It never leaves
the field or goes under the ground. It opens on the Starherd's whole line where the screen is wide enough to show it.

| To | Touch | Keyboard and mouse |
|---|---|---|
| Move across the field | Drag | Drag, the arrow keys, or W A S D |
| Come closer or go further | Pinch, or the + and − buttons | The wheel, or + and − |
| Turn the view | The ⟲ and ⟳ buttons | Q and E |
| Look at a unit | Tap it | Click it |
| Pause | The Pause button | P or Space |

A unit looked at has a card: what it is, how many are left, its morale in a word (steady, wavering, routed and
running), and what it's doing. Speed is 1, 2 or 4 times. At the end a card says who holds the valley and offers another
battle. `?seed=7` opens on that battle, the same each time; another battle after it is a new one.

**The standing plan.** Each Starherd unit goes for the nearest enemy still on the field. The bulls close, then charge
from 90 away. A routed unit rallies as soon as it may. It's a stand-in so a battle can be watched, not a commander.

**Tests.** `test_battle_view.cjs` (ranks, the camera, finding a unit, the plan) and `test_battle_browser.cjs` (the page
on a phone-sized and a desktop-sized screen).

## Giving orders (part 3, first half)

Seb asked for part 3 on 25 December 2026. The battle page is now a battle to command: the Starherd wait on the
player's orders.

**Choosing and ordering.** Choose one of your units; then a point on the field is its order:

- open ground: march there (a point on another of your own units chooses that one instead);
- an enemy still on the field: go for it. A unit that only fights hand to hand (the bulls) charges; one that shoots
  attacks.

The chosen unit has a ring round it, a line to where it's bound, and a card with **Hold**, **Fall back** and, once it
has broken, **Rally**. Every order is said back in words ("Freed bulls: charge the Shard-walkers."), and one the rules
refuse says why: a unit hand to hand can only hold or fall back; a routed one takes only a rally, and not while the
enemy is close; the tower can't move.

| To | Touch and mouse | Keyboard | Controller |
|---|---|---|---|
| Choose a unit | Tap it | 1 to 5, or [ and ] for the one before and the next | L1 and R1 |
| Order it to a point | Tap the ground or an enemy | Enter: the mark at the middle of the view is the point | × |
| Hold | The card's button | H | □ |
| Fall back | The card's button | R | ○ |
| Rally | The card's button | Y | △ |
| Let it go | Close | Escape | |
| Move the view | Drag | Arrows or W A S D | Left stick |
| Turn it, closer and further | The buttons, a pinch | Q and E, + and − | Right stick |
| Pause | The button | P or Space | Options |

**The mark.** With the keyboard or a controller there's no finger on the field, so a small ring marks the middle of
the view: move the view to put the mark where the order should go. Choosing a unit by its number brings the view to it.
A tap puts the mark away.

**Auto.** The Auto button hands the Starherd to their standing plan, to watch a battle fight itself, and takes them
back. Each unit keeps the order it has till it's given another, or its target leaves the field and it holds. An order from the player turns Auto off, and says so, as
the plan would otherwise put its own order in place of it. `?auto` starts with it on.

**Numbers.** A unit keeps its number for the whole battle. When one is lost, the others aren't renumbered.

**On a phone.** Held sideways (from 601 pixels wide), the unit's card is on the right, and what's happening and the view's buttons on the left.
The smallest phones held upright haven't room for the line that says what's happening while the card is open, so why an
order was refused is written on the card for six seconds.

## A world won or lost (part 3, second half)

Seb asked for the second half on 25 December 2026: a battle reached from a world in the game, and winning or losing it.

**Where a battle is offered.** Once the Hush's shoal over the quietened system is dealt with (first contact made, or
the shoal broken), they're found to have landed, and that world's board offers **Battle for the valley**. A world the
Hush hold from a battle lost before offers it too, in any run, till it's won back. A world the Starherd hold never does.

**How it's fought.** Taking the mission opens the battle over the whole game, in a frame of its own (`battle.html`),
with the world's name at the top and "Turn back for now" beside it. The run waits behind it: its clock doesn't move and
its controls are out of reach. The battle is the same one for the same run and world, and turned back
from it's still the same one. After a loss the next is a new one. Nothing of the game is drawn behind it.

**How it ends.**

| | What happens |
|---|---|
| Won | The Starherd hold the valley: 800 points, the mission is done, and the world's card says "The Starherd hold its valley." |
| Lost | The Hush hold it: nothing is scored, the card says "The Hush hold its valley.", and the battle is offered again. |
| Turned back | Nothing changes, and the same battle waits, from its start. |

The result is counted and kept as the battle ends, not when the pilot goes back, so turning back or reloading then
neither loses a win nor dodges a loss. From then on the button at the top says "Back to the Taurus" too.

**What's kept.** Which worlds are held or lost, by each world's id, on this device only (`seb-keys-worlds`). The next
run reads it. Only the world fought over is changed in what's kept, so two tabs don't undo each other. Nothing is sent anywhere.

**How the two pages talk.** The battle's frame tells the game who won, as it ends, and then when the pilot goes back, and the game listens only to its own
frame, from its own origin. What a win is worth is the rules' to say (`fight.js`, `battleDone`), not the frame's.

**Tests.** `test_keys_battle_mission.cjs` (the offer, the wait, held and lost, the next run) and a browser test in
`test_play_browser.cjs` that turns back, loses and then wins Brindle's valley.

**What came next** (step 10): the campaign, in `docs/WILDWAKE.md`: the worlds on the galaxy map, what holding one
gives, and the Hush coming down on a world of their own accord.
