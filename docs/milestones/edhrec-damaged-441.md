# EDHREC cluster 441 — Damage dealt to you

Two triggers on damage to their controller:
- Darien, King of Kjeldor: "Whenever you're dealt damage, you may create
  that many 1/1 white Soldier creature tokens.";
- Dissipation Field: "Whenever a permanent deals damage to you, return it
  to its owner's hand.".

**Reads.** "Whenever you're dealt damage" is "a source deals damage to
you": heard on each source's damage to its controller, the player, and
"that many" is that damage. Dissipation Field's "it" is the permanent that
dealt the damage, returned while it is on the battlefield; an instant's or
a sorcery's damage is not a permanent's.

**Validation.** 6 focused tests at three engine seats:
- an opponent's Lightning Bolt dealing Darien's controller 3 and making
  three Soldiers, and a Bolt at another player making none;
- an attacking Hill Giant returned to its owner's hand after it hits
  Dissipation Field's controller, and a Bolt returning nothing.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: AI's Hill Giant deals the human 3 in
combat; Darien offers three Soldiers, the human takes them, and Dissipation
Field returns the Giant to AI's hand.

The full suite passes 17,202 tests plus one expected failure across 998 files.
A fresh four-seat Practice game finishes in 216 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,526 to 4,528
executable buckets and from 9,138 to 9,140 served rows.

Not yet exact: combat damage from several sources at once is one damage
event, but Darien triggers once for each source, making the same number of
Soldiers across several offers.

This is the third of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
