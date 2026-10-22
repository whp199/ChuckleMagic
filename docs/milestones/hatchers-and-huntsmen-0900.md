# 0.90.0 — Hatchers and Huntsmen

Ten Commander rules clusters serve rows that did nothing before.

## 489 — Pain for all

**Pain for All**'s entry has the creature it enchants deal damage equal to
its power to any other target.

## 490 — An Egg for a Dinosaur

**Palani's Hatcher** sacrifices an Egg at the beginning of combat, then
makes a 3/3 Dinosaur.

## 491 — Toughness drawn, power discarded

**Felothar the Steadfast** draws cards equal to the sacrificed creature's
toughness, then discards cards equal to its power.

## 492 — Unspent green mana

**Omnath, Locus of Mana** gets +1/+1 for each unspent green mana in its
controller's pool.

## 493 — One pump or the other

**Pemmin's Aura** gives the enchanted creature +1/−1 or −1/+1, chosen as
the ability resolves.

## 494 — Colours among the legends

**Sisay, Weatherlight Captain** grows with the colours among its
controller's other legendary permanents, and finds a legendary permanent
card with mana value less than its power.

## 495 — A Dinosaur dealt damage

**Marauding Raptor** deals 2 damage to each other creature its controller
gets, and gets +2/+0 when a Dinosaur is dealt that damage.

## 496 — Named artifact tokens

**Roxanne, Starfall Savant** makes a tapped Meteorite that deals 2 damage
as it enters and taps for mana; **Weapons Manufacturing** makes Munitions
that deal 2 damage as they leave.

## 497 — A loyalty counter for each Garruk

**Garruk, Cursed Huntsman**'s Wolves put a loyalty counter on each Garruk
their controller controls when they die.

## 498 — A quote inside a quote

**Nesting Dragon** makes a Dragon Egg with defender that, when it dies,
makes a 2/2 flying Dragon with firebreathing.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,522 tests plus one expected failure across 1,055
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.89.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,853/3,000, unchanged | 5,637 → 5,639 of 5,895 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Every bucket this batch made executable ranks past the top 3,000, where two
more rows are served; the top 5,000 goes from 4,545 to 4,551 executable
buckets and from 9,204 to 9,216 served rows.

## Remaining scope

Not yet served, among others:
- Soul's Fire's damage equal to a creature's power to any target, and
  Naya Charm's return from any graveyard and tap of a target player's
  creatures;
- forage as a cost (Camellia, the Seedmiser; Thornvault Forager);
- Norn's Annex's attack tax paid with {W/P};
- Baldin, Century Herdmaster's pump of up to one hundred target creatures.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 499–508.
