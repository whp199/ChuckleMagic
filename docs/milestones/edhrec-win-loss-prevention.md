# EDHREC cluster 53 — continuous win/loss prevention

Platinum Angel, Abyssal Persecutor and complete unconditional single-clause
restrictions now prevent the corresponding game result while their source is
active. Every seat reads the source's current controller, phasing and ability
loss. Removing the last source immediately releases a loss from lethal life,
poison or commander damage. A prevented effect loss, including an unpaid Pact,
is consumed without leaving a delayed loss behind.

Failed empty-library draws are checked only since the previous state-based
check (CR 704.5b). A protected draw therefore does not become a loss when the
Angel later leaves. The next actual failed draw can lose normally. Concessions
remain immediate, and the last remaining player wins despite a win restriction
(CR 104.2a). Rules reference: [official Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-one focused tests cover all seats, current control, phased and silenced
sources, multiple sources, simultaneous eliminations, real paid Angel casting,
Pact nonpayment, Laboratory Maniac's actual draw replacement, capture and seat
mirrors. Four browser cases verify paid Angel/Bolt/Naturalize with negative-life
capture and ordinary Resume, consecutive empty-library draws, unpaid Pact, and
Laboratory Maniac before and after an opponent's Angel leaves.

The full suite passes 10,509 tests plus one expected failure across 557 files.
Lint/build pass with standing warnings. All five precons retain zero classified
gaps across 353 unique cards. Fixed top-1,000, preset and merged corpus coverage
is unchanged: 904 executable buckets, 1,654/1,836 served rows and 144 gap cards.
This cluster repairs behavior without increasing that classifier count.

A fresh four-seat Practice pod finishes in 143 seconds with zero stalls or
validator refusals. All game/chat criteria pass; its full 2,191-line log
contains no unresolved-effect fallbacks.

Conditional restrictions, durations and additional instructions are not claimed
by this complete-clause reader. Lich's Mastery's other abilities are outside
this cluster.

Harnesses: `src/engine/__tests__/edhrec-win-loss-prevention.test.js` and
`scripts/drive-win-loss-prevention.mjs`.
