# EDHREC cluster 502 — The hand that holds the bridge

Ensnaring Bridge: "Creatures with power greater than the number of cards
in your hand can't attack."

**Reads.** An attack restriction of the kind Moat prints (cluster 132),
read by the statics after every pump: a creature of any seat, its
controller's own included, whose power is greater than the cards in the
Bridge controller's hand can't be declared as an attacker, and the refusal
names the Bridge. It changes as the hand and the powers change.

**Validation.** 5 focused tests at every seat:
- with two cards in the Bridge controller's hand, Grizzly Bears may attack
  and Hill Giant may not, the refusal naming the Bridge;
- with three, Hill Giant may; pumped past three, it may not again.

The browser drive `scripts/drive-keywords-499-508.mjs` (scenario
`keywords-499-508`) adds one flow: with two cards in AI's hand the human's
Hill Giant is refused and Grizzly Bears attacks.

The full suite passes 17,551 tests plus one expected failure across 1,059
files. A fresh four-seat Practice game finishes in 199 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,552 to 4,553
executable buckets and from 9,219 to 9,220 served rows.

This is the fourth of ten clusters toward 0.91.0. Arbitrary valid Commander
deck support remains in progress.
