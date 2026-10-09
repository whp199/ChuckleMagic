# EDHREC cluster 458 — Exiled for a Salamander

Amphin Mutineer: "When this creature enters, exile up to one target
non-Salamander creature. That creature's controller creates a 4/3 blue
Salamander Warrior creature token.".

**Reads.** "Exile up to one target creature" (Solitude, cluster 120) reads
a "non-<type>" qualifier too, as the destroy form already did: a
Salamander is never a legal target, and with none chosen nothing is exiled
and no token is made. The token goes to the exiled creature's controller.

**Validation.** 7 focused tests:
- the target read as up to one non-Salamander creature, the entry as the
  exile and the token;
- an opponent's Hill Giant exiled and a 4/3 Salamander Warrior created for
  that opponent, none for the caster (three engine seats);
- with only a Salamander to aim at, nothing exiled (three engine seats).

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human casts Amphin Mutineer, its
entry exiles AI's Hill Giant, and AI creates a 4/3 Salamander Warrior.

The full suite passes 17,274 tests plus one expected failure across 1,015
files. A fresh four-seat Practice game finishes in 114 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,158 to 9,159
served rows; its 4,532 executable buckets are unchanged.

Not yet served: Lulu, Stern Guardian's stun counter on a creature attacking
its controller.

This is the last of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
