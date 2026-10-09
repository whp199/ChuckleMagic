# EDHREC cluster 464 — Cards put back

Two abilities that draw, then put cards from their controller's hand back
on top of their library:
- Brainstone: "{2}, {T}, Sacrifice this artifact: Draw three cards, then put
  two cards from your hand on top of your library in any order.";
- Aminatou, the Fateshifter: "+1: Draw a card, then put a card from your
  hand on top of your library.".

**Choice.** The draw comes first, then the cards to put back. The human
picks them from their hand; the last one picked is the top card. An engine
seat puts back the cards it wants least, by Brainstorm's scoring, now shared
(`engine/putBackPolicy.js`). The log counts the cards and never names them.

**Fixed.** Brainstorm's log named the cards put back: an engine seat's two,
one line each, and the human's. The log feeds every seat, so those lines
now say "A card moves to top of …'s library" and "PLAYER puts 2 cards from
hand on top of their library".

**Validation.** 7 focused tests at three engine seats:
- Brainstone drawing three and putting two back, its seat's Shivan Dragon
  among them;
- Aminatou's +1 drawing one and putting one back;
- the human's choice of two cards from a hand of four, the last chosen on
  top;
- in each, no log line naming a card put back.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human sacrifices Brainstone, draws
three, and clicks Grizzly Bears then the Shivan Dragon, which ends on top.

The full suite passes 17,312 tests plus one expected failure across 1,021
files. A fresh four-seat Practice game finishes in 200 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,537 to 4,538
executable buckets and from 9,167 to 9,170 served rows.

Not yet served: Aminatou's −6, which passes each player's nonland
permanents to the next player in a chosen direction.

This is the sixth of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
