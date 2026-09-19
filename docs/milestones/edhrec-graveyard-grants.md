# EDHREC cluster 84 — granted escape and retrace

Underworld Breach grants escape to nonland graveyard cards for their mana
cost plus three other graveyard cards. Six grants retrace to nonland
permanent cards during its controller's turn. The grants are read from the
live battlefield, including control, phasing and ability loss.

Graveyard casting now exposes separate routes for printed escape,
flashback, retrace, conditional permission and granted costs. The human
chooses between routes before targeting and payment; Practice and the model
use an explicit `graveyardMode`. Every path validates the selected route
again and charges its own additional costs. A vanished grant cannot silently
fall back to a different cost. Escape and flashback cannot combine with a
second alternative cost. The selected route belongs to this stack item,
not to a later incarnation of the card.

Twelve focused cases cover all seats, native versus granted escape,
flashback disposal, exact cost selection, grant loss, type and turn
restrictions, invalid payments, multiple grants, Practice and capture.
Two browser scenarios exercise the human route picker, actual exile and
discard controls, mana payment, and restoring the selected stack item.

The fixed audit has 948 executable buckets, 1,722/1,833 served rows and
87 gap cards, with no per-card regressions. The full suite passes 11,087
tests plus one expected failure across 598 files; lint/build pass with
existing warnings. Twenty-four browser scenarios have passed.

Breach's two printed abilities are now served. Six's attack-triggered mill
and land recovery remains a separate cluster.

Harnesses: `scripts/drive-graveyard-grants.mjs` and
`src/engine/__tests__/edhrec-graveyard-grants.test.js`.
