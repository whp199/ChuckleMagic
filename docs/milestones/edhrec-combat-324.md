# EDHREC cluster 324 — Combat damage payoffs

Combat damage triggers that parsed but did nothing:
- Ikra Shidiqi, the Usurper: "you gain life equal to that creature's
  toughness";
- Waterbender Ascension: a quest counter, "Then if it has four or more
  quest counters on it, draw a card.";
- Xyris, the Writhing Storm: "you and that player each draw that many
  cards";
- RMS Titanic: "When RMS Titanic deals combat damage to a player, sacrifice
  it and create that many Treasure tokens." (a "When" trigger was never
  read as combat damage);
- Vexing Radgull: "that player gets two rad counters if they don't have any
  rad counters. Otherwise, proliferate.";
- Spawning Kraken: "Whenever a Kraken, Leviathan, Octopus, or Serpent you
  control deals combat damage to a player, create a 9/9 blue Kraken creature
  token." (the subtype list's commas cut the trigger short).

**Reads.** A combat damage trigger may begin "When", and may name a list of
subtypes with commas. The connecting creature's toughness is a count. A
threshold on the source's own counters is read live, after the counter the
same ability placed. Its controller and the damaged player may each draw
the damage dealt. A condition may name the damaged player's counters. The
practice policy's proliferate now grows an opponent's rad counters, which
hurt them as poison does.

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- Ikra Shidiqi's 3 life for Hill Giant;
- Waterbender Ascension drawing at its fourth counter and not at its third;
- Xyris's three cards for each of the two players;
- RMS Titanic's seven Treasures as it is sacrificed;
- Vexing Radgull's two rad counters, then a proliferate to three;
- Spawning Kraken's 9/9 for an Octopus and none for a Bear;
- the AI's Xyris making a human draw.

The browser drive `scripts/drive-keywords-324-328.mjs` (scenario
`keywords-324-328`) adds two flows:
- the human's Xyris connects with the AI for 3: each draws three cards;
- the human's Hill Giant connects under Ikra Shidiqi: the human gains 3.

The full suite passes 15,312 tests plus one expected failure across 881 files.
A fresh four-seat Practice game finishes in 550 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,224 to 4,227
executable buckets and from 8,504 to 8,512 served rows.

Not yet served: Lord of the Void's creature from the damaged player's top
seven, Barrowgoyf's milled creature, Ink-Eyes' reanimation, Geode Golem's
free commander, and the other combat damage payoffs with choices of their
own.

This is the first cluster toward 0.69.0. Arbitrary valid Commander deck
support remains in progress.
