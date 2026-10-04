# 0.71.0 — Slivers and Emblems

Five Commander rules clusters serve rows that did nothing before. Three
older defects surfaced while building them, each fixed with its cluster:
- a one-shot whose sentence read like a static grant ("Non-Angel creatures
  you control gain indestructible until your next turn") was filed as a
  static on a sorcery and did nothing;
- the coverage report credited a granted mana ability the mana reader could
  not produce ("one mana of any of this creature's colors"), now produced;
- a counter-gated untap during each other player's untap step was read by
  the untap step but never claimed, because every "as long as" sentence is
  left out of the static clauses.

## 334 — Untaps

**Tezzeret the Seeker**'s +1 untaps up to two artifacts and **Teferi,
Temporal Archmage**'s −1 up to four permanents, an engine seat picking its
own tapped permanents; **Teferi, Hero of Dominaria**'s +1 untaps up to two
lands at the next end step and its −3 tucks a permanent third from the top;
**Betor, Kin to All** reads its creatures' total toughness; **Quest for
Renewal** untaps its controller's creatures in other players' untap steps
from four quest counters; **Pip-Boy 3000**'s Check Map announces its two
lands with its mode; and **Siege Smash**'s split second no longer hides its
modes.

## 335 — Slivers

"All Slivers have …" and "Sliver creatures you control have …": **Crystalline
Sliver**'s shroud, **Gemhide Sliver**'s and **Manaweft Sliver**'s mana,
**Sliver Legion**'s count of every other Sliver, **Quick Sliver**'s flash for
any player, **The First Sliver**'s cascade, **Diffusion Sliver**'s ward {2},
and **Thrumming Hivepool**'s affinity; the same readers serve **Katilda,
Dawnhart Prime** and **Marrow-Gnawer**.

## 336 — Emblems

An emblem given to a target opponent (**Ob Nixilis Reignited**) or to each
opponent (**Chandra, Awakened Inferno**); an emblem trigger on any player's
draw or on its controller's creatures' combat damage (**Vraska, Golgari
Queen**); and **Teferi, Temporal Archmage**'s instant-speed loyalty for every
planeswalker its controller controls.

## 337 — Until your next turn

Grants until their controller's next turn on up to one target (**Vivien,
Champion of the Wilds**, **Dihada, Binder of Wills**), sparing a creature
type (**Emeria's Call**), or said with the duration first (**Venat, Heart of
Hydaelyn**'s Hydaelyn, which also draws for a legend), and **Ral, Leyline
Prodigy**'s spell discount until its next turn.

## 338 — Animations until your next turn

**Wrenn and Realmbreaker**'s and **Nissa, Vital Force**'s lands and **Karn,
the Great Creator**'s artifacts stay creatures through the other players'
turns and end as their controller's next turn begins.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 26 tests for untaps;
- 25 for Slivers;
- 14 for emblems;
- 17 for grants until a player's next turn;
- 11 for animations until a player's next turn.

The browser driver `scripts/drive-keywords-334-338.mjs` (scenario
`keywords-334-338`) plays ten flows through the table:
- Tezzeret the Seeker untapping the human's Sol Ring and Mind Stone;
- Siege Smash destroying the AI's Sol Ring;
- Muscle Sliver cast during the AI's turn beside its Quick Sliver;
- Lightning Bolt refused a shrouded Sliver and killing a Bear instead;
- Chandra, Awakened Inferno's emblems for each of three opponents;
- Ob Nixilis Reignited's emblem for the AI, only opponents offered;
- Vivien's reach and vigilance on the human's Bears until their next turn;
- Emeria's Call's two Angels and the human's indestructible Bears;
- Wrenn and Realmbreaker's Forest as a 3/3 Elemental;
- Karn, the Great Creator's Mind Stone as a 2/2 artifact creature.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,639 tests plus one expected failure across 895 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.70.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,779 → 2,780 of 3,000 | 5,485 → 5,491 of 5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 300/310, unchanged | 553/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,256 to 4,267
executable buckets and from 8,589 to 8,616 served rows.

## Remaining scope

Not yet served, among others:
- an optional sacrifice gate on a player's own ability (Vraska, Golgari
  Queen's +2, Witherbloom Charm) and Neyith of the Dire Hunt's targeted pay
  gate;
- the charms' graveyard and player modes (Naya Charm, Thraben Charm,
  Archenemy's Charm, Bow of Nylea);
- Tezzeret, Betrayer of Flesh's tapped-artifact emblem, Wrenn and
  Realmbreaker's graveyard emblem and Song of Freyalise's mana until its
  controller's next turn;
- Spiteful Sliver's granted damage trigger and Teferi, Who Slows the
  Sunset's two emblem statics.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 339–343.
