# 0.74.0 — Digs and Dominions

Five Commander rules clusters serve rows that did nothing before. Two older
gaps surfaced while building them, each closed with its cluster:
- "that player" on "each player's" upkeep was always read as an opponent,
  so Braids, Cabal Minion asked an opponent to sacrifice on its
  controller's own upkeep;
- a creature put onto the battlefield until the end step was logged as
  sacrificed there even when it went back to its owner's hand.

## 349 — Digs

"Look at the top N cards" picks: **Karumonix, the Rat King** takes any
number of Rats, **Lupinflower Village** a Bat, Bird, Mouse or Rabbit, and
**Genesis Ultimatum** puts its permanents onto the battlefield and the rest
into the hand. **Winota, Joiner of Forces** puts a Human onto the
battlefield tapped and attacking, indestructible. **Horn of the Mark** digs
when two or more creatures attack a player, **Trail of Crumbs** when a Food
is sacrificed and {1} paid, and **Famished Worldsire** takes lands by its
power. A typal lord's "have toxic 1" adds to the poison its creatures deal.

## 350 — Last breaths

Death triggers read the creature as it last existed: **Lifeblood Hydra**'s
power in life and cards, **Death's Presence**'s and **Rakdos Joins Up**'s
power as counters and damage, **Essence Channeler** and **Reluctant Role
Model** passing counters on, **Felisa, Fang of Silverquill**'s Inklings.
**God-Eternal Oketra** and **Bontu** go third from the top from the
graveyard or exile, and **Ilharg, the Raze-Boar** puts a creature from the
hand onto the battlefield attacking, back to hand at the end step.

## 351 — Each player

On "each player's" steps, "that player" is whoever's step it is:
**Seizan, Perverter of Truth**'s drain and draws, **Fevered Visions**' draw
and burn, **Braids, Cabal Minion**'s edict. Every player gets **Ichor
Rats**' poison counter, **Burning Inquiry**'s draws and random discards and
**Heartless Hidetsugu**'s halved life, and **Meathook Massacre II** takes X
creatures from each player.

## 352 — Spell watchers

Cast triggers reach the player who cast the spell: **Memory Erosion**'s
mill, **Rug of Smothering**'s drain per spell that turn, **Heartwood
Storyteller**'s card offered to each opponent. The cast spell's mana value
sizes **Dusty Parlor**'s counters and **Deekah, Fractal Theorist**'s
Fractal. **Lord of the Nazgûl** makes every Wraith 9/9 at nine, **Ichormoon
Gauntlet** adds a counter of a kind already there, **Lurking Predators**
puts a revealed creature onto the battlefield, and **Cori-Steel Cutter**
attaches to its Monk.

## 353 — The command zone

A commander's eminence works from the command zone as well as the
battlefield: **Edgar Markov**'s Vampires, **Arahbo, Roar of the World**'s
+3/+3 for another Cat, **Inalla, Archmage Ritualist**'s hasty copies.
**Oloro, Ageless Ascetic** gains 2 life at its controller's upkeep while it
is in the command zone. **Hellkite Courser** puts a commander onto the
battlefield from there, hasty, until the next end step.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 23 tests for digs;
- 20 for last breaths;
- 20 for each player;
- 26 for spell watchers;
- 21 for the command zone.

The browser driver `scripts/drive-keywords-349-353.mjs` (scenario
`keywords-349-353`) plays ten flows through the table:
- Karumonix, the Rat King's two Rat Colonies into the hand;
- Winota, Joiner of Forces' Elite Vanguard attacking the AI, indestructible;
- Death's Presence's two counters for the human's Grizzly Bears;
- Ilharg, the Raze-Boar putting Hill Giant onto the battlefield attacking;
- the AI's Seizan, Perverter of Truth draining the human at their upkeep;
- the AI's Braids, Cabal Minion taking the human's Sol Ring;
- Ichormoon Gauntlet's second shield counter on the human's Hill Giant;
- Cori-Steel Cutter attached to the Monk the human's second spell makes;
- Edgar Markov's Vampire from the human's command zone;
- Hellkite Courser bringing Edgar Markov out with haste.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,929 tests plus one expected failure across 910 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.73.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,792 → 2,795 of 3,000 | 5,510 → 5,515 of 5,903 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 301/310, unchanged | 554/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,301 to 4,325
executable buckets and from 8,674 to 8,712 served rows.

## Remaining scope

Not yet served, among others:
- Derevi, Empyrial Tactician's activation from the command zone and Geode
  Golem's free commander cast;
- The Lord of Pain's "another target player" and Secret Arcade's
  enchantment type for permanents and permanent spells;
- Armored Skyhunter's Aura or Equipment with its attach, and Ao, the Dawn
  Sky's total mana value pick.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 354–358.
