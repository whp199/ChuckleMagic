# EDHREC cluster 351 — Each player

Effects on every player, or on whoever's step it is, that did nothing:
- Seizan, Perverter of Truth: "At the beginning of each player's upkeep,
  that player loses 2 life and draws two cards.";
- Fevered Visions: "At the beginning of each player's end step, that player
  draws a card. If the player is your opponent and has four or more cards in
  hand, this enchantment deals 2 damage to that player.";
- Braids, Cabal Minion: "At the beginning of each player's upkeep, that
  player sacrifices an artifact, creature, or land of their choice.";
- Ichor Rats: "When this creature enters, each player gets a poison
  counter.";
- Burning Inquiry: "Each player draws three cards, then discards three cards
  at random.";
- Heartless Hidetsugu: "{T}: Heartless Hidetsugu deals damage to each player
  equal to half that player's life total, rounded down.";
- Meathook Massacre II: "When Meathook Massacre II enters, each player
  sacrifices X creatures of their choice."

**Reads.** On "each player's" step, "that player" is whoever's step it is,
the controller included (Braids on its controller's own upkeep used to ask
an opponent). Fevered Visions counts the hand once its draw is in it, and
the random discards come after the draws. Hidetsugu halves each player's
own life. An edict may take "X" creatures, the X its permanent was cast
with, and "an artifact, creature, or land".

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- Seizan at an opponent's upkeep and at its controller's;
- Fevered Visions burning an opponent at four cards and not its controller;
- Braids taking an opponent's Sol Ring, and one of its controller's own
  permanents;
- Ichor Rats' poison for every player and Hidetsugu's halved life totals;
- Burning Inquiry's draws and discards at every seat;
- Meathook Massacre II cast for X = 2 taking two of an opponent's three
  creatures;
- a human asked what Braids takes.

The browser drive `scripts/drive-keywords-349-353.mjs` adds two flows:
- the AI's Seizan drains the human for 2 and draws them two cards at their
  upkeep;
- the AI's Braids makes the human sacrifice their Sol Ring, keeping their
  Forest.

The full suite passes 15,882 tests plus one expected failure across 908 files.
A fresh four-seat Practice game finishes in 159 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,311 to 4,318
executable buckets and from 8,694 to 8,701 served rows.

Not yet served: Kwain, Itinerant Meddler's optional draws, Snort's "may
discard their hand", Zodiark's half of the non-God creatures, and Meathook
Massacre II's paid returns.

This is the third cluster toward 0.74.0. Arbitrary valid Commander deck
support remains in progress.
