# EDHREC cluster 278 — discard unless

"Discard N cards unless you discard a [type] card" and two conditional
discards did nothing:
- Thirst for Knowledge: "Draw three cards. Then discard two cards unless you
  discard an artifact card." (Tezzeret, Betrayer of Flesh's +1 the same;
  Thirst for Discovery "… a basic land card");
- Compulsive Research: "Target player draws three cards. Then that player
  discards two cards unless they discard a land card.";
- Bandit's Talent: "When this Class enters, each opponent discards two cards
  unless they discard a nonland card.";
- Shoreline Looter: "… draw a card. Then discard a card unless there are
  seven or more cards in your graveyard.";
- Moon-Circuit Hacker: "… you may draw a card. If you do, discard a card
  unless this creature entered this turn."

**The choice** (`engine/discardUnless.js`). The discard carries its
alternative, and the discarder chooses: N cards, or one card of the type.
- An engine seat holding a card of the type discards that one card, the
  one its discard policy ranks first. Otherwise it discards N cards.
- A human is asked through the discard picker, which now takes one card of
  the type as an answer too ("Select 2 cards from hand to discard, or an
  artifact card instead"). The answer is checked when it is applied. Holding
  no more than N cards does not skip the question when one card of the type
  is among them.
- Compulsive Research's "target player" is the caster, as its draw's
  already was.

**The conditions.** "Unless there are seven or more cards in your graveyard"
and "unless this creature entered this turn" are conditions read as the
discard would happen. Moon-Circuit Hacker's optional draw is the optional
loot's rung (engine/handRenewal.js): its prompt and its discard follow the
condition.

**"When this Class enters."** An entry trigger worded "When this Class
enters" (Fighter Class, Alchemist's Talent, Hunter's Talent, Bandit's
Talent), "When this Siege enters" (Invasion of Ikoria, Invasion of Zendikar)
or "When this Spacecraft enters" never fired. The self-reference list the
entry event checks was missing those words, although coverage counted the
triggers as served. They fire now.

**Validation.** 14 focused tests:
- the reads, the type tests and the legal answers;
- Thirst for Knowledge at three engine seats, with and without an artifact,
  and a human asked for the choice (including with only two cards in hand,
  one an artifact, or with no artifact);
- Compulsive Research, Tezzeret's +1 and Bandit's Talent at three engine
  seats;
- Shoreline Looter below and at threshold, and Moon-Circuit Hacker entered
  this turn and earlier, at three engine seats;
- Fighter Class's entry tutor and a Siege's entry trigger at three engine
  seats.

The browser drive adds two flows to `scripts/drive-keywords-274-278.mjs`:
- the human's Thirst for Knowledge: one Grizzly Bears is not an answer, and
  the Sol Ring alone is;
- the human's Bandit's Talent: each engine opponent discards its nonland
  card, and AI3, holding none, discards two.

The full suite passes 14,526 tests plus one expected failure across 835
files. A fresh four-seat Practice game finishes in 161 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,712 to 2,714
executable buckets and from 5,339 to 5,341 served rows: Thirst for
Knowledge and Shoreline Looter. (The Class and Siege entry triggers were
already counted.) The fixed top 1,000, the presets and the supplied corpus
are unchanged.

Not yet served: Waterbending Lesson's "unless you waterbend {2}". A pending
discard request, of any kind, still blocks save and resume.

This is the fifth cluster toward 0.59.0. Arbitrary valid Commander deck
support remains in progress.
