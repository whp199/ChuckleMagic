# EDHREC cluster 434 — Married opponents

Wedding Ring: "Whenever an opponent who controls an artifact named Wedding
Ring draws a card during their turn, you draw a card. Whenever an opponent
who controls an artifact named Wedding Ring gains life during their turn,
you gain that much life.".

**Reads.** Both triggers listen on the draw and life-gain events of every
seat; each fires when the player who drew or gained is an opponent, it is
that player's turn, and that player controls an artifact named Wedding Ring
(the token copy its entry trigger hands them, or another). The life is the
amount the event carried.

**Validation.** 6 focused tests at three engine seats:
- the married opponent drawing on their turn and its controller drawing
  too, nothing on another turn, nothing for an opponent without a Ring;
- the married opponent gaining 3 life on their turn and its controller
  gaining 3, nothing on another turn.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: on AI's turn the human's Swords to
Plowshares exiles AI's Hill Giant; AI gains 3 life, and so does the human.

The full suite passes 17,170 tests plus one expected failure across 991 files.
A fresh four-seat Practice game finishes in 123 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,617 to 5,619 served
rows (Wedding Ring); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,130 to 9,132 served rows; its 4,522
executable buckets are unchanged.

Not yet served: Massacre Girl's chain of -1/-1 for each creature that dies
that turn.

This is the sixth of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
