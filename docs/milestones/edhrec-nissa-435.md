# EDHREC cluster 435 — A land awakens

Nissa, Who Shakes the World's +1: "Put three +1/+1 counters on up to one
target noncreature land you control. Untap it. It becomes a 0/0 Elemental
creature with vigilance and haste that's still a land.".

**Reads.** "It becomes a 0/0 Elemental creature … that's still a land" is
awaken's becoming of cluster 258 (engine/awaken.js), on the land the
counters went on, with vigilance beside its haste. The counters go on
first, the land is untapped, then it becomes the creature, so it is a 3/3
at once; the becoming has no end.

**Validation.** 3 focused tests at three engine seats: a tapped Forest
untapped and made a 3/3 Elemental creature land with vigilance and haste,
Nissa going to 6 loyalty.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: the human's +1 on their tapped Forest
untaps it, and it becomes a 3/3 Elemental creature land with vigilance and
haste.

The full suite passes 17,173 tests plus one expected failure across 992 files.
A fresh four-seat Practice game finishes in 174 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,619 to 5,620 served
rows (Nissa, Who Shakes the World); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,132 to 9,133 served
rows; its 4,522 executable buckets are unchanged.

Not yet served: Druid Class's level 3 land, a creature whose power and
toughness are the number of lands its controller controls.

This is the seventh of ten clusters toward 0.84.0. Arbitrary valid
Commander deck support remains in progress.
