# EDHREC cluster 440 — Blockers' own triggers

Two triggers on a blocker's own block:
- Wall of Frost: "Whenever this creature blocks a creature, that creature
  doesn't untap during its controller's next untap step.";
- Shield Sphere: "Whenever this creature blocks, put a -0/-1 counter on
  it.".

**Reads.** Each blocker's block was already an event, heard until now only
in compounds ("attacks, blocks, or becomes the target of a spell", "blocks
or becomes blocked"); "Whenever this creature blocks" and "… blocks a
creature" are heard on their own now. Wall of Frost's "that creature" is
the creature it blocks, handed over by the block event, kept tapped through
its controller's next untap step. Every power/toughness counter now counts
on each axis by itself, so a -0/-1 counter lowers toughness alone; a chip
for one reads "-0/-1 ×1".

**Validation.** 7 focused tests:
- -0/-1 counters on toughness alone, beside a +1/+1 counter;
- Wall of Frost keeping the Hill Giant it blocks tapped through the next
  untap step, and never itself (three engine seats);
- Shield Sphere taking a -0/-1 counter when it blocks, 0/5 after, and the
  attacker none (three engine seats).

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: AI's Hill Giant and Grizzly Bears attack
the human; their Wall of Frost blocks the Giant, which won't untap during
AI's next untap step, and their Shield Sphere blocks the Bears and takes a
-0/-1 counter.

The full suite passes 17,196 tests plus one expected failure across 997 files.
A fresh four-seat Practice game finishes in 146 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,524 to 4,526
executable buckets and from 9,136 to 9,138 served rows.

Not yet exact: Wall of Frost blocking an untapped (vigilant) attacker sets
nothing, though the creature would stay tapped if it became tapped before
that untap step. Not yet served: Wall of Roots' -0/-1 counter cost and
Brimaz, King of Oreskos's token blocking the creature Brimaz blocks.

This is the second of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
