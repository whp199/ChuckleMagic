# 0.91.0 — Bridges and Baneslayers

Ten Commander rules clusters serve rows that did nothing before.

## 499 — Back into the library from the graveyard

**Kogla and Yidaro**, discarded to destroy an artifact or enchantment,
shuffles itself back into its owner's library from the graveyard, then its
controller draws a card.

## 500 — Cheaper and uncounterable at five

**Thryx, the Sudden Storm** makes its controller's spells of mana value 5
or greater cost {1} less and keeps them from being countered;
**Privileged Position**'s hybrid reminder is read as the fact it is.

## 501 — Seven Thrulls

**Endrek Sahr, Master Breeder** is sacrificed once its controller controls
seven or more Thrulls.

## 502 — The hand that holds the bridge

**Ensnaring Bridge** keeps every creature with power greater than the
cards in its controller's hand from attacking.

## 503 — Protection from Demons and from Dragons

**Baneslayer Angel**'s keyword line, protection from Demons and from
Dragons, is read whole.

## 504 — Under the chosen creature's power

**Mandate of Abaddon** destroys every creature with power less than that
of the creature its caster chose.

## 505 — Not that name again

**Reflector Mage** returns an opponent's creature to its owner's hand, and
its owner can't cast spells with that name until the Mage's controller's
next turn.

## 506 — Everything but the sea

**Slinn Voda, the Rising Deep**, kicked, returns every creature to its
owner's hand except Merfolk, Krakens, Leviathans, Octopuses and Serpents.

## 507 — Becomes a Dragon

**Nogi, Draco-Zealot** becomes a 5/5 flying Dragon until end of turn when
it attacks beside three or more Dragons.

## 508 — Back into the library, and blue mana

**The Bath Song**'s third chapter shuffles any number of cards from its
controller's graveyard into their library, then adds {U}{U}.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,578 tests plus one expected failure across 1,065
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.90.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,853/3,000, unchanged | 5,639 → 5,640 of 5,895 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Every bucket this batch made executable ranks past the top 3,000, where one
more row is served; the top 5,000 goes from 4,551 to 4,557 executable buckets
and from 9,216 to 9,226 served rows.

## Remaining scope

Not yet served, among others:
- Soul's Fire's damage equal to a creature's power to any target, and
  Naya Charm's return from any graveyard and tap of a target player's
  creatures;
- forage as a cost (Camellia, the Seedmiser; Thornvault Forager);
- Norn's Annex's attack tax paid with {W/P};
- Baldin, Century Herdmaster's pump of up to one hundred target creatures.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 509–518.
