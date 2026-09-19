# EDHREC cluster 82 — conditional graveyard casting

Gravecrawler's own graveyard permission now uses the same route as native
graveyard casting costs. The permission is recomputed from the caster's
current battlefield whenever the hand surface, Practice planner, actor
validator, executor or human payment path asks. It requires a permanent
with the named creature subtype, including changeling and Kindred; an
opponent's permanent or a phased-out object cannot satisfy it.

The card pays its normal mana cost and follows normal timing. It is cast
from its owner's graveyard, stays a normal permanent when it resolves, and
returns to the graveyard if countered. Losing the qualifying permanent
after the cast does not undo a legally announced spell. No cast permission
is stamped permanently onto the card, so capture/restore and later control
changes cannot preserve an expired condition.

Ten focused cases cover every seat, costs, timing, creature types, source
loss, repeated casting, exact capture and Practice proposals. Existing
escape, retrace and flashback suites pass. The browser scenario restores
the graveyard card, casts it using a real Swamp, and checks that it is not
offered without a Zombie.

The fixed set has **947 executable buckets, 1,719/1,833 served rows and 88
cards with gaps**. The full suite passes 11,067 tests plus one expected
failure across 596 files. This work has twenty-one passing browser
scenarios; lint and production build pass with existing warnings.

This cluster does not claim the escape or retrace grants on Underworld
Breach and Six, which also need alternative-cost selection.

Harnesses: `scripts/drive-graveyard-permission.mjs` and
`src/engine/__tests__/edhrec-graveyard-permission.test.js`.
