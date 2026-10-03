# EDHREC cluster 265 — Tibalt's Trickery and Beseech the Mirror

Two top-1,000 spells that did nothing:
- Tibalt's Trickery: "Counter target spell. Choose 1, 2, or 3 at random.
  Its controller mills that many cards, then exiles cards from the top of
  their library until they exile a nonland card with a different name than
  that spell. They may cast that card without paying its mana cost. Then
  they put the exiled cards on the bottom of their library in a random
  order.";
- Beseech the Mirror: "Bargain. Search your library for a card, exile it
  face down, then shuffle. If this spell was bargained, you may cast the
  exiled card without paying its mana cost if that spell's mana value is 4
  or less. Put the exiled card into your hand if it wasn't cast this way."

**Tibalt's Trickery** (`engine/trickery.js`) counters its target, then
mills one to three cards at random from the countered spell's controller.
It then walks that player's library as cascade does, skipping lands and
cards with the countered spell's name. The free-cast window is that
player's: the practice seat answers it, the human gets the cast modal. The
cards not cast go to the bottom of their library in a random order, and the
Trickery goes to its own caster's graveyard once the window closes.

**Beseech the Mirror** (`engine/beseech.js`) is chosen with the spell
still on the stack:
- the human picks from their library through a card choice;
- an engine seat bargained takes its biggest card it may cast for free,
  and otherwise its biggest spell.

The card is exiled face down (hidden from every other seat and never named
in the log) and the library is shuffled. A bargained card with mana value 4
or less opens the free-cast window; a card not cast, or not castable, goes
to the hand.

**Validation.** 10 focused tests:
- the reads;
- Tibalt's Trickery at three engine seats (one card milled, the same name
  and the lands skipped, the Mulldrifter cast by the victim), and a roll of
  three with a human victim offered the cast;
- Beseech the Mirror at three engine seats, bargained and not, and a
  human's pick: Hill Giant offered free, Shivan Dragon to the hand.

The browser drive adds two flows:
- Tibalt's Trickery counters the opponent's Divination; the opponent mills
  at random and casts the Mulldrifter it exiled;
- Beseech the Mirror, bargained away an Ornithopter, finds Hill Giant and
  casts it free.

The full suite passes 14,310 tests plus one expected failure across 822
files. A fresh four-seat Practice game finishes in 128 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000 goes from 991 to 993
executable buckets and from 1,815 to 1,817 served rows; the top 3,000 from
2,685 to 2,687 and from 5,285 to 5,287. The two cards are Tibalt's Trickery
and Beseech the Mirror.

Not yet served: Archdruid's Charm, Springheart Nantuko's landfall copy,
Opposition Agent's search lines and The Soul Stone's harnessed upkeep
return.

This is the second cluster toward 0.57.0. Arbitrary valid Commander deck
support remains in progress.
