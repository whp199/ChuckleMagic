# EDHREC cluster 43 — library selections and Delve

Dig Through Time now privately chooses two of the top seven cards and orders the
rest on the bottom. Growing Rites of Itlimoc reveals an optional creature from its
top four. Loot, Exuberant Explorer looks at six and may put a creature onto the
battlefield within the current land-count limit, then randomizes the remainder on
the bottom. Every looked-at card remains visible, including ineligible choices.
Selections, ordering, and subsequent copy/type entry choices survive capture and
ordinary Resume. Entry choices finish before library movement and entry triggers.
Putting cards into a hand does not produce draw events.

Delve now pays the generic portion of a spell's final cost by exiling selected
cards from its caster's graveyard. Humans choose cards or request a suggested
payment; AI actions may supply exact IDs or use automatic payment. The solver
preserves graveyard cards when mana suffices, keeps colored requirements, excludes
cards reserved for another cost, and checks graveyard object identity at commit.
Costs remain paid when the spell is countered. Spending mana as though it were any
color changes only mana payments, after Delve and convoke assignments.

Rules references: [Foundations release notes](https://magic.wizards.com/en/news/feature/foundations-release-notes)
for Loot; [Lost Caverns release notes](https://magic.wizards.com/en/news/feature/the-lost-caverns-of-ixalan-release-notes)
for Growing Rites; [Marvel Super Heroes release notes](https://magic.wizards.com/en/news/feature/marvel-super-heroes-release-notes)
for Dig and Delve. Growing Rites' transformation is tracked separately and remains
unserved at this checkpoint.

Fifty-five focused regressions cover four seats, private selections, short and
empty libraries, legal choices, declined choices, current land counts, entry
triggers, copy/type choices, countering, paid state, graveyard identity, spending
permissions, convoke, and Practice planning. Seven browser cases verify real
payment cancellation/commit, suggested Cruise payment, Dig capture and ordinary
Resume, Rites selection/decline, Loot entry triggers and type choices, and a real
Counterspell. Browser logs contain no unresolved-effect fallbacks.

Harnesses: `src/engine/__tests__/edhrec-library-selection.test.js`,
`src/engine/__tests__/delve.test.js`, and `scripts/drive-library-selection.mjs`.
Audit: `tmp/edhrec-library-selection.json` and `.md`.

The full suite passes 10,281 tests plus one expected failure across 545 files.
Lint has zero errors and the two standing hook warnings; the build passes.
The fixed audit records 901 executable card buckets and 1,637/1,836 served
ability/access rows, with 151 cards retaining listed gaps. Version stays 0.14.0
until the remaining corpus is complete.

A fresh four-seat Practice pod completes in 136 seconds with no stalls or validator
refusals. Game/chat audits pass, and its full 1,607-line log has no unresolved-effect
fallbacks. Capture: `tmp/drives/2026-09-12T15-21-36Z/latest.json`.
