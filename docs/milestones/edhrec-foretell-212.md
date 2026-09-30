# EDHREC cluster 212 — foretell

Foretell (about 50 Commander-legal cards) was an unread keyword. During their
own turn, with priority, a player may pay {2} and exile a foretell card from
their hand face down (engine/foretell.js). This special action does not use
the stack. From the next turn on, its owner may cast it from exile for its
foretell cost, with its normal timing: Saw It Coming counters from exile at
instant speed. A foretold card is cast face up.

The foretold card is face down to every other seat. The log does not name it,
the exile pile and browser show it only to its owner, and model prompts show
it only to the seat that foretold it, with its foretell cost and when it can
be cast. The human's hand shows it as a castable exile card labelled with the
foretell cost once its turn comes.

"If this spell was foretold, …" (Poison the Cup's scry) and "If this spell was
cast from exile, …" (Ultimate Magic: Holy, Lifestream's Blessing) read how the
spell was cast; "…, <effect> instead" replaces the printed effect (Delayed
Blast Fireball's 5 damage). The cast stamps these facts on the spell and they
are cleared when it leaves the stack.

**Every seat.** The card menu offers Foretell with its {2} and later cost. A
model seat uses the new FORETELL_CARD action and casts the foretold card with
CAST_SPELL. The practice AI foretells when it has nothing to cast, prices a
foretold card at its foretell cost, and can answer a spell with a foretold
counterspell. Foretelling counts as an open play for priority stops.

Not served: foretell granted by other cards (Dream Devourer) and variable
foretell costs chosen beyond X.

Rules: CR 702.143 (foretell).

**Validation.** 9 focused tests cover all four seats: the special action, its
hiding and its turn gate, the cast from exile for the foretell cost (face up,
stamps cleared in the graveyard), refusals and validation, Saw It Coming's
instant-speed counter, the riders, and capture with seat transposition. The
browser drive foretells Doomskar from the card menu (restoring a capture) and
casts a foretold Doomskar on a later turn from the ghost hand. The full suite
passes 13,241 tests plus one expected failure across 739 files. A fresh
four-seat Practice game finishes in 78 seconds with zero stalls or validator
refusals.

Coverage has no regressions. Delayed Blast Fireball, Ravenform and Ultimate
Magic: Holy are served: the top 3,000 moves to 2,657/3,000 and 5,232/5,912
(foretell lines are casting properties now). The fixed top 1,000, corpus and
presets are unchanged.

This is the fourth cluster toward 0.45.0. Arbitrary valid Commander deck
support remains in progress.
