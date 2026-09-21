# EDHREC cluster 110 — the counters leftovers

The two counter cards cluster 108 left on the list, each needing a
mechanism the engine did not have.

**Forgotten Ancient** (rank 916): "At the beginning of your upkeep, you may
move any number of +1/+1 counters from this creature onto other creatures."
A division session on the trigger — the divided-damage session with counters
as the currency and "any number" as the total. When the trigger stacks, the
announcement offers every other creature on any side, one slot per counter
the Ancient carries (no counters, no session); the human picks the creatures,
then how many each gets in the division modal, worded for counters, where the
total may fall short of the announced amount and the rest stay put; an engine
seat moves every counter onto its most valuable other creature. The rung
moves each share from the Ancient to a target still a creature on a
battlefield, capped by what the Ancient carries when it resolves, and a
choice of no creatures moves nothing — the printed may. The cast-payoff
trigger was already read.

**Elspeth, Storm Slayer** (rank 863): "0: Put a +1/+1 counter on each
creature you control. Those creatures gain flying until your next turn."
"Those creatures" are the ones the sentence before it swept — the
controller's creatures as they stand — and the grant is the first in this
engine to outlive the turn: it rides `nextTurnGrants` on the card, read by
the one keyword reader, ended by the turn wrap when the controller's next
turn begins (the ordinal recorded on the grant) and by a zone change, never
by the end-of-turn sweep that tears every other temporary grant down; saved
and loaded with the card. The token doubler and the other two loyalty
abilities were already read.

Twelve tests: the Ancient's compile (rung-only, stacked, a decision, refused
by the may-gate), the announcement's spec and candidates and the any-number
rule, each engine seat moving everything onto its Angel, the human's picks
and shares with a too-large share refused and a choice of none moving
nothing; Elspeth's compile, each seat's counters and flying (an opponent's
creature untouched), and the grant surviving one turn wrap while another
seat's grant ends as that seat's turn begins, and ending with a zone change.

Driven in the browser through the real controls
(`scripts/drive-counters-leftovers.mjs`, `scenarios/counters-leftovers.json`):
the human's upkeep trigger asks for the creatures (every other creature on
any side), the division modal reads "move up to 4 +1/+1 counters", one and
two are given and one stays; Elspeth's 0 gives every creature a counter and
flying that is still there once the next seat's turn has begun.

The fixed audit after cluster 110: 967 executable buckets, 1,764/1,829
served rows, 48 gap cards (967 / 1,762 / 50 after cluster 109); the seven
presets are unchanged and the supplied corpus gains Forgotten Ancient's row
(519/586), with no regressions.

Harness: `src/engine/__tests__/edhrec-counters-leftovers.test.js`.
