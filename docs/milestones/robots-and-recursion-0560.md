# 0.56.0 — Robots and Recursion

Five Commander rules clusters serve two keywords, the Transformers' three
rules words, and a run of permissions from the top-3,000 dead-row survey:
casting from the graveyard, spending mana as any color, casting from the
top of the library, two attachments and Yawgmoth's Will. Several close gaps
where a printed rule did nothing:
- an assist or cipher line made the compiler refuse the rest of the card;
- Muldrotha, Lurrus, Rivaz, Exploration Broodship and Chainer gave no
  permission to cast anything from the graveyard;
- Chromatic Orrery's and Mycosynth Lattice's "spend mana as though it were
  mana of any color" never reached the mana solver;
- an instant's "Whenever … this turn" sentence (Ondu Rising) was counted
  in the coverage report as a trigger printed on the card.

## 259 — Assist and cipher

**Assist** is read as a way to pay that no one is asked about: every other
player is an opponent, and no engine seat helps one. "Your team" is you.
**Cipher** exiles the resolving card encoded on a creature its controller
controls. The human picks the creature or declines; an engine seat picks
its likeliest attacker. That creature's combat damage to a player lets its
controller cast a free copy through the resolution-cast window.

12 of 16 assist (4 before) and 11 of 15 cipher (3) cards execute.

## 260 — More Than Meets the Eye, living metal and convert

The Transformers' **More Than Meets the Eye** casts the converted back face
from the hand. The cast dialog, model seats and the practice AI all offer
it. **Living metal** makes the Vehicle a creature on its controller's turn
only. **Convert** is transform. Megatron, Tyrant's "Your opponents can't
cast spells during combat" is a cast lock.

5 of 13 cards execute (3 before), with 42 of 63 rows served.

## 261 — Graveyard cast permissions

Muldrotha's, Lurrus's, Rivaz's and Exploration Broodship's permissions,
and Chainer's for the turn, are graveyard cast options for the card's own
cost. Each is counted per source per turn, on its controller's turn:
- Muldrotha's is counted per permanent type, and its land is one land a
  turn from the graveyard;
- Exploration Broodship's land sacrifice is an additional cost.

## 262 — Any-color mana and casting from the top

The mana solver reads Chromatic Orrery's (the payer's) and Mycosynth
Lattice's (any board's) "spend mana as though it were mana of any color".
Crystal Skull's historic lands and spells, and Augur of Autumn's
coven-gated creature spells, may come from the top of the library.

## 263 — Attachments and Yawgmoth's Will

"Attach target Aura or Equipment you control to target creature you
control" (Codsworth, Brass Squire) takes its two targets in order and checks
them again as it resolves. Silver Shroud Costume's entry attach gives its
creature shroud. **Yawgmoth's Will** grants the turn's permission for lands
and every spell from the graveyard. It also exiles every card that would go
to its caster's graveyard this turn, the Will included.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 12 tests for assist and cipher;
- 7 for More Than Meets the Eye, living metal and convert;
- 7 for the graveyard cast permissions;
- 9 for any-color mana and casting from the top;
- 9 for the attachments and Yawgmoth's Will.

The browser driver `scripts/drive-keywords-259-263.mjs` (scenario
`keywords-259-263`) covers all five clusters through the table:
- Last Thoughts encoded on a Grizzly Bears from the Cipher choice;
- Starscream cast converted from the cast dialog;
- Grizzly Bears returned from the graveyard through Lurrus, with the
  Llanowar Elves left for the next turn;
- Lightning Bolt paid with Chromatic Orrery's colorless mana;
- Lightning Bolt recast from the graveyard under Yawgmoth's Will, then
  exiled.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,282 tests plus one expected failure across 820 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.55.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 989/1,000, unchanged | 1,811/1,822, unchanged |
| Top 3,000 | 2,678 → 2,683 of 3,000 | 5,267 → 5,281 of 5,907 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 548/584, unchanged |

In the top 3,000, Muldrotha, Lurrus, Rivaz, Exploration Broodship, Chainer,
Codsworth, Brass Squire, Silver Shroud Costume and Yawgmoth's Will now
execute or serve more rows. So do Augur of Autumn, Chromatic Orrery,
Crystal Skull and Mycosynth Lattice's mana line.

## Remaining scope

Not yet served, among others:
- most Transformers' own triggers, and Mycosynth Lattice's type and color
  lines;
- Huddle Up's two target players, Hidden Strings' two tap-or-untap targets
  and Undercity Plague's sequence;
- Halvar's beginning-of-combat move, The Aetherspark, Zul Ashur's targeted
  permission, Wrenn and Realmbreaker's emblem, and Case of the Locked
  Hothouse's "Solved" permission.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 264–268.
