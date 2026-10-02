# EDHREC cluster 242 — harmonize and mayhem

Two recent graveyard casts were not served. Eleven Commander-legal cards
print harmonize, including Nature's Rhythm, a top-1,000 card. Sixteen print
mayhem, including Chameleon, Master of Disguise and the land Oscorp
Industries. The compiler refused harmonize on purpose, because no rung
could pay its creature-tap discount. It did not read mayhem at all.

- **Mayhem.** A discard now leaves a mark on the card in its owner's
  graveyard, however it was discarded (a cost, a spell, the cleanup step).
  For the rest of that turn the card can be cast from the graveyard for its
  mayhem cost, with normal timing, from the ghost hand or by the AI. A land
  with a bare "Mayhem" (Oscorp Industries) can be played from the graveyard
  as the turn's land drop. The mark belongs to that visit to the graveyard:
  - a milled card never has it;
  - a card that leaves the graveyard, or a spell cast and sent back there,
    does not keep it;
  - it lapses with the turn.
- **Harmonize.** The card can be cast from the graveyard for its harmonize
  cost and is exiled as it leaves the stack, like flashback. The payment
  taps one creature the caster controls, which pays generic mana (X
  included) equal to its power. Mana alone is used when it is enough.
  Otherwise the solver taps the smallest creature that makes the payment
  work. The payment dialog names the creature it taps.
- **Fixed on the way:** harmonize is no longer a refused keyword line, so
  Nature's Rhythm's search is joined by its graveyard route.

The discount is taken only when mana alone cannot pay, and the human
cannot pick which creature taps; the solver picks the smallest that works.

**Validation.** 8 focused tests:
- the compiled routes;
- Electro's Bolt cast by mayhem at three engine seats, gone the next turn;
- a milled card and a recast spell without the mark;
- Oscorp Industries played from the graveyard, its 2 life lost;
- the solver paying with mana alone, or tapping the smallest creature that
  works, or failing;
- Wild Ride cast by harmonize and exiled, and Nature's Rhythm for X = 2.

Two older tests pinned the old behavior and were updated: a discard's
snapshot now carries the mark, and the harmonize line is now a route.

The browser drive casts Tormenting Voice, discarding Electro's Bolt as its
cost. It then casts the Bolt from the ghost hand by mayhem at the AI's
Serra Angel. A second board casts Wild Ride from the graveyard with two
Mountains: the payment taps the Hill Giant for its power, and the spell is
exiled. The full suite passes 14,063 tests plus one expected
failure across 799 files. A fresh four-seat Practice game finishes in 94
seconds with zero stalls or validator refusals.

Coverage has no regressions. Nature's Rhythm is now fully served, which
raises the fixed top 1,000 to 1,811/1,822 served rows; with Chameleon,
Master of Disguise the top 3,000 reaches 5,264/5,911 (executable buckets
unchanged). Measured on the 27 harmonize and mayhem cards, 19 execute (13
before) and 54 of their 62 ability rows are served (29 before).

Not yet served:
- Sandman's Quicksand's "if this spell's mayhem cost was paid" branch;
- Rocket-Powered Goblin Glider's "if it was cast from your graveyard"
  attachment;
- the effects beside a few of the routes (Winternight Stories' discard
  choice, Zenith Festival's exile-and-play, Synchronized Charge's divided
  counters, Ultimate Green Goblin's upkeep, Carnage's and Scarlet Spider's
  entry triggers).

This is the fourth cluster toward 0.52.0. Arbitrary valid Commander deck
support remains in progress.
