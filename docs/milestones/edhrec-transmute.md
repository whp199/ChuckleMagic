# EDHREC cluster 94 — transmute

Hand activation pays the printed transmute cost and discards its source before
putting the ability on the stack. Both human and AI entry points enforce sorcery
timing. Resolution searches for the source card’s exact mana value, including
zero for Tolaria West, with X treated as zero outside the stack. Human and AI
pickers share this restriction. Countering the ability does not refund its costs.
Practice can propose affordable transmute activations with an eligible find;
model prompts expose the ability ID and distinguish hand-activation timing.
The review also fixes channel incorrectly emitting cycling events in the AI path.

Fifteen focused checks cover six transmute cards, all four seats, timing,
affordability, countering, search-filter parity and exact persistence. Two real
browser scenarios open the visible hand menu, pay/discard Muddle the Mixture or
Tolaria West, restore the stacked activation and select the only eligible card.
The browser also checks a combat-phase timing refusal before payment. The legacy
library-search modal itself still cannot be captured while open.

The full suite passes 11,204 tests plus one expected failure in 608 files.
Thirty-eight browser scenarios pass across this development session. Lint/build
pass with standing warnings. The fixed audit is 954 executable buckets,
1,734/1,830 served rows and 75 gap cards. No measured regressions. The latest
fresh Practice pod remains the cluster-93 run; no new LMStudio pod was run.

Harnesses: `scripts/drive-transmute.mjs` and
`src/engine/__tests__/edhrec-transmute.test.js`.
