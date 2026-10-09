# 0.88.0 — Sculptors and Survivors

Ten Commander rules clusters serve rows that did nothing before. An older
gap closed with them:
- myriad's reminder text, "(Whenever this creature attacks, …)", put an
  attack trigger of its own on the stack beside the myriad trigger, for
  every myriad card; myriad's trigger is now the only one.

## 469 — The Mind Sculptor

**Jace, the Mind Sculptor**'s +2 looks at the top card of a player's
library and may put it on the bottom, unnamed in the log; its −12 exiles a
player's library and shuffles their hand into it.

## 470 — Two to the X

**Mathemagics** draws 2ˣ cards.

## 471 — Stronger against the land-rich

**Elturel Survivors** gets +X/+0 while it attacks, X the lands the
defending player controls.

## 472 — Exiled instead, and a token for it

**Kalitas, Traitor of Ghet** and **Nemata, Primeval Warden** exile an
opponent's creature that would die and leave a token in its place.

## 473 — Compleated

**Vraska, Betrayal's Sting** and **Nissa, Ascended Animist** enter with two
fewer loyalty counters for each Phyrexian mana paid with life; Nissa makes
an X/X Horror for her loyalty, and her −7 pumps for each Forest.

## 474 — A creature made a Treasure

**Vraska, Betrayal's Sting**'s −2 turns a creature into a Treasure that
loses its other card types and abilities.

## 475 — Sacrifice, then draw

**Thalia and The Gitrog Monster**'s controller sacrifices a creature or
land as it attacks, then draws a card.

## 476 — There and back again

**There and Back Again**'s first chapter keeps a creature from blocking for
as long as its controller controls the Saga; its third creates Smaug, a
named Dragon token.

## 477 — A new hand every draw step

**Teferi's Puzzle Box** puts each player's hand on the bottom of their
library on their draw step, and they draw as many cards.

## 478 — A token that enters blocking

**Brimaz, King of Oreskos** makes a Cat Soldier token that enters blocking
the creature Brimaz blocks.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's. The browser driver `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) plays ten flows through the table, one for each
cluster. Every cluster's fresh four-seat Practice game finished with zero
stalls or validator refusals.

The full suite passes 17,403 tests plus one expected failure across 1,035
files. Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.87.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 995/1,000, unchanged | 1,822/1,822, unchanged |
| Top 3,000 | 2,852 → 2,853 of 3,000 | 5,628 → 5,633 of 5,896 |
| Presets | 547/553, unchanged | 988/993, unchanged |
| Supplied corpus | 304/310, unchanged | 560/583, unchanged |

Half of the buckets this batch made executable rank inside the top 3,000; the
top 5,000 goes from 4,539 to 4,541 executable buckets and from 9,174 to 9,189
served rows.

## Remaining scope

Not yet served, among others:
- Gimli's Reckless Might's attacking creature that fights up to one
  creature: a triggered two-target fight has no announcement yet;
- Naya Charm's return of a card from any graveyard and its tap of every
  creature a target player controls;
- Soul's Fire's damage equal to a creature's power to any target;
- Baldin, Century Herdmaster's pump of up to one hundred target creatures.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with ten clusters per release, starting with 479–488.
