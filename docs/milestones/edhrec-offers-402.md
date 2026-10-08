# EDHREC cluster 402 — Offers

What a player may do to escape a punishment:
- Professor Onyx: "−8: Each opponent may discard a card. If they don't,
  they lose 3 life. Repeat this process six more times.";
- Rakdos, Patron of Chaos: "At the beginning of your end step, target
  opponent may sacrifice two nonland, nontoken permanents of their choice.
  If they don't, you draw two cards.";
- Indulgent Tormentor: "At the beginning of your upkeep, draw a card unless
  target opponent sacrifices a creature of their choice or pays 3 life.";
- Fandaniel, Telophoroi Ascian: "At the beginning of your end step, each
  opponent may sacrifice a nontoken creature of their choice. Each opponent
  who doesn't loses 2 life for each instant and sorcery card in your
  graveyard.".

**Reads.** These are the punisher walk's: each player facing it chooses in
turn order, round by round. Declining can give the controller cards instead
of costing life; an option can be paying life (only with that much life),
sacrificing several permanents, or nontoken ones; the loss can be counted off
the controller's graveyard as each round is carried out; and a process can
repeat a set number of times. A trigger aimed at a target player names that
player as it goes on the stack. An engine seat gives a token or pays life
it can spare before letting the controller draw, and gives several or
nontoken permanents only when the loss would leave it too little life.

**Validation.** 15 focused tests at three engine seats:
- Professor Onyx's −8: a seat with spare cards discarding once and paying 18
  life, and empty hands losing 21;
- Rakdos keeping its target's permanents and drawing two, and a targeted
  human offered the two permanents or the draw;
- Indulgent Tormentor's target paying 3 life at 40, letting it draw at 12,
  and giving a token when it has one;
- Fandaniel's 4 life for two instants and sorceries, and a seat at 12 life
  sacrificing its Hill Giant instead.

The browser drive `scripts/drive-keywords-399-408.mjs` (scenario
`keywords-399-408`) adds two flows:
- the human's Professor Onyx −8: AI discards a card and loses 18 life, AI2
  and AI3 lose 21;
- an engine seat's Rakdos targeting the human, who picks their Grizzly Bears
  and Hill Giant to sacrifice, keeping their Serra Angel, so AI draws
  nothing.

The full suite passes 16,890 tests plus one expected failure across 959 files.
A fresh four-seat Practice game finishes in 92 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,817 to 2,818 executable
buckets and from 5,563 to 5,565 served rows (Professor Onyx and Rakdos, Patron
of Chaos); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,479 to 4,481 executable buckets and from
9,047 to 9,051 served rows.

Not yet served: Tempting Contract's Treasures for each opponent who makes
one, Meathook Massacre II's life payment against a return, and Charismatic
Conqueror's tap-or-token.

This is the fourth of ten clusters toward 0.81.0. Arbitrary valid Commander
deck support remains in progress.
