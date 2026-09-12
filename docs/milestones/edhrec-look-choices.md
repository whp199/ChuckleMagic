# EDHREC cluster 35 — scry and surveil choices

Scry and surveil now examine the whole group. The player chooses which cards
to move, orders the cards kept on top, and orders the moved group when needed.
Opt, Preordain, Consider and Read the Bones wait for these decisions before
drawing or changing life. Serum Visions draws first, as printed. The same path
serves activated and triggered abilities, including Doom Whisperer.

Every stage is private, serializable and resumable. A first-draw reveal can
interrupt the surrounding instructions without dropping later choices or
disposing of the spell early. Consecutive looks, copied spells, flashback,
empty libraries and short libraries use the same continuation path. Surveil
commits the selected graveyard arrivals together, so two lands create one
Gitrog trigger. It does not emit a mill event. The partition behavior follows
the [Ravnica Remastered release notes](https://magic.wizards.com/en/news/feature/ravnica-remastered-release-notes).

Temple and surveil lands now announce actual entry triggers. Tapped entry is
separate, and the trigger can be answered or countered. An Opt response changes
which card the later Temple ability sees. The entering land now travels with
the landfall event, allowing Ancient Greenwarden to double Tatyova's ability
as well as the land's own entry trigger.

The ordering picker explains the selection order without the old contradictory
two-card instructions. Cards can be selected with the keyboard. Public scry
logs report counts rather than exposing the private card names.

Validation: 44 focused tests and six browser scenarios, including paid spells,
paid surveil, responses, both library orders, graveyard order, saved choices,
and the Gitrog arrival batch. The ordering screen was visually checked.
Full suite: 10,010 passing tests plus one expected failure across 533 files;
lint/build pass with standing warnings. Browser logs have no unresolved-effect
fallbacks. The latest complete Practice pod remains the 90-second validation
recorded in the spell-mastery follow-up.

The fixed audit remains 890 executable card buckets and 1,626/1,836 served
ability/access rows, with 159 cards carrying listed gaps. These previously
credited effects now have behavioral coverage; the report attributes the land
abilities to the real trigger path. Remaining corpus mechanisms and earlier
overstated coverage still need completion before release.

Harnesses: `src/engine/__tests__/edhrec-look-choices.test.js` and
`scripts/drive-look-choices.mjs`. Audit: `tmp/edhrec-look-choices.json` and `.md`.
