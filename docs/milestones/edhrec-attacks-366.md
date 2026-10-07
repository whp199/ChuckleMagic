# EDHREC cluster 366 — Attack payoffs, part two

Attack triggers, and one tax, that did nothing:
- Valley Rotcaller: "… each opponent loses X life and you gain X life, where
  X is the number of other Squirrels, Bats, Lizards, and Rats you control.";
- Big Mother Mouser: "… double the number of +1/+1 counters on it.";
- Level Up: "Enchanted creature has "Whenever this creature attacks, double
  the number of +1/+1 counters on it. Then if it has power 10 or greater,
  draw a card."";
- Terisian Mindbreaker: "… defending player mills half their library,
  rounded up.";
- Kellan, Inquisitive Prodigy: "… destroy up to one target artifact. If you
  controlled that permanent, draw a card.";
- Finneas, Ace Archer: "… put a +1/+1 counter on each other creature you
  control that's a token or a Rabbit. Then if creatures you control have
  total power 10 or greater, draw a card.";
- Blossoming Bogbeast: "… you gain 2 life. Then creatures you control gain
  trample and get +X/+X until end of turn, where X is the amount of life you
  gained this turn.";
- MacCready, Lamplight Mayor: "Whenever a creature you control with power 2
  or less attacks, it gains skulk until end of turn.";
- Aclazotz, Deepest Betrayal: "… each opponent discards a card. For each
  opponent who can't, you draw a card.";
- Paladin Class: "Spells your opponents cast during your turn cost {1} more
  to cast.".

**Reads.** A count of creature types joined by "and" ("Squirrels, Bats,
Lizards, and Rats") counts a creature of any of them. The Uchuulon precon
test that refused that form now expects the same union. A quote an Aura gives
reads "it" as the creature the Aura is on, for its doubled counters and its
power check. Before, any "it" in such a quote refused the whole quote. Kellan
checks the target's controller before the artifact is destroyed. Finneas's
creatures are its controller's other tokens and Rabbits. "Total power"
joins "total toughness" as a board condition. Bogbeast's X counts the 2 life
it just gained. Skulk can be granted until end of turn. Aclazotz counts the
opponents with no card in hand as the ability resolves. A spell tax "during
your turn" applies only on its controller's turn.

**Validation.** 27 focused tests at three engine seats:
- Valley Rotcaller draining 2 from each opponent (two Ravenous Squirrels, not
  a Hare Apparent) and gaining 2; Big Mother Mouser's 3 counters becoming 6;
- Level Up's Grizzly Bears going from 4 counters to 8 and drawing, and from
  1 to 2 without drawing;
- Terisian Mindbreaker milling 5 of 9;
- Kellan destroying its controller's Sol Ring and drawing, and an
  opponent's without drawing;
- Finneas's counters on a token and a Hare Apparent but not a Grizzly Bears,
  and its draw beside two Hill Giants;
- Blossoming Bogbeast's Grizzly Bears at 7/7 after 3 life gained earlier and
  2 now, with trample;
- MacCready's skulk on a Grizzly Bears but not a Hill Giant;
- Aclazotz drawing 2 for two empty-handed opponents;
- Paladin Class's tax on an opponent's Lightning Bolt during its
  controller's turn only.

The browser drive `scripts/drive-keywords-364-368.mjs` adds two flows:
- the human's Big Mother Mouser attacks and its two counters become four;
- the human's Terisian Mindbreaker attacks and the AI mills five of its nine
  cards.

The full suite passes 16,177 tests plus one expected failure across 923 files.
A fresh four-seat Practice game finishes in 175 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,806 to 2,807 executable
buckets and from 5,534 to 5,536 served rows; the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,363 to 4,368
executable buckets and from 8,807 to 8,818 served rows.

Not yet served: Hakbal's land-or-draw, Thalia and The Gitrog Monster's
sacrifice choice, Kroxa's discard-or-lose-life, and the target-based spell
taxes of Esior, Charix and Kopala.

This is the third cluster toward 0.77.0. Arbitrary valid Commander deck
support remains in progress.
