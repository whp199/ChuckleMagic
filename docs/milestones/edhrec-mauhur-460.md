# EDHREC cluster 460 — One more counter, by type

Mauhúr, Uruk-hai Captain: "If one or more +1/+1 counters would be put on
an Army, Goblin, or Orc you control, that many plus one +1/+1 counters are
put on it instead.".

**Reads.** Hardened Scales' replacement ("that many plus one") reads a list
of creature types as its subject: a permanent its controller controls with
any one of them gets one more +1/+1 counter. Mauhúr is an Orc, so its own
counters grow too; another creature, or an opponent's Goblin, is untouched.

**Validation.** 3 focused tests at three engine seats: two +1/+1 counters
become three on its controller's Goblin Guide and on Mauhúr, and stay two on
their Grizzly Bears and on an opponent's Goblin Guide.

The browser drive `scripts/drive-keywords-459-468.mjs` (scenario
`keywords-459-468`) adds one flow: the human's Battlegrowth puts two +1/+1
counters on their Goblin Guide.

The full suite passes 17,285 tests plus one expected failure across 1,017
files. A fresh four-seat Practice game finishes in 163 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,532 to 4,533
executable buckets and from 9,161 to 9,162 served rows.

Not yet served: Liliana's Triumph's discard when its caster controls a
Liliana planeswalker.

This is the second of ten clusters toward 0.87.0. Arbitrary valid Commander
deck support remains in progress.
