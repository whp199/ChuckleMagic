# EDHREC cluster 211 — madness

Madness (about 60 Commander-legal cards with a mana madness cost) was an
unread keyword. A discarded madness card now goes to exile instead of the
graveyard, and its owner's madness trigger goes on the stack. When it
resolves, its owner may cast the card for its madness cost, ignoring timing;
if they don't, it goes to the graveyard (engine/madness.js).

Every discard path already announces a `discard` event after filing the
card: the discard effects, cleanup, discard costs (Wild Mongrel, cycling),
additional costs (Tormenting Voice) and the human's discard choice. The
announcement moves a madness card on to its owner's exile, stamped with the
object it is, so the trigger finds only that card. Discard triggers still see
the discard. "Whenever you discard a card, if it has madness, untap Anje
Falkenrath" reads the new intervening condition.

The trigger opens the shared cast-during-resolution window at the madness
cost. A human sees "Cast <card> for <cost>" or "Put it into your graveyard";
the window survives capture. An engine seat casts the card when it can pay
(the practice planner now prices exiled candidates at the window's cost) and
otherwise puts it into the graveyard. Model prompts name each madness card in
hand and its cost.

Not served: non-mana madness costs (Emrakul, the World Anew).

Rules: CR 702.35 (madness).

**Validation.** 11 focused tests cover all four seats: Fiery Temper cast for
{R} at every seat, a seat that cannot pay, Basking Rootwalla's {0} creature
off a cost discard, the human's window (capture, seat transposition, the
graveyard on declining), Big Game Hunter's entry, an ordinary discard and
Anje Falkenrath's untap. The browser drive casts Faithless Looting, discards
Fiery Temper in the discard choice, restores the madness window from a
capture and casts it for {R} at an opponent's creature. The full suite passes
13,232 tests plus one expected failure across 738 files. A fresh four-seat
Practice game finishes in 96 seconds with zero stalls or validator refusals.

Coverage has no regressions and no movement: the madness line is a casting
property, as dash and suspend are, and madness cards sit outside the audited
lists. The gain is in arbitrary decklists.

This is the third cluster toward 0.45.0. Arbitrary valid Commander deck
support remains in progress.
