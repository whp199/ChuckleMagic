# Vengeful Ancestor target announcement

A fresh four-seat Practice pod completed in 102 seconds with no stalls or
validator refusals, but its log showed Vengeful Ancestor falling back for entry
and attack triggers. The printed goad effect could resolve only if a target had
already been supplied; the existing test inserted that target itself.

Single-target goad now uses the shared announcement flow. AI seats choose legal
creatures, the human receives the target picker before responses, and captures
preserve the pending choice. Resolution rechecks protection, creature type and
battlefield identity. Source removal does not stop a properly announced goad.
Entry timestamps now follow existing battlefield/effect timestamps even in older
scenarios without a saved sequence, so blinking cannot reuse a target’s old visit.

Validation: nine new behavioral tests and two browser scenarios cover every AI
seat, real casts and attacks, capture/restore, illegal targets, source removal,
and blink. The old test now relies on actual announcement. Full suite: 9,556
passing tests and one expected failure; lint/build pass with standing warnings.
Version remains 0.14.0 pending top-1000 completion.
