# EDHREC cluster 481 — Madness with more than mana

Two madness costs that are not a plain mana cost:
- Shadowgrange Archfiend: "Madness—{2}{B}, Pay 8 life.";
- Emrakul, the World Anew: "Madness—Pay six {C}.".

**Reads.** Madness (cluster 211) reads a life payment after the mana, and
mana written out in words. The life is an additional cost of the cast from
the madness window, paid as Force of Will's pitched life is: a seat that
cannot pay it lets the card go to its graveyard. The window names the life
("Cast Shadowgrange Archfiend for {2}{B} and 8 life"). With cluster 480,
every line of Shadowgrange Archfiend is served.

**Validation.** 7 focused tests at three engine seats:
- both costs read: {2}{B} and 8 life; six {C} and none;
- Shadowgrange Archfiend discarded and cast for {2}{B} and 8 life, its
  controller at 32;
- at 5 life, the Archfiend not cast and put into the graveyard.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: Faithless Looting discards Shadowgrange
Archfiend, and the human casts it for {2}{B} and 8 life.

The full suite passes 17,418 tests plus one expected failure across 1,038
files. A fresh four-seat Practice game finishes in 143 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,542
executable buckets and 9,191 served rows.

Not yet served: Emrakul, the World Anew's protection from spells and from
permanents that were cast this turn.

This is the third of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
