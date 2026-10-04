# 0.72.0 — Gates and Gambits

Five Commander rules clusters serve rows that did nothing before. Three
older defects surfaced while building them, each fixed with its cluster:
- the coverage probe gave a sacrifice gate's payoff no source, so High-Society
  Hunter's and Chitterspitter's counters on "this creature" counted as dead
  although the game served them;
- "Whenever one or more other creatures you control enter" (Celes, Rune
  Knight) triggered on its source's own entry;
- the God-Eternals' "dies or is put into exile from the battlefield" read
  its "or" as a second subject and watched every death on the table.

## 339 — Optional gates

A gate's payoff may search its controller's library: **Formidable Speaker**
discards for a creature card, and **Sanctum of Ugin** trades itself for a
colorless creature card. A gate's cost may be the whole hand (**Sauron, the
Dark Lord**) or a counter on its source (**Ingenious Prodigy**). Sacrifice
gates take another permanent (**Vraska, Golgari Queen**'s +2), another
creature or planeswalker with a commander rider (**Tevesh Szat, Doom of
Fools**' +1), or a modal spell's mode (**Witherbloom Charm**).

## 340 — Amount gates

X life set by a dying creature's power (**Mask of Griselbrand**) or by the
opponents dealt combat damage this turn (**Tymna the Weaver**), any amount of
life (**Necrodominance**), and {X} up to the life gained (**Well of Lost
Dreams**), each then drawing that many cards.

## 341 — Any number, then that many

Discards that draw that many plus one (**Brass's Tunnel-Grinder**, **Celes,
Rune Knight**), sacrifices of other permanents (**God-Eternal Bontu**),
**Neheb, Dreadhorde Champion**'s discards with red mana that lasts the turn,
**Cathartic Pyre**'s up-to-two mode, and **Tolarian Winds**' whole hand.

## 342 — Gates that pick and aim

A creature returned to its owner's hand (**Temur Sabertooth**), a graveyard
card exiled for a payoff aimed as the trigger goes on the stack (**Masked
Vandal**), mana paid and a card discarded at once (**Conspiracy
Theorist**), and counters on any permanent waking **Animation Module**.

## 343 — Target players, each

One effect for each of several target players: **Court of Cunning**'s mill
(ten cards for the monarch), **Priest of Forgotten Gods**' drain and edict,
then its controller's mana and card, **Gleaming Splendor**'s two draws, and
**Riverchurn Monument**'s mill.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 25 tests for optional gates;
- 15 for amount gates;
- 15 for "any number, then that many";
- 15 for gates that pick and aim;
- 11 for target players.

The browser driver `scripts/drive-keywords-339-343.mjs` (scenario
`keywords-339-343`) plays ten flows through the table:
- Formidable Speaker discarding a Lightning Bolt and finding Hill Giant;
- Vraska, Golgari Queen's +2 sacrificing a Mind Stone for 1 life and a card;
- Mask of Griselbrand paying 3 life for three cards;
- Well of Lost Dreams paying {2} for two cards after Revitalize;
- Celes, Rune Knight discarding two lands and drawing three;
- God-Eternal Bontu sacrificing a Mind Stone for a card;
- Temur Sabertooth returning Elvish Visionary and gaining indestructible;
- Masked Vandal exiling Grizzly Bears from the graveyard to exile the AI's
  Sol Ring;
- Court of Cunning milling the AI and AI3 at the human's upkeep;
- Gleaming Splendor drawing a card for the human and the AI.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,721 tests plus one expected failure across 900 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.71.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,780 → 2,785 of 3,000 | 5,491 → 5,500 of 5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 300 → 301 of 310 | 553 → 554 of 584 |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,267 to 4,284
executable buckets and from 8,616 to 8,643 served rows.

## Remaining scope

Not yet served, among others:
- Neyith of the Dire Hunt's "That creature must be blocked this combat if
  able" after its gate, and Hashaton's and Nim Deathmantle's payoffs;
- the spells aimed at several players (Singularity Rupture, Scheming
  Symmetry, Call the Coppercoats) and Shadrix Silverquill's modes for
  different players;
- Sephiroth, One-Winged Angel's sacrifices (its face is not yet reached) and
  Nether Traitor's return from the graveyard.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 344–348.
