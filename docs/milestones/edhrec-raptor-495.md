# EDHREC cluster 495 — A Dinosaur dealt damage

Marauding Raptor: "Whenever another creature you control enters, this
creature deals 2 damage to it. If a Dinosaur is dealt damage this way, this
creature gets +2/+0 until end of turn."

**Reads.** "It" is the creature that entered, the entry event's subject
(the blocker's subject of cluster 252). The rider is read live, after the
damage: the creature, of the Dinosaur type, dealt the damage, marked on it
or dead of it. A creature that was not dealt the damage gives nothing. With
its creature spell discount, every line of the Raptor is served.

**Validation.** 5 focused tests at every seat:
- the rider read live after the damage;
- Colossal Dreadmaw enters: 2 damage marked, the Raptor 4/3 until end of
  turn; Grizzly Bears enters and dies of the 2, and the Raptor stays 2/3.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human casts Colossal Dreadmaw for
{1} less; it takes 2 damage and the Raptor gets +2/+0.

The full suite passes 17,506 tests plus one expected failure across 1,052
files. A fresh four-seat Practice game finishes in 535 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,211 to 9,212
served rows; its 4,548 executable buckets are unchanged.

This is the seventh of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
