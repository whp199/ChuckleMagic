# EDHREC cluster 329 — Treasure makers

Treasure makers that did nothing:
- Bloodroot Apothecary: "When this creature enters, you and target
  opponent each create a Treasure token.";
- Ancient Adamantoise: "When this creature dies, exile it and create ten
  tapped Treasure tokens.";
- Bottle-Cap Blast: 5 damage to any target, and "If excess damage was
  dealt to a permanent this way, create that many tapped Treasure tokens.";
- Beza, the Bounding Spring: a Treasure, 4 life, two Fish and a card, each
  "if an opponent controls more lands / has more life / controls more
  creatures / has more cards in hand than you";
- Cloud, Ex-SOLDIER: an Equipment attached as it enters, and as it
  attacks "draw a card for each equipped attacking creature you control.
  Then if Cloud has power 7 or greater, create two Treasure tokens.";
- Jolene, the Plunder Queen: "Whenever a player attacks one or more of your
  opponents, that attacking player creates a Treasure token.";
- Kheru Goldkeeper: "Whenever one or more cards leave your graveyard during
  your turn, create a Treasure token."

**Reads.** "You and target opponent each" mints a token for its controller
and the opponent it chooses. "Exile it" on a death trigger is the card in
the graveyard. The excess over a permanent is damage beyond lethal for a
creature or beyond loyalty for a planeswalker; a face takes none. Each of
Beza's comparisons is against any one opponent, strictly more, read as its
sentence resolves. A source's power threshold is read after the draw before
it. A player's attack on one or more of your opponents triggers once per
declaration, its attacking player the one who makes the token. A
graveyard trigger "during your turn" waits for its controller's turn.

**Validation.** 23 focused tests, most at three engine seats:
- the reads;
- Bloodroot Apothecary's Treasure for its controller and exactly one
  opponent;
- Ancient Adamantoise exiled with ten tapped Treasures;
- Bottle-Cap Blast's three Treasures over Grizzly Bears and none for a
  face;
- Beza's four catch-ups behind and none ahead;
- Cloud's Bonesplitter attached, one card drawn, and two Treasures only at
  power 7;
- Jolene's two Treasures for her controller's attack (her own replacement
  adds one), one for an opponent attacking another, none for an attack on
  her controller;
- Kheru Goldkeeper's Treasure on its controller's turn and not on an
  opponent's;
- a human choosing Bloodroot Apothecary's opponent.

The browser drive `scripts/drive-keywords-329-333.mjs` (scenario
`keywords-329-333`) adds two flows:
- the human's Bloodroot Apothecary: they choose the AI, and each gets a
  Treasure;
- the human's Bottle-Cap Blast kills the AI's Grizzly Bears through the
  improvise payment window, and three tapped Treasures follow.

The full suite passes 15,449 tests plus one expected failure across 886 files.
A fresh four-seat Practice game finishes in 146 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,236 to 4,240
executable buckets and from 8,548 to 8,556 served rows.

Not yet served: Malcolm, Keen-Eyed Navigator's Pirates' damage to several
opponents, Fain, the Broker's counter removed from another creature, and
Ancient Adamantoise's damage redirection and kept damage.

This is the first cluster toward 0.70.0. Arbitrary valid Commander deck
support remains in progress.
