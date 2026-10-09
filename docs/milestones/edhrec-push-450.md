# EDHREC cluster 450 — Revolt

Fatal Push: "Destroy target creature if it has mana value 2 or less.
Revolt — Destroy that creature if it has mana value 4 or less instead if a
permanent left the battlefield under your control this turn.".

**Reads.** Revolt reads a new per-turn ledger: a permanent (a token
included) left the battlefield under that player's control this turn,
recorded with every departure and cleared as the turn ends. The two lines
are one destroy whose mana value cap is read as the spell resolves: 2, or 4
with revolt. Any creature is a legal target — "if it has mana value 2 or
less" is never a limit on targeting — and a creature above the cap is
spared, said so in the log.

**Validation.** 4 focused tests:
- at three engine seats: Hill Giant (mana value 4) spared and Grizzly
  Bears destroyed without revolt; after the caster's own Llanowar Elves
  dies, the Giant destroyed and Serra Angel (5) spared;
- an opponent's departure is not the caster's revolt.

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: AI's Hill Giant survives the human's
first Fatal Push; the second destroys the human's own Llanowar Elves, and
the third, with revolt, destroys the Giant.

The full suite passes 17,237 tests plus one expected failure across 1,007
files. A fresh four-seat Practice game finishes in 101 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,529
executable buckets and 9,152 served rows.

Not yet exact: the practice AI holds instant removal, Fatal Push among it,
rather than casting it in its own main phase.

This is the second of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
