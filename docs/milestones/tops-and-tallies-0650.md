# 0.65.0 — Tops and Tallies

Five Commander rules clusters serve rows that did nothing before. Two were
misjudged rather than missing:
- the coverage report did not claim The Reality Chip, which the engine
  already served;
- Vivi Ornitier's "{0}:" mana ability had no owner at all: the auto-payer
  reads only {T} lines, and the manual list skipped a mana ability whose
  only cost was mana.

## 304 — Casting from the top of the library

Permissions typed by creature type (**Conspicuous Snoop**, **Korlessa,
Scale Singer**, **Emperor Mihail II**, **Hakoda, Selfless Commander**,
**Sigarda, Font of Blessings**' Angels and Humans), by card type
(**Mm'menon, the Right Hand**'s artifacts), by power (**Thundermane
Dragon**, whose creatures gain haste) and by mana value (**Glarb,
Calamity's Augur**, lands too). **Assemble the Players** allows one
creature a turn; **Fortune Teller's Talent** at level 2 plays cards from
the top once its controller cast a spell this turn; **The Reality Chip**
works while attached.

## 305 — Equipment bonuses

Pumps counted by the Equipment's own counters by name (**Excalibur II**,
**Chainsaw**'s +X/+0), every counter on the creature (**Luxior, Giada's
Gift**), the controller's Forests (**Staff of Titania**), artifacts with a
type grant (**Machinist's Arsenal**), creatures sharing a type
(**Stoneforge Masterwork**) and base power or toughness 1 (**Sword of the
Squeak**). **Bilbo's Ring** works on its controller's turn, **Prowler's
Helm** admits only Walls as blockers, and **Merry, Esquire of Rohan** has
first strike while equipped.

## 306 — Upkeep payoffs

Each opponent's tokens (**Akroan Horse**), a -1/-1 counter on each
nonblack creature (**Midnight Banshee**), tokens counted by the
controller's or the opponents' player counters (**Aang, Airbending
Master**, **Phyrexian Swarmlord**), Clues for each opponent with more
cards in hand (**Wojek Investigator**), a land returned tapped
(**Undergrowth Recon**), counters sized by each creature's toughness
(**Canopy Gargantuan**) and a token sacrificed for an acorn counter
(**Chitterspitter**).

## 307 — Divided damage and phasing

A division names its range: one, two or three targets (**Inferno Titan**),
or only the opponents' creatures and planeswalkers (**Dragonlord
Atarka**). **Fireball** divides X evenly, rounded down, with {1} more for
each target beyond the first. **Robe of Stars** phases out the creature it
is attached to.

## 308 — Counted mana

Mana counted by the life the opponents lost this turn (**Neheb, the
Eternal**), restricted to artifact spells and kept through the turn
(**Karn, Legacy Reforged**), kept by a spell that suspends itself again
(**Rousing Refrain**), for colorless spells at seven lands (**Shrine of
the Forsaken Gods**), of a chosen colour per charge counter (**Astral
Cornucopia**), and X in any combination (**Vivi Ornitier**, **Axebane
Guardian**). **Mirrex**'s colours the turn it entered and **Glistening
Sphere**'s three at three poison are read off the game. The engine seats
tap a free mana ability like Vivi's when it pays for a spell their lands
cannot.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 10 tests for casting from the top of the library;
- 9 for Equipment bonuses;
- 9 for upkeep payoffs;
- 10 for divided damage and phasing;
- 26 for counted mana.

The browser driver `scripts/drive-keywords-304-308.mjs` (scenario
`keywords-304-308`) plays eleven flows through the table:
- Conspicuous Snoop's Goblin Guide cast from the top of the library;
- Thundermane Dragon's hasty Shivan Dragon from the top;
- Fortune Teller's Talent's Forest from the top after Lightning Bolt;
- Chainsaw's two rev counters on the Grizzly Bears;
- Excalibur II's two charge counters;
- Akroan Horse's Soldier for each opponent at the human's upkeep;
- Chitterspitter's token sacrificed for an acorn counter;
- Inferno Titan's 3 damage divided 2 and 1;
- Dragonlord Atarka's 5 damage among the opponents' creatures only;
- Vivi Ornitier's {U}{U}{R} at power 3;
- Karn, Legacy Reforged's upkeep mana casting Mind Stone in the main
  phase.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,983 tests plus one expected failure across 865 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.64.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,745 → 2,747 of 3,000 | 5,409 → 5,418 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 551/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,134 to 4,146
executable buckets and from 8,344 to 8,388 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- mana a trigger or spell adds in a chosen colour (Coalition Relic, Carpet
  of Flowers, Manamorphose);
- divisions on a spell (Shatterskull Smashing, Fire Covenant) and
  Drakuseth's 4 and 3;
- phasing for a count or a kicked spell (March of Swirling Mist,
  Galadriel's Dismissal) and Oubliette's phasing until it leaves;
- Case of the Locked Hothouse's solved permission and Kambal, Profiteering
  Mayor's copies of an opponent's tokens.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 309–313.
