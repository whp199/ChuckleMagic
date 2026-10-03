# EDHREC cluster 297 — rad counters

Rad counters (Fallout) are a player's counters with a triggered ability of
their own: "At the beginning of your precombat main phase, if you have one
or more rad counters, mill that many cards. For each nonland card milled
this way, lose 1 life and a rad counter." Nothing gave or read them, so
these were dead:
- The Wise Mothman: "Whenever The Wise Mothman enters or attacks, each
  player gets a rad counter.";
- Mirelurk Queen: "When this creature enters, target player gets two rad
  counters." and "Whenever one or more nonland cards are milled, draw a
  card, then put a +1/+1 counter on this creature. This ability triggers
  only once each turn.";
- Feral Ghoul: "When this creature dies, each opponent gets a number of rad
  counters equal to its power.";
- Screeching Scorchbeast: "Whenever this creature attacks, each player gets
  two rad counters." and "Whenever one or more nonland cards are milled, you
  may create that many 2/2 black Zombie Mutant creature tokens.";
- Tato Farmer's landfall "you may get two rad counters", Glowing One's
  combat damage "they get four rad counters", Nuclear Fallout ("Each creature
  gets twice -X/-X until end of turn. Each player gets X rad counters.") and
  Struggle for Project Purity's Enclave ("Whenever a player attacks you with
  one or more creatures, that player gets twice that many rad counters.").

**The trigger.** As a player's precombat main phase begins, their rad
counters trigger with the phase's other triggers. The trigger mills as many
cards as the player has rad counters when it resolves, then takes 1 life and
1 rad counter for each nonland card milled. It is the game's, with no source.

**Getting them.** Each player, each opponent, a target player (the human
chooses which, an engine seat an opponent), "you", and the player a combat
trigger names; the X of a spell, a dying creature's power, and twice the
creatures a player attacked with. Energy, experience and rad counters now
show on each player's plate.

**Mill payoffs.** "Whenever one or more nonland cards are milled" triggers
on any player's mill with a nonland card, and "that many" is how many
nonland cards it milled. "Whenever a player attacks you with one or more
creatures" triggers once per attacking player.

**Validation.** 20 focused tests:
- the reads;
- at three engine seats: three rad counters at the precombat main phase
  milling three, two of them nonland, for 2 life and 2 rad counters; only
  the active player's trigger;
- at three engine seats: The Wise Mothman's rad counter for each player;
  Mirelurk Queen's two for one opponent; Feral Ghoul's power for each
  opponent; Glowing One's four;
- at three engine seats: Nuclear Fallout for X = 2 killing a Hill Giant and
  giving each player two; Struggle for Project Purity's four for an attack
  with two creatures, and none for an attack on someone else;
- at three engine seats: the rad mill's two nonland cards drawing a card and
  a counter for Mirelurk Queen and two Zombies for Screeching Scorchbeast;
- the human choosing AI3 for Mirelurk Queen's two rad counters.

The browser drive `scripts/drive-keywords-294-298.mjs` adds two flows:
- the human begins a turn with three rad counters; after the draw, the
  precombat main phase's trigger mills Plains, Hill Giant and Divination,
  costs 2 life and 2 rad counters, and the plate shows "Rad 1";
- the human casts Mirelurk Queen and chooses AI3, who gets two rad counters.

The new RAD_MILL verb is listed among the appliers the language-model
enactor may not use (the game's own trigger, sized as it resolves).

The full suite passes 14,817 tests plus one expected failure across
854 files. A fresh four-seat Practice game finishes in 193
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,398 to 5,399 served
rows (Struggle for Project Purity); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,097 to 4,103
executable buckets and from 8,281 to 8,291 served rows across those eight
cards.

Not yet served: The Wise Mothman's "put a +1/+1 counter on each of up to X
target creatures", Glowing One's "Whenever a player mills a nonland card",
Vexing Radgull's "if they don't have any rad counters. Otherwise,
proliferate", and Tato Farmer's land from a graveyard.

This is the fourth cluster toward 0.63.0. Arbitrary valid Commander deck
support remains in progress.
