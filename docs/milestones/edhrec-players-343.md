# EDHREC cluster 343 — Target players, each

Abilities aimed at several target players that did nothing:
- Court of Cunning: "At the beginning of your upkeep, any number of target
  players each mill two cards. If you're the monarch, each of those players
  mills ten cards instead.";
- Priest of Forgotten Gods: "{T}, Sacrifice two other creatures: Any number
  of target players each lose 2 life and sacrifice a creature of their
  choice. You add {B}{B} and draw a card.";
- Gleaming Splendor: "{2}{W}: Two target players each draw a card."

**Reads.** One effect for each of several target players, aimed as the
ability goes on the stack: any number of players, or exactly two. The
players still legal as it resolves each take it in turn order; with none of
them left it does nothing. Court of Cunning's monarch sentence restates its
mill at ten cards, through the existing monarch branch. Priest's players
each choose their own sacrifice, then its controller adds {B}{B} and draws.
A human picks the players from those at the table. The same reader serves
Riverchurn Monument's "{1}, {T}: Any number of target players each mill two
cards."

**Engine seats.** An engine seat aims a harm at every opponent it may
target. It aims a gift of cards at itself first, then at the opponent
holding the fewest.

**Validation.** 11 focused tests, most at three engine seats:
- the reads;
- Court of Cunning's two cards for each opponent, and ten for the monarch;
- Priest of Forgotten Gods' drain and edict on each opponent, then its
  controller's {B}{B} and card;
- Gleaming Splendor's cards for its controller and one other player;
- a human choosing two of Court of Cunning's players.

The browser drive `scripts/drive-keywords-339-343.mjs` adds two flows:
- at the human's upkeep, their Court of Cunning mills the AI and AI3 two
  cards each;
- the human's Gleaming Splendor draws a card for them and for the AI.

The full suite passes 15,721 tests plus one expected failure across 900 files.
A fresh four-seat Practice game finishes in 137 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,784 to 2,785 executable
buckets and from 5,497 to 5,500 served rows (Priest of Forgotten Gods, Court
of Cunning and Gleaming Splendor); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 4,282 to 4,284
executable buckets and from 8,639 to 8,643 served rows.

Not yet served: the spells aimed at several players (Singularity Rupture,
Scheming Symmetry, Call the Coppercoats) and Shadrix Silverquill's modes for
different players.

This is the fifth cluster toward 0.72.0. Arbitrary valid Commander deck
support remains in progress.
