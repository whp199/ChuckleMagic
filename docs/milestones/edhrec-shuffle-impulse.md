# EDHREC cluster 103 — shuffle/exile activation

Urza, Lord High Artificer’s five-mana ability now shuffles the live library
on resolution, then exiles its new top card with permission to play it free
until end of turn. The existing exile-casting authority still enforces normal
spell timing, land drops, ownership, expiry and consumption of that permission.
The activated resolver owns the complete sequence; a partial or unsupported
trailing instruction does not receive coverage credit. Shuffling is not a
library-search event. Removing Urza does not remove an already stacked ability.

Fifteen focused tests cover all four seats, shuffle order, paid and repeated
activation, free casts and land play, countering, source departure, empty
libraries, ability loss, timing, expiry, strict parsing and exact capture.
Two real-browser scenarios restore the paid activation and play permission,
then use the normal human controls to cast Sol Ring or play Forest from exile.

Full suite: 11,335 passing tests plus one expected failure across 617 files.
Fifty-six browser scenarios pass in this development session. The fixed audit
has 958 executable buckets, 1,745/1,830 served rows and 65 gap cards. The supplied
corpus remains 288/310 buckets and 518/586 rows. All seven presets hold their
previous coverage; the five included precons have no classified gaps across
353 unique cards. See the 0.21.0 release checkpoint for final packaging and
fresh Practice-game validation.

Harnesses: `scripts/drive-shuffle-impulse.mjs` and
`src/engine/__tests__/edhrec-shuffle-impulse.test.js`.
