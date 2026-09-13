# EDHREC cluster 46 — Etali's entry casting choices

Etali, Primal Conqueror exiles through each live player's first nonland card,
then offers its controller the nonlands to cast during the trigger's resolution.
The controller chooses their order and may stop at any point. Uncast nonlands
and all revealed lands remain exiled without later casting permission. Every
card retains its owner, and spells wait on the stack until the choices finish.
Empty and all-land libraries finish without a choice or a failed draw.

The shared Etali, Primal Storm casting path handles both cards. The Conqueror's
two sentences are accepted together; neither half is an independent executable
effect. Countering the entry trigger exiles nothing. Removing Etali in response
does not stop its trigger, which reads the current libraries when it resolves.

The app now validates and restores these multiple-spell casting windows,
including after some spells have already been chosen. Sixteen focused tests
cover all four seats, source removal, countering, ownership, invalid choices,
capture, seat views, and malformed saved requests. Three real browser cases
cover paid casting, casting order, declining remaining spells, capture and
ordinary Resume, Stifle, and empty/all-land libraries.

The full suite passes 10,365 tests plus one expected failure across 550 files.
Lint and build pass with existing warnings. All five precons retain zero
classified gaps across 353 unique cards. The fixed top-1,000 audit advances from
1,648 to 1,649 served rows out of 1,836; its 902 executable card buckets and
149 cards retaining gaps are unchanged. Presets and the merged supplied-deck
corpus are unchanged, with no card or ability regressions.

A fresh four-seat Practice pod completes in 117 seconds with zero stalls or
validator refusals; all game and chat audit criteria pass.

Etali's poison trigger is the next cluster. This checkpoint is development
work after 0.15.0.

Rules reference: [March of the Machine release notes](https://magic.wizards.com/en/news/feature/march-of-the-machine-release-notes).
Harnesses: `src/engine/__tests__/edhrec-etali-entry.test.js` and
`scripts/drive-etali-entry.mjs`.
