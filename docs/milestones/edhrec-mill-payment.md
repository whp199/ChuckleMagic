# EDHREC cluster 86 — paid recovery from a milled batch

Ripples of Undeath now triggers at its controller's first main phase, mills
three cards, then offers payment of one mana and three life to recover a
card from that batch. Failure or refusal to pay leaves the cards milled.
Payment uses real mana sources and respects life locks and current resources.
Practice declines a lethal life payment; a human can choose one, with state
based actions checked after the ability finishes.

Payment and recovery are separate serialized stages. A restored paid stage
cannot pay or mill again. The chosen card must be one of the linked graveyard
objects; source departure does not undo the trigger. The shared resolver
continues to serve Six's optional land selection.

Eleven focused cases cover every seat, timing, counters, unavailable payment,
life locking, decline, resource revalidation, lethal payment, both capture
stages and source departure. The browser advances into first main, captures
both stages, pays with a real Forest, and recovers the chosen Six.

The fixed top-1,000 audit has 950 executable buckets, 1,724/1,833 served rows
and 85 gap cards. Supplied decks remain at 287/310 buckets and 516/586 rows;
all seven presets have no measured regressions. The five included precons
have zero classified gaps across 353 unique cards. The full suite passes
11,108 tests plus one expected failure across 600 files. Twenty-six browser
scenarios pass; lint/build pass with existing warnings.

Harnesses: `scripts/drive-mill-payment.mjs` and
`src/engine/__tests__/edhrec-mill-payment.test.js`.

The subsequent four-seat Practice pod passes in 79 seconds with zero stalls
and zero validator refusal lines. Capture:
`tmp/drives/2026-09-19T18-28-28Z/latest.json`.
