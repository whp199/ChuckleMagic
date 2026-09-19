# EDHREC cluster 93 — continuous attack requirements

Bident of Thassa pays its mana and tap costs, uses the stack and requires
opponents' creatures to attack if able through cleanup. Kardur's entry
trigger requires attacks and attacks at another player if able until its
controller's next turn. These are continuing rules: creatures that enter or
change controller later are evaluated at attack declaration. Removing the
source or the affected creature's abilities does not end the rule.

The declaration engine compares player requirements alongside goad,
accounts for planeswalkers and attack taxes, and never forces a tax payment.
Kardur's effect does not make a creature goaded. Its duration ends before the
controller's next turn, including when that departed player's turn is
skipped. Seat-valued duration records also work in the legacy two-seat view.
The review found and fixed a shared legality bug allowing phased-out
permanents to attack.

Thirteen focused tests cover payment, stack responses/copies, all four seats,
new creatures, control, ability loss, competing requirements, taxes,
planeswalkers, expiration, elimination and persistence. Browser checks pay
and restore Bident's activation, then cast Kardur through the real AI action
queue. A human-combat scenario prepared from that resolved capture verifies
that confirming no selected attackers still produces the required attack at
another opponent. That scenario does not simulate the intervening turns.

The full suite passes 11,189 tests plus one expected failure in 607 files.
Thirty-six browser scenarios pass across this development session.
Lint/build pass with existing warnings. The fixed audit has 953 executable
buckets, 1,733/1,830 served rows and 76 gap cards, with no measured regressions.

A fresh four-player Practice pod passes in 90 seconds with zero stalls and
zero validator refusals. Capture:
`tmp/drives/2026-09-19T19-43-43Z/latest.json`.

Harnesses: `scripts/drive-attack-requirements.mjs` and
`src/engine/__tests__/edhrec-attack-requirements.test.js`.
