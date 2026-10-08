# EDHREC cluster 426 — Turn ledgers

Smuggler's Share: "At the beginning of each end step, draw a card for each
opponent who drew two or more cards this turn, then create a Treasure token
for each opponent who had two or more lands enter the battlefield under
their control this turn.".

**Reads.** The draw counts each opponent's draws this turn (the per-seat
tally gameEngine.js keeps); the Treasures count each opponent's land
entries this turn, a new per-seat tally kept where landfall fires — so a
played land, a search's batch and a land token all count — and cleared
with the turn.

**Validation.** 6 focused tests at three engine seats:
- Smuggler's Share drawing a card for the opponent who drew two and making
  a Treasure for the one with two land entries, and nothing when nobody is
  past either number;
- two lands entering for an opponent counted (a creature beside them not),
  and the Treasure made for them at that end step.

The browser drive `scripts/drive-keywords-419-428.mjs` (scenario
`keywords-419-428`) adds one flow: the human's Vision Skeins makes every
player draw two, and at the human's end step Smuggler's Share draws them a
card for each of the three opponents.

The full suite passes 17,128 tests plus one expected failure across 983 files.
A fresh four-seat Practice game finishes in 167 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,840 to 2,841 executable
buckets and from 5,608 to 5,609 served rows (Smuggler's Share); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,513 to 4,514 executable buckets and from 9,120 to 9,121 served rows.

Not yet served: Breena, the Demagogue's draw for a player who attacks an
opponent with more life than another of its controller's opponents.

This is the eighth of ten clusters toward 0.83.0. Arbitrary valid
Commander deck support remains in progress.
