# EDHREC cluster 91 — continuous creature types

Maskwood Nexus grants every creature type to controlled creatures and
spells, and to owned creature cards outside the battlefield. Derived
characteristics cover hand, library, graveyard, exile, command zone and
stack without overwriting printed card data. Ownership and control are
separate: a stolen creature spell can qualify while its card did not in
hand, and an owned card on another player's stack still qualifies.

Tribal anthems, discounts, restricted mana, cast triggers, library-top
permissions, reveals and AI/human library filters read the effective
types. Entry counters use the incoming controller's grants. Departure,
phasing and control changes rebuild the results. Type effects apply before
ordinary ability removal; conversion to a basic land can remove the source
ability in layer four. The created tokens retain their printed changeling
after the Nexus leaves. These distinctions follow the
[Kaldheim release notes](https://magic.wizards.com/en/news/feature/kaldheim-release-notes-2021-01-22)
and CR 108.2, 109.2, 305.7 and 613.

Fifteen focused tests cover all four seats, changed ownership/control,
actual costs, entries, layers, triggers, token creation and exact restore.
Two browser scenarios cast a Bear from the library with an Elf discount,
and cast Harald then select that Bear as an Elf through the visible picker.
They restore the announced casts. The existing legacy library-search
dialog blocks capture while open; this cluster does not remove that limit.

The full suite passes 11,165 tests plus one expected failure in 605 files.
Thirty-two browser scenarios have passed across this development session.
Lint/build pass with existing warnings. The fixed audit is 953 executable
buckets and 1,730/1,830 served rows, with 79 gap cards and no measured
card/ability regressions. Full top-1,000 and arbitrary Commander support
remain unfinished.

Harnesses: `scripts/drive-continuous-types.mjs` and
`src/engine/__tests__/edhrec-continuous-types.test.js`.
