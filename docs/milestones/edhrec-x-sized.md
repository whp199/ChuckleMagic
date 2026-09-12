# EDHREC gaps through the board-sized and cost-sized X

The nineteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the effects whose size
the board or the paid cost defines and the one X resolver had no
descriptor for. Five cards, five rows, two of them in the top 450.

- **Inspiring Call** — "Draw a card for each creature you control with a
  +1/+1 counter on it. Those creatures gain indestructible until end of
  turn." A new count descriptor (`creaturesWithCounter`) on the sized draw,
  and "those creatures" folded at the parseEffectAtoms tail onto the set
  the draw counted (an unpartnered "those" refuses), granted until end of
  turn through the ordinary temporary grant. Zero countered creatures is
  the deliberate nothing the X emitters log.
- **Greater Good** and **Altar of Dementia** — "Sacrifice a creature: Draw
  cards equal to the sacrificed creature's power, then discard three
  cards." / "… Target player mills cards equal to the sacrificed creature's
  power." The paid record an activation carries on its stack item now
  keeps the sacrificed creature's power and toughness as they were at
  payment (the moment the answer exists — by resolution the creature is in
  the graveyard), and the descriptor `costPaid.sacrificedPower` reads it; an
  older record without it refuses rather than reading zero. The sized draw
  and the sized player-mill are closed captures, so the sentence's tail
  ("then discard three cards") parses as the suffix; the player-mill rung
  hands the paid record along as the compiled-ability rung already did.
- **Walking Ballista** — "This creature enters with X +1/+1 counters on
  it." The cast's X is stamped on the arriving card as `entryX` (0 for an
  entry that was not a cast), and the state-aware entry seeder reads the
  plain form off it: cast at X=2 it enters with two counters; a blinked
  Ballista comes back empty, as CR 107.3 says.
- **The Meathook Massacre** — "When The Meathook Massacre enters, each
  creature gets -X/-X until end of turn." A mass pump with an X half and an
  "each creature" audience — every seat's field — sized by the source's OWN
  X (`ownX`: a permanent's entry X on its trigger, a spell's chosen X
  otherwise), resolved at emission and signed per half.
- **Underneath.** The coverage probe hands a fixed sacrifice cost the paid
  record the game records (power included) and an entering card an entry X,
  so both rows can be measured where the game would supply them; a
  descriptor that reads only the paid record scores dead on a probe
  without one, which is the narrow direction.

The implementation follows [CR 107.3, 601.2h and 608.2h](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **9 new behavioral tests** (`edhrec-x-sized.test.js`) cover the three
  descriptors and the resolver reading each from the board, the paid record
  (null without a power) or the source's own X; Inspiring Call drawing two
  for two countered creatures and granting exactly those indestructible,
  nothing with none, and "those creatures" refusing unpartnered; the paid
  record carrying the Hill Giant's power through the real cost payment,
  Greater Good's draw-then-discard and Altar's mill sized by it and refused
  without it, and the player-mill rung milling the chosen opponent three;
  Walking Ballista seeded with two counters on a cast entry and none on a
  non-cast one; Meathook's trigger shrinking every seat's creatures by its
  entry X, nothing at zero, and its cast entry stamping the X.
- **Five real-browser cases** (`scripts/drive-x-sized.mjs`,
  `scenarios/x-sized.json`): the human's Inspiring Call drawing one for its
  one countered Bears, which becomes indestructible while the plain
  Sorcerer does not; Greater Good sacrificing the Bears through the cost
  picker, drawing two and the discard picker shedding three; Altar of
  Dementia sacrificing the Bears and milling the chosen opponent two through
  the player target picker; Walking Ballista cast at X=2 through the payment
  modal entering with two counters; and The Meathook Massacre cast at X=2
  shrinking every creature so both seats' small creatures die.
- The full suite passes **9,225 tests plus one expected failure across 485
  files**. Lint and the production
  build pass with their standing warnings; `precon-support --check` reports
  zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **147 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **837/1000 executable card buckets** (from 834)
  and **1491/1773 served effect rows** (from 1486), 237 cards with unserved
  rows (from 242): Inspiring Call, Greater Good and Altar of Dementia became
  executable, and Walking Ballista's and The Meathook Massacre's rows are
  served. The seven presets and the merged corpus (285/310 · 502/574) are
  unchanged; no card or row regressed.

Known limitations, recorded rather than claimed:

- Last March of the Ents' sized draw reads, but its "then put any number of
  creature cards from your hand onto the battlefield" does not, so the
  spell stays refused whole.
- Selvala's "Add X mana … where X is the greatest power" is a mana ability
  and does not go through the X resolver; Thassa's Oracle's devotion-sized
  look and its win condition stay refused.
- A sacrifice paid through a path that records no paid record (an older
  saved stack item) refuses the sized effect rather than reading zero.
