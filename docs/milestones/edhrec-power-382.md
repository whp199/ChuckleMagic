# EDHREC cluster 382 — Sized by a creature

Amounts sized by a creature, and grants keyed to one creature type:
- Berserk: "Cast this spell only before the combat damage step." and "Target
  creature gains trample and gets +X/+0 until end of turn, where X is its
  power. At the beginning of the next end step, destroy that creature if it
  attacked this turn.";
- Ancestral Anger: "gets +X/+0 until end of turn, where X is 1 plus the
  number of cards named Ancestral Anger in your graveyard";
- Thickest in the Thicket: "put X +1/+1 counters on target creature, where X
  is that creature's power";
- Shadowheart, Dark Justiciar: "Sacrifice another creature: Draw X cards,
  where X is that creature's power.";
- Otepec Huntmaster: "{T}: Target Dinosaur gains haste until end of turn.";
- Brallin, Skyshark Rider: "{R}: Target Shark gains trample until end of
  turn.";
- Iron Spider, Stark Upgrade: "{T}: Put a +1/+1 counter on each artifact
  creature and/or Vehicle you control.".

**Reads.** "Where X is its power" reads the target's power as the pump
resolves, and "1 plus the number of cards named …" counts its own name in its
caster's graveyard. Counters "equal to that creature's power" read the
target, and cards drawn "equal to that creature's power" read the creature
the cost sacrificed. "Cast this spell only before the combat damage step" is
a timing gate. Berserk's end-step destruction is a delayed departure that
destroys the creature only if it attacked this turn. A lone creature type
("Target Dinosaur", "Target Shark") is a target filter. An "and/or" counter
sweep counts each permanent once, a Vehicle among them.

**Validation.** 18 focused tests at three engine seats:
- Berserk doubling a Hill Giant's power with trample, destroying it at the
  end step only if it attacked, and refused after the combat damage step;
- Ancestral Anger at +3/+0 with two Ancestral Angers in the graveyard;
- Thickest in the Thicket putting three counters on a Hill Giant;
- Shadowheart drawing three for a sacrificed Hill Giant;
- Otepec Huntmaster giving a Dinosaur haste and refusing a Bear, and Brallin
  giving a Shark trample;
- Iron Spider putting a counter on each artifact creature and Vehicle, never
  on a Sol Ring or a Bear.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Berserk on their Hill Giant, with its end-step destruction
  scheduled;
- the human's Iron Spider counting their Ornithopter and Smuggler's Copter,
  not their Sol Ring.

The full suite passes 16,491 tests plus one expected failure across 939 files.
A fresh four-seat Practice game finishes in 127 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The supplied corpus goes from 302 to 303
executable buckets and from 557 to 558 served rows (Berserk); the fixed top
1,000, the top 3,000 and the presets are unchanged. The top 5,000 goes from
4,411 to 4,414 executable buckets and from 8,925 to 8,932 served rows.

Not yet served: Brallin's "Partner with Shabraz, the Skyshark" entry search.

This is the fourth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
