# EDHREC cluster 419 — What a discarded card was

A spell that reads the card it discarded:
- Grab the Prize: "As an additional cost to cast this spell, discard a
  card. Draw two cards. If the discarded card wasn't a land card, Grab the
  Prize deals 2 damage to each opponent.";
- Reckless Handling: "Search your library for an artifact card, reveal it,
  put it into your hand, shuffle, then discard a card at random. If an
  artifact card was discarded this way, Reckless Handling deals 2 damage to
  each opponent.".

**Reads.** A cast records the cards its additional cost discarded, as they
were, beside the creatures it sacrificed, so "the discarded card" is the
card the cost took. Reckless Handling's search hands over to its random
discard, read off its controller's hand as the discard happens: the card
is chosen at random, and its type decides the damage.

**Validation.** 6 focused tests at three engine seats:
- Grab the Prize dealing 2 damage to each opponent for a discarded Grizzly
  Bears, and none for a discarded Mountain;
- Reckless Handling fetching Sol Ring, discarding it (the only card) and
  dealing 2 to each opponent; with no artifact to find, a Mountain discarded
  and no damage.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) starts with two flows:
- the human's Grab the Prize, Grizzly Bears discarded: two cards drawn, 2
  damage to each opponent;
- the human's Reckless Handling: Sol Ring found and discarded at random, 2
  damage to each opponent.

The full suite passes 17,075 tests plus one expected failure across 976 files.
A fresh four-seat Practice game finishes in 134 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,833 to 2,835 executable
buckets and from 5,595 to 5,597 served rows (Grab the Prize, Reckless
Handling); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,505 to 4,507 executable buckets and from
9,105 to 9,107 served rows.

Not yet served: Malcolm, Alluring Scoundrel's free cast of the discarded
card.

This is the first of ten clusters toward 0.83.0. Arbitrary valid Commander
deck support remains in progress.
