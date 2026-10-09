# 0.87.0 — Beacons and Brainstones

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- Brainstorm's log named the cards put back on top of a library, an engine
  seat's and the human's; every seat reads the log, and those lines now
  count the cards without naming them;
- Rammas Echor's reminder text, "(Whenever a creature you control attacks
  alone, …)", put an attack trigger of its own on the stack; reminder text
  is no longer read as an attack trigger.

## 459 — Flash for every spell, and for creature cards

**Tidal Barracuda** lets any player cast spells as though they had flash,
and **Teferi, Mage of Zhalfir** gives its controller's creature cards flash.

## 460 — One more counter, by type

**Mauhúr, Uruk-hai Captain** puts one more +1/+1 counter on an Army, Goblin
or Orc its controller controls.

## 461 — A Liliana's triumph

**Liliana's Triumph** makes each opponent sacrifice a creature, then
discard a card while its caster controls a Liliana planeswalker.

## 462 — Triggers for the rest of the turn

**Vizkopa Guildmage** drains each opponent for the life its controller
gains this turn, and **Rite of Harmony** draws a card for each creature or
enchantment that enters under its caster's control this turn.

## 463 — A keyword of your choice

**Orcish Medicine** gives its target lifelink or indestructible, then
amasses Orcs 1; **Angelic Skirmisher** gives its controller's creatures
first strike, vigilance or lifelink at the beginning of each combat.

## 464 — Cards put back

**Brainstone** and **Aminatou, the Fateshifter**'s +1 draw, then put cards
from their controller's hand back on top of their library.

## 465 — Back from any graveyard

**Beacon of Unrest** puts an artifact or creature card from any graveyard
onto the battlefield under its caster's control, then shuffles itself into
its owner's library.

## 466 — Exalted granted

**Sublime Archangel**'s other creatures and the creatures with defender
that **Rammas Echor, Ancient Shield** grants it to each pump a lone
attacker.

## 467 — Treefolk and Forests

**Sapling Nursery** makes its controller's Treefolk and Forests
indestructible until end of turn.

## 468 — Lore for each Saga

**Satsuki, the Living Lore** puts a lore counter on each Saga its
controller controls, and each triggers that Saga's chapter.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,337 tests plus one expected failure across 1,025
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.86.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,852/3,000, unchanged | 5,628/5,896, unchanged |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

This batch ranks past the top 3,000; the top 5,000 goes from 4,532 to 4,539
executable buckets and from 9,159 to 9,174 served rows.

## Remaining scope

Not yet served, among others:
- Teferi, Mage of Zhalfir's flash for a creature card someone else owns that
  its controller may cast;
- Enter the Avatar State's grant of the Avatar type with its four keywords;
- Summon: Good King Mog XII's token copies for each noncreature spell this
  turn, and Dalkovan Encampment's attacking tokens for the turn;
- Inspirit, Flagship Vessel's choice of a +1/+1 counter or two charge
  counters;
- Aminatou, the Fateshifter's −6, which passes each player's nonland
  permanents to the next player in a chosen direction.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 469–478.
