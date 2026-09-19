# EDHREC cluster 85 — mill and select from that batch

Six's attack trigger now mills three cards, then offers its controller up
to one land from those cards. It never selects an older graveyard card or
mills before the trigger resolves. The linked batch stores graveyard object
identities so a card that leaves and returns cannot be recovered by the
old instruction. Copied triggers mill and choose independently.

The human may choose a particular eligible land or none. Both the already
milled batch and its pending choice survive exact capture, reload and every
seat view. Re-entering the resolver at that stage cannot repeat the mill.

Ten focused cases cover all four seats, optional choices, countered triggers,
source departure, empty and short libraries, copies, identity changes and
capture validation. The browser attacks with Six, saves after milling,
restores and selects Mountain through the actual card picker.

The fixed audit reaches 949 executable buckets, 1,723/1,833 served rows and
86 gap cards without per-card regressions. Six's full printed text is served.
The suite passes 11,097 tests plus one expected failure across 599 files;
twenty-five browser scenarios pass. Lint/build pass with existing warnings.

Harnesses: `scripts/drive-mill-selection.mjs` and
`src/engine/__tests__/edhrec-mill-selection.test.js`.
