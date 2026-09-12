# EDHREC cluster 36 — Saga grants and exact mana costs

Urza’s Saga now gains its mana and Construct abilities when chapters I and II
resolve. The grants persist across turns and control changes, survive exact
state capture, and disappear when the permanent changes zones. Countered
chapters grant nothing, and a chapter cannot modify a source that left and
returned. Copies do not inherit abilities gained by resolving effects.

The granted Construct ability uses the ordinary payment and stack paths. Its
picker shows the correct duration and does not confer Grell Philosopher’s
blue-mana spending permission. Temporary borrowed abilities retain their
existing permission, including older captured games.

Chapter III requires a printed mana cost of exactly {0} or {1}; mana value
alone is insufficient. The engine and search picker exclude colored costs,
X costs and cards without mana costs. Saga remains in play during the search
and is sacrificed after the chapter finishes.

Setting Saga’s land type to Forest removes its printed chapters while keeping
resolved grants. Explicit ability removal still suppresses older grants until
that removal ends. These distinctions follow rules 305.7 and 714 in the
[Comprehensive Rules](https://magic.wizards.com/en/rules), and the Saga/search
behavior follows the [Modern Horizons 2 release notes](https://magic.wizards.com/en/news/feature/modern-horizons-2-release-notes-2021-06-04).

Validation: 14 focused regressions, existing borrowed-ability regressions, and
three browser scenarios covering the complete three-turn sequence, capture,
actual payments, ability-picker text, exact-cost search and invalid selection.
Full suite: 10,024 passing tests plus one expected failure across 534 files;
lint/build pass with standing warnings. Browser logs contain no unresolved
effect fallbacks. A fresh four-seat Practice game finished in 174 seconds
without stalls or validator refusals. Its complete 2,475-line log exposed one
Decree of Savagery fallback, recorded for follow-up.

The fixed audit is now 890 executable card buckets and 1,628/1,836 served
ability/access rows, with 158 cards retaining listed gaps. Remaining mechanisms
and overstated coverage require completion before release.

Harnesses: `src/engine/__tests__/edhrec-saga-grants.test.js` and
`scripts/drive-saga-grants.mjs`. Audit: `tmp/edhrec-saga-grants.json` and `.md`.
