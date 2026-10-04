# EDHREC cluster 339 — Optional gates

Gates paid as an ability resolves that did nothing:
- Formidable Speaker: "When this creature enters, you may discard a card.
  If you do, search your library for a creature card, reveal it, put it
  into your hand, then shuffle.";
- Sanctum of Ugin: "Whenever you cast a colorless spell with mana value 7
  or greater, you may sacrifice this land. If you do, search your library
  for a colorless creature card, reveal it, put it into your hand, then
  shuffle.";
- Sauron, the Dark Lord: "Whenever the Ring tempts you, you may discard
  your hand. If you do, draw four cards.";
- Ingenious Prodigy: "At the beginning of your upkeep, if this creature has
  one or more +1/+1 counters on it, you may remove a +1/+1 counter from it.
  If you do, draw a card.";
- Vraska, Golgari Queen: "+2: You may sacrifice another permanent. If you
  do, you gain 1 life and draw a card.";
- Tevesh Szat, Doom of Fools: "+1: You may sacrifice another creature or
  planeswalker. If you do, draw two cards, then draw another card if the
  sacrificed permanent was a commander.";
- Witherbloom Charm: "You may sacrifice a permanent. If you do, draw two
  cards."

Two more were served already but scored dead: High-Society Hunter's
counter and Chitterspitter's acorn counter. The coverage probe gave a
"this creature" payoff no source.

**Reads.** A pay gate's payoff may be a search of its controller's own
library: once the cost is paid, a human chooses among the cards that match,
or none, and an engine seat picks by policy. A gate's cost may be the
controller's whole hand, the source itself, or counters removed from the
source; the source pays only while it is still the same object. A
sacrifice gate may take another permanent, any permanent, or another
creature or planeswalker, and its payoff may read whether the sacrificed
permanent was a commander. A modal spell's sacrifice-gate mode resolves
through the gate.

**Engine seats.** Formidable Speaker discards only when a creature card is
left to find, and Sanctum of Ugin goes only for a find. Sauron trades a
hand smaller than the four cards it draws. Ingenious Prodigy keeps the
toughness the counter leaves. A broad sacrifice gate gives up a
noncreature token first; a land goes only past a seventh, and a
planeswalker or other permanent is weighed by loyalty or mana value. An
engine seat never gives up its commander to an optional gate.

**Validation.** 25 focused tests, most at three engine seats:
- the reads;
- Formidable Speaker's discard and find, and its hand kept with nothing to
  find;
- Sanctum of Ugin traded for Ulamog's Crusher, and kept with none left;
- Sauron with a hand of two and of five;
- Ingenious Prodigy with three counters and with none;
- Vraska's +2 on a Treasure, and a Bear and lands spared;
- Tevesh Szat's +1 on a Thrull, and High-Society Hunter's counter;
- Witherbloom Charm's first mode;
- a human paying Formidable Speaker's discard and choosing the card found,
  asked Sauron's hand and Ingenious Prodigy's counter, and sacrificing their
  commander to Tevesh Szat for three cards.

The browser drive `scripts/drive-keywords-339-343.mjs` (scenario
`keywords-339-343`) plays two flows:
- the human's Formidable Speaker discards their Lightning Bolt and finds
  Hill Giant;
- the human's Vraska, Golgari Queen sacrifices their Mind Stone for 1 life
  and a card.

The full suite passes 15,665 tests plus one expected failure across 896 files.
A fresh four-seat Practice game finishes in 108 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,491 to 5,493 served
rows (Formidable Speaker and Sanctum of Ugin); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,267
to 4,269 executable buckets and from 8,616 to 8,625 served rows.

Not yet served: gates whose payoff names a target (Masked Vandal), a cost
of one card or another (Highway Robbery), life paid by an amount the event
sets (Mask of Griselbrand, Tymna the Weaver, Necrodominance), and Nether
Traitor's return from the graveyard.

This is the first cluster toward 0.72.0. Arbitrary valid Commander deck
support remains in progress.
