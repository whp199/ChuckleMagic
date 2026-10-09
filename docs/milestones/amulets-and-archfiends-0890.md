# 0.89.0 — Amulets and Archfiends

Ten Commander rules clusters serve rows that did nothing before. Older gaps
closed with them:
- an attack-count trigger read counts only up to five, so "whenever you
  attack with eight or more creatures" never triggered; it reads counts up
  to ten;
- a draw trigger read only "your second card each turn"; it reads the
  third, fourth and fifth too.

## 479 — A fight by name

**Gargos, Vicious Watcher** fights up to one creature, called by its own
name, when a creature its controller controls becomes the target of a
spell.

## 480 — Life for the greatest sacrifice

**Shadowgrange Archfiend**'s entry makes each opponent sacrifice their
greatest-power creature, and its controller gains life equal to the
greatest power sacrificed.

## 481 — Madness with more than mana

**Shadowgrange Archfiend** is cast with madness for {2}{B} and 8 life, and
**Emrakul, the World Anew**'s madness cost of six {C} is read.

## 482 — A transform at four charge counters

**Primal Amulet** may transform once its fourth charge counter is on it,
and is asked only then.

## 483 — A transform once the graveyard holds seven

**Search for Azcanta** surveils, then may transform once its controller's
graveyard holds seven cards, counted after the surveil.

## 484 — A party of eight

**Champions from Beyond**'s Full Party gives each of eight or more
attacking creatures +4/+4.

## 485 — The fifth card each turn

**Alandra, Sky Dreamer** pumps itself and its controller's Drakes by the
cards in hand when its controller draws their fifth card each turn.

## 486 — A colour of your choice for every creature

**Akroma's Blessing** and **Brave the Elements** give their caster's
creatures, or the white ones, protection from a colour chosen as they
resolve.

## 487 — Non-Phyrexian

**Phyrexian Censor** limits each player to one non-Phyrexian spell a turn,
and non-Phyrexian creatures enter tapped.

## 488 — A creature type of your choice, on entry

**Selfless Safewright** gives the other permanents of a chosen creature
type hexproof and indestructible until end of turn.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,464 tests plus one expected failure across 1,045
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.88.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,853/3,000, unchanged | 5,633/5,896 → 5,637/5,895 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Every bucket this batch made executable ranks past the top 3,000, where four
more rows are served; the top 5,000 goes from 4,541 to 4,545 executable
buckets and from 9,189 to 9,204 served rows.

## Remaining scope

Not yet served, among others:
- Soul's Fire's damage equal to a creature's power to any target, and
  Naya Charm's return from any graveyard and tap of a target player's
  creatures;
- forage as a cost (Camellia, the Seedmiser; Thornvault Forager);
- Norn's Annex's attack tax paid with {W/P};
- Baldin, Century Herdmaster's pump of up to one hundred target creatures.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 489–498.
