# EDHREC cluster 341 — Any number, then that many

Abilities that shed any number of cards or permanents, then draw that
many, which did nothing:
- Brass's Tunnel-Grinder and Celes, Rune Knight: "When … enters, discard
  any number of cards, then draw that many cards plus one.";
- God-Eternal Bontu: "When God-Eternal Bontu enters, sacrifice any number
  of other permanents, then draw that many cards.";
- Neheb, Dreadhorde Champion: "Whenever Neheb deals combat damage to a
  player or planeswalker, you may discard any number of cards. If you do,
  draw that many cards and add that much {R}. Until end of turn, you don't
  lose this mana as steps and phases end.";
- Tolarian Winds: "Discard all the cards in your hand, then draw that many
  cards.";
- Cathartic Pyre's second mode: "Discard up to two cards, then draw that
  many cards."

**Reads.** A human picks the cards or permanents, or none; an engine seat
picks by policy. Then the draw follows: "plus one" draws even after none,
and a "may … If you do" draws nothing after none. Neheb's red mana lasts
until end of turn. Tolarian Winds is the mandatory twin of the existing
hand renewal. A modal spell's "up to two" mode resolves through the same
rung.

**Engine seats.** An engine seat discards the lands its hand holds beyond
what five lands on the battlefield need. It sacrifices its creature tokens
of power 1 or less, and for "permanents" its noncreature tokens and any
land past a seventh. It never sacrifices its commander and never draws past
its library.

**Fixed with it.** Two triggers fired when they should not:
- "Whenever one or more other creatures you control enter" (Celes's second
  ability) triggered on Celes's own entry, because only "another" excluded
  the source; "one or more other" now does too;
- "When God-Eternal Bontu dies or is put into exile from the battlefield"
  watched every death on the table, its "or" read as a second subject. It
  is a second fate of the same object, so the God-Eternals now watch only
  their own deaths. The browser drive found this when Bontu's sacrificed
  Mind Stone woke it.

**Validation.** 15 focused tests, most at three engine seats:
- the reads;
- Brass's Tunnel-Grinder with spare lands, and Celes keeping three lands
  for a two-land battlefield;
- God-Eternal Bontu's Treasure and Spirit token, a Bear and lands spared,
  and its death trigger silent for the Bear's death;
- Neheb's three Mountains for three cards and {R}{R}{R} that lasts the
  turn;
- Tolarian Winds' whole hand and Cathartic Pyre's two lands;
- a human choosing Celes's discards, and none, and God-Eternal Bontu's
  sacrifice.

The browser drive `scripts/drive-keywords-339-343.mjs` adds two flows:
- the human's Celes, Rune Knight discards their Island and Swamp and draws
  three cards;
- the human's God-Eternal Bontu sacrifices their Mind Stone and draws a
  card.

The full suite passes 15,695 tests plus one expected failure across 898 files.
A fresh four-seat Practice game finishes in 162 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,781 to 2,782 executable
buckets and from 5,494 to 5,495 served rows; the supplied corpus goes from 300
to 301 executable buckets and from 553 to 554 served rows; the fixed top 1,000
and the presets are unchanged. The top 5,000 goes from 4,272 to 4,278
executable buckets and from 8,629 to 8,635 served rows.

Not yet served: Sephiroth, One-Winged Angel's sacrifices (its face is not
yet reached), Scroll Rack's exchange, and Elder Brain's and Teferi's Puzzle
Box's whole-hand exchanges.

This is the third cluster toward 0.72.0. Arbitrary valid Commander deck
support remains in progress.
