# EDHREC cluster 480 — Life for the greatest sacrifice

Shadowgrange Archfiend: "When this creature enters, each opponent
sacrifices a creature with the greatest power among creatures they control.
You gain life equal to the greatest power among creatures sacrificed this
way."

**Reads.** The edict with the greatest power (cluster 155's Crackling Doom)
carries a rider: the greatest power among the creatures sacrificed, each as
it was, is life for the edict's controller. A human opponent picks among
their greatest; the table's two-seat completion of that pick gives the
life too.

**Validation.** 4 focused tests at three engine seats:
- one opponent's Hill Giant (over its Grizzly Bears) and another's Craw
  Wurm sacrificed, a third with nothing, and 6 life for the Archfiend's
  controller;
- the table's completion of the human's pick giving the Archfiend's
  controller 3 life.

The browser drive `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) adds one flow: the human casts Shadowgrange Archfiend;
AI's Hill Giant and AI2's Craw Wurm are sacrificed, and the human gains 6
life.

The full suite passes 17,411 tests plus one expected failure across 1,037
files. A fresh four-seat Practice game finishes in 144 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,541 to 4,542
executable buckets and from 9,190 to 9,191 served rows.

Not yet served: Shadowgrange Archfiend's madness cost, which adds 8 life
to its mana.

This is the second of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
