# EDHREC cluster 479 — A fight by name

Gargos, Vicious Watcher: "Whenever a creature you control becomes the
target of a spell, Gargos fights up to one target creature you don't
control."

**Reads.** A trigger's fight (cluster 125's Kogla: "it fights up to one
target creature you don't control") names its source by its name too. The
target is announced as the trigger goes on the stack, and none may be
chosen.

**Validation.** 3 focused tests at three engine seats: an opponent's
Lightning Bolt aimed at the seat's Grizzly Bears sends Gargos to fight that
opponent's Hill Giant, which dies; Gargos survives.

The browser driver `scripts/drive-keywords-479-488.mjs` (scenario
`keywords-479-488`) starts with one flow: AI's Lightning Bolt at the
human's Grizzly Bears sends Gargos to fight AI's Hill Giant.

The full suite passes 17,407 tests plus one expected failure across 1,036
files. A fresh four-seat Practice game finishes in 150 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,189 to 9,190
served rows; its 4,541 executable buckets are unchanged.

This is the first of ten clusters toward 0.89.0. Arbitrary valid Commander
deck support remains in progress.
