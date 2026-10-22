# 0.92.0 — Charms and Daggers

Ten Commander rules clusters serve rows that did nothing before.

## 509 — Choose one: the fight

**Bushwhack** and **Decisive Denial** let their caster choose the fight
mode: a creature they control fights a creature they don't control, both
aimed as the spell is cast.

## 510 — Lands for lands

**Scapeshift** sacrifices any number of lands and searches for that many
land cards; **Planar Engineering** sacrifices two lands and searches for
four basic lands. Both put the lands onto the battlefield tapped.

## 511 — A creature's power at any target

**Soul's Fire** has a creature its caster controls deal damage equal to its
power to any target, a player included.

## 512 — Two of a kind, unblocked

**Secret Tunnel** makes two of its controller's creatures that share a
creature type unblockable this turn.

## 513 — First strike against Goblins and Orcs

**Sting, the Glinting Dagger** gives the equipped creature first strike
while it blocks, or is blocked by, a Goblin or an Orc.

## 514 — Any graveyard, any player

**Naya Charm** returns a card from any graveyard to its owner's hand, or taps
every creature a target player controls; **Thraben Charm** exiles the
graveyards of any number of target players.

## 515 — An edict, then a Wizard

**Cornered by Black Mages** makes a target opponent sacrifice a creature of
their choice, then makes a 0/1 Wizard that deals 1 damage to each opponent
whenever its controller casts a noncreature spell.

## 516 — One creature, or all of a player's

**Galadriel's Dismissal** phases out a target creature or, kicked, every
creature a target player controls.

## 517 — Burning what it blocks

**Tinder Wall** can be sacrificed to deal 2 damage to the creature it is
blocking.

## 518 — Cheaper when aimed at a creature

**Killian, Ink Duelist** makes its controller's spells that target a
creature cost {2} less.

## Every seat

Each mechanic works for the human and the model seats. The practice AI uses
them too, except that it never activates Tinder Wall or Secret Tunnel, never
casts Naya Charm's tap mode, and holds Decisive Denial for its counter mode.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) plays twelve flows through the table: one for each
cluster, and three for 514. Every cluster's fresh four-seat Practice game
finished with zero stalls or validator refusals.

The full suite passes 17,712 tests plus one expected failure across 1,075
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.91.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,853 → 2,858 of 3,000 | 5,640 → 5,647 of 5,895 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Most of this batch ranks past the top 3,000; the top 5,000 goes from 4,557 to
4,568 executable buckets and from 9,226 to 9,239 served rows.

## Remaining scope

Not yet served, among others:
- Tooth and Nail's entwined modes and Mystic Confluence's repeated modes;
- forage as a cost (Camellia, the Seedmiser; Thornvault Forager);
- Norn's Annex's attack tax paid with {W/P};
- Baldin, Century Herdmaster's pump of up to one hundred target creatures.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 519–528.
