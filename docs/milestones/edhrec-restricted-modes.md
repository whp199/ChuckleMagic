# EDHREC cluster 89 — per-turn mode restrictions

Monument to Endurance groups its header and three bullets into one triggered
ability. A mode is chosen at announcement and becomes unavailable for that
source object for the rest of the turn. Countering the trigger does not undo
the choice. Copies retain the chosen mode without spending another choice.
With no modes remaining, a waiting trigger is removed from the stack.

The record distinguishes separate source objects, survives control changes
and source departure, and does not apply to a new battlefield visit. Turn
keys are invariant under four-seat views. A human's pending picker is rebuilt
from the same record after each choice and after exact restore. Practice uses
the first legal mode and progresses through draw, Treasure and opponent loss.

Ten focused cases cover all seats, four queued triggers, exhausted modes,
countering, copies, control changes, blinking, new turns, multiple sources,
ability loss and persistence. The browser casts and flashes back Faithless
Looting, chooses four discards, restores the narrowed picker, and verifies
that all three effects resolve once with no fourth mode or stalled choice.

The full suite passes 11,136 tests plus one expected failure in 603 files.
Twenty-nine browser scenarios pass; lint/build pass with existing warnings.
The fixed audit has 952 executable buckets, 1,727/1,830 served rows and 82 gap
cards. Monument's four former fragments become one ability, explaining the
three-row denominator change. No per-card regression is measured.

Harnesses: `scripts/drive-restricted-modes.mjs` and
`src/engine/__tests__/edhrec-restricted-modes.test.js`.
