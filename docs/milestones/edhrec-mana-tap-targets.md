# EDHREC cluster 102 — targeted mana-tap triggers

Forbidden Orchard now produces its mana immediately and queues a targeted
Spirit trigger on the stack. Mana floating, spell payment and activated
ability payment share the tap-event producer. A normal tap without mana or
tapping Orchard to pay another permanent’s ability does not trigger it.
Payment completes before the opponent is announced; token creation waits for
resolution. Countering the trigger preserves the paid mana, and the target’s
hexproof and token replacements apply normally. Source removal cannot erase
an existing trigger. Legacy saved rider requests retain a compatibility
resumer, while new payments cannot duplicate the old immediate token.

Fifteen focused tests cover four seats, mana/payment paths, target legality,
source removal, countering, ability loss, phasing, replacements and capture.
The two browser scenarios found and fixed a separate human spell-payment
path, then verified both paid casting and manual floating, target choices,
stack order, exact capture and no duplicate trigger when spending floated mana.

Full suite: 11,320 passing tests plus one expected failure across 616 files.
Fifty-four browser scenarios pass in this development session. Lint/build
pass with standing warnings. Fixed audit: 958 executable buckets,
1,744/1,830 served rows, 66 gap cards. The broader corpus and fresh Practice
pod checks remain those recorded for cluster 100.

Harnesses: `scripts/drive-mana-tap-targets.mjs` and
`src/engine/__tests__/edhrec-mana-tap-targets.test.js`.
